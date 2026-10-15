import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { AuthForm } from '@/components/auth-form'
export default async function SignIn() { if ((await auth.api.getSession({ headers: await headers() }))?.user) redirect('/'); return <main className="flex min-h-screen items-center justify-center bg-[#f6f8f3] p-6"><section className="w-full max-w-md rounded-3xl border bg-white p-8 shadow-sm"><Link href="/" className="text-sm font-bold tracking-tight">BANPAN <span className="text-[#5b7c4d]">Store Go</span></Link><h1 className="mt-12 text-3xl font-semibold tracking-tight">Tekrar hoş geldin.</h1><p className="mt-2 mb-8 text-muted-foreground">Uygulama dünyana devam et.</p><AuthForm mode="sign-in" /><p className="mt-6 text-center text-sm text-muted-foreground">Hesabın yok mu? <Link href="/sign-up" className="font-semibold text-foreground underline">Kayıt ol</Link></p></section></main> }
