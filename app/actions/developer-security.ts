'use server'

import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { auth } from '@/lib/auth'
import { isAccountRestricted } from '@/lib/account-access'
import { verifyDeveloperDomain } from '@/lib/security/developer-registry'

export async function verifyDeveloperDomainAction(formData: FormData) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error('Oturum açman gerekiyor.')
  if (await isAccountRestricted(session.user.id)) throw new Error('Hesap kısıtlandığı için doğrulama yapılamıyor.')
  const domain = String(formData.get('domain') ?? '')
  const result = await verifyDeveloperDomain(session.user.id, domain)
  revalidatePath('/developer/settings')
  return result
}
