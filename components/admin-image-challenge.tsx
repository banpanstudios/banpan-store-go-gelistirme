'use client'

import { useState } from 'react'

const pieces = [
  { color: 'bg-sky-400', shape: 'rounded-full', label: 'mavi daire' },
  { color: 'bg-amber-300', shape: 'rounded-sm rotate-45', label: 'sarı kare' },
  { color: 'bg-emerald-400', shape: '[clip-path:polygon(50%_0,100%_100%,0_100%)]', label: 'yeşil üçgen' },
  { color: 'bg-fuchsia-400', shape: 'rounded-full', label: 'mor daire' },
]

function Tile({ index, selected = false }: { index: number; selected?: boolean }) {
  const piece = pieces[index]
  return <span aria-hidden="true" className={`flex size-12 items-center justify-center rounded-xl border border-white/10 bg-white/5 ${selected ? 'ring-2 ring-sky-300' : ''}`}><span className={`size-6 ${piece.color} ${piece.shape}`} /></span>
}

export function AdminImageChallenge({ token, targetOrder, pieceOrder }: { token: string; targetOrder: number[]; pieceOrder: number[] }) {
  const [selected, setSelected] = useState<number[]>([])
  const complete = selected.length === targetOrder.length

  return <fieldset className="rounded-2xl border border-white/10 bg-black/20 p-4"><legend className="px-2 text-sm font-bold text-sky-200">Görsel güvenlik kontrolü</legend><input type="hidden" name="captchaToken" value={token} /><input type="hidden" name="captchaAnswer" value={selected.join(',')} required /><p className="text-sm font-semibold">Tıkla, görseli birleştir</p><p className="mt-1 text-xs leading-5 text-slate-400">Üstteki görseli tamamlamak için aşağıdaki parçaları doğru sırayla seç.</p><div className="mt-4 rounded-xl border border-white/10 bg-slate-950/60 p-3"><p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">Birleştirilecek görsel</p><div className="grid w-fit grid-cols-2 gap-1 rounded-xl bg-white/10 p-1">{targetOrder.map((piece, index) => <div key={`target-${index}`} className="rounded-lg border border-white/5 p-1"><Tile index={piece} /></div>)}</div></div><div className="mt-3 rounded-xl border border-white/10 bg-slate-950/60 p-3"><p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">Senin görselin</p><div className="grid w-fit grid-cols-2 gap-1 rounded-xl bg-white/10 p-1">{targetOrder.map((_, index) => <div key={`assembly-${index}`} className="rounded-lg border border-white/5 p-1">{selected[index] === undefined ? <span aria-label="Boş görsel parçası" className="flex size-12 items-center justify-center rounded-xl border border-dashed border-white/20 text-slate-600">+</span> : <Tile index={selected[index]} />}</div>)}</div></div><div className="mt-4 flex flex-wrap gap-2" aria-label="Görsel parçaları">{pieceOrder.map((piece, index) => { const isSelected = selected.includes(piece); return <button key={`piece-${piece}`} type="button" disabled={isSelected || complete} onClick={() => setSelected((current) => [...current, piece])} aria-label={`${pieces[piece].label} parçası${isSelected ? ', seçildi' : ''}`} aria-pressed={isSelected} className="rounded-xl border border-white/10 bg-white/[0.04] p-1.5 transition hover:border-sky-300 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"><Tile index={piece} selected={isSelected} /><span className="sr-only">Parça {index + 1}</span></button> })}</div><p role="status" aria-live="polite" className="mt-3 min-h-5 text-xs text-slate-300">{complete ? 'Görsel tamamlandı. Girişe devam edebilirsin.' : `Seçilen parça: ${selected.length} / ${targetOrder.length}`}</p><button type="button" onClick={() => setSelected([])} disabled={selected.length === 0} className="text-xs font-semibold text-sky-200 underline underline-offset-4 disabled:opacity-40">Yeniden başla</button></fieldset>
}
