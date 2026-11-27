'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, Bot, ChevronDown, MessageCircle, Send, X } from 'lucide-react'

type ChatMessage = {
  id: number
  from: 'assistant' | 'visitor'
  text: string
  link?: { label: string; href: string }
}

const suggestions = ['Find a gadget', 'How do I buy?', 'How do I sell?']

function getReply(message: string): Omit<ChatMessage, 'id' | 'from'> {
  const query = message.toLowerCase()

  if (/\bsell(?:ing)?\b|listing|list my|my gadget|post/.test(query)) {
    return {
      text: 'Selling is simple: sign in, add your gadget details and photos, then publish your listing. Interested buyers can contact you directly.',
      link: { label: 'Start selling', href: '/sell' },
    }
  }

  if (/buy|purchase|payment|pay|delivery|shipping|order/.test(query)) {
    return {
      text: 'RE:GEAR connects you directly with local sellers. Check the listing details, message the seller on WhatsApp, and agree on payment and handover together. We do not process payments on the site.',
      link: { label: 'Browse gadgets', href: '/#catalog' },
    }
  }

  if (/condition|quality|tested|warranty|guarantee|return|refund/.test(query)) {
    return {
      text: 'Each listing shows the seller-provided condition and photos. Please ask the seller any questions and inspect the gadget before you complete your deal. Warranty and returns depend on the individual seller.',
      link: { label: 'Explore listings', href: '/#catalog' },
    }
  }

  if (/contact|whatsapp|message|seller|meet|location|bengaluru|bangalore/.test(query)) {
    return {
      text: 'Open a gadget listing and choose “Ask about this on WhatsApp” to contact its seller directly. Listings are intended for the Bengaluru community.',
      link: { label: 'Find a local gadget', href: '/#catalog' },
    }
  }

  if (/find|search|looking|gadget|phone|iphone|laptop|camera|gaming|tablet|headphone/.test(query)) {
    return {
      text: 'You can browse real listings and filter by category, keyword or price. Open a listing to see its photos, condition and seller contact option.',
      link: { label: 'Search gadgets', href: '/#catalog' },
    }
  }

  if (/account|login|sign.?in|register|password/.test(query)) {
    return {
      text: 'Sign in to manage your account and listings. If you are new to RE:GEAR, you can create an account from the sign-in page.',
      link: { label: 'Sign in', href: '/sign-in' },
    }
  }

  return {
    text: 'I can help you browse gadgets, understand how buying works, or get started selling. For a specific item, open its listing to contact the seller directly.',
    link: { label: 'Explore RE:GEAR', href: '/#catalog' },
  }
}

export function MarketplaceChat() {
  const [isOpen, setIsOpen] = useState(false)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 0,
      from: 'assistant',
      text: 'Hi! I’m the RE:GEAR guide. What can I help you find today?',
    },
  ])
  const messageListRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    messageListRef.current?.scrollTo({ top: messageListRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, isOpen])

  function sendMessage(text: string) {
    const trimmed = text.trim()
    if (!trimmed) return

    const reply = getReply(trimmed)
    setMessages((current) => {
      const nextId = current.length
      return [
        ...current,
        { id: nextId, from: 'visitor', text: trimmed },
        { id: nextId + 1, from: 'assistant', ...reply },
      ]
    })
    setInput('')
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    sendMessage(input)
  }

  return (
    <aside className="marketplace-chat" aria-label="RE:GEAR shopping assistant">
      {isOpen && (
        <section className="chat-panel" aria-label="Chat with the RE:GEAR guide">
          <header className="chat-header">
            <span className="chat-avatar"><Bot aria-hidden="true" size={18} /></span>
            <span className="chat-heading"><strong>RE:GEAR guide</strong><small>Shopping help · Bengaluru</small></span>
            <button type="button" className="chat-close" aria-label="Minimize chat" onClick={() => setIsOpen(false)}><ChevronDown size={19} /></button>
          </header>

          <div className="chat-messages" ref={messageListRef} aria-live="polite">
            {messages.map((message) => (
              <article className={`chat-message chat-message-${message.from}`} key={message.id}>
                <p>{message.text}</p>
                {message.link && (
                  <Link href={message.link.href} className="chat-action" onClick={() => setIsOpen(false)}>
                    {message.link.label}<ArrowRight aria-hidden="true" size={14} />
                  </Link>
                )}
              </article>
            ))}
          </div>

          {messages.length === 1 && (
            <div className="chat-suggestions" aria-label="Suggested questions">
              {suggestions.map((suggestion) => (
                <button key={suggestion} type="button" onClick={() => sendMessage(suggestion)}>{suggestion}</button>
              ))}
            </div>
          )}

          <form className="chat-compose" onSubmit={handleSubmit}>
            <label className="sr-only" htmlFor="marketplace-chat-input">Ask the RE:GEAR guide</label>
            <input id="marketplace-chat-input" value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask us anything..." maxLength={300} />
            <button type="submit" aria-label="Send message" disabled={!input.trim()}><Send aria-hidden="true" size={16} /></button>
          </form>
          <p className="chat-disclaimer">Helpful marketplace guidance, not live support.</p>
        </section>
      )}

      <button
        type="button"
        className={`chat-launcher${isOpen ? ' chat-launcher-open' : ''}`}
        aria-label={isOpen ? 'Close RE:GEAR chat' : 'Chat with RE:GEAR'}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        {isOpen ? <X aria-hidden="true" size={21} /> : <MessageCircle aria-hidden="true" size={21} />}
        <span>{isOpen ? 'Close' : 'Need a hand?'}</span>
      </button>
    </aside>
  )
}
