/**
 * Travel Booking ACP Runtime
 * Handles incoming booking requests from ACP marketplace
 */

import { parseNaturalLanguageRequest } from '../../../src/utils/natural-language-parser';
import { searchFlights } from '../../../src/flights/search';
import { searchHotels } from '../../../src/hotels/search';
import { bookFlight } from '../../../src/flights/book';
import { bookHotel } from '../../../src/hotels/book';
import { calculatePricing } from '../../../src/pricing/calculator';
import { 
  validateBookingRequest,
  logACPJob,
  checkACPJobRateLimit,
  initSecurity 
} from '../../../src/security';

interface ACPJob {
  jobId: string;
  buyerWallet: string;
  payment: {
    amount: number;
    currency: string;
    transactionHash: string;
  };
  input: {
    message: string;
    metadata?: any;
  };
}

interface ACPJobResult {
  success: boolean;
  output?: any;
  error?: {
    code: string;
    message: string;
  };
}

/**
 * Process ACP job
 */
export async function processJob(job: ACPJob): Promise<ACPJobResult> {
  // Initialize security
  initSecurity();
  
  // Log job received
  logACPJob({
    jobId: job.jobId,
    walletAddress: job.buyerWallet,
    offeringId: 'travel-booking',
    action: 'received',
    details: {
      payment: job.payment,
      inputLength: job.input.message.length
    }
  });
  
  try {
    // Check rate limit
    const rateLimitCheck = checkACPJobRateLimit(job.buyerWallet);
    if (!rateLimitCheck.allowed) {
      throw new Error(`Rate limit exceeded. Retry in ${Math.round(rateLimitCheck.retryAfter! / 1000)}s`);
    }
    
    // Parse natural language request
    const parsed = parseNaturalLanguageRequest(job.input.message);
    
    if (parsed.confidence < 50) {
      throw new Error(`Unable to understand request. Please provide more details. Missing: ${parsed.missing.join(', ')}`);
    }
    
    // Log job started
    logACPJob({
      jobId: job.jobId,
      walletAddress: job.buyerWallet,
      offeringId: 'travel-booking',
      action: 'started',
      details: {
        parsedType: parsed.type,
        confidence: parsed.confidence
      }
    });
    
    let result: any;
    
    // Route based on booking type
    if (parsed.type === 'flight') {
      result = await processFlightBooking(parsed, job);
    } else if (parsed.type === 'hotel') {
      result = await processHotelBooking(parsed, job);
    } else if (parsed.type === 'combined') {
      result = await processCombinedBooking(parsed, job);
    } else {
      throw new Error(`Unsupported booking type: ${parsed.type}`);
    }
    
    // Log job completed
    logACPJob({
      jobId: job.jobId,
      walletAddress: job.buyerWallet,
      offeringId: 'travel-booking',
      action: 'completed',
      details: {
        bookingType: parsed.type,
        totalPrice: result.pricing?.total
      }
    });
    
    return {
      success: true,
      output: result
    };
    
  } catch (error: any) {
    // Log job failed
    logACPJob({
      jobId: job.jobId,
      walletAddress: job.buyerWallet,
      offeringId: 'travel-booking',
      action: 'failed',
      errorMessage: error.message
    });
    
    return {
      success: false,
      error: {
        code: error.code || 'PROCESSING_ERROR',
        message: error.message
      }
    };
  }
}

/**
 * Process flight booking
 */
