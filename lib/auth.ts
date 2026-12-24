import { betterAuth } from 'better-auth'
import { APIError, createAuthMiddleware } from 'better-auth/api'
import { Resend } from 'resend'
import { pool } from '@/lib/db'
import {
  meetsPasswordPolicy,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_POLICY_MESSAGE,
} from '@/lib/password-policy'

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
    minPasswordLength: PASSWORD_MIN_LENGTH,
    maxPasswordLength: PASSWORD_MAX_LENGTH,
    sendResetPassword: async ({ user, url }) => {
      const apiKey = process.env.RESEND_API_KEY
      const emailDomain = process.env.RESEND_EMAIL_DOMAIN
      const fromAddress =
        process.env.NODE_ENV === 'development'
          ? 'REGEARBAY <onboarding@resend.dev>'
          : emailDomain
            ? `REGEARBAY <no-reply@${emailDomain}>`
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

      let providerFailure: { name: string; message: string; statusCode?: number } | null = null

      try {
        const resend = new Resend(apiKey)
        const { error } = await resend.emails.send({
          from: fromAddress,
          to: [user.email],
          subject: 'Reset your REGEARBAY password',
          text: `We received a request to reset your REGEARBAY password. Open this link to choose a new password: ${url}\n\nIf you didn’t request this, you can safely ignore this email.`,
          html: `<p>We received a request to reset your REGEARBAY password.</p><p><a href="${safeUrl}">Choose a new password</a></p><p>If you didn’t request this, you can safely ignore this email.</p>`,
        })

        if (error) {
          providerFailure = {
            name: error.name,
            message: error.message,
            ...(typeof error.statusCode === 'number' ? { statusCode: error.statusCode } : {}),
          }
          throw new Error(error.message)
        }
      } catch (error) {
        console.error(
          '[auth] Password reset email could not be sent.',
          providerFailure ?? (error instanceof Error
            ? { name: error.name, message: error.message }
            : { type: 'unknown' }),
        )
        throw new Error('Password reset email could not be sent.')
      }
    },
  },
    account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ['google'],
    },
  },
  socialProviders: {
    google: {
       clientId: process.env.GOOGLE_CLIENT_ID!,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
  prompt: 'select_account',
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      const path = ctx.path.replace(/\/+$/, '')
      const password = path.endsWith('/sign-up/email')
        ? ctx.body.password
        : ['/reset-password', '/change-password', '/set-password'].some((endpoint) => path.endsWith(endpoint))
          ? ctx.body.newPassword
          : undefined

      if (typeof password === 'string' && !meetsPasswordPolicy(password)) {
        throw APIError.from('BAD_REQUEST', {
          code: 'PASSWORD_POLICY',
          message: PASSWORD_POLICY_MESSAGE,
        })
      }
    }),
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
