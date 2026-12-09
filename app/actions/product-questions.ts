'use server'

import { and, eq, inArray } from 'drizzle-orm'
import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { getCurrentSession, isAdminEmail } from '@/lib/access'
import { db } from '@/lib/db'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { productQuestions, products } from '@/lib/db/schema'
import type { ProductQuestionView } from '@/lib/product-questions'

type QuestionActionResult =
  | { ok: true; question: ProductQuestionView }
  | { ok: false; message: string }

export async function askProductQuestion(input: unknown): Promise<QuestionActionResult> {
  const session = await getCurrentSession()
  if (!session?.user) return { ok: false, message: 'Sign in to ask a question.' }
  if (getDatabaseConfigurationError()) return { ok: false, message: 'Questions are temporarily unavailable.' }

  const parsed = z.object({
    productId: z.string().uuid(),
    question: z.string().trim().min(5).max(500),
  }).safeParse(input)
  if (!parsed.success) return { ok: false, message: 'Questions must be between 5 and 500 characters.' }

  try {
    const [product] = await db.select({ slug: products.slug }).from(products)
      .where(and(
        eq(products.id, parsed.data.productId),
        inArray(products.status, ['active', 'out_of_stock']),
      ))
      .limit(1)
    if (!product) return { ok: false, message: 'This listing is no longer available.' }

    const [question] = await db.insert(productQuestions).values({
      id: randomUUID(),
      productId: parsed.data.productId,
      askerId: session.user.id,
      question: parsed.data.question,
    }).returning({
      id: productQuestions.id,
      question: productQuestions.question,
      createdAt: productQuestions.createdAt,
    })

    revalidatePath('/products/[slug]', 'page')
    return {
      ok: true,
      question: {
        ...question,
        askerName: session.user.name?.trim() || 'Marketplace member',
        createdAt: question.createdAt.toISOString(),
        answer: null,
        answeredAt: null,
      },
    }
  } catch (error) {
    console.error('[product-questions] Question could not be posted.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    return { ok: false, message: 'Your question could not be posted. Please try again.' }
  }
}

export async function answerProductQuestion(input: unknown): Promise<{ ok: true; answer: string; answeredAt: string } | { ok: false; message: string }> {
  const session = await getCurrentSession()
  if (!session?.user) return { ok: false, message: 'Sign in to answer questions.' }
  if (getDatabaseConfigurationError()) return { ok: false, message: 'Questions are temporarily unavailable.' }

  const parsed = z.object({
    questionId: z.string().uuid(),
    answer: z.string().trim().min(2).max(1000),
  }).safeParse(input)
  if (!parsed.success) return { ok: false, message: 'Answers must be between 2 and 1,000 characters.' }

  try {
    const [question] = await db.select({
      productId: productQuestions.productId,
      productSlug: products.slug,
      sellerId: products.userId,
    }).from(productQuestions)
      .innerJoin(products, eq(products.id, productQuestions.productId))
      .where(and(
        eq(productQuestions.id, parsed.data.questionId),
        inArray(products.status, ['active', 'out_of_stock']),
      ))
      .limit(1)
    if (!question) return { ok: false, message: 'That question is no longer available.' }
    if (session.user.id !== question.sellerId && !isAdminEmail(session.user.email)) {
      return { ok: false, message: 'Only this listing’s seller or a store admin can answer.' }
    }

    const answeredAt = new Date()
    await db.update(productQuestions)
      .set({
        answer: parsed.data.answer,
        answeredById: session.user.id,
        answeredAt,
      })
      .where(eq(productQuestions.id, parsed.data.questionId))

    revalidatePath('/products/[slug]', 'page')
    return { ok: true, answer: parsed.data.answer, answeredAt: answeredAt.toISOString() }
  } catch (error) {
    console.error('[product-questions] Answer could not be saved.', error instanceof Error ? { message: error.message } : { type: 'unknown' })
    return { ok: false, message: 'Your answer could not be saved. Please try again.' }
  }
}
