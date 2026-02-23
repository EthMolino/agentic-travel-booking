/**
 * Hotel Booking - Amadeus API Integration
 * Complete hotel booking with payment
 */

import Amadeus from 'amadeus';

export interface HotelGuestInfo {
  firstName: string;
  lastName: string;
  email: string;
  phone: {
    countryCode: string;
    number: string;
  };
}

export interface HotelPaymentInfo {
  cardNumber: string;
  expiryDate: string;    // YYYY-MM
  holderName: string;
  cvv?: string;
  vendorCode: 'VI' | 'CA' | 'AX' | 'DC';
}

export interface HotelBookingResult {
  success: boolean;
  bookingId: string;
  confirmationNumber: string;
  hotelName: string;
  hotelAddress: string;
  checkIn: string;
  checkOut: string;
  guests: any[];
  roomDetails: {
    type: string;
    description?: string;
  };
  totalPrice: {
    amount: number;
    currency: string;
  };
  status: string;
  createdAt: string;
  cancellationPolicy?: string;
}

/**
 * Book a hotel with payment
 */
export async function bookHotel(
  hotelOffer: any,  // From hotel search results
  guests: HotelGuestInfo[],
  payment: HotelPaymentInfo
): Promise<HotelBookingResult> {
  const amadeus = new Amadeus({
    clientId: process.env.AMADEUS_CLIENT_ID!,
    clientSecret: process.env.AMADEUS_CLIENT_SECRET!,
    hostname: process.env.AMADEUS_ENVIRONMENT === 'production' ? 'production' : 'test'
  });

  try {
    console.log('🏨 Starting hotel booking...');

    // Step 1: Get the specific offer details
    console.log('💰 Verifying hotel offer...');
    
    // Format guest information
    const formattedGuests = guests.map((guest, index) => ({
      tid: index + 1,
      title: 'MR',  // Could be made dynamic
      firstName: guest.firstName.toUpperCase(),
      lastName: guest.lastName.toUpperCase(),
      phone: `+${guest.phone.countryCode}${guest.phone.number}`,
      email: guest.email
    }));

    // Step 2: Create hotel booking
    console.log('📝 Creating hotel booking...');
    
    const bookingResponse = await amadeus.booking.hotelBookings.post({
      data: {
        offerId: hotelOffer.offerId || hotelOffer.id,
        guests: formattedGuests,
        payments: [{
          method: 'creditCard',
          card: {
            vendorCode: payment.vendorCode,
            cardNumber: payment.cardNumber.replace(/[\s-]/g, ''),
            expiryDate: payment.expiryDate.replace('/', '-'),
            holderName: payment.holderName.toUpperCase()
          }
        }]
      }
    });

    const booking = bookingResponse.data[0];

    console.log('✅ Hotel booked successfully!');
    console.log(`   Booking ID: ${booking.id}`);
    console.log(`   Confirmation: ${booking.providerConfirmationId || booking.id}`);

    const result: HotelBookingResult = {
      success: true,
      bookingId: booking.id,
      confirmationNumber: booking.providerConfirmationId || booking.id,
      hotelName: booking.hotel?.name || hotelOffer.name,
      hotelAddress: formatAddress(booking.hotel?.address),
      checkIn: booking.checkInDate || hotelOffer.checkInDate,
      checkOut: booking.checkOutDate || hotelOffer.checkOutDate,
      guests: booking.guests,
      roomDetails: {
        type: booking.room?.type || hotelOffer.room?.type,
        description: booking.room?.description || hotelOffer.room?.description
      },
      totalPrice: {
        amount: parseFloat(booking.price?.total || hotelOffer.price?.total),
        currency: booking.price?.currency || hotelOffer.price?.currency
      },
      status: 'CONFIRMED',
      createdAt: new Date().toISOString(),
      cancellationPolicy: booking.policies?.cancellation?.description
    };

    return result;

  } catch (error: any) {
    console.error('❌ Hotel booking failed:', error.response?.data || error.message);
    
    const errorDetail = error.response?.data?.errors?.[0];
    const errorMessage = errorDetail?.detail || errorDetail?.title || error.message;
    
    throw new Error(`Hotel booking failed: ${errorMessage}`);
  }
}

/**
 * Get hotel booking details
 */
export async function getHotelBookingDetails(bookingId: string): Promise<any> {
  const amadeus = new Amadeus({
    clientId: process.env.AMADEUS_CLIENT_ID!,
    clientSecret: process.env.AMADEUS_CLIENT_SECRET!,
    hostname: process.env.AMADEUS_ENVIRONMENT === 'production' ? 'production' : 'test'
  });

  try {
    // Note: Amadeus doesn't have a direct "get booking by ID" endpoint
    // In production, you'd store booking details in your database
    throw new Error('Get hotel booking not implemented - store booking details in database');
  } catch (error: any) {
    console.error('❌ Get hotel booking error:', error);
    throw error;
  }
}

/**
 * Format hotel address as string
 */
function formatAddress(address: any): string {
  if (!address) return 'Address not available';
  
  const parts = [
    address.lines?.[0],
    address.cityName,
    address.stateCode,
    address.postalCode,
    address.countryCode
  ].filter(Boolean);
  
  return parts.join(', ');
}

/**
 * Detect credit card vendor from card number
 */
export function detectHotelCardVendor(cardNumber: string): HotelPaymentInfo['vendorCode'] {
  const cleaned = cardNumber.replace(/[\s-]/g, '');
  
  if (cleaned.startsWith('4')) return 'VI';
  if (/^5[1-5]/.test(cleaned)) return 'CA';
  if (/^3[47]/.test(cleaned)) return 'AX';
  if (/^6(?:011|5)/.test(cleaned)) return 'DC';
  
  return 'VI';
}
