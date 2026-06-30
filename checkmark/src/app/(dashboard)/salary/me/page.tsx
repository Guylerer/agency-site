import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase-server'
import { getSalaryPageData } from '@/app/actions/salary'
import { SalaryClient } from '../salary-client'

export default async function MyHoursPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const data = await getSalaryPageData()

  return <SalaryClient data={data} forcePersonal={true} />
}
