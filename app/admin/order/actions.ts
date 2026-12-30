'use server'

import { isAdminAuthed } from '@/lib/adminAuth'
import prisma from '@/prisma/client'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'

const OrderSchema = z.object({
  table: z.string().trim().max(20),
  notes: z.string().trim().max(1000),
  lines: z
    .array(
      z.object({
        key: z.string().max(100),
        item_id: z.number().int(),
        name: z.string().max(200),
        option: z.string().max(50),
        price: z.number().min(0),
        qty: z.number().int().min(1).max(999),
      })
    )
    .min(1, 'The cart is empty')
    .max(200),
  // Sent with orders queued offline (see PendingOrder in cart.ts).
  clientId: z.string().max(64).optional(),
  createdAt: z.string().datetime().optional(),
})

const FIRST_ORDER_NUMBER = 1001

// Next order number, from an atomic counter so two tills never get the same one.
async function nextOrderNumber(): Promise<number> {
  for (let attempt = 0; ; attempt++) {
    try {
      const counter = await prisma.counter.upsert({
        where: { id: 'order' },
        create: { id: 'order', seq: FIRST_ORDER_NUMBER },
        update: { seq: { increment: 1 } },
      })
      return counter.seq
    } catch (e) {
      // Two first-ever orders racing to create the counter: retry once it exists.
      if (attempt >= 2) throw e
    }
  }
}

export async function saveOrder(data: unknown) {
  if (!(await isAdminAuthed())) return { error: 'Not authenticated' }

  const result = OrderSchema.safeParse(data)
  if (!result.success) {
    return { error: result.error.issues[0]?.message ?? 'Invalid order' }
  }

  const { lines, clientId, createdAt, ...details } = result.data

  // A resend of an order we already stored (e.g. the first attempt got through
  // but the reply was lost): don't store it twice.
  if (clientId) {
    const existing = await prisma.order.findFirst({ where: { clientId }, select: { id: true, number: true } })
    if (existing) return { ok: true as const, id: existing.id, number: existing.number }
  }

  // Work the total out here rather than trusting the browser's figure.
  const total = Math.round(lines.reduce((n, l) => n + l.qty * l.price, 0) * 100) / 100

  // Keep the time the order was taken, for orders queued offline; never in the future.
  const takenAt = createdAt ? new Date(Math.min(Date.parse(createdAt), Date.now())) : undefined

  const order = await prisma.order.create({
    data: { ...details, lines, total, clientId, number: await nextOrderNumber(), ...(takenAt && { createdAt: takenAt }) },
  })

  revalidatePath('/admin/orders')
  return { ok: true as const, id: order.id, number: order.number }
}

export async function deleteOrder(id: string) {
  if (!(await isAdminAuthed())) return { error: 'Not authenticated' }
  if (!/^[0-9a-f]{24}$/.test(id)) return { error: 'Invalid order id' }

  await prisma.order.deleteMany({ where: { id } })

  revalidatePath('/admin/orders')
  return { ok: true as const }
}
