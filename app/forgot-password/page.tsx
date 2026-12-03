import type { Metadata } from 'next'
import { AuthenticatorPasswordReset } from '@/components/authenticator-password-reset'

export const metadata: Metadata = {
  title: 'Parola Sıfırlama | BANPAN Store Go',
  description: 'BANPAN Store Go hesabını Authenticator kodunla güvenli biçimde kurtar.',
}

export default function ForgotPasswordPage() {
  return <AuthenticatorPasswordReset />
}
