'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { FormEvent, useState } from 'react'
import { ArrowLeft, ArrowRight, LoaderCircle, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { authClient } from '@/lib/auth-client'
import { PasswordField } from '@/components/password-field'
import { PASSWORD_POLICY_MESSAGE } from '@/lib/password-policy'

function getAuthErrorMessage(code: string | undefined, isSignUp: boolean) {
  if (code === 'PASSWORD_POLICY') return PASSWORD_POLICY_MESSAGE
  if (code === 'INVALID_EMAIL_OR_PASSWORD') return 'The email address or password is incorrect.'
  if (code === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL') return 'An account already uses this email address. Sign in or use a different email.'
  return isSignUp
    ? 'We couldn’t create your account with those details. Please try again.'
    : 'We couldn’t sign you in. Please try again.'
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" width="19" height="19" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.73 7.18l7.66 5.94c4.47-4.13 7.11-10.2 7.11-17.59z" />
      <path fill="#FBBC05" d="M10.53 28.59A14.5 14.5 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.88.93 7.55 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.86l-7.66-5.94c-2.13 1.44-4.89 2.3-8.24 2.3-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}
export function AuthForm({ mode, nextPath }: { mode: 'sign-in' | 'sign-up'; nextPath: string }) {
  const router = useRouter()
  const [errorMessage, setErrorMessage] = useState('')
  const [isPending, setIsPending] = useState(false)
  const isSignUp = mode === 'sign-up'

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setErrorMessage('')
    setIsPending(true)

    try {
      const result = isSignUp
        ? await authClient.signUp.email({
            name: String(formData.get('name') || '').trim(),
            email: String(formData.get('email') || '').trim(),
            password: String(formData.get('password') || ''),
          })
        : await authClient.signIn.email({
            email: String(formData.get('email') || '').trim(),
            password: String(formData.get('password') || ''),
          })

      if (result.error) {
        setErrorMessage(getAuthErrorMessage(result.error.code, isSignUp))
        return
      }

      router.replace(nextPath)
      router.refresh()
    } catch {
      setErrorMessage('We couldn’t complete that request. Please try again.')
    } finally {
      setIsPending(false)
    }
  }
  async function handleGoogleSignIn() {
    setErrorMessage('')
    setIsPending(true)

    try {
      await authClient.signIn.social({
        provider: 'google',
        callbackURL: nextPath,
        errorCallbackURL: '/sign-in?error=google',
      })
    } catch {
      setErrorMessage('Google sign-in could not be started. Please try again.')
      setIsPending(false)
    }
  }
  return (
    <main className="auth-page">
      <Link className="auth-back" href="/"><ArrowLeft size={16} /> Back to REGEARBAY</Link>
      <section className="auth-card" aria-labelledby="auth-title">
        <Link href="/" className="auth-logo">RE<span>:</span>GEAR</Link>
        <p className="section-kicker">{isSignUp ? 'JOIN THE GOOD GEAR CYCLE' : 'WELCOME BACK'}</p>
        <h1 id="auth-title">{isSignUp ? 'Create your account.' : 'Good to see you.'}</h1>
        <p className="auth-intro">{isSignUp ? 'Create an account to list your gadgets and manage your marketplace activity.' : 'Sign in to manage your listings and keep up with your marketplace activity.'}</p>
        <form
          className="auth-form"
          onSubmit={handleSubmit}
          onInvalid={(event) => {
            const target = event.target
            if (!(target instanceof HTMLInputElement)) return

            if (target.name === 'password' && isSignUp) {
              setErrorMessage(PASSWORD_POLICY_MESSAGE)
            } else if (target.name === 'email') {
              setErrorMessage('Enter a valid email address.')
            } else if (target.name === 'name') {
              setErrorMessage('Enter your name using at least 2 characters.')
            } else {
              setErrorMessage('Enter your password to continue.')
            }
          }}
        >
          {isSignUp && <label className="form-label">Your name<span className="input-wrap"><UserRound size={17} /><input name="name" autoComplete="name" required minLength={2} maxLength={80} placeholder="e.g. Asha Rao" /></span></label>}
          <label className="form-label">Email address<span className="input-wrap"><Mail size={17} /><input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" /></span></label>
          <PasswordField
            id="auth-password"
            name="password"
            label="Password"
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            placeholder={isSignUp ? 'Create a strong password' : 'Enter your password'}
            strongPassword={isSignUp}
            showPolicyHint={isSignUp}
          />
          {!isSignUp && <div className="auth-forgot-row"><Link href={`/forgot-password?next=${encodeURIComponent(nextPath)}`}>Forgot password?</Link></div>}
          {errorMessage && <p role="alert" className="form-error">{errorMessage}</p>}
          <button className="button button-dark auth-submit" type="submit" disabled={isPending}>{isPending ? <LoaderCircle className="spinner" size={17} /> : null}{isSignUp ? 'Create account' : 'Sign in'} <ArrowRight size={17} /></button>
        </form>
                <div className="auth-divider"><span>OR</span></div>
        <button
          className="auth-google-button"
          type="button"
          onClick={handleGoogleSignIn}
          disabled={isPending}
        >
          <GoogleIcon />
          Continue with Google
        </button>
        <p className="auth-switch">{isSignUp ? 'Already have an account?' : 'New to REGEARBAY?'} <Link href={`/${isSignUp ? 'sign-in' : 'sign-up'}?next=${encodeURIComponent(nextPath)}`}>{isSignUp ? 'Sign in' : 'Create an account'}</Link></p>
        <p className="auth-local-note"><span className="trust-icon"><LockKeyhole size={13} /></span> Better tech. Better value.</p>
      </section>
    </main>
  )
}
