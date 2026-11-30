import { betterAuth } from 'better-auth'
import { Resend } from 'resend'
import { pool } from '@/lib/db'

const developmentPreviewOrigin = 'https://second-hand-gadget-marketplace-bb29125df45d3756.v0.build'

export const auth = betterAuth({
  database: pool,
  baseURL:
    process.env.BETTER_AUTH_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : process.env.V0_RUNTIME_URL ??
          (process.env.NODE_ENV === 'development' ? developmentPreviewOrigin : undefined)),
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    sendResetPassword: async ({ user, url }) => {
      const apiKey = process.env.RESEND_API_KEY
      const emailDomain = process.env.RESEND_EMAIL_DOMAIN
      const fromAddress =
        process.env.NODE_ENV === 'development'
          ? 'RE:GEAR <onboarding@resend.dev>'
          : emailDomain
            ? `RE:GEAR <no-reply@${emailDomain}>`
            : null

      if (!apiKey || !fromAddress) {
        console.error('[auth] Password reset email is not configured.')
        throw new Error('Password reset email is not configured.')
      }

      const safeUrl = url
        .replaceAll('&', '&amp;')
        .replaceAll('"', '&quot;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll("'", '&#39;')

      try {
        const resend = new Resend(apiKey)
        const { error } = await resend.emails.send({
          from: fromAddress,
          to: [user.email],
          subject: 'Reset your RE:GEAR password',
          text: `We received a request to reset your RE:GEAR password. Open this link to choose a new password: ${url}\n\nIf you didn’t request this, you can safely ignore this email.`,
          html: `<p>We received a request to reset your RE:GEAR password.</p><p><a href="${safeUrl}">Choose a new password</a></p><p>If you didn’t request this, you can safely ignore this email.</p>`,
        })

        if (error) throw new Error(error.message)
      } catch (error) {
        console.error(
          '[auth] Password reset email could not be sent.',
          error instanceof Error ? { message: error.message } : { type: 'unknown' },
        )
        throw new Error('Password reset email could not be sent.')
      }
    },
  },
  trustedOrigins: [
    ...(process.env.NODE_ENV === 'development'
      ? [
          'http://localhost:3000',
          developmentPreviewOrigin,
          ...(process.env.V0_RUNTIME_URL ? [process.env.V0_RUNTIME_URL] : []),
          ...(process.env.V0_DEV_APP_URL ? [process.env.V0_DEV_APP_URL] : []),
          ...(process.env.V0_BUILD_URL ? [process.env.V0_BUILD_URL] : []),
          ...(process.env.V0_SANDBOX_URL ? [process.env.V0_SANDBOX_URL] : []),
        ]
      : []),
  ...(process.env.NODE_ENV === 'production'
  ? [
      'https://regearbay.com',
      'https://www.regearbay.com',
      ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
      ...(process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`]
        : []),
    ]
  : []),
  ],
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  ...(process.env.NODE_ENV === 'development'
    ? {
        advanced: {
          defaultCookieAttributes: {
            sameSite: 'none' as const,
            secure: true,
          },
        },
      }
    : {}),
})
