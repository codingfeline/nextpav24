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
