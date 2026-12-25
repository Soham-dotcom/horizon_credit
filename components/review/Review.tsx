'use client'
import React,{useState} from 'react'
import Link from 'next/link'
import {categories,requestOptions} from './model'
import type {Draft,Locale,ReviewSession} from './model'
import {Brand,Gate,Icon,Language,LocaleContext,Pairs,useText} from './ui'
import {Aging,CustomerTable,Repayment,Sales} from './analysis'
import {DraftDialog,Evidence} from './evidence'
import {principalPaise,replayBalances} from '../../lib/finance/loan'
import './review.css'
import './workspace.css'
import {Drawer} from './Drawer'

const navItems=[['overview','grid'],['sales','sales'],['clients','buyers'],['liquidity','flow'],['repayment','cash'],['evidence','bills']] as const
type Tab=typeof navItems[number][0]
type Change=(lang:Locale)=>void
function Header({change,alerts}:{change:Change;alerts?:React.ReactNode}){
  const {t}=useText()
  return <header><div className="wrap"><Brand/><span className="title">{t.workspace}</span>
    <Language change={change}/>{alerts&&<div className="reviewAlerts">{alerts}</div>}<span className="avatar" aria-hidden="true">MI</span>
    <div className="officer"><b>{t.officer}</b><small>{t.reviewer}</small></div></div></header>
}
export default function Review({session,alerts}:{session?:ReviewSession;alerts?:React.ReactNode}){
  const [collapsed,toggle]=useState(false)
  const [lang,setLang]=useState<Locale>(session?.language??'en')
  function change(value:Locale){setLang(value);session?.onLanguage?.(value)}
  return <LocaleContext.Provider value={lang}><div className={"hz"+(session?" activeCase":"")+(collapsed?" narrow":"")} lang={lang}>
    <Header change={change} alerts={alerts}/>
    {session&&!validApplication(session)?<InvalidCase/>:session?<Case collapse={()=>toggle(!collapsed)} collapsed={collapsed} change={change} key={JSON.stringify([session.revision,session.status,session.pending,session.refused])} session={session}/>:<Pending/>}
  </div></LocaleContext.Provider>
}
// This single-case UI must never display a replay for a different principal.
function validApplication({data,revision}:ReviewSession){
  if(!revision||data.principalPaise!==principalPaise||!Number.isInteger(data.rateBps)||
    data.rateBps<0||data.rateBps>4000||!Number.isInteger(data.termMonths)||
    data.termMonths<12||data.termMonths>120)return false
  if(data.bills.state==='shared'&&data.buyers.state!=='shared')return false
  if(data.cash.state!=='shared')return true
  const {flow,debt}=data.cash.value
  return Number.isSafeInteger(debt.servicePaise)&&flow.monthly.length===12&&
    flow.monthly.every((m,i)=>Number.isSafeInteger(m.openingPaise)&&Number.isSafeInteger(m.closingPaise)&&
      m.openingPaise===(i?flow.monthly[i-1]?.closingPaise:flow.openingPaise)&&
      m.openingPaise+m.inflowPaise-m.outflowPaise===m.closingPaise)&&
    flow.monthly[11]?.closingPaise===flow.closingPaise
}
function InvalidCase(){
  const {t}=useText()
  return <main className="wrap"><section className="panel" role="alert"><h1>{t.invalid}</h1><p>{t.failed}</p></section></main>
}
function Pending(){
  const {t}=useText()
  return <main className="wrap"><section className="panel"><h1>{t.pending}</h1><p>{t.pendingText}</p></section></main>
}
function Case({session,change,collapse,collapsed}:{session:ReviewSession;change:Change;collapse:()=>void;collapsed:boolean}){
  const {t,money,pct,n,date}=useText()
  const {data}=session
  const [drawer,inspect]=useState<string>()
  const [tab,setTab]=useState<Tab>('overview')
  const [form,setForm]=useState<Draft>()
  const [drafts,setDrafts]=useState<Draft[]>([])
  const [notice,notify]=useState(false)
  const [posted,setPosted]=useState(false)
  const canAct=session.status==='reviewing'&&!posted
  const blocked=Boolean(session.pending?.length)
  const availableRequests=requestOptions(session).length
  function go(k:Tab){
    setTab(k);notify(false)
    const item=document.querySelector<HTMLElement>('.hz nav [data-tab="'+k+'"]')
    if(item?.parentElement && window.innerWidth<=830){
      item.parentElement.scrollLeft=item.offsetLeft-(item.parentElement.clientWidth-item.offsetWidth)/2
    }
    window.scrollTo(0,0)
  }
  const draftsOf=(kind:Draft['kind'])=>drafts.filter(d=>d.kind===kind)
  function open(kind:Draft['kind'],choice=''){
    if(kind==='decision'&&blocked)return
    const found=draftsOf(kind).find(d=>kind==='decision'||d.choice===choice)
    setForm(found??{kind,choice,reason:'',conditions:''})
    notify(false)
  }
  function save(d:Draft){
    if(!session.submit)setDrafts([...drafts.filter(old=>old.kind!==d.kind||(d.kind==='request'&&old.choice!==d.choice&&old.choice!==form?.choice)),d])
    else setPosted(true) // Wait for a refreshed application revision before any further write.
    setForm(undefined);notify(true)
  }
  const debt=data.cash.state==='shared'?data.cash.value:null
  const loan=debt?replayBalances(debt.flow.monthly,debt.debt.servicePaise,data.rateBps,data.termMonths):null
  const shared=categories.filter(k=>data[k].state==='shared').length
  const gap=loan&&loan.weakest.adjustedPaise<0
  const over60=data.unpaid.state==='shared'?data.unpaid.value.bands.filter(b=>b.minDays>60)
    .reduce((s,b)=>s+b.outstandingPaise,0):null
  const missing=categories.filter(k=>data[k].state!=='shared')
  return <main className="wrap" data-printable={!!session.localPrint&&!session.submit&&tab==='overview'&&!drawer&&!form}>
    <div className="context"><span className="eyebrow">{t.lender}</span>
      {!session.submit&&session.status!=='preview'&&<span className="demo">{t.demo}</span>}
      <button className="shareLink" onClick={()=>go('evidence')}>{t.disclosure} · {shared}/{categories.length}</button>
      {session.localPrint&&!session.submit&&tab==='overview'&&<button className="shareLink printAction" onClick={()=>window.print()}>{t.printReview}</button>}
      <span className="period">{date(data.period.start)} – {date(data.period.end)}</span></div>
    <div className="company"><h1>{data.company}</h1><span className="status">{t[session.status]}</span></div>
    <p className="subtitle">{t.industry} <em>·</em> {t.location} <em>·</em> {t.purpose}</p>
    <div className="compactLoan"><b>{money(data.principalPaise)}</b>
      <span>{session.submit?t.terms:t.example} · {pct(data.rateBps/100)} · {n(data.termMonths)} {t.months}</span>
      {gap&&<strong className="down">{t.gap} · {money(loan.weakest.adjustedPaise)}</strong>}
    </div>
    <nav aria-label={t.navigation}>
      <div className="railTop"><Brand/><button className="collapse" title={t.navigation} aria-expanded={!collapsed} onClick={collapse}><Icon name="rail"/></button></div>
      <small>{t.assessment}</small>
      {navItems.map(([k,icon])=>{
        const label=k==='sales'?t.revenueNav:k==='clients'?t.buyerNav:t[k]
        return <button key={k} data-tab={k} title={label} aria-label={label} aria-current={tab===k?'page':undefined} onClick={()=>go(k)}>
        <Icon name={icon}/><span>{label}</span></button>})}
      {canAct&&<><small>{t.actions}</small>
        <button title={t.request} aria-label={t.request} disabled={draftsOf('request').length>=availableRequests} onClick={()=>open('request')}><Icon name="request"/><span>{t.request}</span></button>
        <button title={t.outcome} aria-label={t.outcome} disabled={blocked} onClick={()=>open('decision')}><Icon name="decision"/><span>{t.outcome}</span></button></>}
      <div className="railFoot"><Icon name="shield"/><span>{t.consent}</span></div>
    </nav>
    {Boolean(session.pending?.length)&&<p role="status">{t.requested} · {session.pending?.map(k=>t[k]).join(', ')} — {t.waitRequests}</p>}
    {session.status==='preview'&&<section className="panel" role="status">
      <p>{t.previewNote}</p>
      <div className="row"><Link href="/">{t.chooseRole}</Link>
        {session.refresh&&<button onClick={session.refresh}>{t.refreshView}</button>}
      </div>
    </section>}
    {session.live&&<section className="panel">
      <div className="row"><strong>{t.workspace}</strong>
        <button onClick={session.refresh}>{t.refreshView}</button>
        {session.start&&<button className="primary" onClick={session.start}>{session.status==='submitted'?t.startReview:t.resumeReview}</button>}
      </div>
      {!!session.history?.length&&<details open={session.status==='responded'||blocked}><summary>{t.requestHistory}</summary>
        {session.history.map((r,i)=><p key={i}><b>{r.topic} - {r.status==='pending'?t.awaiting:r.status==='approved'?t.agreed:t.refused}</b><br/>{r.reason}{r.note&&<><br/>{r.note}</>}</p>)}
      </details>}
      {session.decision&&<><p><b>{t.reason}</b> {session.decision.ownerVisibleReason}</p>
        {!!session.decision.conditions.length&&<p><b>{t.conditions}</b> {session.decision.conditions.join(' / ')}</p>}
        <p><b>{t.nextAction}</b> {session.decision.nextActionForOwner}</p>
        {session.decision.refusalRationale&&<p><b>{t.lenderOnly} - {t.refusalReason}</b> {session.decision.refusalRationale}</p>}</>}
    </section>}
    <div className="layout"><article>
      {tab==='overview'&&<>
        <div className="metrics">
          <button onClick={()=>go('sales')}><span><Icon name="sales"/>{t.yearSales}</span>
            <Gate section={data.sales}>{v=><><b>{money(v.annualNetSalesPaise,true)}</b><small>{t.exGST}</small></>}</Gate></button>
          <button onClick={()=>go('clients')}><span><Icon name="bills"/>{t.ar}</span>
            <Gate section={data.unpaid}>{v=><><b>{money(v.openPaise,true)}</b><small>{v.count} {t.unpaid}</small></>}</Gate></button>
          <button onClick={()=>go('clients')}><span><Icon name="buyers"/>{t.top}</span>
            <Gate section={data.concentration}>{v=><><b>{pct(v)}</b><small>{t.share}</small></>}</Gate></button>
          <button onClick={()=>loan?inspect('coverage'):go('repayment')}><span><Icon name="cash"/>{t.coverage}</span>
            <Gate section={data.cash}>{()=> <><b>{loan?.coverage==null?t.missing:n(loan.coverage)+'×'}</b><small>{t.historic}</small></>}</Gate></button>
        </div>
        <section className="brief"><h2>{t.brief}</h2>
          <div>
          {loan&&loan.coverage!==null&&loan.coverage>=1&&<button className="positive" onClick={()=>inspect('coverage')}><b><Icon name="check"/>{t.strengths}</b><span>{n(loan.coverage)}× · {t.covered}</span></button>}
          {loan&&<button className="concern" onClick={()=>go('repayment')}><b><Icon name="warning"/>{t.attention}</b><span>{gap?t.gap:t.minimum} · {date(loan.weakest.month+'-01',true)} <strong className={gap?'down':''}>{money(loan.weakest.adjustedPaise)}</strong></span></button>}
          <button onClick={()=>go('evidence')}><b><Icon name="bills"/>{t.requiredProof}</b><span>{missing.length?missing.map(k=>t[k]).join(' · '):t.bank+' · '+t.schedule}</span></button>
          </div>
        </section>
        <section className="panel">{data.sales.state!=='shared'&&<h2>{t.sales}</h2>}<Gate section={data.sales}>{v=><Sales inspect={inspect} sales={v}/>}</Gate></section>
        <section className="panel">{data.unpaid.state!=='shared'&&<h2>{t.unpaid}</h2>}<Gate section={data.unpaid}>{v=><Aging data={v}/>}</Gate></section>
      </>}
      {tab==='sales'&&<section className="panel">{data.sales.state!=='shared'&&<h2>{t.sales}</h2>}<Gate section={data.sales}>{v=><Sales inspect={inspect} sales={v} expanded contributions={data.buyers.state==='shared'?data.contributions:undefined}/>}</Gate></section>}
      {tab==='clients'&&<CustomerTable data={data}/>}
      {tab==='liquidity'&&<Repayment session={session} cashOnly/>}
      {tab==='repayment'&&<Repayment session={session}/>}
      {tab==='evidence'&&<Evidence data={data} pending={session.pending} request={canAct?k=>open('request',k):undefined}/>}
    </article>
    <aside>
      <section className="panel case">
        <span className="eyebrow">{t.loan}</span>
        <div className="amount">{money(data.principalPaise)}</div>
        <span>{t.purpose}</span>
        <Pairs rows={[[session.submit?t.terms:t.example,pct(data.rateBps/100)+' · '+n(data.termMonths)+' '+t.months],
          [t.emi,loan?money(loan.emiPaise):t[data.cash.state]],
          [t.coverage,loan?.coverage!=null?n(loan.coverage)+'×':loan?t.missing:t[data.cash.state]],
          [t.debt,debt?money(debt.debt.closingDebtPaise):t[data.cash.state]]]}/>
        {blocked&&<p className="qualityWarning">{t.waitRequests}</p>}
        {canAct&&<div className="actions"><button className="primary" disabled={blocked} onClick={()=>open('decision')}>{t.decision}<Icon name="arrow"/></button>
          <button onClick={()=>open('request')} disabled={draftsOf('request').length>=availableRequests}>{t.request}</button></div>}
        {notice&&<p role="status">{session.submit?t.sent:t.saved}</p>}
        {!session.submit&&session.status!=='preview'&&<small>{t.demoNote}</small>}
        {drafts.length>0&&<><h3>{t.drafts}</h3>{drafts.map(d=><button className="draft" key={d.kind+d.choice}
          onClick={()=>open(d.kind,d.choice)}>{t[d.choice as keyof typeof t]} <Icon name="arrow"/></button>)}</>}
      </section>
      <section className="panel watch"><h2>{t.focus}</h2>
        {loan&&<button className={gap?'priority':''} onClick={()=>go('repayment')}>
          <Icon name={gap?'warning':'info'}/><span>{gap?t.gap:t.clear}<b>{date(loan.weakest.month+'-01',true)} · {money(loan.weakest.adjustedPaise)}</b></span></button>}
        {over60!==null&&<button onClick={()=>go('clients')}><Icon name="bills"/><span>{t.over60}<b>{money(over60)}</b></span></button>}
        <button onClick={()=>go('evidence')}><Icon name="info"/><span>{t.disclosure}<b>{shared} / {categories.length} <Icon name="arrow"/></b></span></button>
      </section>
    </aside></div>
    {canAct&&<div className="mobileActions">
      {blocked&&<small>{t.waitRequests}</small>}
      {notice&&<small>{session.submit?t.sent:t.saved}</small>}
      <button disabled={draftsOf('request').length>=availableRequests} onClick={()=>open('request')}>{t.request}</button>
      <button className="primary" disabled={blocked} onClick={()=>open('decision')}>{t.outcome}<Icon name="arrow"/></button>
    </div>}
    {drawer&&<Drawer data={data} loan={loan} target={drawer} close={()=>inspect(undefined)}/>}
    {form&&<DraftDialog change={change} draft={form} session={session} close={()=>setForm(undefined)} save={save}
      used={draftsOf('request').map(d=>d.choice)}/>}
  </main>
}
