/**
 * Test Natural Language Parser
 * Run: npx tsx src/utils/test-parser.ts
 */

import { parseNaturalLanguage } from './natural-language-parser.js';

function testParser() {
  console.log('\n🧪 Testing Natural Language Parser\n');
  
  const testCases = [
    // Your example
    "Find me hotel in NYC, near city center, 2 twin beds, budget $250 per night and below",
    
    // Flight examples
    "Book a flight from LAX to JFK on March 15",
    "Need to fly from New York to London next week, business class",
    "1 person, economy flight NYC → SFO tomorrow",
    
    // Hotel examples
    "Hotel in Paris for March 20-22, 2 adults, under $300/night",
    "Need a 4 star hotel near downtown Chicago with parking",
    "Book me a room in Tokyo, city center, with wifi and pool",
    
    // Combined requests
    "Flight from LAX to NYC March 15-17 and hotel in Manhattan, $1000 budget total",
    "Travel package to Singapore, 2026-04-10 to 2026-04-15, 2 people"
  ];
  
  testCases.forEach((input, index) => {
    console.log(`\n${'='.repeat(70)}`);
    console.log(`Test ${index + 1}: "${input}"`);
    console.log('='.repeat(70));
    
    const result = parseNaturalLanguage(input);
    
    console.log('\n📊 Parsed Result:');
    console.log(`   Type: ${result.type}`);
    
    if (result.origin) console.log(`   Origin: ${result.origin}`);
    if (result.destination) console.log(`   Destination: ${result.destination}`);
    if (result.departureDate) console.log(`   Departure: ${result.departureDate}`);
    if (result.returnDate) console.log(`   Return: ${result.returnDate}`);
    
    if (result.city) console.log(`   City: ${result.city}`);
    if (result.cityCode) console.log(`   City Code: ${result.cityCode}`);
    if (result.checkInDate) console.log(`   Check-in: ${result.checkInDate}`);
    if (result.checkOutDate) console.log(`   Check-out: ${result.checkOutDate}`);
    if (result.location) console.log(`   Location: ${result.location.description}`);
    
    if (result.passengers) console.log(`   Passengers: ${result.passengers}`);
    if (result.adults) console.log(`   Adults: ${result.adults}`);
    
    if (result.budget) {
      console.log(`   Budget: $${result.budget.amount} ${result.budget.type}`);
    }
    
    if (result.bedType) console.log(`   Bed Type: ${result.bedType}`);
    if (result.bedCount) console.log(`   Bed Count: ${result.bedCount}`);
    if (result.hotelRating) console.log(`   Rating: ${result.hotelRating.join(', ')} stars`);
    if (result.cabin) console.log(`   Cabin: ${result.cabin}`);
    if (result.amenities && result.amenities.length > 0) {
      console.log(`   Amenities: ${result.amenities.join(', ')}`);
    }
    
    console.log(`\n📈 Confidence:`);
    console.log(`   Overall: ${(result.confidence.overall * 100).toFixed(0)}%`);
    console.log(`   Dates: ${(result.confidence.dates * 100).toFixed(0)}%`);
    console.log(`   Location: ${(result.confidence.location * 100).toFixed(0)}%`);
    console.log(`   Requirements: ${(result.confidence.requirements * 100).toFixed(0)}%`);
    
    if (result.missing && result.missing.length > 0) {
      console.log(`\n⚠️  Missing: ${result.missing.join(', ')}`);
    } else {
      console.log(`\n✅ All required information present!`);
    }
  });
  
  console.log('\n' + '='.repeat(70));
  console.log('🎉 Parser testing complete!\n');
}

testParser();
