import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'BANPAN Store Go | Güvenli uygulama mağazası',
  description: 'BANPAN Store Go üzerinde güvenilir uygulamaları keşfet, yayınla ve güvenle indir. Hesap, geliştirici ve güvenlik ayarlarını tek yerden yönet.',
  generator: 'v0.app',
  icons: {
    icon: 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/3-aeyTdWalbsgRugOjdYGLoi21v287lY.png',
    apple: 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/3-aeyTdWalbsgRugOjdYGLoi21v287lY.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: 'white' },
    { media: '(prefers-color-scheme: dark)', color: 'black' },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <body className="antialiased" suppressHydrationWarning>
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
