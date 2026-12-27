export type CrexContactDetails = {
  crexAccountEnabled?: boolean | null
  phone?: string | null
  addressLine?: string | null
  city?: string | null
  country?: string | null
  accountNumber?: string | null
} | null | undefined

export const CREX_PER_AD_HOUR = 4
export const CREX_AD_MIN_HOURS = 1
export const CREX_AD_MAX_HOURS = 720
export const CREX_MAX_ACTIVE_CARDS = 6

export const crexTransactionLabels: Record<string, string> = {
  download_reward: 'Uygulama indirme ödülü',
  purchase_reward: 'Satın alma ödülü',
  daily_claim: '12 saatlik Crex ödülü',
  app_purchase: 'Uygulama satın alımı',
  font_purchase: 'Yazı tipi satın alımı',
  image_purchase: 'Görsel satın alımı',
  product_sale: 'Ürün satışı',
  ad_purchase: 'Sponsorlu reklam ödemesi',
  ad_refund: 'Sponsorlu reklam iadesi',
  card_load: 'Sanal karta yükleme',
  card_refund: 'Sanal karttan cüzdana iade',
  transfer_in: 'Hesaba gelen Crex',
  transfer_out: 'Başka hesaba gönderilen Crex',
}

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

export function createCrexAccountNumber() {
  const raw = crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()
  return `CRX-${raw.slice(0, 4)}-${raw.slice(4)}`
}

export function normalizeCrexAccountNumber(value: string) {
  return value.trim().toUpperCase()
}

export const crexEnrollmentMessage = 'Crex puanları için Crex hesabı gerekir. Telefon numaranı ve ülke, şehir/bölge, adres bölgesi bilgilerini tamamla.'
