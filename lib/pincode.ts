import 'server-only'

type PincodeLookup = 'valid' | 'invalid' | 'outside' | 'unavailable'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export async function lookupBengaluruPincode(pincode: string): Promise<PincodeLookup> {
  try {
    const response = await fetch(`https://api.postalpincode.in/pincode/${encodeURIComponent(pincode)}`, {
      next: { revalidate: 86_400 },
      signal: AbortSignal.timeout(8_000),
    })
    if (!response.ok) return 'unavailable'

    const payload: unknown = await response.json()
    if (!Array.isArray(payload) || !payload.length || !isRecord(payload[0])) return 'unavailable'

    const result = payload[0]
    if (result.Status === 'Error') return 'invalid'
    if (result.Status !== 'Success' || !Array.isArray(result.PostOffice)) return 'unavailable'

    const belongsToBengaluru = result.PostOffice.some((office: unknown) => {
      if (!isRecord(office)) return false
      if (typeof office.District !== 'string' || typeof office.State !== 'string') return false

      const district = office.District.trim().toLowerCase().replace(/bangalore/g, 'bengaluru')
      const state = office.State.trim().toLowerCase()
      return state === 'karnataka' && /^bengaluru(?:\s+urban)?$/.test(district)
    })

    return belongsToBengaluru ? 'valid' : 'outside'
  } catch {
    return 'unavailable'
  }
}
