export type CrexContactDetails = {
  crexAccountEnabled?: boolean | null
  phone?: string | null
  addressLine?: string | null
  city?: string | null
  country?: string | null
} | null | undefined

export function hasValidCrexContactDetails(details: CrexContactDetails) {
  const phone = details?.phone?.trim() ?? ''
  const addressLine = details?.addressLine?.trim() ?? ''
  const city = details?.city?.trim() ?? ''
  const country = details?.country?.trim() ?? ''
  return /^[+()\d\s.-]{6,40}$/.test(phone)
    && addressLine.length >= 2 && addressLine.length <= 180
    && city.length >= 2 && city.length <= 100
    && country.length >= 2 && country.length <= 100
}

export function isCrexAccountComplete(details: CrexContactDetails) {
  return details?.crexAccountEnabled === true && hasValidCrexContactDetails(details)
}

export const crexEnrollmentMessage = 'Crex puanları için Crex hesabı gerekir. Telefon numaranı ve ülke, şehir/bölge, adres bölgesi bilgilerini tamamla.'
