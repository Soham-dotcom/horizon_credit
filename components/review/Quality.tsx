import React from 'react'
import {categories} from './model'
import type {ReviewData} from './model'
import {useText} from './ui'

type Finding={title:string;detail:string;kind:'verifyFlag'|'missing'|'invalid'|'warning';inspect?:()=>void}

export function Quality({data,inspect}:{data:ReviewData;inspect:()=>void}){
  const {t,f,n,date,money}=useText()
  const rows:Finding[]=[]
  const shared=categories.filter(k=>data[k].state==='shared')
  for(const k of categories){
    const state=data[k].state
    if(state==='invalid'||state==='missing')rows.push({title:t[k],detail:state==='invalid'?t.replaceData:t.askSource,kind:state})
  }
  if(data.cash.state==='shared'){
    const {flow}=data.cash.value
    if(flow.lowest&&flow.lowest.closingPaise<0)rows.push({title:flow.negativeDays===undefined?t.lowestDay:t.negative+' · '+n(flow.negativeDays),
      detail:date(flow.lowest.date)+' · '+money(flow.lowest.closingPaise)+' — '+f.bankUnknown,kind:'verifyFlag'})
    rows.push({title:t.schedule,detail:f.scheduleUnknown,kind:'missing'})
  }
  if(data.qualityFlags?.identity)rows.push({title:t.identity,detail:f.identity,kind:'verifyFlag'})
  if(data.qualityFlags?.openingGap)rows.push({title:t.openingBooks,detail:f.openingGap,kind:'verifyFlag'})
  if(data.unpaid.state==='shared'||data.buyers.state==='shared')
    rows.push({title:t.due,detail:f.termsUnknown,kind:'missing'})
  if(data.bills.state==='shared'&&data.buyers.state==='shared'&&data.rounding!==undefined&&data.rounding>0)
    rows.push({title:t.countWarning+' · '+n(data.rounding),detail:f.rounding,kind:'warning',
      inspect:data.bills.value.some(b=>b.rounding)?inspect:undefined})
  return <section className="panel quality">
    <div className="row"><h2>{t.quality}</h2><small>{t.source} · {date(data.period.end)}</small></div>
    <p>{t.scopeNote}</p>
    <div className="qualityCounts">
      <span>{t.disclosure}<b>{n(shared.length)} / {n(categories.length)}</b></span>
      <span>{t.checks}<b>{n(rows.filter(r=>r.kind!=='missing').length)}</b></span>
      <span>{t.missing}<b>{n(rows.filter(r=>r.kind==='missing').length)}</b></span>
    </div>
    {rows.length===0&&<p>{shared.length?t.noFlags:t.hidden}</p>}
    {rows.map(row=><div key={row.title} className={'finding '+row.kind}>
      <small>{t[row.kind]}</small><div><b>{row.title}</b><p>{row.detail}</p>
      {row.inspect&&<button onClick={row.inspect}>{t.inspectRounding}</button>}</div>
    </div>)}
  </section>
}
