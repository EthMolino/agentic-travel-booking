/**
 * Natural Language Parser for Travel Requests
 * Converts natural language to structured search parameters
 */

import { FlightSearchParams } from '../flights/search.js';
import { HotelSearchParams } from '../hotels/search.js';

export interface ParsedTravelRequest {
  type: 'flight' | 'hotel' | 'both';
  
  // Flight details
  origin?: string;
  destination?: string;
  departureDate?: string;
  returnDate?: string;
  
  // Hotel details
  city?: string;
  cityCode?: string;
  location?: {
    latitude: number;
    longitude: number;
    description: string;
  };
  checkInDate?: string;
  checkOutDate?: string;
  
  // Common
  passengers?: number;
  adults?: number;
  children?: number;
  
  // Preferences
  budget?: {
    amount: number;
    type: 'total' | 'perNight' | 'perPerson';
    currency: string;
  };
  
  bedType?: 'KING' | 'QUEEN' | 'TWIN' | 'DOUBLE' | 'SINGLE';
  bedCount?: number;
  
  hotelRating?: number[];
  amenities?: string[];
  cabin?: 'ECONOMY' | 'PREMIUM_ECONOMY' | 'BUSINESS' | 'FIRST';
  
  // Confidence scores
  confidence: {
    overall: number;
    dates: number;
    location: number;
    requirements: number;
  };
  
  // Missing information
  missing?: string[];
}

/**
 * Main parser function
 */
export function parseNaturalLanguage(text: string): ParsedTravelRequest {
  const lower = text.toLowerCase();
  
  const result: ParsedTravelRequest = {
    type: determineRequestType(lower),
    confidence: {
      overall: 0,
      dates: 0,
      location: 0,
      requirements: 0
    },
    missing: []
  };
  
  // Parse all components
  const dates = parseDates(lower);
  const locations = parseLocations(lower);
  const guests = parseGuests(lower);
  const budget = parseBudget(lower);
  const preferences = parsePreferences(lower);
  
  // Apply parsed data
  if (dates.departure) result.departureDate = dates.departure;
  if (dates.return) result.returnDate = dates.return;
  if (dates.checkIn) result.checkInDate = dates.checkIn;
  if (dates.checkOut) result.checkOutDate = dates.checkOut;
  
  if (locations.origin) result.origin = locations.origin;
  if (locations.destination) result.destination = locations.destination;
  if (locations.city) result.city = locations.city;
  if (locations.cityCode) result.cityCode = locations.cityCode;
  if (locations.coordinates) result.location = locations.coordinates;
  
  if (guests.passengers) result.passengers = guests.passengers;
  if (guests.adults) result.adults = guests.adults;
  if (guests.children) result.children = guests.children;
  
  if (budget) result.budget = budget;
  
  if (preferences.bedType) result.bedType = preferences.bedType;
  if (preferences.bedCount) result.bedCount = preferences.bedCount;
  if (preferences.rating) result.hotelRating = preferences.rating;
  if (preferences.amenities) result.amenities = preferences.amenities;
  if (preferences.cabin) result.cabin = preferences.cabin;
  
  // Calculate confidence and missing info
  result.confidence = calculateConfidence(result);
  result.missing = findMissingInfo(result);
  
  return result;
}

/**
 * Determine if request is for flight, hotel, or both
 */
function determineRequestType(text: string): 'flight' | 'hotel' | 'both' {
  const hasFlightKeywords = /\b(flight|fly|airline|plane|ticket)\b/.test(text);
  const hasHotelKeywords = /\b(hotel|accommodation|stay|room|lodge)\b/.test(text);
  
  const hasRoute = /\bfrom\b.*\bto\b|\b→\b/.test(text);
  const hasAirportCodes = /\b[A-Z]{3}\b.*\b[A-Z]{3}\b/.test(text);
  
  if ((hasFlightKeywords || hasRoute || hasAirportCodes) && hasHotelKeywords) {
    return 'both';
  }
  
  if (hasFlightKeywords || hasRoute || hasAirportCodes) {
    return 'flight';
  }
  
  if (hasHotelKeywords) {
    return 'hotel';
  }
  
  // Default based on structure
  if (hasRoute) return 'flight';
  return 'hotel'; // Default to hotel if ambiguous
}

