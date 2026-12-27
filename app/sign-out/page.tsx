import type { Metadata } from 'next'
import { SignOutScreen } from '@/components/sign-out-screen'

export const metadata: Metadata = {
  title: 'Çıkış yapıldı | BANPAN Store Go',
  description: 'BANPAN Store Go oturumu güvenle kapatıldı.',
}

export default function SignOutPage() {
  return <SignOutScreen />
}
