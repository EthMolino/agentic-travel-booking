/**
 * Test Amadeus API Connection
 * Run: npm run amadeus:test
 */

import 'dotenv/config';
import { searchFlights } from './search.js';

async function testAmadeusAPI() {
  console.log('\n🧪 Testing Amadeus API Connection...\n');
  
  // Test credentials
  console.log('📋 Credentials loaded:');
  console.log('   Client ID:', process.env.AMADEUS_CLIENT_ID?.substring(0, 10) + '...');
  console.log('   Environment:', process.env.AMADEUS_ENVIRONMENT);
  console.log('');

  try {
    // Test 1: Simple flight search (LAX to JFK)
    console.log('Test 1: Searching flights LAX → JFK...');
    const flights = await searchFlights({
      origin: 'LAX',
      destination: 'JFK',
      departureDate: '2026-03-15',
      passengers: 1,
      maxResults: 5
    });

    console.log(`\n✅ SUCCESS! Found ${flights.length} flights\n`);
    
    // Display results
    flights.slice(0, 3).forEach((flight, index) => {
      console.log(`Flight ${index + 1}:`);
      console.log(`   Price: $${flight.price.toFixed(2)}`);
      console.log(`   Airline: ${flight.airline}`);
      console.log(`   Duration: ${flight.duration}`);
      console.log(`   Segments: ${flight.segments.length}`);
      flight.segments.forEach((seg, i) => {
        console.log(`      ${i + 1}. ${seg.carrier}${seg.flightNumber}: ${seg.departure.airport} → ${seg.arrival.airport}`);
      });
      console.log('');
    });

    console.log('🎉 Amadeus API is working perfectly!\n');
    
    return true;
  } catch (error: any) {
    console.error('\n❌ TEST FAILED\n');
    console.error('Error:', error.message);
    console.error('\nTroubleshooting:');
    console.error('1. Check credentials are correct');
    console.error('2. Verify Amadeus account is active');
    console.error('3. Check if test environment is enabled');
    console.error('');
    return false;
  }
}

// Run test
testAmadeusAPI().then(success => {
  process.exit(success ? 0 : 1);
});
