export function BanpanMark({ className = '' }: { className?: string }) {
  return (
    <span className={`banpan-mark ${className}`} aria-hidden="true">
      <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="2" y="2" width="44" height="44" rx="13" stroke="currentColor" strokeWidth="2.4" />
        <rect x="10" y="10" width="11" height="11" rx="4" fill="currentColor" />
        <rect x="27" y="10" width="11" height="11" rx="4" fill="currentColor" opacity=".72" />
        <rect x="10" y="27" width="11" height="11" rx="4" fill="currentColor" opacity=".72" />
        <path d="M27 31.5a4.5 4.5 0 0 1 4.5-4.5H38v6.5a4.5 4.5 0 0 1-4.5 4.5H27v-6.5Z" fill="currentColor" />
      </svg>
    </span>
  )
}

export function BanpanWordmark({ inverse = false }: { inverse?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-3 ${inverse ? 'text-white' : 'text-[#17191d]'}`}>
      <BanpanMark className="size-11 text-[#ed3447]" />
      <span className="flex flex-col leading-tight">
        <span className={`text-[10px] font-extrabold uppercase tracking-[.22em] ${inverse ? 'text-white/65' : 'text-[#737984]'}`}>BANPAN Inc</span>
        <span className="mt-1 text-[15px] font-black tracking-[-.035em]">BANPAN Store Go</span>
      </span>
    </span>
  )
}
