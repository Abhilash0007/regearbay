import { randomUUID } from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { products, productWhatsappClickEvents } from '@/lib/db/schema'

const requestSchema = z.object({
  productId: z.string().trim().min(1).max(128),
})

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const validation = requestSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json({ error: 'Invalid product.' }, { status: 400 })
    }

    const [product] = await db
      .select({ id: products.id })
      .from(products)
      .where(
        and(
          eq(products.id, validation.data.productId),
          eq(products.status, 'active'),
        ),
      )
      .limit(1)

    if (!product) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 })
    }

    await db.insert(productWhatsappClickEvents).values({
      id: randomUUID(),
      productId: product.id,
    })

    return new NextResponse(null, { status: 204 })
  } catch (error) {
    console.error('WhatsApp click tracking failed:', error)
    return NextResponse.json(
      { error: 'Could not record click.' },
      { status: 500 },
    )
  }
}
