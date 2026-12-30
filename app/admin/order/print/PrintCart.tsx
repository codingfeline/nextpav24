'use client'

import { Button } from '@radix-ui/themes'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import {
  CART_STORAGE_KEY,
  CartLine,
  DETAILS_STORAGE_KEY,
  EMPTY_DETAILS,
  OrderDetails,
  loadCart,
  loadDetails,
  money,
  saveDetails,
} from '../cart'

// Hide the site chrome (from the root layout) and on-screen controls when printing.
const PRINT_CSS = `
@media print {
  nav, footer, button[aria-label="Back to top"], .no-print { display: none !important; }
  body, main, .bg_home { background: #fff !important; }
  .print-sheet { box-shadow: none !important; border: none !important; margin: 0 !important; max-width: none !important; }
  @page { margin: 12mm; }
}
`

// A saved order from the database, for reprinting. It's shown as saved and not editable.
export type SavedPrintOrder = OrderDetails & { number: number | null; lines: CartLine[]; createdAt: string }

const formatTime = (d: Date) => d.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })

const PrintCart = ({ saved }: { saved?: SavedPrintOrder }) => {
  const [cart, setCart] = useState<CartLine[] | null>(saved?.lines ?? null)
  const [details, setDetails] = useState<OrderDetails>(
    saved ? { table: saved.table, notes: saved.notes } : EMPTY_DETAILS
  )
  const [printedAt, setPrintedAt] = useState('')

  useEffect(() => {
    if (saved) {
      setPrintedAt(formatTime(new Date(saved.createdAt)))
      return
    }
    setCart(loadCart())
    setDetails(loadDetails())
    setPrintedAt(formatTime(new Date()))
    // Pick up changes made to the order in another tab.
    const onStorage = (e: StorageEvent) => {
      if (e.key === CART_STORAGE_KEY) setCart(loadCart())
      if (e.key === DETAILS_STORAGE_KEY) setDetails(loadDetails())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [saved])

  // Save edits made here, so they're still there back in the Cart.
  const updateDetails = (patch: Partial<OrderDetails>) =>
    setDetails(d => {
      const next = { ...d, ...patch }
      saveDetails(next)
      return next
    })

  const { table, notes } = details

  // Opened from the Cart's Print button: print once the cart has rendered.
  useEffect(() => {
    if (!cart || cart.length === 0) return
    const url = new URL(window.location.href)
    if (url.searchParams.get('autoprint') !== '1') return
    // Drop the flag so a reload doesn't print again.
    url.searchParams.delete('autoprint')
    window.history.replaceState(null, '', url)
    const t = setTimeout(() => window.print(), 0)
    return () => clearTimeout(t)
  }, [cart])

  if (cart === null) return null

  const count = cart.reduce((n, l) => n + l.qty, 0)
  const total = cart.reduce((n, l) => n + l.qty * l.price, 0)

  return (
    <div className="w-full my-8">
      <style dangerouslySetInnerHTML={{ __html: PRINT_CSS }} />

      <div className="no-print flex flex-wrap items-end justify-between gap-3 mb-4 max-w-xl mx-auto">
        <Link href={saved ? '/admin/orders' : '/admin/order'} className="underline">
          {saved ? '← Back to saved orders' : '← Back to order'}
        </Link>
        <div className="flex flex-wrap items-end gap-2">
          {!saved && (
            <label className="text-sm flex flex-col">
              Table
              <input
                value={table}
                onChange={e => updateDetails({ table: e.target.value })}
                className="border border-cream-300 rounded px-2 py-1 w-20 bg-white"
              />
            </label>
          )}
          <Button onClick={() => window.print()} disabled={cart.length === 0}>
            Print
          </Button>
        </div>
        {saved ? (
          <p className="text-sm opacity-70 w-full">Saved order. Use Load on the Saved Orders page to change it.</p>
        ) : (
          <label className="text-sm flex flex-col w-full">
            Notes
            <textarea
              value={notes}
              onChange={e => updateDetails({ notes: e.target.value })}
              rows={2}
              className="border border-cream-300 rounded px-2 py-1 bg-white"
            />
          </label>
        )}
      </div>

      <div className="print-sheet max-w-xl mx-auto bg-white text-black border border-cream-300 rounded-lg shadow-sm p-6">
        <div className="text-center mb-4">
          <h1 className="text-2xl font-bold">Bangkok Pavilion</h1>
          <div className="text-sm">{saved?.number ? `Order #${saved.number}` : 'Order'}</div>
        </div>

        <div className="flex justify-between text-sm border-b border-black pb-2 mb-3">
          <span>{table ? `Table: ${table}` : ''}</span>
          <span>{printedAt}</span>
        </div>

        {cart.length === 0 ? (
          <p className="text-center py-6">The cart is empty.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-black text-left">
                <th className="py-1 pr-2 w-10">Qty</th>
                <th className="py-1 pr-2">Item</th>
                <th className="py-1 pr-2 text-right whitespace-nowrap">Each</th>
                <th className="py-1 text-right whitespace-nowrap">Total</th>
              </tr>
            </thead>
            <tbody>
              {cart.map(line => (
                <tr key={line.key} className="border-b border-gray-300 align-top">
                  <td className="py-1 pr-2 font-semibold">{line.qty}</td>
                  <td className="py-1 pr-2">
                    #{line.item_id} {line.name}
                    {line.option && <span className="text-gray-600"> ({line.option})</span>}
                  </td>
                  <td className="py-1 pr-2 text-right font-mono whitespace-nowrap">{money(line.price)}</td>
                  <td className="py-1 text-right font-mono whitespace-nowrap">
                    {money(line.qty * line.price)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-bold">
                <td className="pt-2" colSpan={2}>
                  {count} item{count === 1 ? '' : 's'}
                </td>
                <td className="pt-2 text-right">Total</td>
                <td className="pt-2 text-right font-mono whitespace-nowrap">{money(total)}</td>
              </tr>
            </tfoot>
          </table>
        )}

        {notes && (
          <div className="mt-4 text-sm whitespace-pre-wrap">
            <span className="font-semibold">Notes: </span>
            {notes}
          </div>
        )}
      </div>
    </div>
  )
}

export default PrintCart
