import prisma from '@/prisma/client'
import { AllMenus } from '@prisma/client'
import { Heading } from '@radix-ui/themes'
import Link from 'next/link'
import AdminMenuEditor from './AdminMenuEditor'
import LogoutButton from './LogoutButton'

const groupByCategory = (menus: AllMenus[]) => {
  const sorted = [...menus].sort(
    (a, b) => a.category.localeCompare(b.category) || a.item_id - b.item_id
  )
  return sorted.reduce<Record<string, AllMenus[]>>((groups, menu) => {
    ;(groups[menu.category] ??= []).push(menu)
    return groups
  }, {})
}

const AdminPage = async () => {
  const menus = await prisma.allMenus.findMany()
  const grouped = groupByCategory(menus)

  return (
    <div className="w-full mt-8">
      <div className="flex items-center justify-between mb-4">
        <Heading>Menu Admin</Heading>
        <div className="flex items-center gap-3">
          <Link href="/admin/order" className="underline">
            Take an order
          </Link>
          <Link href="/admin/orders" className="underline">
            Saved orders
          </Link>
          <LogoutButton />
        </div>
      </div>
      <AdminMenuEditor grouped={grouped} />
    </div>
  )
}

export const dynamic = 'force-dynamic'

export default AdminPage
