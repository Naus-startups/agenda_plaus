// The same rule as the app's sign-up: at least 9 digits, however they are spaced.
export function isValidPhone(phone: string): boolean {
  return phone.length <= 40 && phone.replace(/\D/g, "").length >= 9;
}
