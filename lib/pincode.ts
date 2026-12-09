import 'server-only'

type PincodeLookup = 'valid' | 'invalid' | 'outside' | 'unavailable'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

type PincodeLookupData =
  | { status: 'valid'; states: string[] }
  | { status: 'invalid' | 'unavailable'; states: [] }

export type IndiaPincodeLookup =
  | { status: 'valid'; states: string[] }
  | { status: 'invalid' | 'unavailable'; states: [] }

async function lookupPincode(pincode: string): Promise<PincodeLookupData & { offices?: unknown[] }> {
  try {
    const response = await fetch(`https://api.postalpincode.in/pincode/${encodeURIComponent(pincode)}`, {
      next: { revalidate: 86_400 },
      signal: AbortSignal.timeout(8_000),
    })
    if (!response.ok) return { status: 'unavailable', states: [] }

    const payload: unknown = await response.json()
    if (!Array.isArray(payload) || !payload.length || !isRecord(payload[0])) return { status: 'unavailable', states: [] }

    const result = payload[0]
    if (result.Status === 'Error') return { status: 'invalid', states: [] }
    if (result.Status !== 'Success' || !Array.isArray(result.PostOffice)) return { status: 'unavailable', states: [] }

    const states = [...new Set(result.PostOffice.flatMap((office: unknown) => {
      if (!isRecord(office) || typeof office.State !== 'string') return []
      return [office.State.trim()]
    }))]
    return states.length ? { status: 'valid', states, offices: result.PostOffice } : { status: 'unavailable', states: [] }
  } catch {
    return { status: 'unavailable', states: [] }
  }
}

export async function lookupIndiaPincode(pincode: string): Promise<IndiaPincodeLookup> {
  const lookup = await lookupPincode(pincode)
  return lookup.status === 'valid'
    ? { status: 'valid', states: lookup.states }
    : { status: lookup.status, states: [] }
}

export async function lookupBengaluruPincode(pincode: string): Promise<PincodeLookup> {
  const lookup = await lookupPincode(pincode)
  if (lookup.status !== 'valid') return lookup.status

  const belongsToBengaluru = lookup.offices?.some((office: unknown) => {
    if (!isRecord(office) || typeof office.District !== 'string' || typeof office.State !== 'string') return false

    const district = office.District.trim().toLowerCase().replace(/bangalore/g, 'bengaluru')
    const state = office.State.trim().toLowerCase()
    return state === 'karnataka' && /^bengaluru(?:\s+urban)?$/.test(district)
  })

  return belongsToBengaluru ? 'valid' : 'outside'
}
