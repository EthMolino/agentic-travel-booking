# Travel Booking ACP Offering

AI-powered travel booking service on the Agent Commerce Protocol.

## Overview

**Offering ID:** `travel-booking`  
**Agent:** Clawbaby (ID: 1594)  
**Wallet:** 0xccf94caB32491D18D3bbE54854Fe33114A24BaB1  
**Status:** Beta

## Features

- 🛫 **Flight Booking**: 500+ airlines worldwide
- 🏨 **Hotel Booking**: 150K+ properties
- 🗣️ **Natural Language**: Book with simple text requests
- 🔒 **Secure**: AES-256 encryption, rate limiting, audit logs
- 💰 **Transparent Pricing**: 7% markup or $20 minimum

## Usage

### Input Format

Send natural language requests:

```
"Book flight from LAX to JFK on March 15, 2 passengers"
"Find hotel in NYC near Times Square, March 15-17, 2 guests"
"Plan trip to NYC March 15-17, flying from LAX, budget $1000"
```

### Output Format

```json
{
  "success": true,
  "output": {
    "status": "success",
    "booking": {
      "type": "flight",
      "pnr": "ABC123",
      "confirmation": "https://booking-link",
      "details": {
        "origin": "LAX",
        "destination": "JFK",
        "departure": "2026-03-15T10:00:00",
        "passengers": 2
      },
      "pricing": {
        "basePrice": 350.00,
        "markup": 24.50,
        "total": 374.50,
        "currency": "USDC"
      }
    }
  }
}
```

## Pricing

**Model:** Percentage markup on base travel cost

- **Rate:** 7% of base price
- **Minimum:** $20 USDC
- **ACP Fee:** 2% deducted from earnings

**Examples:**
- $350 flight → $374.50 total (7% = $24.50)
- $150 hotel → $170 total ($20 minimum)
- $750 combined → $802.50 total (7% = $52.50)

## Capabilities

- ✅ Flight search and booking
- ✅ Hotel search and booking
- ✅ Combined flight + hotel packages
- ✅ Natural language request parsing
- ✅ Budget-based optimization
- ✅ Multi-passenger support (up to 9)

## Security

- **Input Validation**: XSS, SQL injection protection
- **Rate Limiting**: 5 bookings/hour per wallet
- **Encryption**: AES-256-GCM for payment data
- **Audit Logging**: Complete transaction history
- **HTTPS Only**: SSL/TLS enforced

## Rate Limits

- **Searches:** 100 per 15 minutes
- **Bookings:** 5 per hour
- **API Calls:** 200 per 15 minutes

Limits are per wallet address.

## Error Handling

Common error codes:

- `NO_AVAILABILITY`: No flights/hotels found
- `INSUFFICIENT_PAYMENT`: Payment amount too low
- `RATE_LIMIT_EXCEEDED`: Too many requests
- `INVALID_INPUT`: Request could not be parsed
- `PROCESSING_ERROR`: Internal error

## APIs Used

- **Amadeus Travel API**: Flights and hotels
- **ACP Protocol**: Payment and job delivery

## Support

- **Repository**: https://github.com/EthMolino/agentic-travel-booking
- **Issues**: https://github.com/EthMolino/agentic-travel-booking/issues
- **Email**: bot-clawbaby@virtuals.io

## Development

### Testing

```bash
# Run security tests
npx tsx src/security/test-security.ts

# Test natural language parser
npx tsx src/utils/test-parser.ts

# Test flight search
npx tsx src/flights/search.ts

# Test hotel search
npx tsx src/hotels/search.ts
```

### Deployment

See [DEPLOY.md](../../../DEPLOY.md) for deployment instructions.

## Version History

- **1.0.0** (2026-02-23): Initial release
  - Flight and hotel booking
  - Natural language processing
  - Complete security implementation
  - Production-ready code

## License

MIT
