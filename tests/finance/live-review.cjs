// Run after npm run build with Playwright on NODE_PATH. Never touch the saved demo.
const {createRequire}=process.getBuiltinModule('node:module')
const load=createRequire(__filename)
const {chromium}=load('playwright')
const assert=load('node:assert/strict')
const path=load('node:path')
const fs=load('node:fs')
const {randomUUID}=load('node:crypto')
const temp=fs.mkdtempSync(path.join(load('node:os').tmpdir(),'horizon-'))
const state=path.join(temp,'application.json')
process.env.HORIZON_STATE_FILE=state
process.env.GEMINI_API_KEY=''
process.env.NODE_ENV='production'
const app=load('next')({dev:false,hostname:'127.0.0.1'})
const server=load('node:http').createServer(app.getRequestHandler())
let browser

async function run(){
  await app.prepare()
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const baseURL='http://127.0.0.1:'+server.address().port
  browser=await chromium.launch({channel:process.env.REVIEW_BROWSER||'chrome'})
  const owner=await browser.newContext({baseURL})
  const lender=await browser.newContext({baseURL})
  async function api(ctx,route,data,method=data?'POST':'GET'){
    const response=await ctx.request.fetch('/api/'+route,{method,data})
    const result=await response.json()
    assert.ok(result.ok,route+' '+result.error?.code)
    return result.data
  }
  await api(owner,'session',{role:'owner'})
  await api(lender,'session',{role:'lender'})
  const read=()=>api(owner,'application')
  const meta=a=>({applicationId:a.applicationId,expectedApplicationRevision:a.applicationRevision,
    expectedScopeRevision:a.scopeRevision,idempotencyKey:randomUUID()})
  const initial=await read()
  assert.equal(initial.status,'draft')
  assert.ok(fs.existsSync(state),'Expected isolated application file')
  await api(owner,'sharing',{mode:'confirm',applicationId:initial.applicationId,
    expectedScopeRevision:initial.scopeRevision,categories:['monthly_sales','unpaid_bills','buyer_concentration','debt_and_cash']})
  const draft=await read()
  await api(owner,'application',{...meta(draft),terms:draft.terms})
  const p=await lender.newPage()
  p.setDefaultTimeout(8000)
  const errors=[],calls=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(r.url().includes('/api/'))calls.push(r.method()+' '+new URL(r.url()).pathname)})
  const button=name=>p.getByRole('button',{name,exact:true}).first().click()
  const field=(name,value)=>p.fill('dialog textarea[name='+name+']',value)
  const confirm=()=>p.click('dialog .primary')
  async function checkAlert(type,locale='en'){
    const labels=load('../../messages/'+locale+'/common.json').alerts
    const bell=p.locator('header button[popovertarget]')
    if(type!=='application_submitted'||locale==='hi'){
      await bell.locator('span').waitFor()
      assert.equal(await bell.locator('span').innerText(),'1')
    }else assert.equal(await bell.locator('span').count(),0)
    await bell.click()
    const panel=p.getByRole('region',{name:labels.title})
    await panel.getByText(labels.event[type],{exact:false}).first().waitFor()
    const box=await panel.boundingBox()
    assert.ok(box&&box.x>=0&&box.x+box.width<=p.viewportSize().width)
    await p.keyboard.press('Escape')
    await bell.locator('span').waitFor({state:'detached'})
  }
  await p.goto('/review')
  await p.locator('.status',{hasText:'Submitted'}).waitFor()
  for(const locale of ['hi','mr','en']){
    const labels=load('../../messages/'+locale+'/review.json')
    const ask=load('../../messages/'+locale+'/common.json').ask
    await p.setViewportSize({width:360,height:800})
    await p.selectOption('header .language',locale)
    await checkAlert('application_submitted',locale)
    await button(ask.open)
    await p.getByRole('heading',{name:ask.title,exact:true}).waitFor()
    await p.keyboard.press('Escape')
    await p.reload()
    assert.equal(await p.inputValue('header .language'),locale)
    await p.setViewportSize({width:1280,height:900})
    await p.getByRole('button',{name:labels.startReview,exact:true}).waitFor()
  }
  async function askInvoice(allowed){
    await button('Ask Horizon')
    const panel=p.locator('dialog[open]')
    assert.equal(await panel.locator('article').count(),0)
    const response=p.waitForResponse(r=>r.url().endsWith('/api/ask'))
    await panel.locator('textarea').fill('Show invoice SGP/2512/0001')
    await panel.locator('textarea').press('Enter')
    const reply=await response
    const {data}=await reply.json()
    assert.equal(data.isFallback,true)
    assert.equal(data.scopeRevision,(await read()).scopeRevision)
    assert.equal(data.status,allowed?'fallback_deterministic':'access_blocked')
    if(allowed)assert.match(data.answer,/SGP\/2512\/0001/)
    else assert.doesNotMatch(JSON.stringify(data),/SGP\/2512\/0001|Ashoka/)
    await panel.locator('article').first().waitFor()
    await p.keyboard.press('Escape')
  }
  await askInvoice(false)
  await button('Start review')
  await p.locator('.actions .primary').waitFor()
  assert.doesNotMatch(await p.innerText('main'),/SGP\/|Ashoka/)
  for(const choice of ['bills','bank']){
    await p.click('.actions button:not(.primary)')
    await p.selectOption('dialog select:not(.language)',choice)
    await field('reason','Please confirm this evidence for the repayment review.')
    await confirm()
    await p.locator('.status',{hasText:'Information requested'}).waitFor()
    assert.equal(await p.locator('.actions .primary').count(),0)
    const a=await read()
    const r=a.pendingRequests[0]
    assert.equal(r.kind,choice==='bills'?'disclosure_category':'external_evidence')
    await api(owner,'requests/'+r.requestId,{...meta(a),decision:choice==='bills'?'approve':'decline',
      alsoGrantRequiredDependencies:choice==='bills'},'PATCH')
    await button('Refresh')
    await checkAlert(choice==='bills'?'request_approved':'request_declined')
    await button('Resume review')
    await p.locator('.actions .primary').waitFor()
    if(choice==='bills'){
      // All disclosures are now granted, but the live case has no delayed-receipt scenario.
      assert.equal((await read()).grantedCategories.length,6)
      await p.click('[data-tab=repayment]')
      await p.locator('article .terms').waitFor()
      const labels=load('../../messages/en/review.json')
      assert.equal(await p.getByRole('heading',{name:labels.stress,exact:true}).count(),0)
      assert.equal(await p.getByRole('button',{name:labels.testDelay,exact:true}).count(),0)
      await p.click('[data-tab=evidence]')
      await p.waitForSelector('input[type=search]')
      await p.fill('input[type=search]','SGP/2512/0001')
      await p.locator('.billList summary',{hasText:'SGP/2512/0001'}).first().waitFor()
      await askInvoice(true)
      await button('Ask Horizon')
      await p.locator('dialog[open] article').waitFor()
      const granted=await read()
      await api(owner,'sharing',{mode:'confirm',applicationId:granted.applicationId,
        expectedScopeRevision:granted.scopeRevision,categories:['monthly_sales','unpaid_bills','buyer_concentration','debt_and_cash']})
      // Ask again before the periodic refresh. The stale response must clear the old answer.
      const stale=p.waitForResponse(r=>r.url().endsWith('/api/ask'))
      const input=p.locator('dialog[open] textarea')
      await input.fill('Show invoice SGP/2512/0001')
      await input.press('Enter')
      assert.equal((await (await stale).json()).error.code,'STALE_REVISION')
      await p.locator('dialog[open]').waitFor({state:'detached'})
      await p.locator('.billList summary').first().waitFor({state:'detached'})
      assert.doesNotMatch(await p.innerText('main'),/SGP\/|Ashoka/)
      await checkAlert('sharing_revoked')
      await askInvoice(false)
    }
  }
  await p.click('.actions .primary')
  await p.check('dialog input[value=conditional]')
  await field('reason','Repayment needs a verified schedule.')
  await field('conditions','Confirm the instalment schedule.')
  await field('nextAction','Provide the schedule.')
  const privateText='Lender-only review of alternative evidence.'
  await field('refusalRationale',privateText)
  await confirm()
  await confirm()
  await p.locator('.status',{hasText:'Conditional'}).waitFor()
  assert.equal(calls.at(-1)?.startsWith('GET '),true)
  await p.reload()
  await p.getByText(privateText,{exact:false}).first().waitFor()
  const final=await read()
  assert.equal(final.status,'conditional')
  assert.equal(final.decision.nextActionForOwner,'Provide the schedule.')
  assert.equal(final.decision.ownerVisibleReason,'Repayment needs a verified schedule.')
  assert.ok(!JSON.stringify(final).includes(privateText))
  assert.ok(!('refusalRationale' in final.decision))
  const writes=calls.filter(c=>c.startsWith('POST')&&c!=='POST /api/ask')
  assert.equal(writes.length,6)
  for(const [i,c] of calls.entries())if(writes.includes(c)){
    assert.deepEqual(calls.slice(i+1,i+3).sort(),['GET /api/application','GET /api/case'])
  }
  assert.deepEqual(errors,[])
  console.log('PASS multilingual alerts and Ask, grant, revocation, refusal, conditional decision, privacy and paired refreshes')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{
  await browser?.close()
  server.close()
  await app.close()
  for(const file of [state,path.join(temp,'push.json')])fs.rmSync(file,{force:true})
  fs.rmdirSync(temp)
})
