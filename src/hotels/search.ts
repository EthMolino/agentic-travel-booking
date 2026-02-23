/**
 * Hotel Search - Amadeus API Integration
 * Searches for available hotels and returns pricing options
 */

import Amadeus from 'amadeus';

export interface HotelSearchParams {
  cityCode: string;        // City code (e.g., "NYC") or lat/long
  checkInDate: string;     // YYYY-MM-DD
  checkOutDate: string;    // YYYY-MM-DD
  adults: number;          // Number of guests
  roomQuantity?: number;   // Number of rooms (default: 1)
  radius?: number;         // Search radius in KM (default: 5)
  radiusUnit?: 'KM' | 'MILE';
  amenities?: string[];    // e.g., ["WIFI", "PARKING", "POOL"]
  ratings?: string[];      // e.g., ["4", "5"]
  priceRange?: string;     // e.g., "50-200"
  currency?: string;       // Default: USD
}

export interface HotelOffer {
  hotelId: string;
  chainCode?: string;
  name: string;
  rating?: number;
  address: {
    street?: string;
    city: string;
    state?: string;
    countryCode: string;
    postalCode?: string;
  };
  location: {
    latitude: number;
    longitude: number;
  };
  distance?: {
    value: number;
    unit: string;
  };
  price: {
    total: number;
    currency: string;
    perNight?: number;
  };
  room: {
    type: string;
    typeEstimated?: {
      category: string;
      beds: number;
      bedType: string;
    };
    description?: string;
  };
  amenities?: string[];
  policies?: {
    checkIn?: string;
    checkOut?: string;
    cancellation?: string;
  };
}

/**
 * Search hotels by city code
 */
export async function searchHotels(params: HotelSearchParams): Promise<HotelOffer[]> {
  const amadeus = new Amadeus({
    clientId: process.env.AMADEUS_CLIENT_ID!,
    clientSecret: process.env.AMADEUS_CLIENT_SECRET!,
    hostname: process.env.AMADEUS_ENVIRONMENT === 'production' ? 'production' : 'test'
  });

  try {
    console.log(`🏨 Searching hotels in ${params.cityCode}...`);
    
    // Step 1: Get hotel IDs by city
    const hotelListResponse = await amadeus.referenceData.locations.hotels.byCity.get({
      cityCode: params.cityCode,
      radius: params.radius || 5,
      radiusUnit: params.radiusUnit || 'KM',
      ratings: params.ratings?.join(','),
      amenities: params.amenities?.join(',')
    });

    if (!hotelListResponse.data || hotelListResponse.data.length === 0) {
      console.log('❌ No hotels found in this city');
      return [];
    }

    console.log(`📋 Found ${hotelListResponse.data.length} hotels`);

    // Step 2: Get offers for these hotels
    const hotelIds = hotelListResponse.data.slice(0, 20).map((hotel: any) => hotel.hotelId);
    
    const offersResponse = await amadeus.shopping.hotelOffersSearch.get({
      hotelIds: hotelIds.join(','),
      checkInDate: params.checkInDate,
      checkOutDate: params.checkOutDate,
      adults: params.adults.toString(),
      roomQuantity: (params.roomQuantity || 1).toString(),
      currency: params.currency || 'USD',
      bestRateOnly: 'true'
    });

    if (!offersResponse.data || offersResponse.data.length === 0) {
      console.log('⚠️  No available offers for selected dates');
      return [];
    }

    // Step 3: Format results
    const hotels: HotelOffer[] = offersResponse.data.map((hotelData: any) => {
      const offer = hotelData.offers[0]; // Best rate
      const hotel = hotelData.hotel;
      
      const nights = calculateNights(params.checkInDate, params.checkOutDate);
      const totalPrice = parseFloat(offer.price.total);
      
      return {
        hotelId: hotel.hotelId,
        chainCode: hotel.chainCode,
        name: hotel.name,
        rating: hotel.rating ? parseInt(hotel.rating) : undefined,
        address: {
          street: hotel.address?.lines?.[0],
          city: hotel.address?.cityName,
          state: hotel.address?.stateCode,
          countryCode: hotel.address?.countryCode,
          postalCode: hotel.address?.postalCode
        },
        location: {
          latitude: parseFloat(hotel.latitude || 0),
          longitude: parseFloat(hotel.longitude || 0)
        },
        distance: hotel.distance ? {
          value: parseFloat(hotel.distance.value),
          unit: hotel.distance.unit
        } : undefined,
        price: {
          total: totalPrice,
          currency: offer.price.currency,
          perNight: totalPrice / nights
        },
        room: {
          type: offer.room.type,
          typeEstimated: offer.room.typeEstimated,
          description: offer.room.description?.text
        },
        amenities: hotel.amenities,
        policies: {
          checkIn: offer.policies?.checkIn?.description,
          checkOut: offer.policies?.checkOut?.description,
          cancellation: offer.policies?.cancellation?.description?.text
        }
      };
    });

    console.log(`✅ Found ${hotels.length} available hotels with offers`);
    return hotels.sort((a, b) => a.price.total - b.price.total); // Sort by price

  } catch (error: any) {
    console.error('❌ Hotel search error:', error.response?.data || error.message);
    throw new Error(`Hotel search failed: ${error.response?.data?.errors?.[0]?.detail || error.message}`);
  }
}

