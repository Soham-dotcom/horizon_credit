import {cookies} from 'next/headers'
import {redirect} from 'next/navigation'
import {getLocale} from 'next-intl/server'
import {resolveLocale} from '@/lib/i18n/config'
import {readSessionToken,SESSION_COOKIE} from '@/lib/server/session'
import LiveReview from '@/components/review/LiveReview'

export default async function ReviewPage(){
  const viewer=readSessionToken((await cookies()).get(SESSION_COOKIE)?.value)
  if(viewer?.role!=='lender')redirect('/')
  return <LiveReview initialLanguage={resolveLocale(await getLocale())}/>
}
