import prisma from '@/prisma/client'
import { Heading } from '@radix-ui/themes'
import Link from 'next/link'
import LogoutButton from '../LogoutButton'
import OrdersList from './OrdersList'

export const metadata = { title: 'Orders' }

const OrdersPage = async () => {
  const orders = await prisma.order.findMany({ orderBy: { createdAt: 'desc' }, take: 200 })

  return (
    <div className="w-full mt-8">
      <div className="flex items-center justify-between mb-4 gap-2">
        <Heading>Saved Orders</Heading>
        <div className="flex items-center gap-3">
          <Link href="/admin/order" className="underline">
            Take an order
          </Link>
          <Link href="/admin" className="underline">
            Menu admin
          </Link>
          <LogoutButton />
        </div>
      </div>
      <OrdersList
        orders={orders.map(o => ({
          id: o.id,
          number: o.number,
          table: o.table,
          notes: o.notes,
          lines: o.lines,
          total: o.total,
          createdAt: o.createdAt.toISOString(),
        }))}
      />
    </div>
  )
}

export const dynamic = 'force-dynamic'

export default OrdersPage
