import prisma from '@/prisma/client'
import { notFound } from 'next/navigation'
import PrintCart from './PrintCart'

export const metadata = { title: 'Order | Print' }

// Without ?order= this prints the cart in progress (from the browser);
// with ?order=<id> it reprints a saved order from the database.
const PrintPage = async ({ searchParams }: { searchParams: Promise<{ order?: string }> }) => {
  const { order: id } = await searchParams
  if (!id) return <PrintCart />

  if (!/^[0-9a-f]{24}$/.test(id)) notFound()
  const order = await prisma.order.findUnique({ where: { id } })
  if (!order) notFound()

  return (
    <PrintCart
      saved={{
        number: order.number,
        table: order.table,
        notes: order.notes,
        lines: order.lines,
        createdAt: order.createdAt.toISOString(),
      }}
    />
  )
}

export const dynamic = 'force-dynamic'

export default PrintPage
