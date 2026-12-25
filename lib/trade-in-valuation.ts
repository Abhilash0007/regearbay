export const tradeInConditionMultipliers = {
  'Like new': 1.10,
  'Very good': 1.05,
  Good: 1,
  Fair: 0.70,
  'Not working': 0.20,
} as const

export type TradeInCondition = keyof typeof tradeInConditionMultipliers

export function calculateTradeInEstimate(
  basePrice: number | null | undefined,
  condition: string,
): number | null {
  if (
    typeof basePrice !== 'number' ||
    !Number.isFinite(basePrice) ||
    basePrice <= 0 ||
    !Object.prototype.hasOwnProperty.call(tradeInConditionMultipliers, condition)
  ) {
    return null
  }

  const multiplier =
    tradeInConditionMultipliers[condition as TradeInCondition]

  return Math.round(basePrice * multiplier)
}
