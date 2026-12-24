import React,{useEffect,useRef} from 'react'
import type {ReviewData} from './model'
import type {replayBalances} from '../../lib/finance/loan'
import {Icon,Pairs,Table,useText} from './ui'

export function Drawer({data,loan,target,close}:{data:ReviewData;loan:ReturnType<typeof replayBalances>|null;target:string;close:()=>void}){
  const {t,f,date,money,n,pct}=useText()
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{const d=ref.current!;d.showModal();return ()=>d.close()},[])
  const coverage=target==='coverage'
  const months=data.sales.state==='shared'?data.sales.value.months:[]
  const i=months.findIndex(m=>m.month===target)
  const current=months[i], previous=months[i-1]
  const bills=data.buyers.state==='shared'&&data.bills.state==='shared'
    ?data.bills.value.filter(b=>b.issuedOn.startsWith(target)):undefined
  const title=coverage?t.coverage:t.monthlyProof
  return <dialog className="drawer" ref={ref} aria-label={title} onCancel={close}>
    <div className="row"><h2>{title}</h2><button onClick={close} aria-label={t.close}><Icon name="close"/></button></div>
    <p>{date(data.period.start)} – {date(data.period.end)}</p>
    {coverage&&loan&&data.cash.state==='shared'&&<>
      <strong className="large">{loan.coverage===null?t.missing:n(loan.coverage)+'×'}</strong>
      <p>{f.replay}</p>
      <Pairs rows={[[t.netMovement,money(data.cash.value.flow.netPaise)],[t.service,money(loan.existingServicePaise)],
        [t.before,money(loan.preServicePaise)],[t.emi,n(loan.months.length)+' × '+money(loan.emiPaise)],[t.combined,money(loan.combinedServicePaise)]]}/>
      <h3>{money(loan.preServicePaise)} ÷ {money(loan.combinedServicePaise)}</h3>
      <p>{f.machineAssumptions} {f.historicalOnly} {f.bankUnknown}</p>
      <Table heads={[t.month,t.recorded,t.adjusted]} rows={loan.months.map(m=>[m.month,money(m.recordedPaise),<span key={m.month} className={m.adjustedPaise<0?'down':''}>{money(m.adjustedPaise)}</span>])}/>
    </>}
    {!coverage&&current&&<>
      <h3>{date(target+'-01',true)} · {t.exGST}</h3><strong className="large">{money(current.netSalesPaise)}</strong>
      <p>{f.revenue} {f.salesChange}</p>
      {previous&&<Pairs rows={[[date(previous.month+'-01',true),money(previous.netSalesPaise)],[t.change,money(current.changePaise)+' · '+pct(current.changePercent)]]}/>}
      <p>{f.causeUnknown}</p>
      <h3>{t.bills}</h3>
      {bills?<><p>{t.taxes}</p>
        {bills.some(b=>b.rounding)&&<p>{f.rounding}</p>}
        {bills.map(b=><details key={b.invoiceId}><summary>{b.invoiceId} · {b.buyer}</summary>
          <p>{date(b.issuedOn)} · {t.gross} {money(b.grossPaise)} · {t.balance} {money(b.outstandingPaise)}</p>
          {b.rounding&&<p>{f.rounding}</p>}
          {b.payments.map(p=><p key={p.receiptId}>{p.receiptId} · {date(p.paidOn)} · {money(p.paidPaise)}</p>)}
        </details>)}</>:<p>{data.buyers.state!=='shared'?t.needsBuyer:t[data.bills.state]}</p>}
    </>}
  </dialog>
}
