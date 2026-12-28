import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Roboto } from 'next/font/google'
import './globals.css'
import { StoreExperience } from '@/components/store-experience'
import { getStoreRuntime } from '@/lib/store-settings'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { userSettings } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { normalizeStoreTheme } from '@/lib/store-style'
import { isPartnerPortalRequest } from '@/lib/portal-links'

const playFont = Roboto({ subsets: ['latin', 'latin-ext'], variable: '--font-play', display: 'swap' })

export const metadata: Metadata = {
  title: 'BANPAN Store Go | Oyun ve uygulama mağazası',
  description: 'BANPAN Store Go’da uygulamaları keşfedin, indirin, yayımlayın ve fazlasını yapın.',
  generator: 'v0.app',
  icons: {
    icon: 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/3-aeyTdWalbsgRugOjdYGLoi21v287lY.png',
    apple: 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/3-aeyTdWalbsgRugOjdYGLoi21v287lY.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#0b0c10' },
    { media: '(prefers-color-scheme: dark)', color: '#0b0c10' },
  ],
}

async function getInitialTheme() {
  try {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session?.user) return 'transparent'
    const [row] = await db.select({ theme: userSettings.theme }).from(userSettings).where(eq(userSettings.userId, session.user.id)).limit(1)
    return normalizeStoreTheme(row?.theme)
  } catch {
    return 'transparent'
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const [storeRuntime, initialTheme, partnerPortal] = await Promise.all([getStoreRuntime(), getInitialTheme(), isPartnerPortalRequest()])
  return (
    <html lang="tr" className="bg-background" suppressHydrationWarning>
      <body className={`${playFont.variable} antialiased`} suppressHydrationWarning>
        <StoreExperience runtime={storeRuntime} initialTheme={initialTheme} partnerPortal={partnerPortal}>{children}</StoreExperience>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
