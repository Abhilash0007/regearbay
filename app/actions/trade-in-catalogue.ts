'use server'

import { asc, eq, inArray } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireAdmin } from '@/lib/access'
import { db } from '@/lib/db'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { tradeInDeviceCatalogue } from '@/lib/db/schema'

const imageUrlSchema = z.string().trim().max(2000).refine(
  (value) => value === '' || /^https:\/\/\S+$/i.test(value),
  'Image URL must use HTTPS.',
)

const deviceUpdateSchema = z.object({
  id: z.string().trim().min(1).max(200),
  basePrice: z.number().int().positive().max(10000000).nullable(),
  imageUrl: imageUrlSchema,
})

const bulkUpdateSchema = z.array(z.object({
  id: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(120),
  brand: z.string().trim().min(1).max(120),
  model: z.string().trim().min(1).max(250),
  variant: z.string().trim().min(1).max(250),
  basePrice: z.number().int().positive().max(10000000).nullable(),
  imageUrl: imageUrlSchema,
})).min(1).max(1500)

export async function getAdminTradeInCatalogue() {
  if (getDatabaseConfigurationError()) {
    return { ok: false as const, message: 'Database configuration is unavailable.' }
  }

  try {
    await requireAdmin()

    const devices = await db
      .select({
        id: tradeInDeviceCatalogue.id,
        category: tradeInDeviceCatalogue.category,
        brand: tradeInDeviceCatalogue.brand,
        model: tradeInDeviceCatalogue.model,
        variant: tradeInDeviceCatalogue.variant,
        basePrice: tradeInDeviceCatalogue.basePrice,
        imageUrl: tradeInDeviceCatalogue.imageUrl,
        isActive: tradeInDeviceCatalogue.isActive,
      })
      .from(tradeInDeviceCatalogue)
      .orderBy(
        asc(tradeInDeviceCatalogue.category),
        asc(tradeInDeviceCatalogue.brand),
        asc(tradeInDeviceCatalogue.model),
        asc(tradeInDeviceCatalogue.variant),
      )

    return { ok: true as const, devices }
  } catch (error) {
    console.error('[trade-in-catalogue] Catalogue could not be loaded.', error)
    return { ok: false as const, message: 'Could not load the device catalogue.' }
  }
}

export async function updateTradeInCatalogueDevice(input: unknown) {
  if (getDatabaseConfigurationError()) {
    return { ok: false as const, message: 'Database configuration is unavailable.' }
  }

  try {
    await requireAdmin()
  } catch {
    return { ok: false as const, message: 'Administrator access is required.' }
  }

  const parsed = deviceUpdateSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false as const, message: parsed.error.issues[0]?.message ?? 'Invalid catalogue details.' }
  }

  try {
    const [updated] = await db
      .update(tradeInDeviceCatalogue)
      .set({
        basePrice: parsed.data.basePrice,
        imageUrl: parsed.data.imageUrl || null,
        updatedAt: new Date(),
      })
      .where(eq(tradeInDeviceCatalogue.id, parsed.data.id))
      .returning({ id: tradeInDeviceCatalogue.id })

    if (!updated) return { ok: false as const, message: 'Catalogue device not found.' }

    revalidatePath('/admin')
    revalidatePath('/sell-or-exchange')
    return { ok: true as const }
  } catch (error) {
    console.error('[trade-in-catalogue] Device update failed.', error)
    return { ok: false as const, message: 'Could not save this device. Please try again.' }
  }
}

export async function bulkUpdateTradeInCatalogue(input: unknown) {
  if (getDatabaseConfigurationError()) {
    return { ok: false as const, message: 'Database configuration is unavailable.' }
  }

  try {
    await requireAdmin()
  } catch {
    return { ok: false as const, message: 'Administrator access is required.' }
  }

  const parsed = bulkUpdateSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false as const, message: parsed.error.issues[0]?.message ?? 'Invalid CSV data.' }
  }

  const rows = parsed.data
  const ids = rows.map((row) => row.id)

  if (new Set(ids).size !== ids.length) {
    return { ok: false as const, message: 'The CSV contains duplicate device IDs.' }
  }

  try {
    const existing = await db
      .select({
        id: tradeInDeviceCatalogue.id,
        category: tradeInDeviceCatalogue.category,
        brand: tradeInDeviceCatalogue.brand,
        model: tradeInDeviceCatalogue.model,
        variant: tradeInDeviceCatalogue.variant,
      })
      .from(tradeInDeviceCatalogue)
      .where(inArray(tradeInDeviceCatalogue.id, ids))

    if (existing.length !== rows.length) {
      return { ok: false as const, message: 'The CSV contains unknown device IDs. Export a fresh catalogue CSV and try again.' }
    }

    const existingById = new Map(existing.map((device) => [device.id, device]))

    for (const row of rows) {
      const device = existingById.get(row.id)
      if (
        !device ||
        device.category !== row.category ||
        device.brand !== row.brand ||
        device.model !== row.model ||
        device.variant !== row.variant
      ) {
        return {
          ok: false as const,
          message: `Device identity mismatch for ID ${row.id}. Export a fresh CSV before importing.`,
        }
      }
    }

    await db.transaction(async (tx) => {
      for (const row of rows) {
        await tx
          .update(tradeInDeviceCatalogue)
          .set({
            basePrice: row.basePrice,
            imageUrl: row.imageUrl || null,
            updatedAt: new Date(),
          })
          .where(eq(tradeInDeviceCatalogue.id, row.id))
      }
    })

    revalidatePath('/admin')
    revalidatePath('/sell-or-exchange')
    return { ok: true as const, updated: rows.length }
  } catch (error) {
    console.error('[trade-in-catalogue] Bulk update failed.', error)
    return { ok: false as const, message: 'The catalogue import failed. No partial update was saved.' }
  }
}
