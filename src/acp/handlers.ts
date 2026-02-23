/**
 * ACP Offering Handlers
 * Handles natural language travel booking requests
 */

import { parseNaturalLanguage } from '../utils/natural-language-parser.js';
import { searchFlights } from '../flights/search.js';
import { searchHotels } from '../hotels/search.js';
import { bookFlight, TravelerInfo, PaymentInfo, detectCardVendor } from '../flights/book.js';
import { bookHotel, HotelGuestInfo, HotelPaymentInfo } from '../hotels/book.js';
import { calculateBookingCosts } from '../pricing/calculator.js';
import { searchTravel, bookCompleteTravel, generateItinerary } from '../travel-booking.js';

export interface ExecuteJobResult {
  deliverable: string;
  payableDetail?: any;
}

/**
 * Validate requirements before accepting job
 */
export function validateRequirements(requirements: any): { valid: boolean; reason?: string } {
  // Check required fields
  if (!requirements.request || typeof requirements.request !== 'string') {
    return { valid: false, reason: "Missing required field: 'request' (travel description)" };
  }

  if (!requirements.traveler) {
    return { valid: false, reason: "Missing required field: 'traveler' (passenger information)" };
  }

  const traveler = requirements.traveler;

  // Validate traveler info
  if (!traveler.firstName || traveler.firstName.length > 100) {
    return { valid: false, reason: "Invalid traveler first name" };
  }

  if (!traveler.lastName || traveler.lastName.length > 100) {
    return { valid: false, reason: "Invalid traveler last name" };
  }

  if (!traveler.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(traveler.email)) {
    return { valid: false, reason: "Invalid traveler email address" };
  }

  if (!traveler.phone) {
    return { valid: false, reason: "Missing traveler phone number" };
  }

  // Validate request length
  if (requirements.request.length > 500) {
    return { valid: false, reason: "Request too long (max 500 characters)" };
  }

  return { valid: true };
}

/**
 * Execute travel booking job
 */
export async function executeJob(requirements: any): Promise<ExecuteJobResult> {
  try {
    console.log('\n🎯 Processing travel booking request...');
    console.log(`   Request: "${requirements.request}"`);

    // Parse natural language request
    const parsed = parseNaturalLanguage(requirements.request);
    
    console.log(`   Detected type: ${parsed.type}`);
    console.log(`   Confidence: ${(parsed.confidence.overall * 100).toFixed(0)}%`);

    // Check if we have enough information
    if (parsed.missing && parsed.missing.length > 0) {
      return {
        deliverable: JSON.stringify({
          success: false,
          error: 'Incomplete request',
          message: `Please provide the following information: ${parsed.missing.join(', ')}`,
          missing: parsed.missing,
          parsed: {
            type: parsed.type,
            detected: {
              origin: parsed.origin,
              destination: parsed.destination,
              city: parsed.city,
              dates: {
                departure: parsed.departureDate,
                checkIn: parsed.checkInDate,
                checkOut: parsed.checkOutDate
              },
              budget: parsed.budget,
              passengers: parsed.passengers || parsed.adults
            }
          },
          suggestion: generateSuggestion(parsed)
        })
      };
    }

    // Determine if we should auto-book or return options
    const autoBook = requirements.autoBook === true;

    // Execute based on type
    if (parsed.type === 'flight') {
      return await handleFlightRequest(parsed, requirements.traveler, autoBook);
    } else if (parsed.type === 'hotel') {
      return await handleHotelRequest(parsed, requirements.traveler, autoBook);
    } else if (parsed.type === 'both') {
      return await handleCombinedRequest(parsed, requirements.traveler, autoBook);
    }

    return {
      deliverable: JSON.stringify({
        success: false,
        error: 'Unknown request type',
        message: 'Could not determine if you want a flight, hotel, or both. Please be more specific.'
      })
    };

  } catch (error: any) {
    console.error('❌ Job execution error:', error);
    
    return {
      deliverable: JSON.stringify({
        success: false,
        error: error.message || 'Booking failed',
        message: 'An error occurred while processing your request. Please try again or contact support.'
      })
    };
  }
}

/**
 * Handle flight-only requests
 */