/**
 * Parse dates from natural language
 */
function parseDates(text: string): {
  departure?: string;
  return?: string;
  checkIn?: string;
  checkOut?: string;
} {
  const result: any = {};
  
  // Match date patterns
  const datePatterns = [
    // "March 15" or "March 15th"
    /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(st|nd|rd|th)?\b/gi,
    // "15 March"
    /\b(\d{1,2})(st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/gi,
    // "2026-03-15" or "03/15/2026"
    /\b(\d{4})-(\d{2})-(\d{2})\b/g,
    /\b(\d{2})\/(\d{2})\/(\d{4})\b/g
  ];
  
  // Extract all dates
  const foundDates: string[] = [];
  
  // Look for ISO dates (YYYY-MM-DD)
  const isoMatches = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/g);
  if (isoMatches) {
    foundDates.push(...isoMatches);
  }
  
  // Look for month names
  const monthMatch = text.match(/\b(march|mar)\s+(\d{1,2})(-|to|\s+to\s+)(\d{1,2})/i);
  if (monthMatch) {
    const month = '03'; // Simplified - would expand for all months
    const year = new Date().getFullYear();
    const day1 = monthMatch[2].padStart(2, '0');
    const day2 = monthMatch[4].padStart(2, '0');
    foundDates.push(`${year}-${month}-${day1}`);
    foundDates.push(`${year}-${month}-${day2}`);
  }
  
  // Relative dates
  if (/\btomorrow\b/i.test(text)) {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    foundDates.push(formatDate(tomorrow));
  }
  
  if (/\bnext\s+week\b/i.test(text)) {
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    foundDates.push(formatDate(nextWeek));
  }
  
  // Assign dates based on context
  if (foundDates.length >= 2) {
    result.departure = foundDates[0];
    result.return = foundDates[1];
    result.checkIn = foundDates[0];
    result.checkOut = foundDates[1];
  } else if (foundDates.length === 1) {
    result.departure = foundDates[0];
    result.checkIn = foundDates[0];
  }
  
  return result;
}

/**
 * Parse locations (cities, airports, coordinates)
 */
function parseLocations(text: string): {
  origin?: string;
  destination?: string;
  city?: string;
  cityCode?: string;
  coordinates?: { latitude: number; longitude: number; description: string };
} {
  const result: any = {};
  
  // Airport codes (3 letters)
  const airportCodes = text.match(/\b([A-Z]{3})\b/g);
  if (airportCodes && airportCodes.length >= 2) {
    result.origin = airportCodes[0];
    result.destination = airportCodes[1];
  }
  
  // "from X to Y" pattern
  const routeMatch = text.match(/\bfrom\s+([a-z\s]+?)\s+to\s+([a-z\s]+?)(?:\s|,|$)/i);
  if (routeMatch) {
    result.origin = getCityCode(routeMatch[1].trim());
    result.destination = getCityCode(routeMatch[2].trim());
  }
  
  // City names
  const cityMatch = text.match(/\bin\s+([a-z\s]+?)(?:\s|,|for|near)/i);
  if (cityMatch) {
    const cityName = cityMatch[1].trim();
    result.city = cityName;
    result.cityCode = getCityCode(cityName);
  }
  
  // Specific locations within city
  if (/\bcity center\b|\bdowntown\b|\bmidtown\b/i.test(text)) {
    const city = result.cityCode || result.destination;
    if (city) {
      result.coordinates = getCityCenter(city);
    }
  }
  
  if (/\bnear airport\b/i.test(text)) {
    result.coordinates = { description: 'Near airport' } as any;
  }
  
  return result;
}

/**
 * Parse number of guests/passengers
 */
