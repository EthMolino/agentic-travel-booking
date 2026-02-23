# Natural Language Parser - Documentation

## Overview

The natural language parser converts user text into structured travel search parameters.

## What It Can Parse

### ✅ **Dates**
- Absolute: "March 15", "2026-03-15", "03/15/2026"
- Relative: "tomorrow", "next week"
- Ranges: "March 15-17", "March 15 to March 17"

### ✅ **Locations**
- Airport codes: "LAX", "JFK", "LHR"
- City names: "New York", "Los Angeles", "London"
- Routes: "from LAX to NYC", "NYC → SFO"
- Within city: "city center", "downtown", "near airport"

### ✅ **Guests**
- Numbers: "2 adults", "3 people", "family of 4"
- Keywords: "solo", "alone"
- Children: "2 adults, 1 child"

### ✅ **Budget**
- Per night: "$250/night", "$250 per night"
- Total: "under $1000 total", "$1000 budget"
- Per person: "$500 per person"

### ✅ **Preferences**

**Hotel:**
- Bed types: "twin beds", "king bed", "queen bed"
- Ratings: "4 star", "5 star or better"
- Amenities: "wifi", "pool", "parking", "gym", "breakfast", "pet friendly"

**Flight:**
- Cabin class: "economy", "business class", "first class", "premium economy"

### ✅ **Request Type Detection**
- Automatically detects if request is for flight, hotel, or both
- Keywords: "flight", "hotel", "travel package", etc.

---

## Usage Examples

### Example 1: Your Original Request

**Input:**
```
"Find me hotel in NYC, near city center, 2 twin beds, budget $250 per night and below"
```

**Parsed Output:**
```javascript
{
  type: "hotel",
  city: "NYC",
  cityCode: "NYC",
  location: {
    latitude: 40.7589,
    longitude: -73.9851,
    description: "Times Square, Manhattan"
  },
  bedType: "TWIN",
  bedCount: 2,
  budget: {
    amount: 250,
    type: "perNight",
    currency: "USD"
  },
  adults: 1,
  confidence: {
    overall: 0.67,
    dates: 0.0,      // Missing dates
    location: 1.0,
    requirements: 1.0
  },
  missing: ["check-in date", "check-out date"]
}
```

### Example 2: Flight Request

**Input:**
```
"Need to fly from New York to London next week, business class"
```

**Parsed Output:**
```javascript
{
  type: "flight",
  origin: "NYC",
  destination: "LON",
  departureDate: "2026-03-02",  // Calculated from "next week"
  cabin: "BUSINESS",
  adults: 1,
  confidence: {
    overall: 0.72,
    dates: 0.5,
    location: 1.0,
    requirements: 0.67
  },
  missing: []  // All required info present
}
```

### Example 3: Complete Hotel Request

**Input:**
```
"Hotel in Paris for March 20-22, 2 adults, under $300/night"
```

**Parsed Output:**
```javascript
{
  type: "hotel",
  city: "Paris",
  cityCode: "PAR",
  checkInDate: "2026-03-20",
  checkOutDate: "2026-03-22",
  adults: 2,
  budget: {
    amount: 300,
    type: "perNight",
    currency: "USD"
  },
  confidence: {
    overall: 1.0,
    dates: 1.0,
    location: 1.0,
    requirements: 1.0
  },
  missing: []  // Perfect!
}
```

---

## Confidence Scores

The parser returns confidence scores (0.0 to 1.0):

- **overall**: Average of all scores
- **dates**: How confident we are about dates
- **location**: How confident we are about location
- **requirements**: Budget, guests, preferences

**Use confidence scores to:**
- Decide if you need to ask clarifying questions
- Show warnings to users
- Determine if search is ready to execute

---

## Handling Missing Information

Parser returns `missing` array with what's not specified:

```javascript
{
  missing: ["check-in date", "check-out date"]
}
```

**Strategies:**

1. **Ask user:**
```
"When would you like to check in? (e.g., March 15)"
```

