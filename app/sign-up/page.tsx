import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { AuthForm } from '@/components/auth-form'
export default async function SignUp() { if ((await auth.api.getSession({ headers: await headers() }))?.user) redirect('/'); return <main className="flex min-h-screen items-center justify-center bg-[#f6f8f3] p-6"><section className="w-full max-w-md rounded-3xl border bg-white p-8 shadow-sm"><Link href="/" className="text-sm font-bold tracking-tight">BANPAN <span className="text-[#5b7c4d]">Store Go</span></Link><h1 className="mt-12 text-3xl font-semibold tracking-tight">Kendi vitrininı kur.</h1><p className="mt-2 mb-8 text-muted-foreground">Üreticiler için açık, güvenli uygulama mağazası.</p><AuthForm mode="sign-up" /><p className="mt-6 text-center text-sm text-muted-foreground">Zaten hesabın var mı? <Link href="/sign-in" className="font-semibold text-foreground underline">Giriş yap</Link></p></section></main> }
