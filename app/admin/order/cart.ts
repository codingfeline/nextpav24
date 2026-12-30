export type CartLine = {
  key: string // `${itemId}:${optionKey}`
  item_id: number
  name: string
  option: string
  price: number
  qty: number
}

export const CART_STORAGE_KEY = 'admin_order_cart'

export const money = (n: number) => `£ ${n.toFixed(2)}`

export const loadCart = (): CartLine[] => {
  try {
    const stored = localStorage.getItem(CART_STORAGE_KEY)
    return stored ? JSON.parse(stored) : []
  } catch {
    return []
  }
}

export const saveCart = (cart: CartLine[]) => {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart))
  } catch {}
}

// Table number and notes for the current order, saved alongside the cart.
export type OrderDetails = { table: string; notes: string }

export const DETAILS_STORAGE_KEY = 'admin_order_details'

export const EMPTY_DETAILS: OrderDetails = { table: '', notes: '' }

export const loadDetails = (): OrderDetails => {
  try {
    const stored = localStorage.getItem(DETAILS_STORAGE_KEY)
    return stored ? { ...EMPTY_DETAILS, ...JSON.parse(stored) } : EMPTY_DETAILS
  } catch {
    return EMPTY_DETAILS
  }
}

export const saveDetails = (details: OrderDetails) => {
  try {
    localStorage.setItem(DETAILS_STORAGE_KEY, JSON.stringify(details))
  } catch {}
}

// Orders saved while offline, waiting to be sent to the database.
// clientId lets the server ignore a resend of an order it already has.
export type PendingOrder = OrderDetails & { clientId: string; lines: CartLine[]; createdAt: string }

export const OUTBOX_STORAGE_KEY = 'admin_order_outbox'

export const loadOutbox = (): PendingOrder[] => {
  try {
    const stored = localStorage.getItem(OUTBOX_STORAGE_KEY)
    return stored ? JSON.parse(stored) : []
  } catch {
    return []
  }
}

export const saveOutbox = (outbox: PendingOrder[]) => {
  try {
    localStorage.setItem(OUTBOX_STORAGE_KEY, JSON.stringify(outbox))
  } catch {}
}

export const newClientId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`
