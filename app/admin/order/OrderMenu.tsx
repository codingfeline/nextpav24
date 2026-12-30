'use client'

import { Button } from '@radix-ui/themes'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import toast, { Toaster } from 'react-hot-toast'
import { saveOrder } from './actions'
import {
  CartLine,
  EMPTY_DETAILS,
  OUTBOX_STORAGE_KEY,
  OrderDetails,
  PendingOrder,
  loadCart,
  loadDetails,
  loadOutbox,
  money,
  newClientId,
  saveCart,
  saveDetails,
  saveOutbox,
} from './cart'

const withTimeout = <T,>(promise: Promise<T>, ms: number) =>
  new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms)
    promise.then(
      v => (clearTimeout(t), resolve(v)),
      e => (clearTimeout(t), reject(e))
    )
  })

// unit is shown after the price, e.g. set menus are priced 'per person'.
export type OrderOption = { key: string; label: string; price: number; unit?: string }
export type OrderItem = {
  id: string
  item_id: number
  item: string
  description: string
  options: OrderOption[]
}
// The top-level menus staff switch between; each section belongs to one.
export const ORDER_GROUPS = [
  { key: 'main', label: 'Main Menu' },
  { key: 'set', label: 'Set Menus' },
  { key: 'drinks', label: 'Drinks' },
] as const
export type OrderGroup = (typeof ORDER_GROUPS)[number]['key']

