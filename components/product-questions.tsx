'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { ArrowUpRight, LoaderCircle, Send } from 'lucide-react'
import { answerProductQuestion, askProductQuestion } from '@/app/actions/product-questions'
import type { ProductQuestionView } from '@/lib/product-questions'

export function ProductQuestions({
  productId,
  productPath,
  initialQuestions,
  isSignedIn,
  canAnswer,
}: {
  productId: string
  productPath: string
  initialQuestions: ProductQuestionView[]
  isSignedIn: boolean
  canAnswer: boolean
}) {
  const [questions, setQuestions] = useState(initialQuestions)
  const [questionDraft, setQuestionDraft] = useState('')
  const [isAsking, setIsAsking] = useState(false)
  const [pendingAnswerId, setPendingAnswerId] = useState('')
  const [error, setError] = useState('')

  async function submitQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isAsking) return
    setIsAsking(true)
    setError('')
    try {
      const result = await askProductQuestion({ productId, question: questionDraft })
      if (!result.ok) {
        setError(result.message)
        return
      }
      setQuestions((current) => [result.question, ...current])
      setQuestionDraft('')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Your question could not be posted. Please try again.')
    } finally {
      setIsAsking(false)
    }
  }

  async function submitAnswer(questionId: string, event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pendingAnswerId) return
    const form = event.currentTarget
    const formData = new FormData(form)
    setPendingAnswerId(questionId)
    setError('')
    try {
      const result = await answerProductQuestion({
        questionId,
        answer: String(formData.get('answer') || ''),
      })
      if (!result.ok) {
        setError(result.message)
        return
      }
      setQuestions((current) => current.map((question) =>
        question.id === questionId
          ? { ...question, answer: result.answer, answeredAt: result.answeredAt }
          : question,
      ))
      form.reset()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Your answer could not be saved. Please try again.')
    } finally {
      setPendingAnswerId('')
    }
  }

  return (
    <section className="product-questions" id="product-questions" aria-labelledby="product-questions-title">
      <div className="product-questions-heading">
        <div>
          <p className="section-kicker">BUYER QUESTIONS</p>
          <h2 id="product-questions-title">Questions &amp; answers</h2>
          <p>Ask about this device. Questions and seller replies are visible to everyone.</p>
        </div>
        <span className="product-questions-count">{questions.length}</span>
      </div>

      {isSignedIn ? (
        <form className="product-question-form" onSubmit={submitQuestion}>
          <label className="sr-only" htmlFor={`question-${productId}`}>Ask a question about this device</label>
          <textarea
            id={`question-${productId}`}
            value={questionDraft}
            onChange={(event) => setQuestionDraft(event.target.value)}
            placeholder="Ask a question about this device..."
            minLength={5}
            maxLength={500}
            rows={2}
            required
          />
          <button type="submit" disabled={isAsking || questionDraft.trim().length < 5}>
            {isAsking ? <LoaderCircle className="spinner" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
            Ask question
          </button>
        </form>
      ) : (
        <Link className="product-question-sign-in" href={`/sign-in?next=${encodeURIComponent(`${productPath}#product-questions`)}`}>
          Sign in to ask a question <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      )}

      {error && <p className="product-question-error" role="alert">{error}</p>}

      {questions.length ? (
        <div className="product-question-list" aria-live="polite">
          {questions.map((question) => (
            <article className="product-question" key={question.id}>
              <span className="product-question-mark" aria-hidden="true">Q</span>
              <div className="product-question-copy">
                <p className="product-question-text">{question.question}</p>
                <p className="product-question-byline">
                  Asked by {question.askerName} · {new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(question.createdAt))}
                </p>
                {question.answer ? (
                  <div className="product-question-answer">
                    <strong>Seller or admin reply</strong>
                    <p>{question.answer}</p>
                    {question.answeredAt && <time dateTime={question.answeredAt}>{new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(question.answeredAt))}</time>}
                  </div>
                ) : canAnswer ? (
                  <form className="product-answer-form" onSubmit={(event) => void submitAnswer(question.id, event)}>
                    <label className="sr-only" htmlFor={`answer-${question.id}`}>Answer this question</label>
                    <textarea id={`answer-${question.id}`} name="answer" placeholder="Write a public answer..." minLength={2} maxLength={1000} rows={2} required />
                    <button type="submit" disabled={pendingAnswerId === question.id}>
                      {pendingAnswerId === question.id ? <LoaderCircle className="spinner" aria-hidden="true" /> : null}
                      Answer
                    </button>
                  </form>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="product-question-empty">No questions yet. Be the first to ask.</p>
      )}
    </section>
  )
}
