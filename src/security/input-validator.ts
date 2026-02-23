/**
 * Input Validation & Sanitization
 * Protects against XSS, injection attacks, and malformed data
 */

import validator from 'validator';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  sanitized?: any;
}

/**
 * Validate and sanitize email address
 */
export function validateEmail(email: string): ValidationResult {
  const errors: string[] = [];
  
  if (!email || typeof email !== 'string') {
    return { isValid: false, errors: ['Email is required'] };
  }
  
  // Sanitize
  const sanitized = validator.trim(email);
  const normalized = validator.normalizeEmail(sanitized) || sanitized;
  
  // Validate
  if (!validator.isEmail(normalized)) {
    errors.push('Invalid email format');
  }
  
  if (normalized.length > 254) {
    errors.push('Email too long (max 254 characters)');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    sanitized: normalized
  };
}

/**
 * Validate and sanitize phone number
 */
export function validatePhone(phone: string, countryCode?: string): ValidationResult {
  const errors: string[] = [];
  
  if (!phone || typeof phone !== 'string') {
    return { isValid: false, errors: ['Phone number is required'] };
  }
  
  // Remove common formatting characters
  let sanitized = phone.replace(/[\s\-\(\)\.]/g, '');
  
  // Ensure it starts with +
  if (!sanitized.startsWith('+')) {
    if (countryCode) {
      sanitized = `+${countryCode}${sanitized}`;
    } else {
      errors.push('Phone must include country code (e.g., +1)');
    }
  }
  
  // Validate format (E.164)
  if (!validator.isMobilePhone(sanitized, 'any', { strictMode: true })) {
    errors.push('Invalid phone number format (use E.164: +1234567890)');
  }
  
  if (sanitized.length > 15) {
    errors.push('Phone number too long (max 15 digits)');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    sanitized
  };
}

/**
 * Validate and sanitize person name
 */