export type OrderCategory = { name: string; display: string; group: OrderGroup; items: OrderItem[] }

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

  // Orders are first queued on this device, then sent to the database. Offline
  // they wait in the queue and go up when the connection comes back.
  const [pending, setPending] = useState(0)
  const [syncing, setSyncing] = useState(false)
  const [online, setOnline] = useState(true)
  const syncingRef = useRef(false)
  // Number given to the most recently uploaded order, for the "saved" message.
  const lastNumberRef = useRef<number | null>(null)

  const syncOutbox = useCallback(async (): Promise<'done' | 'offline' | string> => {
    if (syncingRef.current) return 'done'
    syncingRef.current = true
    setSyncing(true)
    try {
      for (const order of loadOutbox()) {
        let result: Awaited<ReturnType<typeof saveOrder>>
        try {
          result = await withTimeout(saveOrder(order), 10000)
        } catch {
          return 'offline'
        }
        if ('error' in result) return result.error ?? 'Could not save the order'
        if (result.number) lastNumberRef.current = result.number
        saveOutbox(loadOutbox().filter(o => o.clientId !== order.clientId))
        setPending(loadOutbox().length)
      }
      return 'done'
    } finally {
      syncingRef.current = false
      setSyncing(false)
      setPending(loadOutbox().length)
    }
  }, [])

  useEffect(() => {
    setOnline(navigator.onLine)
    setPending(loadOutbox().length)
    const onOnline = async () => {
      setOnline(true)
      if (loadOutbox().length === 0) return
      const n = loadOutbox().length
      const result = await syncOutbox()
      if (result === 'done') toast.success(`Back online: ${n} queued order${n === 1 ? '' : 's'} saved`)
      else if (result !== 'offline') toast.error(result)
    }
    const onOffline = () => setOnline(false)
    const onStorage = (e: StorageEvent) => {
      if (e.key === OUTBOX_STORAGE_KEY) setPending(loadOutbox().length)
    }
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    window.addEventListener('storage', onStorage)
    if (navigator.onLine && loadOutbox().length > 0) onOnline()
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('storage', onStorage)
    }
  }, [syncOutbox])

  const [saving, setSaving] = useState(false)
  const save = async () => {
    setSaving(true)
    const order: PendingOrder = {
      clientId: newClientId(),
      ...details,
      lines: cart,
      createdAt: new Date().toISOString(),
    }
    saveOutbox([...loadOutbox(), order])
    setPending(loadOutbox().length)
    clearOrder()
    const result = await syncOutbox()
    setSaving(false)
    if (result === 'done')
      toast.success(lastNumberRef.current ? `Order #${lastNumberRef.current} saved` : 'Order saved')
    else if (result === 'offline')
      toast('Saved on this device. It will upload when the connection is back.', { icon: '📶' })
    else toast.error(`${result}. The order is kept on this device.`)
  }

  const retrySync = async () => {
    const result = await syncOutbox()
    if (result === 'done') toast.success('Queued orders saved')
    else if (result === 'offline') toast.error('Still offline')
    else toast.error(result)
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
          option: option.label || option.unit || '',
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

  // Only one top-level menu (Main Menu, Set Menus or Drinks) is shown at a time.
  const [group, setGroup] = useState<OrderGroup>('main')
  const shown = useMemo(() => categories.filter(c => c.group === group), [categories, group])
  const changeGroup = (next: OrderGroup) => {
    setGroup(next)
    window.scrollTo({ top: 0 })
  }

  const qtyInCart = (key: string) => cart.find(l => l.key === key)?.qty ?? 0
  const count = cart.reduce((n, l) => n + l.qty, 0)
  const total = cart.reduce((n, l) => n + l.qty * l.price, 0)

  return (
    <>
      <SectionBar
        categories={shown}
        group={group}
        onGroupChange={changeGroup}
        count={count}
      />
      <div className="w-full flex flex-col lg:flex-row gap-6 items-start">
        <div className="menusBox flex-1 min-w-0 w-full">
          {shown.map(category => (
            <div key={category.name} id={sectionId(category.name)}
            className="scroll-mt-[calc(var(--order-bar-h,4rem)_+_0.5rem)]">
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
                                  {option.unit && ` ${option.unit}`}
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
  
        <aside
          id="cart"
          className="scroll-mt-[calc(var(--order-bar-h,4rem)_+_0.5rem)] w-full lg:w-80 lg:sticky lg:top-[calc(var(--order-bar-h,4rem)_+_0.5rem)] lg:max-h-[calc(100vh_-_var(--order-bar-h,4rem)_-_1rem)] lg:overflow-y-auto rounded-lg bg-cream-50 border border-cream-300 p-4 shadow-sm"
        >
          {(!online || pending > 0) && (
            <div className="mb-3 rounded-md bg-amber-100 border border-amber-300 p-2 text-sm">
              {!online && <div className="font-semibold">Offline: orders are kept on this device.</div>}
              {pending > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <span>
                    {pending} order{pending === 1 ? '' : 's'} waiting to upload
                  </span>
                  {online && (
                    <Button size="1" variant="soft" onClick={retrySync} disabled={syncing}>
                      {syncing ? 'Uploading…' : 'Upload now'}
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}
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
    </>
  )
}

const sectionId = (name: string) => `section-${name}`

// Sticky bar: the top-level menus, and below them the sections of the chosen one.
// Tapping a section jumps to it; the section in view is highlighted.
// (globals.css makes every <button> full width; the bar overrides that so they wrap.)
const SectionBar = ({
  categories,
  group,
  onGroupChange,
  count,
}: {
  categories: OrderCategory[]
  group: OrderGroup
  onGroupChange: (group: OrderGroup) => void
  count: number
}) => {
  const barRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(categories[0]?.name)

  useEffect(() => {
    const onScroll = () => {
      const offset = (barRef.current?.offsetHeight ?? 0) + 16
      let current = categories[0]?.name
      for (const c of categories) {
        const el = document.getElementById(sectionId(c.name))
        if (el && el.getBoundingClientRect().top <= offset) current = c.name
      }
      setActive(current)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [categories])

  // The bar wraps onto more rows on narrow screens, so share its height with the
  // page: sections stop just below it when jumped to, and the cart sticks under it.
  useEffect(() => {
    const bar = barRef.current
    if (!bar) return
    const update = () => document.documentElement.style.setProperty('--order-bar-h', `${bar.offsetHeight}px`)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(bar)
    return () => {
      observer.disconnect()
      document.documentElement.style.removeProperty('--order-bar-h')
    }
  }, [])

  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div
      ref={barRef}
      className="[&_button]:w-auto [&_button]:mt-0 [&_button]:shadow-none sticky top-0 z-40 px-2 py-2 mb-4 rounded-b-lg bg-cream-100/95 backdrop-blur border-b border-cream-300 shadow-sm"
    >
      <div className="flex flex-wrap gap-2 mb-2">
        {ORDER_GROUPS.map(g => (
          <button
            key={g.key}
            onClick={() => onGroupChange(g.key)}
            aria-pressed={group === g.key}
            className={`whitespace-nowrap rounded-md px-4 py-2 font-semibold border transition-colors ${
              group === g.key ? 'bg-brown text-white border-brown' : 'bg-white border-cream-300 hover:bg-cream-200'
            }`}
          >
            {g.label}
          </button>
        ))}
        {/* The cart sits below the menu on small screens */}
        <button
          onClick={() => jump('cart')}
          className="lg:hidden ml-auto whitespace-nowrap rounded-md px-3 py-2 font-semibold bg-gold text-white"
        >
          Cart ({count})
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {categories.map(c => (
          <button
            key={c.name}
            data-section={c.name}
            onClick={() => jump(sectionId(c.name))}
            className={`whitespace-nowrap rounded-full px-2.5 py-1 text-sm font-medium border transition-colors ${
              active === c.name ? 'bg-gold text-white border-gold' : 'bg-white border-cream-300 hover:bg-cream-200'
            }`}
          >
            {c.display}
          </button>
        ))}
      </div>
    </div>
  )
}

export default OrderMenu
