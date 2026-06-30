import { TopBar } from '@/components/layout/top-bar'
import { getInvoiceDashboard } from '@/app/actions/finance'
import { InvoicesClient } from './invoices-client'

export default async function InvoicesPage() {
  const data = await getInvoiceDashboard()
  return (
    <>
      <TopBar title="Invoices" hideSearch />
      <InvoicesClient initialData={data} />
    </>
  )
}
