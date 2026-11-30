'use client'

import { Languages } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

type Language = 'en' | 'kn' | 'hi'

declare global {
  interface Window {
    google?: {
      translate?: {
        TranslateElement?: new (options: { pageLanguage: string; includedLanguages: string; autoDisplay: boolean }, elementId: string) => unknown
      }
    }
    googleTranslateElementInit?: () => void
  }
}

const languageStorageKey = 'regear-language-choice-v2'
let googleTranslatePromise: Promise<void> | null = null

function clearTranslationState() {
  localStorage.removeItem('regear-language')
  const hostParts = window.location.hostname.split('.')
  const domains = new Set([window.location.hostname, `.${window.location.hostname}`])
  for (let index = 1; index < hostParts.length; index += 1) {
    const parentDomain = hostParts.slice(index).join('.')
    domains.add(parentDomain)
    domains.add(`.${parentDomain}`)
  }
  for (const domain of domains) {
    document.cookie = `googtrans=; Max-Age=0; path=/; domain=${domain}`
  }
  document.cookie = 'googtrans=; Max-Age=0; path=/'
}

function ensureGoogleTranslate(): Promise<void> {
  const TranslateElement = window.google?.translate?.TranslateElement
  const host = document.getElementById('google_translate_element')
  if (TranslateElement && host && !host.querySelector('.goog-te-combo')) {
    new TranslateElement({ pageLanguage: 'en', includedLanguages: 'kn,hi', autoDisplay: false }, 'google_translate_element')
    return Promise.resolve()
  }
  if (TranslateElement) return Promise.resolve()
  if (googleTranslatePromise) return googleTranslatePromise

  googleTranslatePromise = new Promise((resolve, reject) => {
    let timeout: ReturnType<typeof setTimeout>
    window.googleTranslateElementInit = () => {
      try {
        const TranslateElement = window.google?.translate?.TranslateElement
        if (!TranslateElement) throw new Error('The translation service did not initialize.')
        new TranslateElement({ pageLanguage: 'en', includedLanguages: 'kn,hi', autoDisplay: false }, 'google_translate_element')
        resolve()
      } catch (error) {
        googleTranslatePromise = null
        reject(error)
      } finally {
        clearTimeout(timeout)
      }
    }

    const script = document.createElement('script')
    script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit'
    script.async = true
    script.onerror = () => {
      clearTimeout(timeout)
      googleTranslatePromise = null
      reject(new Error('The translation service could not be reached.'))
    }
    timeout = setTimeout(() => {
      googleTranslatePromise = null
      reject(new Error('The translation service took too long to respond.'))
    }, 12000)
    document.head.appendChild(script)
  })

  return googleTranslatePromise
}

async function applyLanguage(language: Exclude<Language, 'en'>) {
  await ensureGoogleTranslate()
  const select = await new Promise<HTMLSelectElement>((resolve, reject) => {
    let attempts = 0
    const timer = window.setInterval(() => {
      const combo = document.querySelector<HTMLSelectElement>('.goog-te-combo')
      if (combo) {
        window.clearInterval(timer)
        resolve(combo)
      } else if (++attempts >= 40) {
        window.clearInterval(timer)
        reject(new Error('The language selector is not ready yet. Please try again.'))
      }
    }, 100)
  })
  select.value = language
  select.dispatchEvent(new Event('change', { bubbles: true }))
}

export function LanguageSwitcher() {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [language, setLanguage] = useState<Language>('en')
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const saved = localStorage.getItem(languageStorageKey)
    if (saved === 'kn' || saved === 'hi') {
      setLanguage(saved)
      void applyLanguage(saved).catch((caught: unknown) => {
        setError(caught instanceof Error ? caught.message : 'Translation is unavailable right now.')
      })
    } else {
      clearTranslationState()
    }

    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false)
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  async function chooseLanguage(nextLanguage: Language) {
    setError('')
    if (nextLanguage === 'en') {
      localStorage.removeItem(languageStorageKey)
      clearTranslationState()
      window.location.reload()
      return
    }

    setLanguage(nextLanguage)
    localStorage.setItem(languageStorageKey, nextLanguage)
    try {
      await applyLanguage(nextLanguage)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Translation is unavailable right now.')
    }
  }

  return (
    <div className="language-switcher" ref={rootRef}>
      <button
        className="language-trigger"
        type="button"
        aria-label="Choose website language"
        aria-expanded={open}
        aria-controls="language-menu"
        onClick={() => setOpen((current) => !current)}
      >
        <Languages aria-hidden="true" size={14} />
      </button>
      {open && (
        <div id="language-menu" className="language-menu" role="group" aria-label="Website language">
          <strong>Choose language</strong>
          <button type="button" aria-pressed={language === 'en'} onClick={() => void chooseLanguage('en')}>English</button>
          <button type="button" aria-pressed={language === 'kn'} onClick={() => void chooseLanguage('kn')}>ಕನ್ನಡ</button>
          <button type="button" aria-pressed={language === 'hi'} onClick={() => void chooseLanguage('hi')}>हिन्दी</button>
          {error && <p className="language-error" role="alert">{error}</p>}
        </div>
      )}
      <div id="google_translate_element" className="google-translate-host" aria-hidden="true" />
    </div>
  )
}
