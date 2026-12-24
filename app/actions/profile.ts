'use server'

import { eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { getCurrentSession, isAdminEmail } from '@/lib/access'
import { db } from '@/lib/db'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { user } from '@/lib/db/schema'

const profilePhoneSchema = z.string().trim().max(24).refine((value) => {
  if (!value) return true
  if (!/^[+0-9\s()-]+$/.test(value)) return false
  const digits = value.replace(/\D/g, '')
  return digits.length >= 8 && digits.length <= 15
}, 'Enter a valid phone number with its country code.')

export async function updateProfilePhone(input: unknown): Promise<
  { ok: true; phone: string | null } | { ok: false; message: string }
> {
  const configurationError = getDatabaseConfigurationError()
  if (configurationError) return { ok: false, message: configurationError }

  const session = await getCurrentSession()
  if (!session?.user || isAdminEmail(session.user.email)) {
    return { ok: false, message: 'Sign in with a customer account to update your phone number.' }
  }

  const parsed = profilePhoneSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Enter a valid phone number.' }

  const phone = parsed.data || null
  try {
    const [updated] = await db
      .update(user)
      .set({ phone, updatedAt: new Date() })
      .where(eq(user.id, session.user.id))
      .returning({ id: user.id })

    if (!updated) return { ok: false, message: 'Your account could not be found.' }

    revalidatePath('/my-account')
    revalidatePath('/admin')
    return { ok: true, phone }
  } catch {
    return { ok: false, message: 'Your phone number could not be saved. Please try again.' }
  }
}
