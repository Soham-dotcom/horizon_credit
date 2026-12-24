import {Quality} from './Quality'
import React,{useState,useEffect,useRef} from 'react'
import {categories,requestOptions,externalQuestions} from './model'
import type {Draft,ReviewData,ReviewSession,Locale} from './model'
import {Gate,Icon,Language,Table,useText} from './ui'

export function Evidence({data,request,pending}:{data:ReviewData;pending?:ReviewSession['pending'];request?:(s:string)=>void}){
  const {t,f,money,date,n}=useText()
  const [find,setFind]=useState(''),[filter,setFilter]=useState('all'),[page,setPage]=useState(0)
  const evidence=useRef<HTMLElement>(null)
  function inspect(){
    setPage(0);setFind('');setFilter('rounding')
    requestAnimationFrame(()=>{evidence.current?.focus({preventScroll:true});evidence.current?.scrollIntoView()})
  }
  return <>
    <Quality data={data} inspect={inspect}/>
    <section className="panel"><h2>{t.availability}</h2><p>{t.consent}</p>
      {categories.map(k=><div className="access" key={k}><b>{t[k]}</b>
        <span>{t[data[k].state]}</span>
        {request&&!pending?.includes(k)&&data[k].state==='hidden'&&<button onClick={()=>request(k)}>{t.request}</button>}</div>)}
      <h3>{t.verify}</h3>
      {externalQuestions.map(k=>
        <div className="access" key={k}>{t[k]}{request&&!pending?.includes(k)&&<button onClick={()=>request(k)}>{t.request}</button>}</div>)}
    </section>
    <section className="panel billList" tabIndex={-1} ref={evidence}><h2>{t.bills}</h2>
      {data.buyers.state!=='shared'?<p>{t.needsBuyer}</p>:<Gate section={data.bills}>{bills=>{
        const needle=find.trim().toLowerCase()
        const matches=bills.filter(b=>(filter==='all'||(filter==='rounding'?b.rounding:filter==='older'?(b.ageDays??0)>60:filter==='open'?b.outstandingPaise>0:b.outstandingPaise===0))&&
          [b.buyer,b.invoiceId,...b.payments.map(p=>p.receiptId)].some(s=>s.toLowerCase().includes(needle)))
        return <>
          <p>{f.bill}</p>
          <div className="terms"><label>{t.find}<input type="search" value={find} onChange={e=>{setFind(e.target.value);setPage(0)}}/></label>
            <select aria-label={t.bills} value={filter} onChange={e=>{setFilter(e.target.value);setPage(0)}}>
              <option value="all">{t.all}</option>{bills.some(b=>b.rounding)&&<option value="rounding">{t.countWarning}</option>}<option value="open">{t.open}</option><option value="older">{t.over60}</option><option value="paid">{t.settled}</option>
            </select></div>
          {matches.length>0&&<p role="status">{n(matches.length)} {t.count} · {t.balance} {money(matches.reduce((sum,b)=>sum+b.outstandingPaise,0))}</p>}
          {!matches.length&&<p>{t.empty}</p>}
          {matches.slice(page*10,page*10+10).map(b=><details key={b.invoiceId}><summary>{b.invoiceId} · {b.buyer}</summary>
            <p>{t.issued} {date(b.issuedOn)} · {t.gross} {money(b.grossPaise)} · {t.balance} {money(b.outstandingPaise)}</p>
            <p>{t.inflow} {money(b.paidPaise)} · {b.ageDays===null?t.paidAfter:t.openAge} {b.ageDays===null&&b.settlementDays===null?t.missing:n((b.ageDays??b.settlementDays)!)+ ' '+t.days}</p>
            {b.rounding&&<p>{f.rounding}</p>}
            {b.payments.length>0&&<Table heads={[t.matched,t.receivedOn,t.inflow]} rows={b.payments.map(p=>[p.receiptId,date(p.paidOn),money(p.paidPaise)])}/>}
          </details>)}
          {matches.length>10&&<div className="row pager"><button disabled={!page} onClick={()=>setPage(page-1)}>{t.previous}</button>
            {page+1} / {Math.ceil(matches.length/10)}<button disabled={(page+1)*10>=matches.length} onClick={()=>setPage(page+1)}>{t.next}</button></div>}
        </>
      }}</Gate>}
    </section>
  </>
}