async function handleFlightRequest(parsed: any, travelerInfo: any, autoBook: boolean) {
  console.log('✈️  Processing flight request...');

  // Search flights
  const flights = await searchFlights({
    origin: parsed.origin!,
    destination: parsed.destination!,
    departureDate: parsed.departureDate!,
    returnDate: parsed.returnDate,
    passengers: parsed.passengers || 1,
    cabin: parsed.cabin,
    maxResults: 10
  });

  if (flights.length === 0) {
    return {
      deliverable: JSON.stringify({
        success: false,
        message: 'No flights found for your dates. Please try different dates or routes.'
      })
    };
  }

  // Filter by budget if specified
  let filtered = flights;
  if (parsed.budget) {
    const maxPrice = parsed.budget.type === 'total' 
      ? parsed.budget.amount 
      : parsed.budget.amount * (parsed.passengers || 1);
    
    filtered = flights.filter(f => f.price <= maxPrice);
  }

  if (filtered.length === 0) {
    return {
      deliverable: JSON.stringify({
        success: false,
        message: `No flights found within your budget of $${parsed.budget?.amount}. Cheapest available: $${flights[0].price}`
      })
    };
  }

  // If auto-book, book the best option
  if (autoBook) {
    return await bookFlightOption(filtered[0], travelerInfo, parsed);
  }

  // Return options for user to choose
  const costs = calculateBookingCosts(filtered[0].price, undefined);
  
  return {
    deliverable: JSON.stringify({
      success: true,
      type: 'flight_options',
      message: `Found ${filtered.length} flights from ${parsed.origin} to ${parsed.destination}`,
      options: filtered.slice(0, 5).map((flight, index) => ({
        index: index + 1,
        airline: flight.airline,
        price: flight.price,
        duration: flight.duration,
        segments: flight.segments.length,
        route: flight.segments.map(s => 
          `${s.carrier}${s.flightNumber}: ${s.departure.airport}→${s.arrival.airport}`
        ).join(', ')
      })),
      pricing: {
        basePrice: costs.total,
        markup: costs.markup,
        totalPrice: costs.userPays,
        currency: 'USD'
      },
      next: 'Reply with the option number to book (e.g., "Book option 1")'
    })
  };
}

/**
 * Handle hotel-only requests
 */
async function handleHotelRequest(parsed: any, travelerInfo: any, autoBook: boolean) {
  console.log('🏨 Processing hotel request...');

  // Search hotels
  const hotels = await searchHotels({
    cityCode: parsed.cityCode!,
    checkInDate: parsed.checkInDate!,
    checkOutDate: parsed.checkOutDate!,
    adults: parsed.adults || 1,
    ratings: parsed.hotelRating,
    amenities: parsed.amenities
  });

  if (hotels.length === 0) {
    return {
      deliverable: JSON.stringify({
        success: false,
        message: 'No hotels found for your dates. Please try different dates or location.'
      })
    };
  }

  // Filter by budget and preferences
  let filtered = hotels;
  
  if (parsed.budget) {
    filtered = filtered.filter(h => h.price.perNight <= parsed.budget!.amount);
  }

  if (parsed.bedType && parsed.bedCount) {
    filtered = filtered.filter(h => 
      h.room.typeEstimated?.bedType === parsed.bedType &&
      h.room.typeEstimated?.beds === parsed.bedCount
    );
  }

  // If using location preference, sort by distance
  if (parsed.location) {
    filtered.sort((a, b) => 
      (a.distance?.value || 999) - (b.distance?.value || 999)
    );
  }

  if (filtered.length === 0) {
    return {
      deliverable: JSON.stringify({
        success: false,
        message: `No hotels found matching your requirements. ${hotels.length} available without filters.`,
        suggestion: 'Try adjusting your budget or preferences'
      })
    };
  }

  // If auto-book, book the best option
  if (autoBook) {
    return await bookHotelOption(filtered[0], travelerInfo, parsed);
  }

  // Return options
  const costs = calculateBookingCosts(undefined, filtered[0].price.total);
  
  return {
    deliverable: JSON.stringify({
      success: true,
      type: 'hotel_options',
      message: `Found ${filtered.length} hotels in ${parsed.city || parsed.cityCode}`,
      options: filtered.slice(0, 5).map((hotel, index) => ({
        index: index + 1,
        name: hotel.name,
        rating: hotel.rating,
        pricePerNight: hotel.price.perNight,
        priceTotal: hotel.price.total,
        distance: hotel.distance ? `${hotel.distance.value} ${hotel.distance.unit}` : undefined,
        roomType: hotel.room.type,
        amenities: hotel.amenities?.slice(0, 5)
      })),
      pricing: {
        basePrice: costs.total,
        markup: costs.markup,
        totalPrice: costs.userPays,
        currency: 'USD'
      },
      next: 'Reply with the option number to book (e.g., "Book option 2")'
    })
  };
}

