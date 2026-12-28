import prisma from '@/prisma/client'
import { Heading } from '@radix-ui/themes'
import Link from 'next/link'
import LogoutButton from '../LogoutButton'
import OrderMenu, { OrderCategory } from './OrderMenu'

// Display order and names, matching the public menu pages.
const CATEGORIES: { name: string; display: string }[] = [
  { name: 'starters', display: 'Starters' },
  { name: 'soups', display: 'Soups' },
  { name: 'chicken_duck', display: 'Chicken and Duck' },
  { name: 'pork', display: 'Pork' },
  { name: 'pork_ribs', display: 'Pork Ribs' },
  { name: 'beef', display: 'Beef' },
  { name: 'seafood', display: 'Seafood' },
  { name: 'curry', display: 'Curry' },
  { name: 'salad', display: 'Salad' },
  { name: 'vegetables', display: 'Vegetables' },
  { name: 'rice', display: 'Rice' },
  { name: 'noodles', display: 'Noodles' },
  { name: 'lunch_menus', display: 'Lunch Menus' },
  { name: 'choices', display: 'Lunch Starter Choices' },
  { name: 'set_menu', display: 'Set Menus' },
  { name: 'wine', display: 'Wines' },
  { name: 'aperitifs', display: 'Aperitifs' },
  { name: 'brandy', display: 'Brandy' },
  { name: 'ports', display: 'Ports' },
  { name: 'liqueurs', display: 'Liqueurs' },
  { name: 'spirits', display: 'Spirits' },
  { name: 'lager', display: 'Lager' },
  { name: 'soft-drinks', display: 'Soft Drinks' },
  { name: 'water', display: 'Mineral Water' },
]

// What price1/price2/price3 mean for a category.
const priceLabels = (category: string): [string, string, string] => {
  if (category === 'wine') return ['175ml', '250ml', 'Bottle']
  if (category === 'lunch_menus') return ['1-Course', '2-Course', '']
  return ['', '', '']
}

const OrderPage = async () => {
  const menus = await prisma.allMenus.findMany({ orderBy: { item_id: 'asc' } })

  const known = new Set(CATEGORIES.map(c => c.name))
  const extra = Array.from(new Set(menus.map(m => m.category)))
    .filter(c => !known.has(c))
    .sort()
    .map(name => ({ name, display: name }))

  const categories: OrderCategory[] = [...CATEGORIES, ...extra]
    .map(({ name, display }) => {
      const labels = priceLabels(name)
      return {
        name,
        display,
        items: menus
          .filter(m => m.category === name)
          .map(m => ({
            id: m.id,
            item_id: m.item_id,
            item: m.item,
            description: m.description,
            options: [m.price1, m.price2, m.price3]
              .map((price, i) => ({ key: `p${i + 1}`, label: labels[i], price }))
              .filter(o => o.price > 0),
          })),
      }
    })
    .filter(c => c.items.length > 0)

  return (
    <div className="w-full mt-8">
      <div className="flex items-center justify-between mb-4 gap-2">
        <Heading>Take an Order</Heading>
        <div className="flex items-center gap-3">
          <Link href="/admin/orders" className="underline">
            Saved orders
          </Link>
          <Link href="/admin" className="underline">
            Menu admin
          </Link>
          <LogoutButton />
        </div>
      </div>
      <OrderMenu categories={categories} />
    </div>
  )
}

export const dynamic = 'force-dynamic'

export default OrderPage
