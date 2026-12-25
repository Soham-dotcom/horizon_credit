'use client'
import {useCallback,useEffect,useRef,useState} from 'react'
import {GetApplicationResponseSchema,GetCaseResponseSchema,
  type CreateInformationRequestBody,type RecordDecisionRequest,type InformationRequest} from '@/lib/contracts'
import {newId,sendJson} from '@/lib/client/api'
import Link from 'next/link'
import {useRouter} from 'next/navigation'
import {Alerts,AskHorizon,LogOut,persistLocalePreference} from '@/components/shared'
import Review from './Review'
import {categories,externalQuestions,type Draft,type Locale,type ReviewSession} from './model'
import {reviewText} from './ui'
import {disclosure,projectReview} from './projection'

async function readViews(){
  const [application,record]=await Promise.all(['/api/application','/api/case'].map(async url=>{
    const response=await fetch(url,{cache:'no-store'})
    return response.json()
  }))
  if(application?.error?.code==='FORBIDDEN')return null
  const a=GetApplicationResponseSchema.parse(application).data
  const c=GetCaseResponseSchema.parse(record).data
  const data=projectReview(a,c)
  return {a,data,revision:JSON.stringify([a.applicationId,a.applicationRevision,a.scopeRevision,c.snapshotVersion])}
}
type Views=Awaited<ReturnType<typeof readViews>>
const statusMap={submitted:'submitted',under_review:'reviewing',information_requested:'requested',
  owner_responded:'responded',approved:'approved',conditional:'conditional',declined:'declined'} as const

function topicKey(r:InformationRequest){
  return r.category?categories.find(k=>disclosure[k]===r.category):
    externalQuestions.find(k=>Object.values(reviewText).some(t=>t[k]===r.externalTopic))
}

export default function LiveReview({initialLanguage,isLender,preview,previewRevision}:{
  initialLanguage:Locale;isLender:boolean;preview?:ReviewSession['data'];previewRevision:string
}){
  const [language,setLanguage]=useState(initialLanguage)
  const router=useRouter()
  function changeLanguage(next:Locale){
    if(next===language)return
    persistLocalePreference(next)
    setLanguage(next)
    router.refresh()
  }
  const t=reviewText[language]
  const [views,setViews]=useState<Views>()
  const [error,setError]=useState(false)
  const [saving,setSaving]=useState(false)
  const writing=useRef(false)
  const sequence=useRef(0)
  const refresh=useCallback(async()=>{
    const id=++sequence.current
    try{
      const next=await readViews()
      if(id===sequence.current){
        setViews(next)
        setError(false)
      }
    }catch{
      if(id===sequence.current){setViews(undefined);setError(true)}
    }
  },[])
  const showingPreview=!isLender||views===null
  useEffect(()=>{
    if(!isLender)return
    function reload(){if(!writing.current&&!document.hidden)void refresh()}
    reload()
    const timer=setInterval(reload,15000)
    window.addEventListener('focus',reload)
    document.addEventListener('visibilitychange',reload)
    return ()=>{
      clearInterval(timer)
      window.removeEventListener('focus',reload)
      document.removeEventListener('visibilitychange',reload)
    }
  },[refresh,isLender])
  useEffect(()=>{
    if(!showingPreview)return
    function updatePreview(){if(!document.hidden)router.refresh()}
    if(!preview)updatePreview()
    const timer=setInterval(updatePreview,15000)
    window.addEventListener('focus',updatePreview)
    return ()=>{
      clearInterval(timer)
      window.removeEventListener('focus',updatePreview)
    }
  },[router,showingPreview,preview])
  if(preview&&showingPreview)return <Review key="preview" session={{
    status:'preview',revision:previewRevision,data:preview,language,onLanguage:changeLanguage,
    refresh:isLender?()=>{router.refresh();void refresh()}:undefined
  }} alerts={isLender?<LogOut/>:undefined}/>
  if(!views||views.a.status==='draft')return <div className="hz" lang={language}>
    <main className="wrap"><section className="panel">
      <h1>{error?t.failed:views===undefined?t.working:t.pending}</h1>
      <button onClick={()=>void refresh()}>{t.refreshView}</button> · <Link href="/">{t.workspace}</Link> · <LogOut/>
    </section></main></div>
  const {a,data,revision}=views
  const base={applicationId:a.applicationId,expectedApplicationRevision:a.applicationRevision}
  async function write(url:string,body:unknown){
    if(writing.current)throw new Error('Save in progress')
    writing.current=true
    sequence.current++
    setSaving(true)
    try{await sendJson('POST',url,body)}
    finally{
      await refresh()
      writing.current=false
      setSaving(false)
    }
  }
  async function submit(d:Draft,expected:string){
    if(expected!==revision)throw new Error('Outdated review')
    const meta={...base,expectedScopeRevision:a.scopeRevision,idempotencyKey:newId()}
    if(d.kind==='request'){
      const category=categories.find(k=>k===d.choice)
      const topic=externalQuestions.find(k=>k===d.choice)
      let body:CreateInformationRequestBody
      if(category)body={...meta,kind:'disclosure_category',category:disclosure[category],reason:d.reason}
      else if(topic)body={...meta,kind:'external_evidence',externalTopic:t[topic],reason:d.reason}
      else throw new Error('Unknown topic')
      return write('/api/requests',body)
    }
    const outcome=d.choice==='approve'?'approved':d.choice==='decline'?'declined':d.choice
    if(outcome!=='approved'&&outcome!=='declined'&&outcome!=='conditional')throw new Error('Unknown outcome')
    const body:RecordDecisionRequest={...meta,outcome,ownerVisibleReason:d.reason,
      nextActionForOwner:d.nextAction??'',conditions:outcome==='conditional'?[d.conditions.trim()]:[],
      supportingEvidence:[],refusalRationale:d.refusalRationale?.trim()||undefined}
    return write('/api/decision',body)
  }
  const requests=[...a.pendingRequests,...a.resolvedRequests]
  const session:ReviewSession={
    data,revision,language,onLanguage:changeLanguage,status:statusMap[views.a.status],live:true,submit,
    pending:a.pendingRequests.flatMap(r=>topicKey(r)??[]),
    refused:a.resolvedRequests.filter(r=>r.status==='declined').flatMap(r=>topicKey(r)??[]),
    history:requests.map(r=>{
      const key=topicKey(r)
      return {topic:key?t[key]:r.externalTopic??t.request,reason:r.reason,status:r.status,note:r.responseNote}
    }),
    decision:a.decision??undefined,
    refresh:()=>{if(!writing.current)void refresh()},
    start:a.status==='submitted'||a.status==='owner_responded'?
      ()=>{void write('/api/application/review',base).catch(()=>setError(true))}:undefined
  }
  return <>
    {error&&<p role="alert">{t.failed}</p>}
    <div inert={saving} aria-busy={saving}><Review session={session} alerts={<>
      <Alerts key={a.applicationId} role="lender" application={a}/><LogOut/></>}/></div>
    {/* Discard the conversation immediately when the application or disclosure scope changes. */}
    <AskHorizon key={a.applicationId+':'+a.scopeRevision} caseId={a.caseId} scopeRevision={a.scopeRevision}
      onScopeChanged={session.refresh}/>
  </>
}