export function DraftDialog({change,draft,session,close,save,used}:{change:(lang:Locale)=>void;draft:Draft;session:ReviewSession;close:()=>void;save:(d:Draft)=>void;used:string[]}){
  const {t}=useText()
  const [form,update]=useState(draft),[busy,setBusy]=useState(false),[error,setError]=useState<'required'|'failed'|'minimumReason'>()
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{const d=ref.current!; d.showModal(); return ()=>d.close()},[])
  const [confirm,review]=useState(false)
  const request=draft.kind==='request'
  const refused=!request&&Boolean(session.refused?.length||session.history?.some(r=>r.status==='declined'))
  const options=request?requestOptions(session)
    : ['approve','conditional','decline']
  const allowed=options.filter(k=>!request||!used.includes(k)||draft.choice===k)
  const title=request?t.request:t.decision
  async function submit(e:React.FormEvent){
    e.preventDefault()
    if(busy||session.status!=='reviewing'||(!request&&session.pending?.length))return
    if((!request&&!form.nextAction?.trim())||(refused&&!form.refusalRationale?.trim())||
      !allowed.includes(form.choice)||!form.reason.trim()||(form.choice==='conditional'&&!form.conditions.trim())){
      setError('required');return
    }
    if(session.live&&(form.reason.trim().length<10||(refused&&(form.refusalRationale?.trim().length??0)<10))){
      setError('minimumReason');return
    }
    if(!request&&!confirm){setError(undefined);review(true);return}
    setBusy(true)
    try {
      if(session.submit)await session.submit(form,session.revision)
      save(form)
    }catch{setBusy(false);setError('failed')}
  }
  return <dialog ref={ref} aria-label={title} onCancel={e=>{e.preventDefault();if(!busy)close()}}>
    <form onSubmit={submit}><div className="row"><h2>{title}</h2><button aria-label={t.close} type="button" disabled={busy} onClick={close}><Icon name="close"/></button></div>
      <Language change={change}/>
      <p>{session.submit?t.check:t.demoNote}</p>
      {!request&&<section className="decisionInfo"><b>{t.requiredProof}</b><p>{categories.filter(k=>session.data[k].state!=='shared').map(k=>t[k]).join(' · ')||t.bank+' · '+t.schedule}</p></section>}
      {refused&&<p className="qualityWarning"><b>{t.refused}</b> · {session.refused?.map(k=>t[k]).join(', ')}</p>}
      {confirm?<div className="confirmation"><h3>{t[form.choice as keyof typeof t]}</h3><b>{t.reason}</b><p>{form.reason}</p>
        {form.conditions&&<><b>{t.conditions}</b><p>{form.conditions}</p></>}
        {refused&&<><b>{session.live&&t.lenderOnly+' - '}{t.refusalReason}</b><p>{form.refusalRationale}</p></>}
        <b>{t.nextAction}</b><p>{form.nextAction}</p></div>:<>
      {request?<label>{t.category}<select disabled={busy} value={form.choice}
        onChange={e=>update({...form,choice:e.target.value,conditions:''})}>
        <option value="">—</option>{allowed.map(k=><option value={k} key={k}>{t[k as keyof typeof t]}</option>)}
      </select></label>:<fieldset className="outcomes" disabled={busy}><legend>{t.choose}</legend>
        {allowed.map(k=><label key={k}><input type="radio" name="outcome" value={k} checked={form.choice===k}
          onChange={()=>update({...form,choice:k,conditions:'',nextAction:''})}/>{t[k as keyof typeof t]}</label>)}
      </fieldset>}
      {form.choice==='bills'&&session.data.buyers.state!=='shared'&&<p>{t.needsBuyer}</p>}
      {!request&&<p>{t.explain}</p>}
      <label>{t.reason}<textarea name="reason" maxLength={request?1000:2000} disabled={busy} value={form.reason} onChange={e=>update({...form,reason:e.target.value})}/></label>
      {form.choice==='conditional'&&<label>{t.conditions}<textarea name="conditions" maxLength={500} disabled={busy} value={form.conditions} onChange={e=>update({...form,conditions:e.target.value})}/></label>}
      {refused&&<label>{session.live&&t.lenderOnly+' - '}{t.refusalReason}<textarea name="refusalRationale" maxLength={1000} disabled={busy} value={form.refusalRationale??''} onChange={e=>update({...form,refusalRationale:e.target.value})}/></label>}
      {!request&&<label>{t.nextAction}<textarea name="nextAction" maxLength={500} disabled={busy} value={form.nextAction??''} onChange={e=>update({...form,nextAction:e.target.value})}/></label>}
      </>}
      {error&&<p role="alert">{t[error]}</p>}
      <div className="row"><button type="button" disabled={busy} onClick={()=>confirm?review(false):close()}>{confirm?t.edit:t.cancel}</button>
      <button disabled={busy} className="primary">{busy?t.working:!request&&!confirm?t.previewDraft:session.submit?t.submit:t.draft}</button></div>
    </form></dialog>
}
