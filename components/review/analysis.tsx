import React, {useState} from 'react'
import type {ReviewData} from './model'
import {Gate,Pairs,Table,Trend,useText} from './ui'
import {replayBalances} from '../../lib/finance/loan'
import type {ReviewSession} from './model'

type Value<K extends keyof ReviewData>=Extract<ReviewData[K],{state:'shared'}>['value']
export function Sales({sales,expanded=false,contributions,inspect}:{inspect:(s:string)=>void;sales:Value<'sales'>;expanded?:boolean;contributions?:ReviewData['contributions']}){
  const {t,f,money,pct,date}=useText()
  const months=sales.months
  if(!months.length) return <p>{t.empty}</p>
  const june=months.findIndex(m=>m.month==='2026-06')
  const juneRow=months[june],may=months[june-1],july=months[june+1],aug=months[june+2]
  const label=(m:string)=>date(m+'-01',true)
  return <>
    <div className="row"><h2>{t.revenue}</h2><span className="muted">{t.inLakh} · {t.exGST}</span></div>
    <Trend rows={months.map(m=>({month:m.month,value:m.netSalesPaise}))} initial={Math.max(0,june)} inspect={inspect}/>
    {may&&juneRow&&july&&aug&&<div className="events"><small>{t.mayBase}</small>
      {[may,juneRow,july,aug].map(m=><button key={m.month} onClick={()=>inspect(m.month)}>
        {label(m.month)} <b className={m.netSalesPaise<may.netSalesPaise?'down':''}>{m===may?t.baseline:pct(may.netSalesPaise?100*(m.netSalesPaise-may.netSalesPaise)/may.netSalesPaise:null)}</b>
      </button>)}
    </div>}
    <div className="triplet">
      <div>{t.avg}<b>{money(sales.averageMonthlyPaise,true)}</b></div>
      <div>{t.low} · {label(sales.lowest.month)}<b>{money(sales.lowest.netSalesPaise,true)}</b></div>
      <div>{t.high} · {label(sales.highest.month)}<b>{money(sales.highest.netSalesPaise,true)}</b></div>
    </div>
    {expanded&&may&&juneRow&&july&&aug&&<>
      <h3>{t.dip}</h3>
      <Pairs rows={[
        [label(juneRow.month)+' '+t.vs+' '+label(may.month),money(juneRow.changePaise)+' · '+pct(juneRow.changePercent)],
        [label(july.month)+' '+t.vs+' '+label(may.month),pct(may.netSalesPaise?100*(july.netSalesPaise-may.netSalesPaise)/may.netSalesPaise:null)],
        [label(july.month)+' '+t.vs+' '+label(juneRow.month),pct(july.changePercent)],
        [t.recovery,money(aug.netSalesPaise)+' · '+pct(aug.changePercent)]
      ]}/><p>{f.causeUnknown}</p>
      {contributions&&<details><summary>{t.juneShare}</summary><p>{t.juneMethod}</p>
        <Table heads={[t.buyer,t.change,t.juneShare]} rows={contributions.map(r=>[r.name,money(r.changePaise),pct(r.contributionPercent)])}/>
      </details>}</>}
    <details><summary>{t.table} · {t.calc}</summary><p>{f.revenue} {f.salesChange}</p>
      <Table heads={[t.month,t.sales,t.change]} rows={months.map(m=>[m.month,money(m.netSalesPaise),m.changePercent===null?'—':pct(m.changePercent)])}/>
    </details>
  </>
}

export function Aging({data}:{data:Value<'unpaid'>}){
  const {t,n,money,f}=useText()
  return <>
    <div className="row"><h2>{t.aging}</h2><span className="muted">{t.inclGST}</span></div>
    <p><b>{money(data.openPaise)}</b> · {n(data.count)} {t.count}</p>
    {data.openPaise>0&&<div className="bar" aria-hidden="true">{data.bands.map(b=>
      <i key={b.minDays} style={{width:100*b.outstandingPaise/data.openPaise+'%'}}/>)}</div>}
    {data.bands.map(b=><div className="band" key={b.minDays}><span>{b.minDays}{b.maxDays?'–'+b.maxDays:'+'} {t.days}</span>
      <span>{n(b.count)} {t.count}</span><b>{money(b.outstandingPaise)}</b></div>)}
    <details><summary>{t.calc}</summary><p>{f.receivables} {f.termsUnknown}</p>
      <Pairs rows={[[t.ar,money(data.ledgerPaise??null)],[t.openingAR,money(data.openingPaise??null)],[t.unapplied,money(data.unappliedPaise??null)]]}/></details>
  </>
}

