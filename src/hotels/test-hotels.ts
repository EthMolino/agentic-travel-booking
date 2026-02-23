/**
 * Test Amadeus Hotel API
 * Run: npm run hotel:test
 */

import 'dotenv/config';
import { searchHotels } from './search.js';

async function testHotelAPI() {
  console.log('\n🧪 Testing Amadeus Hotel API...\n');
  
  try {
    // Test: Search hotels in New York
    console.log('Test: Searching hotels in NYC for March 15-17...');
    const hotels = await searchHotels({
      cityCode: 'NYC',
      checkInDate: '2026-03-15',
      checkOutDate: '2026-03-17',
      adults: 2,
      roomQuantity: 1
    });

    console.log(`\n✅ SUCCESS! Found ${hotels.length} hotels\n`);
    
    // Display top 3 results
    hotels.slice(0, 3).forEach((hotel, index) => {
      console.log(`Hotel ${index + 1}: ${hotel.name}`);
      console.log(`   Price: $${hotel.price.total.toFixed(2)} total ($${hotel.price.perNight?.toFixed(2)}/night)`);
      console.log(`   Rating: ${hotel.rating ? hotel.rating + ' stars' : 'N/A'}`);
      console.log(`   Location: ${hotel.address.city}, ${hotel.address.countryCode}`);
      console.log(`   Room: ${hotel.room.type}${hotel.room.description ? ' - ' + hotel.room.description.substring(0, 50) : ''}`);
      if (hotel.amenities && hotel.amenities.length > 0) {
        console.log(`   Amenities: ${hotel.amenities.slice(0, 5).join(', ')}`);
      }
      console.log('');
    });

    console.log('🎉 Amadeus Hotel API is working perfectly!\n');
    console.log('💡 You now have BOTH flights and hotels working with one API!\n');
    
    return true;
  } catch (error: any) {
    console.error('\n❌ TEST FAILED\n');
    console.error('Error:', error.message);
    console.error('');
    return false;
  }
}

// Run test
testHotelAPI().then(success => {
  process.exit(success ? 0 : 1);
});
