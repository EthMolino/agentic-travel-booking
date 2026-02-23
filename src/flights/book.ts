/**
 * Flight Booking - Amadeus API Integration
 * Complete flight booking with payment
 */

import Amadeus from 'amadeus';
import { verifyFlightPrice } from './search.js';

export interface TravelerInfo {
  id?: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;  // YYYY-MM-DD
  gender: 'MALE' | 'FEMALE';
  email: string;
  phone: {
    countryCode: string;  // e.g., "1" for US
    number: string;       // e.g., "5551234567"
  };
  documentType?: 'PASSPORT' | 'IDENTITY_CARD';
  documentNumber?: string;
  documentExpiry?: string;
  nationality?: string;
}

export interface PaymentInfo {
  cardNumber: string;
  expiryDate: string;    // YYYY-MM
  holderName: string;
  cvv?: string;
  vendorCode: 'VI' | 'CA' | 'AX' | 'DC';  // Visa, Mastercard, Amex, Discover
}

export interface FlightBookingResult {
  success: boolean;
  bookingId: string;
  pnr: string;           // Passenger Name Record
  eTicketNumber?: string;
  bookingReference: string;
  travelers: any[];
  flights: any[];
  totalPrice: {
    amount: number;
    currency: string;
  };
  status: string;
  createdAt: string;
  ticketingDeadline?: string;
}

/**
 * Book a flight with payment
 */
export async function bookFlight(
  flightOffer: any,
  travelers: TravelerInfo[],
  payment: PaymentInfo
): Promise<FlightBookingResult> {
  const amadeus = new Amadeus({
    clientId: process.env.AMADEUS_CLIENT_ID!,
    clientSecret: process.env.AMADEUS_CLIENT_SECRET!,
    hostname: process.env.AMADEUS_ENVIRONMENT === 'production' ? 'production' : 'test'
  });

  try {
    console.log('✈️  Starting flight booking...');

    // Step 1: Verify price is still valid
    console.log('💰 Verifying current price...');
    const verifiedOffer = await verifyFlightPrice(flightOffer);
    
    // Step 2: Format travelers for Amadeus
    const formattedTravelers = travelers.map((traveler, index) => ({
      id: (index + 1).toString(),
      dateOfBirth: traveler.dateOfBirth,
      name: {
        firstName: traveler.firstName.toUpperCase(),
        lastName: traveler.lastName.toUpperCase()
      },
      gender: traveler.gender,
      contact: {
        emailAddress: traveler.email,
        phones: [{
          deviceType: 'MOBILE',
          countryCallingCode: traveler.phone.countryCode,
          number: traveler.phone.number
        }]
      },
      documents: traveler.documentNumber ? [{
        documentType: traveler.documentType || 'PASSPORT',
        number: traveler.documentNumber,
        expiryDate: traveler.documentExpiry,
        issuanceCountry: traveler.nationality || 'US',
        nationality: traveler.nationality || 'US',
        holder: true
      }] : undefined
    }));

    // Step 3: Create flight order (booking)
    console.log('📝 Creating flight order...');
    
    const bookingResponse = await amadeus.booking.flightOrders.post({
      data: {
        type: 'flight-order',
        flightOffers: [verifiedOffer],
        travelers: formattedTravelers,
        remarks: {
          general: [{
            subType: 'GENERAL_MISCELLANEOUS',
            text: 'Booked via Virtuals Travel ACP'
          }]
        },
        ticketingAgreement: {
          option: 'CONFIRM',
          delay: '6D'  // Ticket within 6 days
        },
        contacts: [{
          addresseeName: {
            firstName: travelers[0].firstName.toUpperCase(),
            lastName: travelers[0].lastName.toUpperCase()
          },
          purpose: 'STANDARD',
          phones: [{
            deviceType: 'MOBILE',
            countryCallingCode: travelers[0].phone.countryCode,
            number: travelers[0].phone.number
          }],
          emailAddress: travelers[0].email
        }],
        formOfPayments: [{
          creditCard: {
            cardNumber: payment.cardNumber.replace(/[\s-]/g, ''),
            expiryDate: payment.expiryDate.replace('/', '-'),
            holderName: payment.holderName.toUpperCase(),
            vendorCode: payment.vendorCode
          }
        }]
      }
    });

    const booking = bookingResponse.data;
    
    console.log('✅ Flight booked successfully!');
    console.log(`   Booking ID: ${booking.id}`);
    console.log(`   PNR: ${booking.associatedRecords?.[0]?.reference || 'N/A'}`);

    const result: FlightBookingResult = {
      success: true,
      bookingId: booking.id,
      pnr: booking.associatedRecords?.[0]?.reference || 'N/A',
      eTicketNumber: booking.ticketingAgreement?.eTicketNumber,
      bookingReference: booking.associatedRecords?.[0]?.reference || booking.id,
      travelers: booking.travelers,
      flights: booking.flightOffers,
      totalPrice: {
        amount: parseFloat(booking.flightOffers[0].price.total),
        currency: booking.flightOffers[0].price.currency
      },
      status: 'CONFIRMED',
      createdAt: new Date().toISOString(),
      ticketingDeadline: booking.ticketingAgreement?.delay
    };

    return result;

  } catch (error: any) {
    console.error('❌ Flight booking failed:', error.response?.data || error.message);
    
    // Extract error details
    const errorDetail = error.response?.data?.errors?.[0];
    const errorMessage = errorDetail?.detail || errorDetail?.title || error.message;
    
    throw new Error(`Flight booking failed: ${errorMessage}`);
  }
}

/**
 * Get booking details by PNR or booking ID
 */
export async function getBookingDetails(bookingId: string): Promise<any> {
  const amadeus = new Amadeus({
    clientId: process.env.AMADEUS_CLIENT_ID!,
    clientSecret: process.env.AMADEUS_CLIENT_SECRET!,
    hostname: process.env.AMADEUS_ENVIRONMENT === 'production' ? 'production' : 'test'
  });

  try {
    const response = await amadeus.booking.flightOrder(bookingId).get();
    return response.data;
  } catch (error: any) {
    console.error('❌ Get booking details error:', error);
    throw new Error('Failed to get booking details');
  }
}

/**
 * Cancel flight booking
 */
export async function cancelBooking(bookingId: string): Promise<boolean> {
  const amadeus = new Amadeus({
    clientId: process.env.AMADEUS_CLIENT_ID!,
    clientSecret: process.env.AMADEUS_CLIENT_SECRET!,
    hostname: process.env.AMADEUS_ENVIRONMENT === 'production' ? 'production' : 'test'
  });

  try {
    console.log(`🗑️  Cancelling booking ${bookingId}...`);
    
    await amadeus.booking.flightOrder(bookingId).delete();
    
    console.log('✅ Booking cancelled successfully');
    return true;
  } catch (error: any) {
    console.error('❌ Cancel booking error:', error);
    throw new Error('Failed to cancel booking');
  }
}

/**
 * Detect credit card vendor from card number
 */
export function detectCardVendor(cardNumber: string): PaymentInfo['vendorCode'] {
  const cleaned = cardNumber.replace(/[\s-]/g, '');
  
  if (cleaned.startsWith('4')) return 'VI';              // Visa
  if (/^5[1-5]/.test(cleaned)) return 'CA';             // Mastercard
  if (/^3[47]/.test(cleaned)) return 'AX';              // Amex
  if (/^6(?:011|5)/.test(cleaned)) return 'DC';         // Discover
  
  return 'VI'; // Default to Visa
}
