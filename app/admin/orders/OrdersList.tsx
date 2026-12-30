'use client'

import { Button } from '@radix-ui/themes'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import toast, { Toaster } from 'react-hot-toast'
import { deleteOrder } from '../order/actions'
import { CartLine, loadCart, money, saveCart, saveDetails } from '../order/cart'

export type SavedOrder = {
  id: string
  number: number | null
  table: string
  notes: string
  lines: CartLine[]
  total: number
  createdAt: string // ISO
}

const formatTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })

const OrdersList = ({ orders }: { orders: SavedOrder[] }) => {
  const router = useRouter()
  const [open, setOpen] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  // Copy a saved order back into this device's cart to edit or resend it.
  const load = (order: SavedOrder) => {
    if (loadCart().length > 0 && !confirm('Replace the cart currently in progress with this order?')) return
    saveCart(order.lines)
    saveDetails({ table: order.table, notes: order.notes })
    router.push('/admin/order')
  }

  const remove = async (order: SavedOrder) => {
    if (!confirm(`Delete order${order.number ? ` #${order.number}` : ''}${order.table ? ` for table ${order.table}` : ''} from ${formatTime(order.createdAt)}?`))
      return
    setBusy(order.id)
    const result = await deleteOrder(order.id)
    setBusy(null)
    if ('error' in result) toast.error(result.error ?? 'Could not delete the order')
    else {
      toast.success('Order deleted')
      router.refresh()
    }
  }

  if (orders.length === 0) {
    return (
      <p className="opacity-70">
        No saved orders yet. Use <span className="font-semibold">Save order</span> in the cart on{' '}
        <Link href="/admin/order" className="underline">
          Take an order
        </Link>
        .
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <Toaster />
      {orders.map(order => {
        const count = order.lines.reduce((n, l) => n + l.qty, 0)
        const isOpen = open === order.id
        return (
          <div key={order.id} className="rounded-lg bg-cream-50 border border-cream-300 p-3 shadow-sm">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <button
                onClick={() => setOpen(isOpen ? null : order.id)}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 text-left flex-1 min-w-0"
                aria-expanded={isOpen}
              >
                {order.number && <span className="font-mono font-bold whitespace-nowrap">#{order.number}</span>}
                <span className="text-sm opacity-80 whitespace-nowrap">{formatTime(order.createdAt)}</span>
                <span className="font-semibold whitespace-nowrap">
                  {order.table ? `Table ${order.table}` : 'No table'}
                </span>
                <span className="text-sm whitespace-nowrap">
                  {count} item{count === 1 ? '' : 's'}
                </span>
                <span className="font-mono whitespace-nowrap">{money(order.total)}</span>
                <span className="text-sm opacity-60">{isOpen ? '▲' : '▼'}</span>
              </button>
              <div className="flex gap-2">
                <Link
                  href={`/admin/order/print?order=${order.id}&autoprint=1`}
                  className="rounded-md bg-gold text-white px-3 py-1 text-sm hover:bg-gold-light"
                >
                  Reprint
                </Link>
                <Button size="1" variant="soft" onClick={() => load(order)}>
                  Load
                </Button>
                <Button
                  size="1"
                  variant="soft"
                  color="red"
                  disabled={busy === order.id}
                  onClick={() => remove(order)}
                >
                  Delete
                </Button>
              </div>
            </div>

            {isOpen && (
              <div className="mt-3 border-t border-cream-300 pt-2 text-sm">
                <ul className="flex flex-col gap-1">
                  {order.lines.map(line => (
                    <li key={line.key} className="flex justify-between gap-2">
                      <span>
                        {line.qty} × #{line.item_id} {line.name}
                        {line.option && <span className="opacity-70"> ({line.option})</span>}
                      </span>
                      <span className="font-mono whitespace-nowrap">{money(line.qty * line.price)}</span>
                    </li>
                  ))}
                </ul>
                {order.notes && (
                  <p className="mt-2 whitespace-pre-wrap">
                    <span className="font-semibold">Notes: </span>
                    {order.notes}
                  </p>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

export default OrdersList