/**
 * Handle combined flight + hotel requests
 */
async function handleCombinedRequest(parsed: any, travelerInfo: any, autoBook: boolean) {
  console.log('🎫 Processing combined travel request...');

  const results = await searchTravel({
    origin: parsed.origin!,
    destination: parsed.destination!,
    departureDate: parsed.departureDate!,
    returnDate: parsed.returnDate,
    checkInDate: parsed.checkInDate!,
    checkOutDate: parsed.checkOutDate!,
    passengers: parsed.passengers || 1,
    maxBudget: parsed.budget?.amount,
    cabin: parsed.cabin,
    hotelRating: parsed.hotelRating
  });

  if (!results.bestCombination) {
    return {
      deliverable: JSON.stringify({
        success: false,
        message: 'No flight + hotel combinations found within your budget',
        details: {
          flightsFound: results.flights.length,
          hotelsFound: results.hotels.length
        },
        suggestion: 'Try increasing your budget or adjusting dates'
      })
    };
  }

  // If auto-book, book the best combination
  if (autoBook) {
    return await bookCombinedOption(
      results.bestCombination.flight,
      results.bestCombination.hotel,
      travelerInfo
    );
  }

  // Return best combination
  return {
    deliverable: JSON.stringify({
      success: true,
      type: 'travel_package',
      message: `Found complete travel package within your budget`,
      package: {
        flight: {
          airline: results.bestCombination.flight.airline,
          price: results.bestCombination.flight.price,
          duration: results.bestCombination.flight.duration,
          route: `${parsed.origin} → ${parsed.destination}`
        },
        hotel: {
          name: results.bestCombination.hotel.name,
          rating: results.bestCombination.hotel.rating,
          pricePerNight: results.bestCombination.hotel.price.perNight,
          priceTotal: results.bestCombination.hotel.price.total,
          nights: calculateNights(parsed.checkInDate!, parsed.checkOutDate!)
        },
        totalCost: results.bestCombination.totalCost,
        withinBudget: results.bestCombination.withinBudget
      },
      next: autoBook ? undefined : 'Reply "Confirm booking" to proceed'
    })
  };
}

/**
 * Book a flight option
 */
async function bookFlightOption(flight: any, travelerInfo: any, parsed: any) {
  console.log('📝 Booking flight...');

  const traveler: TravelerInfo = {
    firstName: travelerInfo.firstName,
    lastName: travelerInfo.lastName,
    email: travelerInfo.email,
    phone: parsePhone(travelerInfo.phone),
    dateOfBirth: travelerInfo.dateOfBirth || '1990-01-01', // Default if not provided
    gender: 'MALE' // Default
  };

  const payment: PaymentInfo = {
    cardNumber: process.env.PAYMENT_CARD_NUMBER!,
    expiryDate: process.env.PAYMENT_CARD_EXPIRY!,
    holderName: process.env.PAYMENT_CARD_NAME!,
    vendorCode: detectCardVendor(process.env.PAYMENT_CARD_NUMBER!)
  };

  const booking = await bookFlight(flight, [traveler], payment);
  const costs = calculateBookingCosts(booking.totalPrice.amount, undefined);

  return {
    deliverable: JSON.stringify({
      success: true,
      type: 'flight_booked',
      message: '✅ Flight booked successfully!',
      booking: {
        pnr: booking.pnr,
        eTicket: booking.eTicketNumber,
        confirmationCode: booking.bookingReference,
        flight: {
          route: `${parsed.origin} → ${parsed.destination}`,
          date: parsed.departureDate,
          airline: flight.airline
        },
        traveler: {
          name: `${traveler.firstName} ${traveler.lastName}`,
          email: traveler.email
        },
        pricing: {
          flightPrice: booking.totalPrice.amount,
          markup: costs.markup,
          totalPaid: costs.userPays,
          currency: booking.totalPrice.currency
        }
      },
      instructions: [
        'Check your email for e-ticket and booking confirmation',
        `Your PNR (booking reference): ${booking.pnr}`,
        'Use this PNR for online check-in 24 hours before departure'
      ]
    })
  };
}

/**
 * Book a hotel option
 */