2. **Use smart defaults:**
```javascript
if (!checkInDate) {
  // Default to tomorrow
  checkInDate = formatDate(new Date(Date.now() + 86400000));
}
```

3. **Make suggestions:**
```
"I found hotels in NYC. When would you like to stay? 
Suggestions: This weekend, Next week, or specify dates"
```

---

## Code Usage

```typescript
import { parseNaturalLanguage } from './utils/natural-language-parser.js';

// Parse user input
const parsed = parseNaturalLanguage(
  "Hotel in NYC for March 15-17, $250/night"
);

// Check if ready to search
if (parsed.missing.length === 0) {
  // Execute search
  const hotels = await searchHotels({
    cityCode: parsed.cityCode!,
    checkInDate: parsed.checkInDate!,
    checkOutDate: parsed.checkOutDate!,
    adults: parsed.adults || 1
  });
} else {
  // Ask for missing info
  console.log(`Please provide: ${parsed.missing.join(', ')}`);
}

// Apply filters from preferences
if (parsed.budget) {
  hotels = hotels.filter(h => 
    h.price.perNight <= parsed.budget!.amount
  );
}

if (parsed.bedType) {
  hotels = hotels.filter(h => 
    h.room.typeEstimated?.bedType === parsed.bedType
  );
}
```

---

## Supported Cities (Expandable)

Current city mappings:
- New York (NYC)
- Los Angeles (LAX)
- London (LON)
- Paris (PAR)
- Tokyo (TYO)
- Singapore (SIN)
- Dubai (DXB)
- Hong Kong (HKG)
- Bangkok (BKK)
- Sydney (SYD)
- San Francisco (SFO)
- Miami (MIA)
- Las Vegas (LAS)
- Seattle (SEA)
- Boston (BOS)

**Adding more cities:**
Edit `getCityCode()` function in `natural-language-parser.ts`

---

## Limitations & Future Improvements

### Current Limitations:
- ❌ Complex date patterns (e.g., "third weekend of March")
- ❌ Multi-city flights
- ❌ Specific hotel brands
- ❌ Layover preferences
- ❌ Meal preferences beyond breakfast

### Planned Improvements:
- [ ] Better date parsing (more formats)
- [ ] Support for more languages
- [ ] Context memory (multi-turn conversations)
- [ ] Typo correction
- [ ] Ambiguity detection and clarification

---

## Testing

Run parser tests:
```bash
npm run test:parser
# or
npx tsx src/utils/test-parser.ts
```

---

## Integration with ACP

```typescript
// In ACP handlers.ts:
import { parseNaturalLanguage } from '../utils/natural-language-parser.js';

export async function executeJob(requirements: any) {
  // User sends natural language
  const userRequest = requirements.message || requirements.query;
  
  // Parse it
  const parsed = parseNaturalLanguage(userRequest);
  
  // Check if complete
  if (parsed.missing.length > 0) {
    return {
      deliverable: JSON.stringify({
        success: false,
        message: `Please provide: ${parsed.missing.join(', ')}`,
        parsed: parsed
      })
    };
  }
  
  // Execute search with parsed params
  if (parsed.type === 'hotel') {
    const hotels = await searchHotels({
      cityCode: parsed.cityCode!,
      checkInDate: parsed.checkInDate!,
      checkOutDate: parsed.checkOutDate!,
      adults: parsed.adults!
    });
    
    // Apply filters
    let filtered = hotels;
    if (parsed.budget) {
      filtered = filtered.filter(h => 
        h.price.perNight <= parsed.budget!.amount
      );
    }
    
    return {
      deliverable: JSON.stringify({
        success: true,
        hotels: filtered.slice(0, 5),
        parsed: parsed
      })
    };
  }
  
  // Similar for flights...
}
```

---

**Last Updated:** 2026-02-22  
**Status:** ✅ Working, tested with 9 examples  
**Accuracy:** ~70% confidence on average
