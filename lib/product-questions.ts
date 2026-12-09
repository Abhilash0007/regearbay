import { and, desc, eq, inArray } from 'drizzle-orm'
import { db } from '@/lib/db'
import { productQuestions, products, user } from '@/lib/db/schema'

export type ProductQuestionView = {
  id: string
  question: string
  askerName: string
  createdAt: string
  answer: string | null
  answeredAt: string | null
}

export async function getProductQuestions(productId: string, viewerId: string | null, isAdmin: boolean): Promise<{
  questions: ProductQuestionView[]
  canAnswer: boolean
}> {
  const [product] = await db.select({ sellerId: products.userId }).from(products)
    .where(and(
      eq(products.id, productId),
      inArray(products.status, ['active', 'out_of_stock']),
    ))
    .limit(1)
  if (!product) return { questions: [], canAnswer: false }

  const rows = await db.select({
    id: productQuestions.id,
    question: productQuestions.question,
    askerName: user.name,
    createdAt: productQuestions.createdAt,
    answer: productQuestions.answer,
    answeredAt: productQuestions.answeredAt,
  }).from(productQuestions)
    .innerJoin(user, eq(user.id, productQuestions.askerId))
    .where(eq(productQuestions.productId, productId))
    .orderBy(desc(productQuestions.createdAt))
    .limit(100)

  return {
    questions: rows.map((row) => ({
      ...row,
      askerName: row.askerName.trim() || 'Marketplace member',
      createdAt: row.createdAt.toISOString(),
      answeredAt: row.answeredAt?.toISOString() ?? null,
    })),
    canAnswer: isAdmin || viewerId === product.sellerId,
  }
}
