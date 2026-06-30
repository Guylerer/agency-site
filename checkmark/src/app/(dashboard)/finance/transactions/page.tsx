import { TopBar } from '@/components/layout/top-bar'
import { getTransactionsDashboard } from '@/app/actions/finance'
import { TransactionsClient } from './transactions-client'

export default async function TransactionsPage() {
  const data = await getTransactionsDashboard()
  return (
    <>
      <TopBar title="Transactions" hideSearch />
      <TransactionsClient initialData={data} />
    </>
  )
}
