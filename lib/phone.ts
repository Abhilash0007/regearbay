export function getWhatsAppPhoneNumber(value: string | null | undefined): string | null {
  if (!value) return null

  let digits = value.replace(/\D/g, '')
  if (digits.startsWith('00')) digits = digits.slice(2)
  if (digits.length === 10) digits = `91${digits}`
  else if (digits.length === 11 && digits.startsWith('0')) digits = `91${digits.slice(1)}`
  else if (digits.length === 13 && digits.startsWith('910')) digits = `91${digits.slice(3)}`

  return /^\d{8,15}$/.test(digits) ? digits : null
}