function parseGuests(text: string): {
  passengers?: number;
  adults?: number;
  children?: number;
} {
  const result: any = {};
  
  // "2 adults", "3 people", "solo"
  const adultsMatch = text.match(/(\d+)\s*(adult|people|passenger|person|guest)/i);
  if (adultsMatch) {
    result.adults = parseInt(adultsMatch[1]);
    result.passengers = result.adults;
  }
  
  if (/\bsolo\b|\balone\b|1\s*person/i.test(text)) {
    result.adults = 1;
    result.passengers = 1;
  }
  
  const childrenMatch = text.match(/(\d+)\s*(child|kid)/i);
  if (childrenMatch) {
    result.children = parseInt(childrenMatch[1]);
  }
  
  // Default to 1 if not specified
  if (!result.adults && !result.passengers) {
    result.adults = 1;
    result.passengers = 1;
  }
  
  return result;
}

/**
 * Parse budget constraints
 */
function parseBudget(text: string): {
  amount: number;
  type: 'total' | 'perNight' | 'perPerson';
  currency: string;
} | null {
  // "$250/night", "$250 per night", "under $1000 total"
  const budgetPatterns = [
    /\$(\d+)[\s\/]*(?:per\s*)?night/i,
    /\$(\d+)[\s\/]*(?:per\s*)?person/i,
    /(?:under|max|budget|up to)\s*\$(\d+)/i,
    /\$(\d+)\s*total/i
  ];
  
  for (const pattern of budgetPatterns) {
    const match = text.match(pattern);
    if (match) {
      const amount = parseInt(match[1]);
      let type: 'total' | 'perNight' | 'perPerson' = 'total';
      
      if (/night/i.test(match[0])) type = 'perNight';
      else if (/person/i.test(match[0])) type = 'perPerson';
      
      return {
        amount,
        type,
        currency: 'USD'
      };
    }
  }
  
  return null;
}

/**
 * Parse preferences (bed type, amenities, etc.)
 */
function parsePreferences(text: string): {
  bedType?: 'KING' | 'QUEEN' | 'TWIN' | 'DOUBLE' | 'SINGLE';
  bedCount?: number;
  rating?: number[];
  amenities?: string[];
  cabin?: 'ECONOMY' | 'PREMIUM_ECONOMY' | 'BUSINESS' | 'FIRST';
} {
  const result: any = {};
  
  // Bed types
  if (/\btwin\s*bed/i.test(text)) {
    result.bedType = 'TWIN';
    const bedCountMatch = text.match(/(\d+)\s*twin/i);
    if (bedCountMatch) result.bedCount = parseInt(bedCountMatch[1]);
  } else if (/\bking\s*bed/i.test(text)) {
    result.bedType = 'KING';
  } else if (/\bqueen\s*bed/i.test(text)) {
    result.bedType = 'QUEEN';
  } else if (/\bdouble\s*bed/i.test(text)) {
    result.bedType = 'DOUBLE';
  }
  
  // Hotel ratings
  const ratingMatch = text.match(/(\d)\s*star/i);
  if (ratingMatch) {
    const rating = parseInt(ratingMatch[1]);
    result.rating = [rating];
    
    // If they say "4 star or better", include 5 too
    if (/or\s*(better|higher|above)/i.test(text)) {
      result.rating = [rating, rating + 1].filter(r => r <= 5);
    }
  }
  
  // Amenities
  result.amenities = [];
  if (/\bwifi\b|\binternet\b/i.test(text)) result.amenities.push('WIFI');
  if (/\bpool\b|\bswimming/i.test(text)) result.amenities.push('POOL');
  if (/\bparking\b/i.test(text)) result.amenities.push('PARKING');
  if (/\bgym\b|\bfitness/i.test(text)) result.amenities.push('FITNESS_CENTER');
  if (/\bbreakfast\b/i.test(text)) result.amenities.push('BREAKFAST');
  if (/\bpet\b/i.test(text)) result.amenities.push('PETS_ALLOWED');
  
  // Flight cabin class
  if (/\bbusiness\s*class\b/i.test(text)) result.cabin = 'BUSINESS';
  else if (/\bfirst\s*class\b/i.test(text)) result.cabin = 'FIRST';
  else if (/\bpremium\s*economy\b/i.test(text)) result.cabin = 'PREMIUM_ECONOMY';
  else if (/\beconomy\b/i.test(text)) result.cabin = 'ECONOMY';
  
  return result;
}