/**
 * Get detailed hotel information
 */
export async function getHotelDetails(hotelId: string): Promise<any> {
  const amadeus = new Amadeus({
    clientId: process.env.AMADEUS_CLIENT_ID!,
    clientSecret: process.env.AMADEUS_CLIENT_SECRET!,
    hostname: process.env.AMADEUS_ENVIRONMENT === 'production' ? 'production' : 'test'
  });

  try {
    const response = await amadeus.shopping.hotelOffersByHotel.get({
      hotelId: hotelId
    });

    return response.data;
  } catch (error: any) {
    console.error('❌ Get hotel details error:', error);
    throw new Error('Failed to get hotel details');
  }
}

/**
 * Search hotels by geographic coordinates
 */
export async function searchHotelsByLocation(
  latitude: number,
  longitude: number,
  checkIn: string,
  checkOut: string,
  adults: number,
  radius: number = 5
): Promise<HotelOffer[]> {
  const amadeus = new Amadeus({
    clientId: process.env.AMADEUS_CLIENT_ID!,
    clientSecret: process.env.AMADEUS_CLIENT_SECRET!,
    hostname: process.env.AMADEUS_ENVIRONMENT === 'production' ? 'production' : 'test'
  });

  try {
    console.log(`🏨 Searching hotels near ${latitude}, ${longitude}...`);

    // Get hotels by geographic coordinates
    const hotelListResponse = await amadeus.referenceData.locations.hotels.byGeocode.get({
      latitude: latitude,
      longitude: longitude,
      radius: radius,
      radiusUnit: 'KM'
    });

    if (!hotelListResponse.data || hotelListResponse.data.length === 0) {
      return [];
    }

    const hotelIds = hotelListResponse.data.slice(0, 20).map((hotel: any) => hotel.hotelId);

    const offersResponse = await amadeus.shopping.hotelOffersSearch.get({
      hotelIds: hotelIds.join(','),
      checkInDate: checkIn,
      checkOutDate: checkOut,
      adults: adults.toString(),
      currency: 'USD',
      bestRateOnly: 'true'
    });

    // Format same as searchHotels()
    const hotels: HotelOffer[] = offersResponse.data.map((hotelData: any) => {
      const offer = hotelData.offers[0];
      const hotel = hotelData.hotel;
      const nights = calculateNights(checkIn, checkOut);
      const totalPrice = parseFloat(offer.price.total);

      return {
        hotelId: hotel.hotelId,
        chainCode: hotel.chainCode,
        name: hotel.name,
        rating: hotel.rating ? parseInt(hotel.rating) : undefined,
        address: {
          street: hotel.address?.lines?.[0],
          city: hotel.address?.cityName,
          state: hotel.address?.stateCode,
          countryCode: hotel.address?.countryCode,
          postalCode: hotel.address?.postalCode
        },
        location: {
          latitude: parseFloat(hotel.latitude || 0),
          longitude: parseFloat(hotel.longitude || 0)
        },
        distance: hotel.distance ? {
          value: parseFloat(hotel.distance.value),
          unit: hotel.distance.unit
        } : undefined,
        price: {
          total: totalPrice,
          currency: offer.price.currency,
          perNight: totalPrice / nights
        },
        room: {
          type: offer.room.type,
          typeEstimated: offer.room.typeEstimated,
          description: offer.room.description?.text
        },
        amenities: hotel.amenities,
        policies: {
          checkIn: offer.policies?.checkIn?.description,
          checkOut: offer.policies?.checkOut?.description,
          cancellation: offer.policies?.cancellation?.description?.text
        }
      };
    });

    return hotels.sort((a, b) => a.price.total - b.price.total);

  } catch (error: any) {
    console.error('❌ Hotel search by location error:', error);
    throw new Error('Hotel search by location failed');
  }
}

/**
 * Calculate number of nights between check-in and check-out
 */
function calculateNights(checkIn: string, checkOut: string): number {
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  const diffTime = Math.abs(end.getTime() - start.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
}

/**
 * Convert city name to IATA city code
 * This is a simplified mapping - in production, use a complete database
 */
export function getCityCode(cityName: string): string {
  const cityMap: Record<string, string> = {
    'new york': 'NYC',
    'los angeles': 'LAX',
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
    'boston': 'BOS',
    // Add more as needed
  };

  return cityMap[cityName.toLowerCase()] || cityName.toUpperCase();
}
