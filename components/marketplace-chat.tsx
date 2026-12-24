
'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useChat } from '@ai-sdk/react'
import { DefaultChatTransport, type UIMessage } from 'ai'
import {
  ArrowRight,
  Bot,
  ChevronDown,
  MessageCircle,
  Cog,
  Send,
  X,
  Sparkles,
  RotateCcw,
  LoaderCircle,
} from 'lucide-react'

type ChatProduct = {
  id: string
  title: string
  slug: string
  price: number
  compareAtPrice: number | null
  image: string
  brand: string
  category: string
  condition: string
  location: string
  status: string
}

type ProductSearchOutput = {
  success: boolean
  totalMatches: number
  products: ChatProduct[]
  message: string
}

const INITIAL_MESSAGES: UIMessage[] = [
  {
    id: 'regearbay-welcome',
    role: 'assistant',
    parts: [
      {
        type: 'text',
        text: "Hey! Welcome to REGEARBAYBAY 👋 I'm your AI shopping assistant. I can help you find gadgets, compare listings, understand buying and selling, and discover better deals. What are you looking for?",
      },
    ],
  },
]

const SUGGESTIONS = [
  'Find a GoPro under ₹20,000',
  'Show me smartphones',
  'How does online buying work?',
  'I want to sell my gadget',
]

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

function ChatProductCard({ product }: { product: ChatProduct }) {
  const hasDiscount =
    product.compareAtPrice !== null &&
    product.compareAtPrice > product.price

  return (
    <article className="rg-ai-product">
      <Link
        href={`/products/${product.slug}`}
        className="rg-ai-product-image"
      >
        <img src={product.image} alt={product.title} loading="lazy" />
      </Link>

      <div className="rg-ai-product-info">
        <div className="rg-ai-product-category">
          {product.brand} · {product.category}
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="rg-ai-product-title"
        >
          {product.title}
        </Link>

        <div className="rg-ai-product-prices">
          <strong>{currency.format(product.price)}</strong>
          {hasDiscount && (
            <del>{currency.format(product.compareAtPrice!)}</del>
          )}
        </div>

        <div className="rg-ai-product-condition">
          {product.condition} · {product.location}
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="rg-ai-product-link"
        >
          View product <ArrowRight size={13} />
        </Link>
      </div>
    </article>
  )
}

function ProductResults({ output }: { output: ProductSearchOutput }) {
  if (!output.success) {
    return (
      <div className="rg-ai-tool-message">
        Product search is temporarily unavailable. Please try again shortly.
      </div>
    )
  }

  if (!output.products.length) {
    return (
      <div className="rg-ai-tool-message">
        No matching gadgets were found. Try a different budget or category.
      </div>
    )
  }

  return (
    <div className="rg-ai-product-results">
      <div className="rg-ai-results-heading">
        <span>
          <Sparkles size={14} /> Matching gadgets
        </span>
        <small>{output.totalMatches} found</small>
      </div>

      {output.products.map((product) => (
        <ChatProductCard key={product.id} product={product} />
      ))}
    </div>
  )
}

