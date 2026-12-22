/**
 * Normalizes Bangladeshi mobile numbers into E.164 format (+8801XXXXXXXXX).
 * Accepts: 01517949503, 8801517949503, +8801517949503, with optional spaces/dashes.
 */
export function normalizePhone(input: string): string {
  const digits = input.replace(/[^\d+]/g, "").trim();
  if (/^\+8801[3-9]\d{8}$/.test(digits)) return digits;
  const onlyDigits = digits.replace(/\D/g, "");
  if (/^8801[3-9]\d{8}$/.test(onlyDigits)) return `+${onlyDigits}`;
  if (/^01[3-9]\d{8}$/.test(onlyDigits)) return `+88${onlyDigits}`;
  if (/^1[3-9]\d{8}$/.test(onlyDigits)) return `+880${onlyDigits}`;
  return digits;
}

export function isValidBdPhone(input: string): boolean {
  return /^\+8801[3-9]\d{8}$/.test(normalizePhone(input));
}
