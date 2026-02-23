/**
 * Flight Search - Amadeus API Integration
 * Searches for available flights and returns pricing options
 */

import Amadeus from 'amadeus';

export interface FlightSearchParams {
  origin: string;          // Airport code (e.g., "LAX")
  destination: string;     // Airport code (e.g., "JFK")
  departureDate: string;   // YYYY-MM-DD
  returnDate?: string;     // YYYY-MM-DD (optional for round-trip)
  passengers: number;      // Number of travelers
  cabin?: 'ECONOMY' | 'PREMIUM_ECONOMY' | 'BUSINESS' | 'FIRST';
  maxResults?: number;     // Max flights to return (default: 50)
}

export interface FlightOffer {
  id: string;
  price: number;
  currency: string;
  airline: string;
  duration: string;
  segments: FlightSegment[];
  bookingClass: string;
  seatsAvailable: number;
}

export interface FlightSegment {
  departure: {
    airport: string;
    terminal?: string;
    time: string;
  };
  arrival: {
    airport: string;
    terminal?: string;
    time: string;
  };
  carrier: string;
  flightNumber: string;
  aircraft: string;
  duration: string;
}

/**
 * Search for flights using Amadeus API
 */
export async function searchFlights(params: FlightSearchParams): Promise<FlightOffer[]> {
  const amadeus = new Amadeus({
    clientId: process.env.AMADEUS_CLIENT_ID!,
    clientSecret: process.env.AMADEUS_CLIENT_SECRET!,
    hostname: process.env.AMADEUS_ENVIRONMENT === 'production' 
      ? 'production' 
      : 'test'
  });

  try {
    console.log(`🔍 Searching flights: ${params.origin} → ${params.destination}`);
    
    const response = await amadeus.shopping.flightOffersSearch.get({
      originLocationCode: params.origin,
      destinationLocationCode: params.destination,
      departureDate: params.departureDate,
      returnDate: params.returnDate,
      adults: params.passengers.toString(),
      travelClass: params.cabin || 'ECONOMY',
      max: (params.maxResults || 50).toString(),
      currencyCode: 'USD'
    });

    const flights: FlightOffer[] = response.data.map((offer: any) => ({
      id: offer.id,
      price: parseFloat(offer.price.total),
      currency: offer.price.currency,
      airline: offer.validatingAirlineCodes[0],
      duration: offer.itineraries[0].duration,
      segments: offer.itineraries[0].segments.map((seg: any) => ({
        departure: {
          airport: seg.departure.iataCode,
          terminal: seg.departure.terminal,
          time: seg.departure.at
        },
        arrival: {
          airport: seg.arrival.iataCode,
          terminal: seg.arrival.terminal,
          time: seg.arrival.at
        },
        carrier: seg.carrierCode,
        flightNumber: seg.number,
        aircraft: seg.aircraft?.code || 'Unknown',
        duration: seg.duration
      })),
      bookingClass: offer.travelerPricings[0].fareDetailsBySegment[0].cabin,
      seatsAvailable: offer.numberOfBookableSeats || 9
    }));

    console.log(`✅ Found ${flights.length} flights`);
    return flights.sort((a, b) => a.price - b.price); // Sort by price

  } catch (error: any) {
    console.error('❌ Flight search error:', error.response?.data || error.message);
    throw new Error(`Flight search failed: ${error.response?.data?.errors?.[0]?.detail || error.message}`);
  }
}

/**
 * Get detailed information about a specific flight offer
 */
export async function getFlightDetails(offerId: string): Promise<any> {
  const amadeus = new Amadeus({
    clientId: process.env.AMADEUS_CLIENT_ID!,
    clientSecret: process.env.AMADEUS_CLIENT_SECRET!,
    hostname: process.env.AMADEUS_ENVIRONMENT === 'production' ? 'production' : 'test'
  });

  try {
    const response = await amadeus.shopping.flightOffers.get({
      flightOfferId: offerId
    });

    return response.data;
  } catch (error: any) {
    console.error('❌ Get flight details error:', error);
    throw new Error('Failed to get flight details');
  }
}

/**
 * Verify flight price is still valid before booking
 */
export async function verifyFlightPrice(flightOffer: any): Promise<any> {
  const amadeus = new Amadeus({
    clientId: process.env.AMADEUS_CLIENT_ID!,
    clientSecret: process.env.AMADEUS_CLIENT_SECRET!,
    hostname: process.env.AMADEUS_ENVIRONMENT === 'production' ? 'production' : 'test'
  });

  try {
    console.log('💰 Verifying flight price...');
    
    const response = await amadeus.shopping.flightOffers.pricing.post({
      data: {
        type: 'flight-offers-pricing',
        flightOffers: [flightOffer]
      }
    });

    const updatedPrice = parseFloat(response.data.flightOffers[0].price.total);
    const originalPrice = parseFloat(flightOffer.price.total);

    if (updatedPrice !== originalPrice) {
      console.log(`⚠️  Price changed: $${originalPrice} → $${updatedPrice}`);
    } else {
      console.log(`✅ Price confirmed: $${updatedPrice}`);
    }

    return response.data.flightOffers[0];
  } catch (error: any) {
    console.error('❌ Price verification error:', error);
    throw new Error('Failed to verify flight price');
  }
}
