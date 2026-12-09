import 'server-only'

export type ShippingQuoteInput = {
  originPincode: string | null
  destinationPincode: string
  productPrice: number
  sellerShippingFee: number
  handlingDays: number
}

export type ShippingQuote = {
  available: boolean
  fee: number
  handlingDays: number
  estimatedDelivery: string | null
  provider: string
}

export interface ShippingProvider {
  quote(input: ShippingQuoteInput): Promise<ShippingQuote>
}

export const sellerConfiguredShippingProvider: ShippingProvider = {
  async quote(input) {
    return {
      available: true,
      fee: input.sellerShippingFee,
      handlingDays: input.handlingDays,
      estimatedDelivery: null,
      provider: 'seller_configured',
    }
  },
}
