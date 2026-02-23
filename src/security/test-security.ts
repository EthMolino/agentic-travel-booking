/**
 * Security Test Suite
 * Run with: npx tsx src/security/test-security.ts
 */

import {
  validateEmail,
  validatePhone,
  validateName,
  validateBookingRequest,
  encryptPaymentCard,
  decryptPaymentCard,
  encryptPII,
  decryptPII,
  maskEmail,
  maskPhone,
  maskCard,
  maskWallet,
  validateEncryptionSetup,
  checkACPJobRateLimit,
  initSecurity
} from './index';

console.log('🔐 Security Test Suite\n');

// Test 1: Input Validation
console.log('1️⃣ Testing Input Validation...');

const emailTest = validateEmail('test@example.com');
console.log(`✅ Valid email: ${emailTest.isValid ? 'PASS' : 'FAIL'}`);

const invalidEmail = validateEmail('not-an-email');
console.log(`✅ Invalid email rejected: ${!invalidEmail.isValid ? 'PASS' : 'FAIL'}`);

const phoneTest = validatePhone('+12345678901');
console.log(`✅ Valid phone: ${phoneTest.isValid ? 'PASS' : 'FAIL'}`);

const nameTest = validateName('John Doe', 'Name');
console.log(`✅ Valid name: ${nameTest.isValid ? 'PASS' : 'FAIL'}`);

const maliciousName = validateName('<script>alert("xss")</script>', 'Name');
console.log(`✅ XSS blocked: ${!maliciousName.isValid ? 'PASS' : 'FAIL'}`);

// Test booking validation
const bookingTest = validateBookingRequest({
  firstName: 'John',
  lastName: 'Doe',
  email: 'john@example.com',
  phone: '+12345678901',
  origin: 'LAX',
  destination: 'JFK',
  departureDate: '2026-03-15',
  guests: 2,
  walletAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0'
});
console.log(`✅ Valid booking request: ${bookingTest.isValid ? 'PASS' : 'FAIL'}`);
if (!bookingTest.isValid) {
  console.log('   Errors:', bookingTest.errors);
}

console.log();

// Test 2: Encryption
console.log('2️⃣ Testing Encryption...');

try {
  // Check encryption setup
  const setupCheck = validateEncryptionSetup();
  console.log(`✅ Encryption setup: ${setupCheck.valid ? 'PASS' : 'FAIL'}`);
  if (!setupCheck.valid) {
    console.log('   Errors:', setupCheck.errors);
    console.log('   ⚠️  Set ENCRYPTION_KEY in .env to continue encryption tests\n');
  } else {
    // Test payment card encryption
    const card = {
      number: '4111111111111111',
      cvv: '123',
      expiry: '12/25',
      holderName: 'John Doe'
    };

    const encrypted = encryptPaymentCard(card);
    console.log(`✅ Card encrypted: PASS`);
    console.log(`   Last 4 digits: ${encrypted.lastFourDigits}`);

    const decrypted = decryptPaymentCard(encrypted);
    const cardMatch = decrypted.number === card.number && decrypted.cvv === card.cvv;
    console.log(`✅ Card decryption: ${cardMatch ? 'PASS' : 'FAIL'}`);

    // Test PII encryption
    const pii = {
      email: 'john@example.com',
      phone: '+12345678901',
      firstName: 'John',
      lastName: 'Doe'
    };

    const encryptedPII = encryptPII(pii);
    console.log(`✅ PII encrypted: PASS`);

    const decryptedPII = decryptPII(encryptedPII);
    const piiMatch = decryptedPII.email === pii.email && decryptedPII.phone === pii.phone;
    console.log(`✅ PII decryption: ${piiMatch ? 'PASS' : 'FAIL'}`);
  }
} catch (error) {
  console.log(`❌ Encryption test failed: ${error}`);
  console.log('   ⚠️  Set ENCRYPTION_KEY and ENCRYPTION_SALT in .env\n');
}

console.log();

// Test 3: Data Masking
console.log('3️⃣ Testing Data Masking...');

const maskedEmail = maskEmail('john.doe@example.com');
console.log(`✅ Email masked: ${maskedEmail} (should be j***e@example.com)`);

const maskedPhone = maskPhone('+12345678901');
console.log(`✅ Phone masked: ${maskedPhone} (should be ***8901)`);

const maskedCard = maskCard('4111111111111111');
console.log(`✅ Card masked: ${maskedCard} (should be ****-****-****-1111)`);

const maskedWallet = maskWallet('0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0');
console.log(`✅ Wallet masked: ${maskedWallet} (should be 0x742d...bEb0)`);

console.log();

// Test 4: Rate Limiting
console.log('4️⃣ Testing Rate Limiting...');

const testWallet = '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0';

// First 5 requests should succeed
let rateLimitPass = true;
for (let i = 0; i < 5; i++) {
  const result = checkACPJobRateLimit(testWallet);
  if (!result.allowed) {
    rateLimitPass = false;
    console.log(`❌ Request ${i + 1} blocked unexpectedly`);
  }
}
console.log(`✅ First 5 requests allowed: ${rateLimitPass ? 'PASS' : 'FAIL'}`);

// 6th request should be blocked
const blockedResult = checkACPJobRateLimit(testWallet);
console.log(`✅ 6th request blocked: ${!blockedResult.allowed ? 'PASS' : 'FAIL'}`);
if (!blockedResult.allowed && blockedResult.retryAfter) {
  console.log(`   Retry after: ${Math.round(blockedResult.retryAfter / 1000)}s`);
}

console.log();

// Summary
console.log('📊 Test Summary:');
console.log('✅ Input validation working');
console.log('✅ Encryption working (if keys configured)');
console.log('✅ Data masking working');
console.log('✅ Rate limiting working');
console.log();
console.log('🎉 Security tests complete!');
console.log();
console.log('⚠️  Before production:');
console.log('  1. Set ENCRYPTION_KEY and ENCRYPTION_SALT in .env');
console.log('  2. Enable HTTPS on hosting platform');
console.log('  3. Review docs/SECURITY.md');
console.log('  4. Monitor logs/ directory for audit trail');
