// Browser contract tests. No server, model, session or owner is simulated in the shipped page.
const {createRequire} = process.getBuiltinModule('node:module')
const load = createRequire(__filename)
const {chromium} = load('playwright')
const assert = process.getBuiltinModule('node:assert/strict')
const fs = process.getBuiltinModule('node:fs')
const {pathToFileURL} = process.getBuiltinModule('node:url')
const {execFileSync} = process.getBuiltinModule('node:child_process')
const out='data/generated/'
execFileSync(process.execPath,['tests/finance/preview.cjs','--test-adapter'])
function fixture(mode){
  const html=fs.readFileSync(out+'review-'+mode+'.html','utf8')
  assert.ok(!html.includes('window.testRender'))
  return JSON.parse(html.match(/id="case" type="application\/json">(.*?)<\/script>/)[1])
}

async function test(){
  const browser=await chromium.launch({channel:process.env.REVIEW_BROWSER||'chrome'})
  try{
    for(const lang of ['en','hi','mr']){
      const p=await browser.newPage({viewport:{width:1366,height:900}})
      const errors=[]
      p.on('pageerror',e=>errors.push(e.message))
      p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push('Network request')})
      p.setDefaultTimeout(3500)
      await p.goto(pathToFileURL(out+'adapter-test.html').href)
      const t=JSON.parse(fs.readFileSync('messages/'+lang+'/review.json','utf8'))
      const click=s=>p.locator(s).first().click()
      let revision=0
      async function show(mode,status='reviewing',pending=[],refused=[]){
        const session={...fixture(mode),revision:String(++revision),status,pending,refused,localPrint:false}
        await p.evaluate(s=>{
          window.events=[]
          window.rejectNext=false
          window.testRender({...s,submit:async(draft,revision)=>{
            if(window.rejectNext){window.rejectNext=false;throw Error('private error')}
            window.events.push({draft,revision})
          }})
        },session)
        await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))))
        assert.equal(await p.innerText('.status'),t[status])
      }
      await p.selectOption('.language',lang)
      for(const change of ['principal','terms','cash','dependency']){
        const invalid=fixture('full')
        if(change==='principal')invalid.data.principalPaise++
        if(change==='terms')invalid.data.termMonths=0
        if(change==='cash')invalid.data.cash.value.flow.monthly[2].closingPaise++
        if(change==='dependency')invalid.data.buyers={state:'hidden'}
        await p.evaluate(s=>window.testRender(s),invalid)
        await p.waitForSelector('[role=alert]')
        assert.equal(await p.innerText('h1'),t.invalid)
        assert.equal(await p.locator('nav,.metrics,dialog').count(),0)
      }
      await show('empty','submitted')
      assert.equal(await p.locator('.actions').count(),0)
      await show('summary')
      await click('.actions button:not(.primary)')
      await p.selectOption('dialog label select','buyers')
      await p.fill('dialog textarea',t.checkTerms)
      await p.evaluate(()=>window.rejectNext=true)
      await click('dialog .primary')
      await p.waitForSelector('dialog [role=alert]')
      assert.equal(await p.innerText('dialog [role=alert]'),t.failed)
      assert.equal(await p.inputValue('dialog textarea'),t.checkTerms)
      await click('dialog .primary')
      await p.waitForSelector('dialog',{state:'detached'})
      assert.deepEqual(await p.evaluate(()=>window.events.map(e=>[e.draft.choice,e.revision])),[['buyers',String(revision)]])
      assert.equal(await p.locator('.actions').count(),0)
      await show('summary','requested',['buyers'])
      assert.ok((await p.innerText('main')).includes(t.buyers))
      await show('summary','responded')
      assert.ok(!(await p.innerText('main')).includes('Ashoka'))
      await show('summary','reviewing',['bank'])
      assert.equal(await p.locator('.actions .primary').isDisabled(),true)
      assert.equal(await p.locator('.mobileActions .primary').isDisabled(),true)
      assert.equal(await p.locator('nav button[disabled]').count(),1)
      assert.ok((await p.innerText('main')).includes(t.waitRequests))
      await click('.actions button:not(.primary)')
      assert.equal(await p.locator('dialog option[value=bank]').count(),0)
      await p.keyboard.press('Escape')
      await show('summary','reviewing',[],['buyers'])
      await click('.actions .primary')
      await p.check('dialog input[value=decline]')
      await p.fill('textarea[name=reason]',t.checkTerms)
      await p.fill('textarea[name=nextAction]',t.bank)
      await click('dialog .primary')
      assert.equal(await p.innerText('dialog [role=alert]'),t.required)
      assert.equal(await p.evaluate(()=>window.events.length),0)
      await p.fill('textarea[name=refusalRationale]',t.schedule)
      await click('dialog .primary')
      assert.ok((await p.innerText('.confirmation')).includes(t.schedule))
      await click('dialog .primary')
      await p.waitForSelector('dialog',{state:'detached'})
      assert.equal(await p.evaluate(()=>window.events[0].draft.refusalRationale),t.schedule)
      await show('customers','responded')
      await show('customers')
      await click('[data-tab=clients]')
      assert.match(await p.innerText('article'),/Ashoka/)
      await click('[data-tab=evidence]')
      assert.equal(await p.locator('input[type=search]').count(),0)
      await show('full')
      await click('.readout button')
      await p.waitForSelector('.drawer details')
      await show('summary')
      assert.equal(await p.locator('dialog').count(),0)
      assert.doesNotMatch(await p.innerText('main'),/Ashoka|SGP\//)
      await click('.actions .primary')
      await p.fill('textarea[name=reason]','discard on revocation')
      await show('empty')
      assert.equal(await p.locator('dialog').count(),0)
      await show('customers')
      await click('.actions .primary')
      assert.equal(await p.inputValue('textarea[name=reason]'),'')
      await p.check('dialog input[value=conditional]')
      await p.locator('dialog textarea').first().fill(t.checkTerms)
      assert.equal(await p.locator('textarea[name=refusalRationale]').count(),0)
      await p.fill('textarea[name=conditions]',t.bank)
      await click('dialog .primary')
      assert.equal(await p.innerText('dialog [role=alert]'),t.required)
      await p.fill('textarea[name=nextAction]',t.schedule)
      await click('dialog .primary')
      assert.equal(await p.evaluate(()=>window.events.length),0)
      await click('dialog .primary')
      await p.waitForSelector('dialog',{state:'detached'})
      assert.deepEqual(await p.evaluate(()=>window.events),[{revision:String(revision),draft:{kind:'decision',choice:'conditional',reason:t.checkTerms,conditions:t.bank,nextAction:t.schedule}}])
      for(const status of ['conditional','declined','approved']){
        await show('customers',status)
        assert.equal(await p.locator('.actions,.mobileActions').count(),0)
      }
      assert.deepEqual(errors,[])
      await p.close()
      console.log('PASS',lang,'lender session transitions, refusal, grant, revocation, failed write / retry and confirmed decision')
    }
  }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
