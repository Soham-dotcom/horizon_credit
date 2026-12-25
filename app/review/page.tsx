import {cookies} from 'next/headers'
import {getLocale} from 'next-intl/server'
import {resolveLocale} from '@/lib/i18n/config'
import {readSessionToken,SESSION_COOKIE} from '@/lib/server/session'
import LiveReview from '@/components/review/LiveReview'
import {reviewData} from '@/components/review/projection'
import {projectDemoSummaries} from '@/lib/access'
import {loadCase} from '@/lib/case/load'
import {CHALLENGE_LOAN_PRINCIPAL_PAISE} from '@/lib/contracts'
import {readApplication} from '@/lib/server/application-store'

export default async function ReviewPage(){
  const viewer=readSessionToken((await cookies()).get(SESSION_COOKIE)?.value)
  const {snapshot}=await loadCase()
  const app=await readApplication()
  const isLender=viewer?.role==='lender'
  const preview=isLender&&app.status!=='draft'?undefined:reviewData({
    principalPaise:CHALLENGE_LOAN_PRINCIPAL_PAISE,annualRateBps:1200,termMonths:60
  },projectDemoSummaries(snapshot,app))
  return <LiveReview isLender={isLender} initialLanguage={resolveLocale(await getLocale())}
    preview={preview} previewRevision={String(app.scopeRevision)}/>
}
