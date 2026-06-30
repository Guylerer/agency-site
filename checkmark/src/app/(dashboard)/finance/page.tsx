import { TopBar } from '@/components/layout/top-bar'
import { getFinanceDashboard } from '@/app/actions/finance'
import { FinanceClient } from './finance-client'

export default async function FinancePage() {
  const data = await getFinanceDashboard('12m')

  return (
    <>
      <TopBar title="Finance" hideSearch />
      <FinanceClient initialData={data} />
    </>
  )
}
