import React, {createContext, useContext, useId, useState} from 'react'
import type {Locale,Section} from './model'
import en from '../../messages/en/review.json'
import hi from '../../messages/hi/review.json'
import mr from '../../messages/mr/review.json'
import enF from '../../messages/en/finance.json'
import hiF from '../../messages/hi/finance.json'
import mrF from '../../messages/mr/finance.json'

export const reviewText={en,hi,mr}
export const LocaleContext=createContext<Locale>('en')
export function useText(){
  const lang=useContext(LocaleContext)
  const t={en,hi,mr}[lang], f={en:enF,hi:hiF,mr:mrF}[lang]
  const locale=lang+'-IN'
  const n=(x:number,digits=2)=>x.toLocaleString(locale,{maximumFractionDigits:digits})
  const date=(s:string,monthOnly=false)=>new Date(s).toLocaleDateString(locale,{
    timeZone:'UTC',month:'short',...(monthOnly?{}:{year:'numeric',day:'numeric'})})
  function money(p:number|null,small=false){
    if(p===null) return t.missing
    if(!Number.isSafeInteger(p)) return t.invalid
    const a=Math.abs(p), sign=p<0?'−₹':'₹'
    if(small&&a>=1e9) return sign+n(a/1e9)+' '+t.crore
    if(small&&a>=1e7) return sign+n(a/1e7)+' '+t.lakh
    return sign+(a/100).toLocaleString(locale,{minimumFractionDigits:a%100?2:0,maximumFractionDigits:2})
  }
  const pct=(x:number|null)=>x===null?t.missing:n(x)+'%'
  return {lang,t,f,n,date,money,pct}
}
export function Language({change}:{change:(lang:Locale)=>void}){
  const {lang,t}=useText()
  return <select className="language" aria-label={t.language} value={lang} onChange={e=>change(e.target.value as Locale)}>
    <option value="en">English</option><option value="hi">हिन्दी</option><option value="mr">मराठी</option>
  </select>
}
const paths={
  rail:'M3 4h18v16H3zM10 4v16',
  shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM8 12l3 3 5-6',
  check:'M4 12l5 5L20 6',
  flow:'M3 8h17l-5-5M21 16H4l5 5',
  request:'M3 4h18v13H9l-6 4zM8 10h8m-4-4v8',
  decision:'M3 20l1-5L17 2l5 5L9 20zM14 5l5 5M14 20h8',
  sales:'M3 19h18M5 15l5-6 4 3 6-8m-6 0h6v6',
  buyers:'M14 20v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M8 3a3.5 3.5 0 1 0 .1 0M16 4a3 3 0 0 1 0 6m1 4q5 0 5 6',
  bills:'M5 3h14v18l-4-2-3 2-3-2-4 2zM9 8h6m-6 4h4',
  cash:'M4 6h15v14H4q-2 0-2-2V6q0-2 2-2h12M21 11v5h-7v-5z',
  arrow:'M5 12h14m-6-6 6 6-6 6', warning:'M12 8v5m0 3v.2M12 2 1 21h22z',
  info:'M12 11v5m0-9v.1M12 2a10 10 0 1 0 .1 0',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  close:'M5 5l14 14M19 5 5 19'
}
export function Icon({name}:{name:keyof typeof paths}){
  return <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>
}
export function Brand(){
  return <strong className="brand"><svg width="34" height="30" viewBox="0 0 34 30" aria-hidden="true">
    <path fill="#e69a40" d="M5 15a12 12 0 0 1 24 0z"/><path fill="currentColor" d="M0 17h34l-4 5H4zm6 7h22l-5 5H11z"/>
  </svg>Horizon</strong>
}
export function Gate<T>({section,children}:{section:Section<T>;children:(data:T)=>React.ReactNode}){
  const {t}=useText()
  return section.state==='shared'?<>{children(section.value)}</>:<p className="quiet">{t[section.state]}</p>
}
export function Pairs({rows}:{rows:[string,React.ReactNode][]}){
  return <dl>{rows.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
}
export function Table({heads,rows}:{heads:string[];rows:React.ReactNode[][]}){
  const {t}=useText()
  if(!rows.length) return <p>{t.empty}</p>
  return <div className="scroll" tabIndex={0}><table><thead><tr>{heads.map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((row,i)=><tr key={i}>{row.map((v,j)=><td key={j} data-label={heads[j]}>{v}</td>)}</tr>)}</tbody></table></div>
}

type Point={month:string; value:number; comparison?:number}
export function Trend({rows,initial,inspect}:{inspect?:(s:string)=>void;rows:Point[];initial:number}){
  const {t,n,money,date}=useText()
  const id=useId().replace(/[^a-zA-Z0-9]/g,'')
  const [selected,pick]=useState(initial)
  const cur=rows[selected]??rows[0], prev=rows[selected-1]
  if(!cur) return <p>{t.empty}</p>
  const {comparison}=cur
  const dual=comparison!==undefined
  const values=rows.flatMap(r=>[r.value,r.comparison??r.value]).map(p=>p/1e7)
  const step=Math.max(1,Math.ceil((Math.max(...values)-Math.min(...values))/4/5)*5)
  const bottom=Math.floor(Math.min(...values)/step)*step
  const ticks=Math.max(2,Math.ceil((Math.max(...values)-bottom)/step))
  const x=(i:number)=>2+96*i/Math.max(1,rows.length-1)
  const y=(v:number)=>95-90*(v/1e7-bottom)/(step*ticks)
  const line=(compare:boolean)=>rows.map((r,i)=>
    (i?'L':'M')+x(i)*8+' '+y(compare?r.comparison!:r.value)*2).join(' ')
  return <div className="chart">
    <div className="readout" aria-live="polite"><span>{date(cur.month+'-01',true)} · {cur.month.slice(0,4)}</span>
      <b>{money(cur.value)}</b>
      {dual?<strong>{t.adjusted} {money(comparison)}</strong>:prev&&prev.value!==0?
        <strong className={cur.value<prev.value?'down':''}>{cur.value>=prev.value?'+':''}{n(100*(cur.value-prev.value)/prev.value)}% {t.vs} {date(prev.month+'-01',true)}</strong>:null}
      {inspect&&<button onClick={()=>inspect(cur.month)}>{t.openCalc}<Icon name="arrow"/></button>}
    </div>
    <div className="plot">
      {dual&&bottom<0&&<div className="below" style={{top:y(0)+'%'}}/>}
      {Array.from({length:ticks+1},(_,i)=>bottom+i*step).map(v=>
        <div className={'gridline '+(v===0?'zero':'')} key={v} style={{top:y(v*1e7)+'%'}}><span>{n(v)}</span></div>)}
      <svg viewBox="0 0 800 200" preserveAspectRatio="none" width="100%" height="100%" aria-hidden="true">
        <defs><linearGradient id={id} x2="0%" y2="100%"><stop stopColor="#159986" stopOpacity=".22"/><stop offset="1" stopColor="#159986" stopOpacity=".01"/></linearGradient></defs>
        {!dual&&<path d={line(false)+' L784 200 L16 200 Z'} fill={'url(#'+id+')'}/>}
        <path d={line(false)} stroke="#08786e" strokeWidth="3" vectorEffect="non-scaling-stroke" strokeLinejoin="round" fill="none"/>
        {dual&&<path d={line(true)} stroke="#ae661b" strokeWidth="2.5" strokeDasharray="6 4" vectorEffect="non-scaling-stroke" fill="none"/>}
      </svg>
      {rows.map((r,i)=><button type="button" key={r.month} style={{left:x(i)+'%'}}
        onKeyDown={e=>{
          if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
            e.preventDefault()
            const next=e.key==='ArrowRight'?e.currentTarget.nextElementSibling:e.currentTarget.previousElementSibling
            if(next instanceof HTMLButtonElement)next.focus()
          }
        }} onFocus={()=>pick(i)} onMouseEnter={()=>pick(i)} onClick={()=>pick(i)}
        aria-label={r.month+' '+money(r.value)+(dual?' '+money(r.comparison!):'')} aria-pressed={i===selected}>
        <i style={{top:y(r.value)+'%'}}/>{dual&&<i className={r.comparison!<0?'second negative':'second'} style={{top:y(r.comparison!)+'%'}}/>}
        <span>{date(r.month+'-01',true)}</span>
        {selected===i&&<em className="tip" style={{left:i<3?'0':i>8?'auto':'50%',right:i>8?'0':'auto',transform:i>=3&&i<=8?'translateX(-50%)':'none',top:y(r.value)>50?'calc('+y(r.value)+'% - '+(dual?65:48)+'px)':(Math.max(y(r.value),dual?y(r.comparison!):0)+9)+'%'}}>{date(r.month+'-01',true)} · {money(r.value)}{dual&&<><br/>{t.adjusted} {money(r.comparison!)}</>}</em>}</button>)}
    </div>
  </div>
}
