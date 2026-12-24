'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, LoaderCircle, LockKeyhole, Mail } from 'lucide-react'
import { authClient } from '@/lib/auth-client'
import { PasswordField } from '@/components/password-field'
import { PASSWORD_POLICY_MESSAGE } from '@/lib/password-policy'

type PasswordResetFormProps =
  | { mode: 'request'; nextPath: string }
  | { mode: 'reset'; token: string | null; invalidToken: boolean; nextPath: string }

export function PasswordResetForm(props: PasswordResetFormProps) {
  const [errorMessage, setErrorMessage] = useState('')
  const [statusMessage, setStatusMessage] = useState('')
  const [isPending, setIsPending] = useState(false)
  const [isReset, setIsReset] = useState(false)
  const isRequest = props.mode === 'request'
  const nextPath = props.nextPath
  const signInHref = `/sign-in?next=${encodeURIComponent(nextPath)}`
  const resetIsUnavailable = !isRequest && (!props.token || props.invalidToken)

  async function handleRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setErrorMessage('')
    setStatusMessage('')
    setIsPending(true)

    try {
      const redirectTo = new URL('/reset-password', window.location.origin)
      redirectTo.searchParams.set('next', nextPath)
      const result = await authClient.requestPasswordReset({
        email: String(formData.get('email') || '').trim(),
        redirectTo: redirectTo.toString(),
      })

      if (result.error) {
        setErrorMessage('We couldn’t process that request. Please try again.')
        return
      }

      setStatusMessage('If an account matches that email, a password reset link will arrive shortly. Check your inbox and spam folder.')
    } catch {
      setErrorMessage('We couldn’t process that request. Please try again.')
    } finally {
      setIsPending(false)
    }
  }

  async function handleReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (props.mode !== 'reset' || !props.token) return

    const formData = new FormData(event.currentTarget)
    const password = String(formData.get('password') || '')
    const confirmation = String(formData.get('confirmation') || '')
    setErrorMessage('')
    setStatusMessage('')

    if (password !== confirmation) {
      setErrorMessage('Those passwords don’t match. Please check them and try again.')
      return
    }

    setIsPending(true)
    try {
      const result = await authClient.resetPassword({ newPassword: password, token: props.token })
      if (result.error) {
        setErrorMessage(result.error.code === 'PASSWORD_POLICY'
          ? PASSWORD_POLICY_MESSAGE
          : 'This reset link is invalid or expired. Request a new one to continue.')
        return
      }
      setIsReset(true)
    } catch {
      setErrorMessage('We couldn’t update your password. Request a new reset link and try again.')
    } finally {
      setIsPending(false)
    }
  }

  return (
    <main className="auth-page">
      <Link className="auth-back" href={signInHref}><ArrowLeft size={16} aria-hidden="true" /> Back to sign in</Link>
      <section className="auth-card" aria-labelledby="password-reset-title">
        <Link href="/" className="auth-logo">RE<span>:</span>GEAR</Link>
        <p className="section-kicker">ACCOUNT ACCESS</p>
        <h1 id="password-reset-title">
          {isRequest ? 'Reset your password.' : isReset ? 'You’re all set.' : resetIsUnavailable ? 'Reset link unavailable.' : 'Choose a new password.'}
        </h1>
        <p className="auth-intro">
          {isRequest
            ? 'Enter the email address you use to sign in. Admin access uses the administrator email address, not a separate username.'
            : isReset
              ? 'Your password has been updated. You can now sign in with your new password.'
              : resetIsUnavailable
                ? 'This link is invalid or has expired. Request a fresh reset link to continue.'
                : 'Create a new password for your regearbay account.'}
        </p>

        {isRequest && (
          <form
            className="auth-form"
            onSubmit={handleRequest}
            onInvalid={(event) => {
              const target = event.target
              if (target instanceof HTMLInputElement && target.name === 'email') {
                setErrorMessage('Enter a valid email address.')
              }
            }}
          >
            <label className="form-label" htmlFor="reset-email">Email address<span className="input-wrap"><Mail size={17} aria-hidden="true" /><input id="reset-email" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required maxLength={254} placeholder="you@example.com" /></span></label>
            {errorMessage && <p role="alert" className="form-error">{errorMessage}</p>}
            {statusMessage && <p role="status" className="form-success">{statusMessage}</p>}
            <button className="button button-dark auth-submit" type="submit" disabled={isPending}>
              {isPending ? <LoaderCircle className="spinner" size={17} aria-hidden="true" /> : null}
              Send reset link <ArrowRight size={17} aria-hidden="true" />
            </button>
          </form>
        )}

        {!isRequest && isReset && (
          <div className="auth-form">
            <div className="auth-success" role="status">
              <span className="auth-success-icon"><CheckCircle2 size={19} aria-hidden="true" /></span>
              <p>Your new password is ready to use.</p>
            </div>
            <Link className="button button-dark auth-submit" href={signInHref}>Return to sign in <ArrowRight size={17} aria-hidden="true" /></Link>
          </div>
        )}

        {!isRequest && !isReset && resetIsUnavailable && (
          <div className="auth-form">
            <Link className="button button-dark auth-submit" href={`/forgot-password?next=${encodeURIComponent(nextPath)}`}>Request a new link <ArrowRight size={17} aria-hidden="true" /></Link>
          </div>
        )}

        {!isRequest && !isReset && !resetIsUnavailable && (
          <form
            className="auth-form"
            onSubmit={handleReset}
            onInvalid={(event) => {
              const target = event.target
              if (!(target instanceof HTMLInputElement)) return

              setErrorMessage(target.name === 'password' || target.name === 'confirmation'
                ? PASSWORD_POLICY_MESSAGE
                : 'Complete this field before continuing.')
            }}
          >
            <PasswordField id="new-password" name="password" label="New password" autoComplete="new-password" placeholder="Create a strong password" strongPassword showPolicyHint />
            <PasswordField id="confirm-password" name="confirmation" label="Confirm new password" autoComplete="new-password" placeholder="Enter it again" strongPassword />
            {errorMessage && <p role="alert" className="form-error">{errorMessage}</p>}
            <button className="button button-dark auth-submit" type="submit" disabled={isPending}>
              {isPending ? <LoaderCircle className="spinner" size={17} aria-hidden="true" /> : null}
              Update password <ArrowRight size={17} aria-hidden="true" />
            </button>
          </form>
        )}

        <p className="auth-switch">Remembered it? <Link href={signInHref}>Sign in</Link></p>
        <p className="auth-local-note"><span className="trust-icon"><LockKeyhole size={13} aria-hidden="true" /></span> Better tech. Better value.</p>
      </section>
    </main>
  )
}
