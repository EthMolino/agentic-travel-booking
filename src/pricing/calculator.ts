/**
 * Pricing Calculator
 * Calculates markup and total price for travel bookings
 */

export interface PricingBreakdown {
  basePrice: number;
  markup: number;
  markupPercentage: number;
  totalPrice: number;
  currency: string;
}

export interface BookingCosts {
  flight?: number;
  hotel?: number;
  total: number;
  markup: number;
  userPays: number;
  ourProfit: number;
  acpFee: number;
  netProfit: number;
  currency: string;
}

/**
 * Calculate markup on base price
 */
export function calculateMarkup(basePrice: number, currency: string = 'USD'): PricingBreakdown {
  const MARKUP_PERCENTAGE = parseFloat(process.env.MARKUP_PERCENTAGE || '0.07'); // 7%
  const MIN_MARKUP = parseFloat(process.env.MIN_MARKUP_USD || '20');
  
  const markupAmount = Math.max(basePrice * MARKUP_PERCENTAGE, MIN_MARKUP);
  const totalPrice = basePrice + markupAmount;
  
  return {
    basePrice,
    markup: markupAmount,
    markupPercentage: MARKUP_PERCENTAGE * 100,
    totalPrice,
    currency
  };
}

/**
 * Calculate complete booking costs including ACP fees
 */
export function calculateBookingCosts(
  flightPrice?: number,
  hotelPrice?: number,
  currency: string = 'USD'
): BookingCosts {
  const baseTotal = (flightPrice || 0) + (hotelPrice || 0);
  const pricing = calculateMarkup(baseTotal, currency);
  
  // ACP takes 2% of total
  const acpFeePercentage = 0.02;
  const acpFee = pricing.totalPrice * acpFeePercentage;
  
  const netProfit = pricing.markup - acpFee;
  
  return {
    flight: flightPrice,
    hotel: hotelPrice,
    total: baseTotal,
    markup: pricing.markup,
    userPays: pricing.totalPrice,
    ourProfit: pricing.markup,
    acpFee,
    netProfit,
    currency
  };
}

/**
 * Format price for display
 */
export function formatPrice(amount: number, currency: string = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount);
}

/**
 * Calculate profit margin percentage
 */
export function calculateProfitMargin(basePrice: number, sellPrice: number): number {
  if (basePrice === 0) return 0;
  return ((sellPrice - basePrice) / basePrice) * 100;
}

/**
 * Example pricing calculation
 */
export function examplePricing() {
  console.log('\n💰 Pricing Example:\n');
  
  const flightPrice = 350;
  const hotelPrice = 400;
  
  const costs = calculateBookingCosts(flightPrice, hotelPrice);
  
  console.log('Base Costs:');
  console.log(`  Flight: ${formatPrice(costs.flight!)}`);
  console.log(`  Hotel: ${formatPrice(costs.hotel!)}`);
  console.log(`  Total: ${formatPrice(costs.total)}`);
  console.log('');
  console.log('Pricing:');
  console.log(`  Our Markup (7%): ${formatPrice(costs.markup)}`);
  console.log(`  User Pays: ${formatPrice(costs.userPays)}`);
  console.log('');
  console.log('Revenue:');
  console.log(`  Gross Profit: ${formatPrice(costs.ourProfit)}`);
  console.log(`  ACP Fee (2%): -${formatPrice(costs.acpFee)}`);
  console.log(`  Net Profit: ${formatPrice(costs.netProfit)}`);
  console.log('');
  console.log(`Margin: ${calculateProfitMargin(costs.total, costs.userPays).toFixed(2)}%`);
  console.log('');
}

/**
 * Check if price is within budget
 */
export function isWithinBudget(
  totalPrice: number,
  userBudget: number,
  allowOverage: number = 0
): boolean {
  return totalPrice <= userBudget + allowOverage;
}

/**
 * Split budget between flight and hotel
 */
export function splitBudget(
  totalBudget: number,
  flightRatio: number = 0.6
): { flight: number; hotel: number } {
  const pricing = calculateMarkup(totalBudget);
  const baseTotal = pricing.basePrice;  // Remove markup from budget
  
  return {
    flight: baseTotal * flightRatio,
    hotel: baseTotal * (1 - flightRatio)
  };
}
