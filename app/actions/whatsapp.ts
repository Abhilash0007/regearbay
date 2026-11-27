'use server'

import { startAuthorization } from '@vercel/connect'
import { requireAdmin } from '@/lib/access'
import { getDatabaseConfigurationError } from '@/lib/db/config'
import { getConnectParams, getWhatsAppCallbackUrl, WHATSAPP_CONNECTOR } from '@/lib/whatsapp'

type AuthorizationResult = { ok: true; url: string } | { ok: false; message: string }

export async function startWhatsAppAuthorization(): Promise<AuthorizationResult> {
  const configurationError = getDatabaseConfigurationError()
  if (configurationError) return { ok: false, message: configurationError }

  let session
  try {
    session = await requireAdmin()
  } catch {
    return { ok: false, message: 'Administrator access is required to connect WhatsApp.' }
  }

  try {
    const { url } = await startAuthorization(WHATSAPP_CONNECTOR, getConnectParams(session.user.id), {
      callbackUrl: await getWhatsAppCallbackUrl(),
    })
    return { ok: true, url }
  } catch {
    return { ok: false, message: 'WhatsApp authorization could not be started. Please try again from the deployed admin dashboard.' }
  }
}