export function validateName(name: string, fieldName: string = 'Name'): ValidationResult {
  const errors: string[] = [];
  
  if (!name || typeof name !== 'string') {
    return { isValid: false, errors: [`${fieldName} is required`] };
  }
  
  // Sanitize: trim, remove multiple spaces
  let sanitized = validator.trim(name);
  sanitized = sanitized.replace(/\s+/g, ' ');
  
  // Remove potentially dangerous characters
  sanitized = validator.escape(sanitized);
  
  // Validate length
  if (sanitized.length < 2) {
    errors.push(`${fieldName} too short (min 2 characters)`);
  }
  
  if (sanitized.length > 100) {
    errors.push(`${fieldName} too long (max 100 characters)`);
  }
  
  // Check for valid characters (letters, spaces, hyphens, apostrophes)
  if (!/^[a-zA-Z\s\-'\.]+$/.test(sanitized)) {
    errors.push(`${fieldName} contains invalid characters`);
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    sanitized
  };
}

/**
 * Validate IATA airport code
 */
export function validateAirportCode(code: string): ValidationResult {
  const errors: string[] = [];
  
  if (!code || typeof code !== 'string') {
    return { isValid: false, errors: ['Airport code is required'] };
  }
  
  const sanitized = validator.trim(code).toUpperCase();
  
  if (!/^[A-Z]{3}$/.test(sanitized)) {
    errors.push('Airport code must be 3 letters (e.g., LAX, JFK)');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    sanitized
  };
}

/**
 * Validate date string (ISO 8601 or YYYY-MM-DD)
 */
export function validateDate(date: string, fieldName: string = 'Date'): ValidationResult {
  const errors: string[] = [];
  
  if (!date || typeof date !== 'string') {
    return { isValid: false, errors: [`${fieldName} is required`] };
  }
  
  const sanitized = validator.trim(date);
  
  // Check if valid date
  if (!validator.isISO8601(sanitized)) {
    errors.push(`${fieldName} must be in YYYY-MM-DD format`);
  }
  
  // Check if date is not in the past
  const dateObj = new Date(sanitized);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  if (dateObj < today) {
    errors.push(`${fieldName} cannot be in the past`);
  }
  
  // Check if date is not too far in future (1 year)
  const oneYearFromNow = new Date();
  oneYearFromNow.setFullYear(oneYearFromNow.getFullYear() + 1);
  
  if (dateObj > oneYearFromNow) {
    errors.push(`${fieldName} cannot be more than 1 year in advance`);
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    sanitized
  };
}

/**
 * Validate number of guests
 */
export function validateGuests(guests: number, fieldName: string = 'Guests'): ValidationResult {
  const errors: string[] = [];
  
  if (typeof guests !== 'number' || isNaN(guests)) {
    return { isValid: false, errors: [`${fieldName} must be a number`] };
  }
  
  if (!Number.isInteger(guests)) {
    errors.push(`${fieldName} must be a whole number`);
  }
  
  if (guests < 1) {
    errors.push(`${fieldName} must be at least 1`);
  }
  
  if (guests > 9) {
    errors.push(`${fieldName} cannot exceed 9`);
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    sanitized: guests
  };
}

/**
 * Validate city/location string
 */
export function validateCity(city: string): ValidationResult {
  const errors: string[] = [];
  
  if (!city || typeof city !== 'string') {
    return { isValid: false, errors: ['City is required'] };
  }
  
  let sanitized = validator.trim(city);
  sanitized = validator.escape(sanitized);
  
  if (sanitized.length < 2) {
    errors.push('City name too short (min 2 characters)');
  }
  
  if (sanitized.length > 100) {
    errors.push('City name too long (max 100 characters)');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    sanitized
  };
}

/**
 * Validate wallet address (Ethereum)
 */
export function validateWalletAddress(address: string): ValidationResult {
  const errors: string[] = [];
  
  if (!address || typeof address !== 'string') {
    return { isValid: false, errors: ['Wallet address is required'] };
  }
  
  const sanitized = validator.trim(address);
  
  // Check Ethereum address format
  if (!/^0x[a-fA-F0-9]{40}$/.test(sanitized)) {
    errors.push('Invalid Ethereum wallet address format');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    sanitized
  };
}

/**
 * Validate complete booking request
 */
export interface BookingRequest {
  // Passenger info
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  
  // Travel details
  origin?: string;
  destination?: string;
  departureDate?: string;
  returnDate?: string;
  
  // Hotel details
  city?: string;
  checkIn?: string;
  checkOut?: string;
  
  guests: number;
  
  // Payment
  walletAddress: string;
}

export function validateBookingRequest(request: BookingRequest): ValidationResult {
  const errors: string[] = [];
  const sanitized: any = {};
  
  // Validate passenger info
  const firstNameResult = validateName(request.firstName, 'First name');
  if (!firstNameResult.isValid) {
    errors.push(...firstNameResult.errors);
  } else {
    sanitized.firstName = firstNameResult.sanitized;
  }
  
  const lastNameResult = validateName(request.lastName, 'Last name');
  if (!lastNameResult.isValid) {
    errors.push(...lastNameResult.errors);
  } else {
    sanitized.lastName = lastNameResult.sanitized;
  }
  
  const emailResult = validateEmail(request.email);
  if (!emailResult.isValid) {
    errors.push(...emailResult.errors);
  } else {
    sanitized.email = emailResult.sanitized;
  }
  
  const phoneResult = validatePhone(request.phone);
  if (!phoneResult.isValid) {
    errors.push(...phoneResult.errors);
  } else {
    sanitized.phone = phoneResult.sanitized;
  }
  
  // Validate travel details (if flight booking)
  if (request.origin) {
    const originResult = validateAirportCode(request.origin);
    if (!originResult.isValid) {
      errors.push(...originResult.errors);
    } else {
      sanitized.origin = originResult.sanitized;
    }
  }
  
  if (request.destination) {
    const destResult = validateAirportCode(request.destination);
    if (!destResult.isValid) {
      errors.push(...destResult.errors);
    } else {
      sanitized.destination = destResult.sanitized;
    }
  }
  
  if (request.departureDate) {
    const depDateResult = validateDate(request.departureDate, 'Departure date');
    if (!depDateResult.isValid) {
      errors.push(...depDateResult.errors);
    } else {
      sanitized.departureDate = depDateResult.sanitized;
    }
  }
  
  if (request.returnDate) {
    const retDateResult = validateDate(request.returnDate, 'Return date');
    if (!retDateResult.isValid) {
      errors.push(...retDateResult.errors);
    } else {
      sanitized.returnDate = retDateResult.sanitized;
    }
    
    // Check return is after departure
    if (request.departureDate && request.returnDate) {
      if (new Date(request.returnDate) <= new Date(request.departureDate)) {
        errors.push('Return date must be after departure date');
      }
    }
  }
  
  // Validate hotel details (if hotel booking)
  if (request.city) {
    const cityResult = validateCity(request.city);
    if (!cityResult.isValid) {
      errors.push(...cityResult.errors);
    } else {
      sanitized.city = cityResult.sanitized;
    }
  }
  
  if (request.checkIn) {
    const checkInResult = validateDate(request.checkIn, 'Check-in date');
    if (!checkInResult.isValid) {
      errors.push(...checkInResult.errors);
    } else {
      sanitized.checkIn = checkInResult.sanitized;
    }
  }
  
  if (request.checkOut) {
    const checkOutResult = validateDate(request.checkOut, 'Check-out date');
    if (!checkOutResult.isValid) {
      errors.push(...checkOutResult.errors);
    } else {
      sanitized.checkOut = checkOutResult.sanitized;
    }
    
    // Check checkout is after checkin
    if (request.checkIn && request.checkOut) {
      if (new Date(request.checkOut) <= new Date(request.checkIn)) {
        errors.push('Check-out date must be after check-in date');
      }
    }
  }
  
  // Validate guests
  const guestsResult = validateGuests(request.guests);
  if (!guestsResult.isValid) {
    errors.push(...guestsResult.errors);
  } else {
    sanitized.guests = guestsResult.sanitized;
  }
  
  // Validate wallet
  const walletResult = validateWalletAddress(request.walletAddress);
  if (!walletResult.isValid) {
    errors.push(...walletResult.errors);
  } else {
    sanitized.walletAddress = walletResult.sanitized;
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    sanitized
  };
}
