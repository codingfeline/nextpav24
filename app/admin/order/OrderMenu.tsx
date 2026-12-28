'use client'

import { Button } from '@radix-ui/themes'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import toast, { Toaster } from 'react-hot-toast'
import { saveOrder } from './actions'
import {
  CartLine,
  EMPTY_DETAILS,
  OrderDetails,
  loadCart,
  loadDetails,
  money,
  saveCart,
  saveDetails,
} from './cart'

export type OrderOption = { key: string; label: string; price: number }
export type OrderItem = {
  id: string
  item_id: number
  item: string
  description: string
  options: OrderOption[]
}
export type OrderCategory = { name: string; display: string; items: OrderItem[] }

// Descriptions use '*' as a chilli marker on the public menu.
const cleanDesc = (d: string) => d.replace(/\*/g, '🌶').replace(/<[^>]+>/g, '')

const OrderMenu = ({ categories }: { categories: OrderCategory[] }) => {
  const [cart, setCart] = useState<CartLine[]>([])
  const [details, setDetails] = useState<OrderDetails>(EMPTY_DETAILS)
  const [loaded, setLoaded] = useState(false)

  // Keep the cart, table number and notes across reloads on this device.
  useEffect(() => {
    setCart(loadCart())
    setDetails(loadDetails())
    setLoaded(true)
  }, [])

  useEffect(() => {
    if (loaded) saveCart(cart)
  }, [cart, loaded])

  useEffect(() => {
    if (loaded) saveDetails(details)
  }, [details, loaded])

  const clearOrder = () => {
    setCart([])
    setDetails(EMPTY_DETAILS)
  }

  // Store the order in the database, then start a fresh one.
  const [saving, setSaving] = useState(false)
  const save = async () => {
    setSaving(true)
    try {
      const result = await saveOrder({ ...details, lines: cart })
      if ('error' in result) {
        toast.error(result.error ?? 'Could not save the order')
        return
      }
      clearOrder()
      toast.success('Order saved')
    } catch {
      toast.error('Could not save the order. Check the connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  const add = (item: OrderItem, option: OrderOption) => {
    const key = `${item.id}:${option.key}`
    setCart(prev => {
      const existing = prev.find(l => l.key === key)
      if (existing) return prev.map(l => (l.key === key ? { ...l, qty: l.qty + 1 } : l))
      return [
        ...prev,
        {
          key,
          item_id: item.item_id,
          name: item.item,
          option: option.label,
          price: option.price,
          qty: 1,
        },
      ]
    })
  }

  const changeQty = (key: string, delta: number) =>
    setCart(prev =>
      prev.map(l => (l.key === key ? { ...l, qty: l.qty + delta } : l)).filter(l => l.qty > 0)
    )

  const qtyInCart = (key: string) => cart.find(l => l.key === key)?.qty ?? 0
  const count = cart.reduce((n, l) => n + l.qty, 0)
  const total = cart.reduce((n, l) => n + l.qty * l.price, 0)

  return (
    <div className="w-full flex flex-col lg:flex-row gap-6 items-start">
      <div className="menusBox flex-1 min-w-0 w-full">
        {categories.map(category => (
          <div key={category.name}>
            <h3>{category.display}</h3>
            <table className="menus table-auto w-full">
              <thead>
                <tr>
                  <th></th>
                  <th>Item</th>
                  <th className="max-md:hidden">Description</th>
                  <th className="price">Add</th>
                </tr>
              </thead>
              <tbody>
                {category.items.map(item => (
                  <tr key={item.id}>
                    <td className="row_number">{item.item_id}</td>
                    <td className="align-top">
                      {item.item}
                      <div className="md:hidden text-sm opacity-80">{cleanDesc(item.description)}</div>
                    </td>
                    <td className="align-top max-md:hidden">{cleanDesc(item.description)}</td>
                    <td className="align-top">
                      {item.options.length === 0 ? (
                        <span className="opacity-60">—</span>
                      ) : (
                        <div className="flex flex-col gap-1 items-end">
                          {item.options.map(option => {
                            const inCart = qtyInCart(`${item.id}:${option.key}`)
                            return (
                              <Button
                                key={option.key}
                                size="1"
                                variant={inCart ? 'solid' : 'soft'}
                                onClick={() => add(item, option)}
                                className="whitespace-nowrap"
                              >
                                + {option.label && `${option.label} `}
                                {money(option.price)}
                                {inCart > 0 && ` (${inCart})`}
                              </Button>
                            )
                          })}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      <aside className="w-full lg:w-80 lg:sticky lg:top-4 rounded-lg bg-cream-50 border border-cream-300 p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-semibold">Cart ({count})</h3>
          {(cart.length > 0 || details.table || details.notes) && (
            <Button size="1" variant="soft" color="gray" onClick={clearOrder}>
              Clear
            </Button>
          )}
        </div>

        {cart.length === 0 ? (
          <p className="opacity-70 text-sm">No items yet. Use the + buttons to add items.</p>
        ) : (
          <ul className="flex flex-col gap-2 max-h-[60vh] overflow-y-auto">
            {cart.map(line => (
              <li key={line.key} className="flex items-start justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <div className="font-medium">
                    #{line.item_id} {line.name}
                  </div>
                  {line.option && <div className="opacity-70">{line.option}</div>}
                  <div className="font-mono opacity-80">
                    {line.qty} × {money(line.price)}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button size="1" variant="soft" onClick={() => changeQty(line.key, -1)} aria-label="Remove one">
                    −
                  </Button>
                  <span className="w-6 text-center">{line.qty}</span>
                  <Button size="1" variant="soft" onClick={() => changeQty(line.key, 1)} aria-label="Add one">
                    +
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-col gap-2 border-t border-cream-300 mt-3 pt-3 text-sm">
          <label className="flex items-center gap-2">
            Table
            <input
              value={details.table}
              onChange={e => setDetails(d => ({ ...d, table: e.target.value }))}
              className="border border-cream-300 rounded px-2 py-1 w-20 bg-white"
            />
          </label>
          <label className="flex flex-col">
            Notes
            <textarea
              value={details.notes}
              onChange={e => setDetails(d => ({ ...d, notes: e.target.value }))}
              rows={2}
              className="border border-cream-300 rounded px-2 py-1 bg-white"
            />
          </label>
        </div>

        <div className="flex justify-between items-center border-t border-cream-300 mt-3 pt-3 font-semibold">
          <span>Total</span>
          <span className="font-mono">{money(total)}</span>
        </div>

        {cart.length > 0 && (
          <div className="flex gap-2 mt-3">
            <Link
              href="/admin/order/print?autoprint=1"
              className="flex-1 text-center rounded-md bg-gold text-white py-2 hover:bg-gold-light"
            >
              Print
            </Link>
            <Link
              href="/admin/order/print"
              className="flex-1 text-center rounded-md border border-gold text-gold py-2 hover:bg-cream-100"
            >
              Print view
            </Link>
          </div>
        )}

        {cart.length > 0 && (
          <button
            onClick={save}
            disabled={saving}
            className="w-full mt-2 rounded-md bg-brown text-white py-2 hover:opacity-90 disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save order'}
          </button>
        )}

        <Link href="/admin/orders" className="block text-center text-sm underline mt-3">
          Saved orders
        </Link>
        <Toaster />
      </aside>
    </div>
  )
}

export default OrderMenu