/**
 * Calculate confidence scores
 */
function calculateConfidence(parsed: ParsedTravelRequest): ParsedTravelRequest['confidence'] {
  const scores = {
    overall: 0,
    dates: 0,
    location: 0,
    requirements: 0
  };
  
  // Date confidence
  if (parsed.type === 'flight' && parsed.departureDate) scores.dates += 0.5;
  if (parsed.type === 'hotel' && parsed.checkInDate && parsed.checkOutDate) scores.dates = 1.0;
  if (parsed.type === 'both' && parsed.departureDate && parsed.checkInDate) scores.dates = 0.8;
  
  // Location confidence
  if (parsed.type === 'flight' && parsed.origin && parsed.destination) scores.location = 1.0;
  if (parsed.type === 'hotel' && (parsed.cityCode || parsed.city)) scores.location = 1.0;
  if (parsed.type === 'both' && parsed.destination && parsed.cityCode) scores.location = 1.0;
  
  // Requirements confidence
  let reqCount = 0;
  if (parsed.passengers || parsed.adults) reqCount++;
  if (parsed.budget) reqCount++;
  if (parsed.bedType || parsed.cabin) reqCount++;
  scores.requirements = Math.min(reqCount / 3, 1.0);
  
  scores.overall = (scores.dates + scores.location + scores.requirements) / 3;
  
  return scores;
}

/**
 * Find missing critical information
 */
function findMissingInfo(parsed: ParsedTravelRequest): string[] {
  const missing: string[] = [];
  
  if (parsed.type === 'flight' || parsed.type === 'both') {
    if (!parsed.origin) missing.push('origin airport/city');
    if (!parsed.destination) missing.push('destination airport/city');
    if (!parsed.departureDate) missing.push('departure date');
  }
  
  if (parsed.type === 'hotel' || parsed.type === 'both') {
    if (!parsed.city && !parsed.cityCode) missing.push('hotel city/location');
    if (!parsed.checkInDate) missing.push('check-in date');
    if (!parsed.checkOutDate) missing.push('check-out date');
  }
  
  if (!parsed.passengers && !parsed.adults) missing.push('number of travelers');
  
  return missing;
}

/**
 * Convert city name to IATA code
 */
function getCityCode(cityName: string): string {
  const cityMap: Record<string, string> = {
    'new york': 'NYC',
    'nyc': 'NYC',
    'los angeles': 'LAX',
    'la': 'LAX',
    'chicago': 'CHI',
    'london': 'LON',
    'paris': 'PAR',
    'tokyo': 'TYO',
    'singapore': 'SIN',
    'dubai': 'DXB',
    'hong kong': 'HKG',
    'bangkok': 'BKK',
    'sydney': 'SYD',
    'san francisco': 'SFO',
    'miami': 'MIA',
    'las vegas': 'LAS',
    'seattle': 'SEA',
    'boston': 'BOS'
  };
  
  return cityMap[cityName.toLowerCase()] || cityName.toUpperCase().substring(0, 3);
}

/**
 * Get city center coordinates
 */
function getCityCenter(cityCode: string): { latitude: number; longitude: number; description: string } {
  const centers: Record<string, any> = {
    'NYC': { latitude: 40.7589, longitude: -73.9851, description: 'Times Square, Manhattan' },
    'LAX': { latitude: 34.0522, longitude: -118.2437, description: 'Downtown Los Angeles' },
    'LON': { latitude: 51.5074, longitude: -0.1278, description: 'Central London' },
    'PAR': { latitude: 48.8566, longitude: 2.3522, description: 'City Center Paris' }
  };
  
  return centers[cityCode] || { latitude: 0, longitude: 0, description: 'City center' };
}

/**
 * Format date to YYYY-MM-DD
 */
function formatDate(date: Date): string {
  return date.toISOString().split('T')[0];
}
