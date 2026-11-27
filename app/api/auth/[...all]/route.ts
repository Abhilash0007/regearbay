import { toNextJsHandler } from 'better-auth/next-js'
import { NextResponse, type NextRequest } from 'next/server'
import { auth } from '@/lib/auth'
import { getDatabaseConfigurationError } from '@/lib/db/config'

const handlers = toNextJsHandler(auth)

function getConfigurationResponse() {
  const message = getDatabaseConfigurationError()
  return message ? NextResponse.json({ message }, { status: 503 }) : null
}

export function GET(request: NextRequest) {
  const response = getConfigurationResponse()
  return response ?? handlers.GET(request)
}

export function POST(request: NextRequest) {
  const response = getConfigurationResponse()
  return response ?? handlers.POST(request)
}
