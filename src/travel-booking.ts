/**
 * Complete Travel Booking Service
 * Combines flight and hotel booking with pricing
 */

import { searchFlights, FlightSearchParams, FlightOffer } from './flights/search.js';
import { bookFlight, TravelerInfo, PaymentInfo, FlightBookingResult } from './flights/book.js';
import { searchHotels, HotelSearchParams, HotelOffer } from './hotels/search.js';
import { bookHotel, HotelGuestInfo, HotelPaymentInfo, HotelBookingResult } from './hotels/book.js';
import { calculateBookingCosts, splitBudget } from './pricing/calculator.js';

export interface TravelSearchParams {
  // Flight details
  origin: string;
  destination: string;
  departureDate: string;
  returnDate?: string;
  
  // Hotel details
  checkInDate: string;
  checkOutDate: string;
  
  // Travelers
  passengers: number;
  
  // Budget
  maxBudget?: number;
  
  // Preferences
  cabin?: 'ECONOMY' | 'PREMIUM_ECONOMY' | 'BUSINESS' | 'FIRST';
  hotelRating?: string[];
}

export interface TravelSearchResults {
  flights: FlightOffer[];
  hotels: HotelOffer[];
  bestCombination?: {
    flight: FlightOffer;
    hotel: HotelOffer;
    totalCost: number;
    withinBudget: boolean;
  };
}

export interface CompleteTravelBooking {
  success: boolean;
  flight: FlightBookingResult;
  hotel: HotelBookingResult;
  totalCost: number;
  pricing: {
    baseTotal: number;
    markup: number;
    userPaid: number;
    netProfit: number;
  };
}

/**
 * Search for both flights and hotels
 */
export async function searchTravel(params: TravelSearchParams): Promise<TravelSearchResults> {
  console.log('\n🔍 Searching for complete travel package...\n');
  
  try {
    // Search flights and hotels in parallel
    const [flights, hotels] = await Promise.all([
      searchFlights({
        origin: params.origin,
        destination: params.destination,
        departureDate: params.departureDate,
        returnDate: params.returnDate,
        passengers: params.passengers,
        cabin: params.cabin,
        maxResults: 10
      }),
      searchHotels({
        cityCode: params.destination,
        checkInDate: params.checkInDate,
        checkOutDate: params.checkOutDate,
        adults: params.passengers,
        ratings: params.hotelRating
      })
    ]);

    console.log(`✅ Found ${flights.length} flights and ${hotels.length} hotels\n`);

    // Find best combination within budget
    let bestCombination;
    if (params.maxBudget && flights.length > 0 && hotels.length > 0) {
      bestCombination = findBestCombination(flights, hotels, params.maxBudget);
    }

    return {
      flights,
      hotels,
      bestCombination
    };
  } catch (error: any) {
    console.error('❌ Travel search failed:', error.message);
    throw error;
  }
}

/**
 * Book complete travel package (flight + hotel)
 */
export async function bookCompleteTravel(
  flight: FlightOffer,
  hotel: HotelOffer,
  travelers: TravelerInfo[],
  payment: PaymentInfo
): Promise<CompleteTravelBooking> {
  console.log('\n📦 Booking complete travel package...\n');

  try {
    // Book flight first
    console.log('1️⃣  Booking flight...');
    const flightBooking = await bookFlight(flight, travelers, payment);
    console.log(`✅ Flight booked: ${flightBooking.pnr}\n`);

    // Convert traveler info to hotel guest info
    const hotelGuests: HotelGuestInfo[] = travelers.map(t => ({
      firstName: t.firstName,
      lastName: t.lastName,
      email: t.email,
      phone: t.phone
    }));

    // Convert payment info
    const hotelPayment: HotelPaymentInfo = {
      cardNumber: payment.cardNumber,
      expiryDate: payment.expiryDate,
      holderName: payment.holderName,
      cvv: payment.cvv,
      vendorCode: payment.vendorCode
    };

    // Book hotel
    console.log('2️⃣  Booking hotel...');
    const hotelBooking = await bookHotel(hotel, hotelGuests, hotelPayment);
    console.log(`✅ Hotel booked: ${hotelBooking.confirmationNumber}\n`);

    // Calculate pricing
    const costs = calculateBookingCosts(
      flightBooking.totalPrice.amount,
      hotelBooking.totalPrice.amount
    );

    console.log('💰 Booking complete!');
    console.log(`   Total cost: $${costs.userPays.toFixed(2)}`);
    console.log(`   Net profit: $${costs.netProfit.toFixed(2)}\n`);

    return {
      success: true,
      flight: flightBooking,
      hotel: hotelBooking,
      totalCost: costs.userPays,
      pricing: {
        baseTotal: costs.total,
        markup: costs.markup,
        userPaid: costs.userPays,
        netProfit: costs.netProfit
      }
    };
  } catch (error: any) {
    console.error('❌ Complete travel booking failed:', error.message);
    throw error;
  }
}

/**
 * Find best flight + hotel combination within budget
 */
function findBestCombination(
  flights: FlightOffer[],
  hotels: HotelOffer[],
  budget: number
): TravelSearchResults['bestCombination'] {
  const budgetSplit = splitBudget(budget);
  
  // Find flights within flight budget
  const affordableFlights = flights.filter(f => f.price <= budgetSplit.flight);
  
  if (affordableFlights.length === 0) {
    return undefined;
  }

  // Get cheapest flight
  const bestFlight = affordableFlights[0];
  
  // Calculate remaining budget for hotel
  const remainingForHotel = budget - bestFlight.price;
  
  // Find hotels within remaining budget
  const affordableHotels = hotels.filter(h => h.price.total <= remainingForHotel);
  
  if (affordableHotels.length === 0) {
    return undefined;
  }

  // Get best value hotel (consider rating vs price)
  const bestHotel = affordableHotels[0];
  
  const totalCost = bestFlight.price + bestHotel.price.total;
  const costs = calculateBookingCosts(bestFlight.price, bestHotel.price.total);
  
  return {
    flight: bestFlight,
    hotel: bestHotel,
    totalCost: costs.userPays,
    withinBudget: costs.userPays <= budget
  };
}

/**
 * Generate itinerary text
 */
export function generateItinerary(booking: CompleteTravelBooking): string {
  const flight = booking.flight;
  const hotel = booking.hotel;
  
  return `
╔════════════════════════════════════════════════╗
║        YOUR TRAVEL ITINERARY                   ║
╚════════════════════════════════════════════════╝

FLIGHT DETAILS:
  Booking Reference: ${flight.pnr}
  E-Ticket: ${flight.eTicketNumber || 'Pending'}
  Price: ${flight.totalPrice.currency} ${flight.totalPrice.amount}

HOTEL DETAILS:
  Hotel: ${hotel.hotelName}
  Address: ${hotel.hotelAddress}
  Confirmation: ${hotel.confirmationNumber}
  Check-in: ${hotel.checkIn}
  Check-out: ${hotel.checkOut}
  Room: ${hotel.roomDetails.type}
  Price: ${hotel.totalPrice.currency} ${hotel.totalPrice.amount}

TOTAL PAID: ${flight.totalPrice.currency} ${booking.totalCost}

Important: Save this itinerary. Check your email for detailed confirmations.
  `.trim();
}
