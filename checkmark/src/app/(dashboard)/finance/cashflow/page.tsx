import { TopBar } from '@/components/layout/top-bar'
import { getCashFlowDashboard } from '@/app/actions/finance'
import { CashFlowClient } from './cashflow-client'

export default async function CashFlowPage() {
  const data = await getCashFlowDashboard()
  return (
    <>
      <TopBar title="Cash Flow" hideSearch />
      <CashFlowClient initialData={data} />
    </>
  )
}
