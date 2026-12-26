import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Roboto } from 'next/font/google'
import './globals.css'
import { StoreExperience } from '@/components/store-experience'
import { getStoreRuntime } from '@/lib/store-settings'

const playFont = Roboto({ subsets: ['latin', 'latin-ext'], variable: '--font-play', display: 'swap' })

export const metadata: Metadata = {
  title: 'BANPAN Store Go | Oyun ve uygulama mağazası',
  description: 'BANPAN Store Go’da oyunları ve güvenilir uygulamaları keşfet, Crex puanları kazan ve mağaza yardımcısından destek al.',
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

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const storeRuntime = await getStoreRuntime()
  return (
    <html lang="tr" className="bg-background" suppressHydrationWarning>
      <body className={`${playFont.variable} antialiased`} suppressHydrationWarning>
        <StoreExperience runtime={storeRuntime}>{children}</StoreExperience>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
