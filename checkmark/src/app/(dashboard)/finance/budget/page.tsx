import { TopBar } from '@/components/layout/top-bar'
import { getBudgetDashboard } from '@/app/actions/finance'
import { BudgetClient } from './budget-client'

export default async function BudgetPage() {
  const data = await getBudgetDashboard()
  return (
    <>
      <TopBar title="Budget" hideSearch />
      <BudgetClient initialData={data} />
    </>
  )
}
