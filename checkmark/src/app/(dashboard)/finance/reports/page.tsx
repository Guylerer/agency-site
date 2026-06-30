import { TopBar } from '@/components/layout/top-bar'
import { getReportsDashboard } from '@/app/actions/finance'
import { ReportsClient } from './reports-client'

export default async function ReportsPage() {
  const data = await getReportsDashboard('12m')
  return (
    <>
      <TopBar title="Reports" hideSearch />
      <ReportsClient initialData={data} />
    </>
  )
}