async function bookHotelOption(hotel: any, travelerInfo: any, parsed: any) {
  console.log('📝 Booking hotel...');

  const guest: HotelGuestInfo = {
    firstName: travelerInfo.firstName,
    lastName: travelerInfo.lastName,
    email: travelerInfo.email,
    phone: parsePhone(travelerInfo.phone)
  };

  const payment: HotelPaymentInfo = {
    cardNumber: process.env.PAYMENT_CARD_NUMBER!,
    expiryDate: process.env.PAYMENT_CARD_EXPIRY!,
    holderName: process.env.PAYMENT_CARD_NAME!,
    vendorCode: detectCardVendor(process.env.PAYMENT_CARD_NUMBER!) as any
  };

  const booking = await bookHotel(hotel, [guest], payment);
  const costs = calculateBookingCosts(undefined, booking.totalPrice.amount);

  return {
    deliverable: JSON.stringify({
      success: true,
      type: 'hotel_booked',
      message: '✅ Hotel booked successfully!',
      booking: {
        confirmationNumber: booking.confirmationNumber,
        hotel: {
          name: booking.hotelName,
          address: booking.hotelAddress,
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
          nights: calculateNights(booking.checkIn, booking.checkOut)
        },
        room: {
          type: booking.roomDetails.type,
          description: booking.roomDetails.description
        },
        guest: {
          name: `${guest.firstName} ${guest.lastName}`,
          email: guest.email
        },
        pricing: {
          hotelPrice: booking.totalPrice.amount,
          perNight: booking.totalPrice.amount / calculateNights(booking.checkIn, booking.checkOut),
          markup: costs.markup,
          totalPaid: costs.userPays,
          currency: booking.totalPrice.currency
        }
      },
      instructions: [
        'Check your email for hotel confirmation',
        `Confirmation code: ${booking.confirmationNumber}`,
        `Check-in: ${booking.checkIn} (after 3:00 PM)`,
        `Check-out: ${booking.checkOut} (before 12:00 PM)`
      ]
    })
  };
}

/**
 * Book combined flight + hotel
 */
async function bookCombinedOption(flight: any, hotel: any, travelerInfo: any) {
  console.log('📝 Booking complete travel package...');

  const traveler: TravelerInfo = {
    firstName: travelerInfo.firstName,
    lastName: travelerInfo.lastName,
    email: travelerInfo.email,
    phone: parsePhone(travelerInfo.phone),
    dateOfBirth: travelerInfo.dateOfBirth || '1990-01-01',
    gender: 'MALE'
  };

  const payment: PaymentInfo = {
    cardNumber: process.env.PAYMENT_CARD_NUMBER!,
    expiryDate: process.env.PAYMENT_CARD_EXPIRY!,
    holderName: process.env.PAYMENT_CARD_NAME!,
    vendorCode: detectCardVendor(process.env.PAYMENT_CARD_NUMBER!)
  };

  const booking = await bookCompleteTravel(flight, hotel, [traveler], payment);
  const itinerary = generateItinerary(booking);

  return {
    deliverable: JSON.stringify({
      success: true,
      type: 'travel_package_booked',
      message: '✅ Complete travel package booked!',
      booking: {
        flight: {
          pnr: booking.flight.pnr,
          eTicket: booking.flight.eTicketNumber
        },
        hotel: {
          confirmationNumber: booking.hotel.confirmationNumber,
          name: booking.hotel.hotelName
        },
        pricing: booking.pricing,
        itinerary: itinerary
      },
      instructions: [
        'Check your email for all confirmations',
        'Keep your PNR and hotel confirmation codes safe',
        'Arrive at airport 2 hours before departure'
      ]
    })
  };
}

/**
 * Helper: Generate suggestion for incomplete requests
 */
function generateSuggestion(parsed: any): string {
  if (!parsed.departureDate && !parsed.checkInDate) {
    return 'Please specify your travel dates (e.g., "March 15-17" or "next week")';
  }
  if (!parsed.origin && parsed.type !== 'hotel') {
    return 'Please specify your departure city/airport (e.g., "from LAX" or "from Los Angeles")';
  }
  if (!parsed.destination && !parsed.city) {
    return 'Please specify your destination (e.g., "to NYC" or "in New York")';
  }
  return 'Please provide more details about your trip';
}

/**
 * Helper: Parse phone number
 */
function parsePhone(phone: string): { countryCode: string; number: string } {
  const cleaned = phone.replace(/[^\d+]/g, '');
  if (cleaned.startsWith('+')) {
    return {
      countryCode: cleaned.substring(1, cleaned.indexOf('-') > 0 ? cleaned.indexOf('-') : 2),
      number: cleaned.substring(cleaned.indexOf('-') > 0 ? cleaned.indexOf('-') + 1 : 2)
    };
  }
  return { countryCode: '1', number: cleaned };
}

/**
 * Helper: Calculate nights
 */
function calculateNights(checkIn: string, checkOut: string): number {
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  return Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}
