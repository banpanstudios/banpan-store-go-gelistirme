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

export const STORE_THEME_IDS = ['black', 'transparent', 'white', 'light', 'login', 'system'] as const

export type StoreThemeKey = (typeof STORE_THEME_IDS)[number] | 'personal'

export const STORE_THEMES: { id: StoreThemeKey; label: string; summary: string }[] = [
  { id: 'black', label: 'Siyah', summary: 'Derin siyah arka plan.' },
  { id: 'transparent', label: 'Şeffaf', summary: 'Şeffaf yüzeyler ve arka planda mağaza görselleri.' },
  { id: 'personal', label: 'Kişisel', summary: 'Seçtiğin vurgu rengiyle koyu görünüm.' },
  { id: 'white', label: 'Beyaz', summary: 'Aydınlık beyaz görünüm.' },
  { id: 'login', label: 'Giriş ekranı', summary: 'Giriş ekranındaki video ve BANPAN Developer / BANPAN Store Go arka planı.' },
]

export const PERSONAL_THEME_PATTERN = /^personal:#[0-9a-fA-F]{6}$/

export function normalizeStoreTheme(value: unknown): string {
  if (typeof value !== 'string') return 'transparent'
  if (value === 'dark') return 'black'
  if (value === 'system') return 'transparent'
  if (PERSONAL_THEME_PATTERN.test(value)) return value
  if (STORE_THEME_IDS.includes(value as (typeof STORE_THEME_IDS)[number])) return value
  return 'transparent'
}

export function storeThemeKey(theme: string): StoreThemeKey {
  if (theme.startsWith('personal:')) return 'personal'
  return (STORE_THEME_IDS.includes(theme as (typeof STORE_THEME_IDS)[number]) ? theme : 'transparent') as StoreThemeKey
}