export function CustomerTable({data}:{data:ReviewData}){
  const {t,n,f,money,pct}=useText()
  const [sort,setSort]=useState<'netSalesPaise'|'outstandingPaise'|'oldestDays'>('netSalesPaise')
  return <>
    <div className="panel">
      <h2>{t.concentration}</h2><Gate section={data.concentration}>{value=>
        <><strong className="large">{pct(value)}</strong><p>{f.concentration}</p></>}</Gate>
      <Gate section={data.buyers}>{rows=><>
        <label>{t.sort} <select value={sort} onChange={e=>setSort(e.target.value as typeof sort)}>
          <option value="netSalesPaise">{t.yearSales}</option><option value="outstandingPaise">{t.balance}</option>
          <option value="oldestDays">{t.oldest}</option></select></label>
        <h3>{t.top} · {data.sales.state==='shared'?t.annualShare:t.yearSales}</h3><div className="buyerBars">{[...rows].sort((a,b)=>b.netSalesPaise-a.netSalesPaise).slice(0,3).map(b=>
          <div key={b.name}><span>{b.name}</span><b>{money(b.netSalesPaise)}{data.sales.state==='shared'&&data.sales.value.annualNetSalesPaise>0&&' · '+pct(100*b.netSalesPaise/data.sales.value.annualNetSalesPaise)}</b>
          <i style={{width:100*b.netSalesPaise/Math.max(1,data.sales.state==='shared'?data.sales.value.annualNetSalesPaise:Math.max(...rows.map(r=>r.netSalesPaise)))+'%'}}/></div>)}</div>
        <Table heads={[t.buyer,t.yearSales,t.balance,t.over60,t.median,t.oldest]}
          rows={[...rows].sort((a,b)=>(b[sort]??-1)-(a[sort]??-1)).map(b=>[b.name,money(b.netSalesPaise),
            money(b.outstandingPaise),money(b.over60Paise),...[b.medianPaidDays,b.oldestDays].map(d=>d===null?'—':n(d)+' '+t.days)])}/>
        <p>{t.intervalMethod} {f.termsUnknown}</p>
      </>}</Gate>
    </div>
    <div className="panel"><Gate section={data.unpaid}>{v=><Aging data={v}/>}</Gate></div>
  </>
}