export function MarketplaceChat() {
  const [isOpen, setIsOpen] = useState(false)
  const [input, setInput] = useState('')
  const messageListRef = useRef<HTMLDivElement>(null)

  const {
    messages,
    sendMessage,
    setMessages,
    status,
    error,
    stop,
  } = useChat({
    messages: INITIAL_MESSAGES,
    transport: new DefaultChatTransport({
      api: '/api/chat',
    }),
     onError(error) {
      console.error('REGEARBAYBAY AI CHAT ERROR:', error)
    },
  })

  const isLoading = status === 'submitted' || status === 'streaming'

  useEffect(() => {
    messageListRef.current?.scrollTo({
      top: messageListRef.current.scrollHeight,
      behavior: 'smooth',
    })
  }, [messages, isOpen, status])

  function submitMessage(text: string) {
    const trimmed = text.trim()

    if (!trimmed || isLoading) return

    setInput('')
    void sendMessage({ text: trimmed })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    submitMessage(input)
  }

  function clearConversation() {
    stop()
    setMessages(INITIAL_MESSAGES)
    setInput('')
  }

  return (
    <aside className="rg-ai-chat" aria-label="REGEARBAYBAY AI assistant">
      {isOpen && (
        <section
          className="rg-ai-panel"
          aria-label="Chat with REGEARBAYBAY"
        >
          <header className="rg-ai-header">
            <div className="rg-ai-brand-icon">
              <Bot size={21} />
              <span />
            </div>

            <div className="rg-ai-header-info">
              <strong>REGEARBAYBAY Assistant</strong>
              <small>
                <span /> AI shopping assistant
              </small>
            </div>

            <button
              type="button"
              className="rg-ai-header-button"
              onClick={clearConversation}
              aria-label="Start new conversation"
              title="New conversation"
            >
              <RotateCcw size={17} />
            </button>

            <button
              type="button"
              className="rg-ai-header-button"
              onClick={() => setIsOpen(false)}
              aria-label="Minimize chat"
            >
              <ChevronDown size={20} />
            </button>
          </header>

          <div className="rg-ai-welcome-strip">
            <Sparkles size={14} />
            <span>Find better tech at better value.</span>
          </div>

          <div
            className="rg-ai-messages"
            ref={messageListRef}
            aria-live="polite"
            aria-relevant="additions"
          >
            {messages.map((message) => (
              <div
                key={message.id}
                className={`rg-ai-message-row rg-ai-${message.role}`}
              >
                {message.role === 'assistant' && (
                  <span className="rg-ai-message-avatar">
                    <Bot size={15} />
                  </span>
                )}

                <div className="rg-ai-message-content">
                  {message.parts.map((part, index) => {
                    if (part.type === 'text') {
                      return (
                        <div
                          className="rg-ai-message-bubble"
                          key={`${message.id}-text-${index}`}
                        >
                          {part.text}
                        </div>
                      )
                    }

                    const toolPart = part as unknown as {
                      type: string
                      state?: string
                      output?: ProductSearchOutput
                    }

                    if (
                      toolPart.type === 'tool-searchProducts' &&
                      toolPart.state === 'output-available' &&
                      toolPart.output
                    ) {
                      return (
                        <ProductResults
                          key={`${message.id}-products-${index}`}
                          output={toolPart.output}
                        />
                      )
                    }

                    if (
                      toolPart.type === 'tool-searchProducts' &&
                      toolPart.state !== 'output-available'
                    ) {
                      return (
                        <div
                          className="rg-ai-tool-loading"
                          key={`${message.id}-loading-${index}`}
                        >
                          <LoaderCircle size={15} />
                          Finding matching gadgets...
                        </div>
                      )
                    }

                    return null
                  })}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="rg-ai-typing">
                <span />
                <span />
                <span />
                <small>REGEARBAYBAY is thinking...</small>
              </div>
            )}

            {error && (
              <div className="rg-ai-error">
                Sorry, I couldn't connect right now. Please try again.
              </div>
            )}
          </div>

          {messages.length === 1 && (
            <div className="rg-ai-suggestions">
              <span>TRY ASKING</span>
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  disabled={isLoading}
                  onClick={() => submitMessage(suggestion)}
                >
                  {suggestion}
                  <ArrowRight size={13} />
                </button>
              ))}
            </div>
          )}

          <form className="rg-ai-compose" onSubmit={handleSubmit}>
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask about gadgets, prices..."
              maxLength={1000}
              aria-label="Message REGEARBAYBAY assistant"
            />

            {isLoading ? (
              <button
                type="button"
                onClick={stop}
                className="rg-ai-send-button rg-ai-stop-button"
                aria-label="Stop response"
              >
                <X size={17} />
              </button>
            ) : (
              <button
                type="submit"
                className="rg-ai-send-button"
                disabled={!input.trim()}
                aria-label="Send message"
              >
                <Send size={17} />
              </button>
            )}
          </form>

          <div className="rg-ai-disclaimer">
            AI responses may occasionally be inaccurate. Verify listing details
            with the seller before buying.
          </div>
        </section>
      )}

      <button
        type="button"
        className={`rg-ai-launcher${isOpen ? ' is-open' : ''}`}
        aria-label={isOpen ? 'Close REGEARBAYBAY assistant' : 'Chat with REGEARBAYBAY'}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((current) => !current)}
      >
        {isOpen ? (
          <X size={23} />
        ) : (
          <>
            <Cog size={27} className="rg-ai-gear-icon" />
            <span className="rg-ai-launcher-badge" aria-hidden="true">
              <svg viewBox="0 0 24 24" focusable="false">
                <path d="M12 2.5 14.7 9.3 21.5 12l-6.8 2.7L12 21.5l-2.7-6.8L2.5 12l6.8-2.7L12 2.5Z" />
                <path d="m19 2 .9 2.1L22 5l-2.1.9L19 8l-.9-2.1L16 5l2.1-.9L19 2Z" />
              </svg>
            </span>
          </>
        )}
      </button>
    </aside>
  )
}
