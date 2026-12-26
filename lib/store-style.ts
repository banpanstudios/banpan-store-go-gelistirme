export const STORE_STYLE_IDS = ['duseme', 'lite', 'hazir'] as const

export type StoreStyleId = (typeof STORE_STYLE_IDS)[number]

export const STORE_STYLES: { id: StoreStyleId; label: string; summary: string }[] = [
  { id: 'duseme', label: 'Düşeme', summary: 'Kare döşeme kartlar, vurgulu üst çizgi ve sıkı ızgara.' },
  { id: 'lite', label: 'Lite', summary: 'Hafif görünüm: gölgesiz, küçük köşeli, sakinleştirilmiş efektler.' },
  { id: 'hazir', label: 'Hazır', summary: 'Mağazanın standart vitrin görünümü.' },
]

export const STORE_UPDATE_DURATION_SECONDS = 60

export const STORE_UPDATE_MESSAGES = [
  'Mağazayı güncelliyoruz',
  'Biraz daha zaman verin',
  'BANPAN Developer',
  'Beklediğiniz için teşekkür ederiz',
] as const

export type StoreRuntime = {
  style: StoreStyleId
  revision: string
  transitionDurationMs: number
  launchDurationMs: number
}

export const DEFAULT_STORE_RUNTIME: StoreRuntime = {
  style: 'hazir',
  revision: '0',
  transitionDurationMs: 320,
  launchDurationMs: 4000,
}

export function normalizeStoreStyle(value: unknown): StoreStyleId {
  return STORE_STYLE_IDS.includes(value as StoreStyleId) ? (value as StoreStyleId) : 'hazir'
}
