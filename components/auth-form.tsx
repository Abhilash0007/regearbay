'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { FormEvent, useState } from 'react'
import { ArrowLeft, ArrowRight, LoaderCircle, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { authClient } from '@/lib/auth-client'
import { PasswordField } from '@/components/password-field'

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
        setErrorMessage(isSignUp ? 'We couldn’t create your account with those details. Please try again.' : 'Those sign-in details didn’t work. Check them and try again.')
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

  return (
    <main className="auth-page">
      <Link className="auth-back" href="/"><ArrowLeft size={16} /> Back to regearbay</Link>
      <section className="auth-card" aria-labelledby="auth-title">
        <Link href="/" className="auth-logo">RE<span>:</span>GEAR</Link>
        <p className="section-kicker">{isSignUp ? 'JOIN THE GOOD GEAR CYCLE' : 'WELCOME BACK'}</p>
        <h1 id="auth-title">{isSignUp ? 'Create your account.' : 'Good to see you.'}</h1>
        <p className="auth-intro">{isSignUp ? 'Create an account to list your gadgets and manage your marketplace activity.' : 'Sign in to manage your listings and keep up with your marketplace activity.'}</p>
        <form className="auth-form" onSubmit={handleSubmit}>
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
        <p className="auth-switch">{isSignUp ? 'Already have an account?' : 'New to regearbay?'} <Link href={`/${isSignUp ? 'sign-in' : 'sign-up'}?next=${encodeURIComponent(nextPath)}`}>{isSignUp ? 'Sign in' : 'Create an account'}</Link></p>
        <p className="auth-local-note"><span className="trust-icon"><LockKeyhole size={13} /></span> Better tech. Better value.</p>
      </section>
    </main>
  )
}
