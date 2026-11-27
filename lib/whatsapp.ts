import 'server-only'

import { getToken, UserAuthorizationRequiredError } from '@vercel/connect'
import { headers } from 'next/headers'

const WHATSAPP_CONNECTOR = 'whatsapp/seller-whatsapp-notifications'
const GRAPH_API_VERSION = 'v26.0'
const CONNECT_SCOPES: string[] = []

export type WhatsAppConnectionStatus = 'connected' | 'authorization_required' | 'missing_configuration' | 'unavailable'

function getConnectParams(userId: string) {
  return {
    subject: { type: 'user' as const, id: userId },
    scopes: CONNECT_SCOPES,
  }
}

function getSenderConfig() {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() ?? ''
  const recipient = (process.env.WHATSAPP_ADMIN_RECIPIENT ?? '').replace(/\D/g, '')
  const templateName = process.env.WHATSAPP_TEMPLATE_NAME?.trim() ?? ''
  const templateLanguage = process.env.WHATSAPP_TEMPLATE_LANGUAGE?.trim() || 'en_US'

  if (!/^\d{5,24}$/.test(phoneNumberId) || !/^\d{8,15}$/.test(recipient) || !/^[a-z0-9_]{1,512}$/.test(templateName)) return null
  if (!/^[a-z]{2}_[A-Z]{2}$/.test(templateLanguage)) return null

  return { phoneNumberId, recipient, templateName, templateLanguage }
}

export async function getWhatsAppConnectionStatus(userId: string): Promise<WhatsAppConnectionStatus> {
  if (!getSenderConfig()) return 'missing_configuration'

  try {
    await getToken(WHATSAPP_CONNECTOR, getConnectParams(userId))
    return 'connected'
  } catch (error) {
    if (error instanceof UserAuthorizationRequiredError) return 'authorization_required'
    return 'unavailable'
  }
}

export async function sendAdminWhatsAppNotification(adminUserId: string, listingTitle: string): Promise<boolean> {
  const config = getSenderConfig()
  if (!config) return false

  try {
    const token = await getToken(WHATSAPP_CONNECTOR, getConnectParams(adminUserId))
    const response = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${config.phoneNumberId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: config.recipient,
        type: 'template',
        template: {
          name: config.templateName,
          language: { code: config.templateLanguage },
          components: [{
            type: 'body',
            parameters: [{ type: 'text', text: listingTitle.slice(0, 200) }],
          }],
        },
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })

    return response.ok
  } catch {
    return false
  }
}

export async function getWhatsAppCallbackUrl(): Promise<string> {
  if (process.env.NODE_ENV !== 'production' && process.env.V0_RUNTIME_URL) return `${process.env.V0_RUNTIME_URL}/admin?whatsapp=connected`
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}/admin?whatsapp=connected`
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}/admin?whatsapp=connected`

  const requestHeaders = await headers()
  const host = requestHeaders.get('x-forwarded-host') ?? requestHeaders.get('host')
  if (!host) throw new Error('Cannot determine the application origin for WhatsApp authorization.')
  const protocol = requestHeaders.get('x-forwarded-proto') ?? 'https'
  return `${protocol}://${host}/admin?whatsapp=connected`
}

export { WHATSAPP_CONNECTOR, getConnectParams }
