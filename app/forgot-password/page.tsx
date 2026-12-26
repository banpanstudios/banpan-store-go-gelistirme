import type { Metadata } from 'next'
import { AuthenticatorPasswordReset } from '@/components/authenticator-password-reset'

export const metadata: Metadata = {
  title: 'Parola Sıfırlama | BANPAN Store Go',
  description: 'Authenticator ile hesabınızı kurtarın. 6 Haneli Güvenlik Doğrulama Kodu.',
}

export default function ForgotPasswordPage() {
  return <AuthenticatorPasswordReset />
}