async function processFlightBooking(parsed: any, job: ACPJob): Promise<any> {
  // Search flights
  const flights = await searchFlights({
    origin: parsed.origin,
    destination: parsed.destination,
    departureDate: parsed.departureDate,
    returnDate: parsed.returnDate,
    adults: parsed.guests || 1
  });
  
  if (!flights || flights.length === 0) {
    throw new Error('No flights found for the specified route and dates');
  }
  
  // Select best flight (lowest price)
  const bestFlight = flights[0];
  
  // Calculate pricing
  const pricing = calculatePricing(parseFloat(bestFlight.price.total), 'flight');
  
  // Validate payment
  if (job.payment.amount < pricing.userPays) {
    throw new Error(`Insufficient payment. Required: ${pricing.userPays} USDC, Received: ${job.payment.amount} USDC`);
  }
  
  // Book flight (if payment card configured)
  // For now, return search results with booking instructions
  return {
    status: 'success',
    booking: {
      type: 'flight',
      pnr: 'PENDING', // Will be generated after real booking
      confirmation: 'https://booking-link',
      details: {
        origin: parsed.origin,
        destination: parsed.destination,
        departure: bestFlight.departure,
        arrival: bestFlight.arrival,
        airline: bestFlight.airline,
        flightNumber: bestFlight.flightNumber,
        passengers: parsed.guests || 1
      },
      pricing: {
        basePrice: pricing.baseCost,
        markup: pricing.markup,
        total: pricing.userPays,
        currency: 'USDC'
      }
    }
  };
}

/**
 * Process hotel booking
 */
async function processHotelBooking(parsed: any, job: ACPJob): Promise<any> {
  // Search hotels
  const hotels = await searchHotels({
    cityCode: parsed.cityCode || parsed.city,
    checkInDate: parsed.checkIn,
    checkOutDate: parsed.checkOut,
    adults: parsed.guests || 1
  });
  
  if (!hotels || hotels.length === 0) {
    throw new Error('No hotels found for the specified location and dates');
  }
  
  // Select best hotel (lowest price)
  const bestHotel = hotels[0];
  
  // Calculate pricing
  const pricing = calculatePricing(parseFloat(bestHotel.price), 'hotel');
  
  // Validate payment
  if (job.payment.amount < pricing.userPays) {
    throw new Error(`Insufficient payment. Required: ${pricing.userPays} USDC, Received: ${job.payment.amount} USDC`);
  }
  
  // Book hotel (if payment card configured)
  // For now, return search results with booking instructions
  return {
    status: 'success',
    booking: {
      type: 'hotel',
      confirmationCode: 'PENDING',
      confirmation: 'https://booking-link',
      details: {
        name: bestHotel.name,
        address: bestHotel.address,
        checkIn: parsed.checkIn,
        checkOut: parsed.checkOut,
        guests: parsed.guests || 1,
        roomType: bestHotel.roomType || 'Standard'
      },
      pricing: {
        basePrice: pricing.baseCost,
        markup: pricing.markup,
        total: pricing.userPays,
        currency: 'USDC'
      }
    }
  };
}

/**
 * Process combined booking (flight + hotel)
 */
async function processCombinedBooking(parsed: any, job: ACPJob): Promise<any> {
  // Process flight and hotel separately
  const flightResult = await processFlightBooking(parsed, job);
  const hotelResult = await processHotelBooking(parsed, job);
  
  return {
    status: 'success',
    booking: {
      type: 'combined',
      flight: flightResult.booking,
      hotel: hotelResult.booking,
      pricing: {
        flightTotal: flightResult.booking.pricing.total,
        hotelTotal: hotelResult.booking.pricing.total,
        total: flightResult.booking.pricing.total + hotelResult.booking.pricing.total,
        currency: 'USDC'
      }
    }
  };
}

/**
 * Start ACP runtime server
 */
export async function startRuntime() {
  console.log('🚀 Travel Booking ACP Runtime starting...');
  
  initSecurity();
  
  console.log('✅ Security initialized');
  console.log('📡 Listening for ACP jobs...');
  console.log('');
  console.log('Configuration:');
  console.log('  - Offering: travel-booking');
  console.log('  - Agent: Clawbaby (1594)');
  console.log('  - Wallet: 0xccf94caB32491D18D3bbE54854Fe33114A24BaB1');
  console.log('');
  
  // TODO: Integrate with actual ACP runtime SDK
  // For now, this is a placeholder structure
}

// Run if called directly
if (require.main === module) {
  startRuntime().catch(console.error);
}
