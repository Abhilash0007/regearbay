'use client'

import { useState } from 'react'
import { Eye, EyeOff, LockKeyhole } from 'lucide-react'
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_POLICY_MESSAGE,
} from '@/lib/password-policy'

type PasswordFieldProps = {
  id: string
  name: string
  label: string
  autoComplete: string
  placeholder: string
  strongPassword?: boolean
  showPolicyHint?: boolean
}

const htmlPasswordPattern = '(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9\\s]).{12,128}'

export function PasswordField({
  id,
  name,
  label,
  autoComplete,
  placeholder,
  strongPassword = false,
  showPolicyHint = false,
}: PasswordFieldProps) {
  const [isVisible, setIsVisible] = useState(false)

  return (
    <label className="form-label password-field" htmlFor={id}>
      {label}
      <span className="input-wrap">
        <LockKeyhole size={17} aria-hidden="true" />
        <input
          id={id}
          name={name}
          type={isVisible ? 'text' : 'password'}
          autoComplete={autoComplete}
          required
          minLength={strongPassword ? PASSWORD_MIN_LENGTH : undefined}
          maxLength={PASSWORD_MAX_LENGTH}
          pattern={strongPassword ? htmlPasswordPattern : undefined}
          aria-describedby={showPolicyHint ? `${id}-policy` : undefined}
          placeholder={placeholder}
        />
        <button
          className="password-visibility"
          type="button"
          aria-label={isVisible ? 'Hide password' : 'Show password'}
          aria-pressed={isVisible}
          onClick={() => setIsVisible((visible) => !visible)}
        >
          {isVisible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
        </button>
      </span>
      {showPolicyHint && <small className="password-policy-hint" id={`${id}-policy`}>{PASSWORD_POLICY_MESSAGE}</small>}
    </label>
  )
}
