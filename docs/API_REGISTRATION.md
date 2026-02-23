# API Registration Guide

## Status Tracker

- [ ] Amadeus API - In Progress
- [ ] Booking.com API - In Progress
- [ ] Duffel API - Pending
- [ ] Payment Card Setup - Waiting for credentials

---

## 1. Amadeus API Registration (PRIORITY)

### Steps:
1. Go to https://developers.amadeus.com/register
2. Fill in registration form:
   - Email: bot-clawbaby@virtuals.io (or your email)
   - Company: Virtuals Protocol
   - Use case: AI-powered travel booking platform
   - Expected volume: Start with 1000 requests/month
3. Verify email
4. Create first app in dashboard
5. Get credentials:
   - Client ID
   - Client Secret
6. Test with sandbox environment
7. Apply for production access (takes 2-3 business days)

### What You Get:
- **Sandbox:** Instant access, test data
- **Production:** Real bookings after approval
- **Free tier:** 2,000 API calls/month
- **Paid tier:** $0.003-0.01 per call after free tier

### Credentials Location:
```bash
AMADEUS_CLIENT_ID=xxxxx
AMADEUS_CLIENT_SECRET=xxxxx
AMADEUS_ENVIRONMENT=test  # Change to 'production' when approved
```

**Status:** 🟡 Registering now...

---

## 2. Booking.com API Registration

### Option A: Affiliate Program (Easier)
1. Go to https://join.booking.com
2. Sign up as affiliate partner
3. Request API access in partner dashboard
4. Get credentials (takes 3-5 days)

### Option B: Direct API Access
1. Contact Booking.com B2B team
2. Fill enterprise form
3. Longer approval process but better rates

### What You Get:
- 28M+ properties
- Real-time availability
- Instant booking
- Commission: 3-5% (we add our markup on top)

### Credentials Location:
```bash
BOOKING_API_KEY=xxxxx
BOOKING_USERNAME=xxxxx
BOOKING_PASSWORD=xxxxx
```

**Status:** 🟡 Applying for affiliate program...

---

## 3. Duffel API (Backup for Flights)

### Steps:
1. Go to https://duffel.com
2. Sign up (instant access)
3. Get API token from dashboard
4. Test with sandbox

### What You Get:
- Modern REST API
- 20+ airlines (growing)
- Instant sandbox access
- Free tier available

### Credentials Location:
```bash
DUFFEL_API_TOKEN=xxxxx
DUFFEL_ENVIRONMENT=sandbox  # or 'live'
```

**Status:** ⚪ Ready to register (backup option)

---

## 4. Payment Card Setup

### Required Information:
- Card Number: xxxx-xxxx-xxxx-xxxx
- Expiry Date: MM/YY  
- CVV: xxx
- Cardholder Name: COMPANY NAME

### Security:
- Store in `.env` (NEVER commit to Git)
- Use for API bookings only
- Monitor transactions regularly
- Set spending alerts

### Test First:
1. Make small test booking ($10-20)
2. Verify charge appears correctly
3. Confirm booking confirmation received
4. Then proceed with real bookings

**Status:** 🔴 Waiting for card details from Miratisu

---

## Registration Progress

### Completed:
- [x] Project setup
- [x] Repository created
- [x] Dependencies configured
- [x] Environment template created

### In Progress:
- [ ] Amadeus registration (starting now)
- [ ] Booking.com registration (starting now)

### Waiting On:
- [ ] Payment card credentials
- [ ] Email verification (Amadeus)
- [ ] API approval (Booking.com)

---

## Next Steps After Registration:

1. **Amadeus:** 
   - Verify email → Get credentials → Test sandbox → Apply for production

2. **Booking.com:**
   - Wait for affiliate approval (3-5 days) → Get API access → Test sandbox

3. **Payment Card:**
   - Add to `.env` → Test small booking → Monitor charges

4. **Development:**
   - Start building flight search while waiting for approvals
   - Use sandbox/mock data for initial development
   - Switch to production once approved

---

## Timeline Estimate:

- **Today:** Register for APIs, set up project ✅
- **Day 1-3:** Email verification, sandbox access
- **Day 3-7:** Production API approval
- **Week 2:** Start building with real APIs
- **Week 4:** First test booking
- **Week 8:** Ready for soft launch

---

**Last Updated:** 2026-02-22 by Kai
**Next Update:** After receiving API credentials
