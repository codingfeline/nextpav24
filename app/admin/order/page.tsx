import prisma from '@/prisma/client'
import { Heading } from '@radix-ui/themes'
import Link from 'next/link'
import LogoutButton from '../LogoutButton'
import OrderMenu, { OrderCategory, OrderGroup } from './OrderMenu'

// Display order and the top-level menu (group) each section belongs to.
const CATEGORIES: { name: string; display: string; group: OrderGroup }[] = [
  { name: 'starters', display: 'Starters', group: 'main' },
  { name: 'soups', display: 'Soups', group: 'main' },
  { name: 'chicken_duck', display: 'Chicken and Duck', group: 'main' },
  { name: 'pork', display: 'Pork', group: 'main' },
  { name: 'pork_ribs', display: 'Pork Ribs', group: 'main' },
  { name: 'beef', display: 'Beef', group: 'main' },
  { name: 'seafood', display: 'Seafood', group: 'main' },
  { name: 'curry', display: 'Curry', group: 'main' },
  { name: 'salad', display: 'Salad', group: 'main' },
  { name: 'vegetables', display: 'Vegetables', group: 'main' },
  { name: 'rice', display: 'Rice', group: 'main' },
  { name: 'noodles', display: 'Noodles', group: 'main' },
  { name: 'lunch_menus', display: 'Lunch Menus', group: 'set' },
  { name: 'choices', display: 'Lunch Starter Choices', group: 'set' },
  { name: 'set_menu', display: 'Set Menus', group: 'set' },
  { name: 'wine', display: 'Wines', group: 'drinks' },
  { name: 'aperitifs', display: 'Aperitifs', group: 'drinks' },
  { name: 'brandy', display: 'Brandy', group: 'drinks' },
  { name: 'ports', display: 'Ports', group: 'drinks' },
  { name: 'liqueurs', display: 'Liqueurs', group: 'drinks' },
  { name: 'spirits', display: 'Spirits', group: 'drinks' },
  { name: 'lager', display: 'Lager', group: 'drinks' },
  { name: 'soft-drinks', display: 'Soft Drinks', group: 'drinks' },
  { name: 'water', display: 'Mineral Water', group: 'drinks' },
]

// What price1/price2/price3 mean for a category.
const priceLabels = (category: string): [string, string, string] => {
  if (category === 'wine') return ['175ml', '250ml', 'Bottle']
  if (category === 'lunch_menus') return ['1-Course', '2-Course', '']
  return ['', '', '']
}

// Shown after the price, as on the public Set Menus page.
const priceUnit = (category: string) => (category === 'set_menu' ? 'per person' : undefined)

const OrderPage = async () => {
  const menus = await prisma.allMenus.findMany({ orderBy: { item_id: 'asc' } })

  const known = new Set(CATEGORIES.map(c => c.name))
  const extra = Array.from(new Set(menus.map(m => m.category)))
    .filter(c => !known.has(c))
    .sort()
    .map(name => ({ name, display: name, group: 'main' as OrderGroup }))

  const categories: OrderCategory[] = [...CATEGORIES, ...extra]
    .map(({ name, display, group }) => {
      const labels = priceLabels(name)
      return {
        name,
        display,
        group,
        items: menus
          .filter(m => m.category === name)
          .map(m => ({
            id: m.id,
            item_id: m.item_id,
            item: m.item,
            description: m.description,
            options: [m.price1, m.price2, m.price3]
              .map((price, i) => ({ key: `p${i + 1}`, label: labels[i], price, unit: priceUnit(name) }))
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