export function Repayment({session,cashOnly=false}:{session:ReviewSession;cashOnly?:boolean}){
  const {t,f,money,date,n}=useText()
  const {data,simulate,revision}=session
  const [compare,setCompare]=useState(true)
  const [rate,setRate]=useState(String(data.rateBps/100)), [term,setTerm]=useState(String(data.termMonths))
  const [result,setResult]=useState<ReturnType<typeof replayBalances>>()
  const [error,setError]=useState<'bounds'|'failed'>()
  const [busy,setBusy]=useState(false),[delay,setDelay]=useState(false)
  if(data.cash.state!=='shared')return <div className="panel">{t.cash} · {t[data.cash.state]}</div>
  const {flow,debt}=data.cash.value
  const replay=result??replayBalances(flow.monthly,debt.servicePaise,data.rateBps,data.termMonths)
  const stress=data.bills.state==='shared'&&data.buyers.state==='shared'?data.stress:undefined
  async function run(){
    const bps=Math.round(Number(rate)*100), months=Number(term)
    if(!/^\d+(\.\d{1,2})?$/.test(rate)||bps>4000||!/^\d+$/.test(term)||months<12||months>120) {
      setError('bounds');return
    }
    setBusy(true);setError(undefined)
    try {
      setResult(simulate?await simulate(bps,months,revision):replayBalances(flow.monthly,debt.servicePaise,bps,months))
    } catch {setError('failed')} finally {setBusy(false)}
  }
  if(cashOnly)return <>
    <section className="panel"><h2>{t.liquidity} · {t.inLakh}</h2>
      <Trend rows={flow.monthly.map(m=>({month:m.month,value:m.closingPaise}))} initial={Math.max(0,flow.monthly.findIndex(m=>m.month===flow.lowest?.date.slice(0,7)))}/>
      <Table heads={[t.month,t.inflow,t.outflow,t.netMovement,t.closing]} rows={flow.monthly.map(m=>[m.month,money(m.inflowPaise),money(m.outflowPaise),money(m.netPaise),money(m.closingPaise)])}/>
    </section>
    <section className="panel"><h2>{t.risk}</h2><Pairs rows={[[t.lowestDay,flow.lowest?date(flow.lowest.date)+' · '+money(flow.lowest.closingPaise):t.missing],[t.negative,flow.negativeDays===undefined?t.missing:n(flow.negativeDays)]]}/><p>{t.cashMethod} {f.bankUnknown}</p></section>
  </>
  return <>
    <section className="panel">
      <h2>{t.simulate}</h2>
      <form className="terms" onSubmit={e=>{e.preventDefault();void run()}}>
        <label>{t.rate}<input inputMode="decimal" disabled={busy} value={rate} onChange={e=>setRate(e.target.value)}/></label>
        <label>{t.term}<input inputMode="numeric" disabled={busy} value={term} onChange={e=>setTerm(e.target.value)}/></label>
        <button className="primary" disabled={busy}>{busy?t.working:t.run}</button>
        <button type="button" disabled={busy} onClick={()=>{setRate(String(data.rateBps/100));setTerm(String(data.termMonths));setCompare(true);setDelay(false);setResult(undefined);setError(undefined)}}>{t.reset}</button>
      </form>
      {error&&<p role="alert">{t[error]}</p>}
      <p>{t.simulation} · {n(replay.annualRateBps/100)}% · {n(replay.termMonths)} {t.months}</p>
      <div className="triplet" aria-live="polite">
        <div>{t.emi}<b>{money(replay.emiPaise)}</b></div>
        <div>{t.minimum} · {date(replay.weakest.month+'-01',true)}<b className={replay.weakest.adjustedPaise<0?'down':''}>{money(replay.weakest.adjustedPaise)}</b></div>
        <div>{t.coverage}<b>{replay.coverage===null?t.missing:n(replay.coverage)+'×'}</b></div>
      </div>
      <h3>{t.cashTrend} · {t.inLakh}</h3>
      <div className="row"><div className="legend">{t.recorded}{compare&&<span>{t.adjusted}</span>}</div>
      <button type="button" onClick={()=>setCompare(!compare)}>{compare?t.actualOnly:t.compare}</button></div>
      <Trend key={replay.emiPaise} initial={Math.max(0,replay.months.findIndex(m=>m.month===replay.weakest.month))} rows={replay.months.map(m=>({month:m.month,value:m.recordedPaise,comparison:compare?m.adjustedPaise:undefined}))}/>
      <p>{f.machineAssumptions} {f.historicalOnly}</p>
      <details><summary>{t.calc}</summary><p>{t.formula} {f.replay}</p>
        <Pairs rows={[[t.before,money(replay.preServicePaise)],[t.service,money(replay.existingServicePaise)],[t.combined,money(replay.combinedServicePaise)]]}/>
      </details>
      <details><summary>{t.table}</summary>
        <Table heads={[t.month,t.inflow,t.outflow,t.recorded,t.adjusted]} rows={flow.monthly.map((m,i)=>{
          const adjusted=replay.months[i]
          if(!adjusted||adjusted.month!==m.month) throw new Error('Replay month mismatch')
          return [m.month,money(m.inflowPaise),money(m.outflowPaise),money(m.closingPaise),money(adjusted.adjustedPaise)]
        })}/>
      </details>
    </section>
    <section className="panel"><h2>{t.existing}</h2>
      <Pairs rows={[[t.opening,money(debt.openingDebtPaise)],[t.principal,money(debt.principalPaidPaise)],
        [t.interest,money(debt.interestPaidPaise)],[t.debt,money(debt.closingDebtPaise)],[t.supplier,money(debt.supplierClosingPaise)]]}/>
      <p>{f.obligations} {f.scheduleUnknown}</p>
      {debt.payments&&<details><summary>{t.annual}</summary><Table heads={[t.issued,t.principal,t.interest]}
        rows={debt.payments.map(p=>[date(p.date),money(p.principalPaidPaise),money(p.interestPaidPaise)])}/></details>}
    </section>
    <section className="panel"><h2>{t.risk}</h2>
      <Pairs rows={[[t.cashStart,money(flow.openingPaise)],[t.netMovement,money(flow.netPaise)],[t.closing,money(flow.closingPaise)],[t.lowestDay,flow.lowest?date(flow.lowest.date)+' · '+money(flow.lowest.closingPaise):t.missing],
        [t.negative,flow.negativeDays===undefined?t.missing:n(flow.negativeDays)]]}/><p>{t.cashMethod} {f.bankUnknown}</p>
      <h3>{t.stress}</h3>
      {stress?<><p>{stress.receiptId} · {money(stress.delayedPaise)} · {date(stress.originalDate)} → {date(stress.newDate)}</p>
        <p>{f.delayOnly}</p><button aria-pressed={delay} onClick={()=>setDelay(!delay)}>{delay?t.reset:t.testDelay}</button>
        <p aria-live="polite">{delay?t.delayed:t.recorded} · {t.closing} · <b>{money(delay?stress.closingPaise:flow.closingPaise)}</b></p>
      </>:<p>{t.bills} · {data.bills.state==='shared'?t.missing:t[data.bills.state]}</p>}
    </section>
  </>
}
