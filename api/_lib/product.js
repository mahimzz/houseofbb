// The one place the price lives. The checkout charges this; the pages show the same number.
export const PRICE_PENCE = 3500;          // £35.00
export const PRICE_LABEL = '£35';

// Ambassador scheme
export const COMMISSION_PENCE = parseInt(process.env.COMMISSION_PENCE || '350', 10);  // cash per tee sold with a code (£3.50)
export const PAYOUT_AFTER_DAYS = 30;      // only pay once the returns window has passed
