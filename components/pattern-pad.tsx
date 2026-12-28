'use client'

import { useRef } from 'react'

const DOT_POINTS = Array.from({ length: 9 }, (_, index) => ({
  x: (index % 3) + 0.5,
  y: Math.floor(index / 3) + 0.5,
}))

function findDotAt(clientX: number, clientY: number, rect: DOMRect) {
  const cell = rect.width / 3
  for (let index = 0; index < DOT_POINTS.length; index += 1) {
    const centerX = rect.left + DOT_POINTS[index].x * cell
    const centerY = rect.top + DOT_POINTS[index].y * cell
    if (Math.hypot(clientX - centerX, clientY - centerY) <= cell * 0.34) return index
  }
  return null
}

export function PatternPad({
  value,
  onChange,
  disabled = false,
  labelledBy,
}: {
  value: number[]
  onChange: (next: number[]) => void
  disabled?: boolean
  labelledBy?: string
}) {
  const boardRef = useRef<HTMLDivElement>(null)
  const latestValueRef = useRef(value)
  const gestureRef = useRef<{ startDot: number | null; dragging: boolean; isDrag: boolean }>({
    startDot: null,
    dragging: false,
    isDrag: false,
  })
  latestValueRef.current = value

  function setValue(next: number[]) {
    latestValueRef.current = next
    onChange(next)
  }

  function appendDot(index: number) {
    const current = latestValueRef.current
    if (current.includes(index)) return
    setValue([...current, index])
  }

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (disabled || (event.pointerType === 'mouse' && event.button !== 0)) return
    const rect = boardRef.current?.getBoundingClientRect()
    if (!rect) return
    const dot = findDotAt(event.clientX, event.clientY, rect)
    if (dot === null) return
    event.preventDefault()
    gestureRef.current = { startDot: dot, dragging: true, isDrag: false }
    boardRef.current?.setPointerCapture(event.pointerId)
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const gesture = gestureRef.current
    if (disabled || !gesture.dragging) return
    const rect = boardRef.current?.getBoundingClientRect()
    if (!rect) return
    const dot = findDotAt(event.clientX, event.clientY, rect)
    if (dot === null) return
    if (!gesture.isDrag) {
      if (dot === gesture.startDot) return
      gesture.isDrag = true
      const startDot = gesture.startDot
      setValue(startDot === null ? [dot] : [startDot])
    }
    appendDot(dot)
  }

  function endGesture(event: React.PointerEvent<HTMLDivElement>) {
    const gesture = gestureRef.current
    if (!gesture.dragging) return
    gesture.dragging = false
    if (boardRef.current?.hasPointerCapture(event.pointerId)) {
      boardRef.current.releasePointerCapture(event.pointerId)
    }
    if (disabled || gesture.isDrag || gesture.startDot === null) return

    const dot = gesture.startDot
    const current = latestValueRef.current
    if (current.includes(dot)) setValue([dot])
    else setValue([...current, dot])
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (disabled) return
    if (/^[1-9]$/.test(event.key)) {
      event.preventDefault()
      appendDot(Number(event.key) - 1)
      return
    }
    if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault()
      setValue([])
    }
  }

  const pathPoints = value.map((index) => `${DOT_POINTS[index].x},${DOT_POINTS[index].y}`).join(' ')

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        ref={boardRef}
        role="group"
        aria-labelledby={labelledBy}
        aria-describedby={labelledBy ? `${labelledBy}-hint` : undefined}
        tabIndex={disabled ? -1 : 0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endGesture}
        onPointerCancel={endGesture}
        onKeyDown={handleKeyDown}
        className="relative aspect-square w-full max-w-[248px] touch-none select-none rounded-2xl border border-white/10 bg-[#0f1015] outline-none focus-visible:border-[#58c8f4] focus-visible:ring-2 focus-visible:ring-[#58c8f4]/30"
      >
        <svg aria-hidden="true" viewBox="0 0 3 3" className="pointer-events-none absolute inset-0 size-full">
          {value.length > 1 && (
            <polyline
              points={pathPoints}
              fill="none"
              stroke="#58c8f4"
              strokeWidth="0.085"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.9"
            />
          )}
        </svg>
        {DOT_POINTS.map((point, index) => {
          const active = value.includes(index)
          return (
            <button
              key={index}
              type="button"
              aria-label={`Desen noktası ${index + 1}${active ? ', seçili' : ''}`}
              aria-pressed={active}
              disabled={disabled}
              style={{ left: `${(point.x / 3) * 100}%`, top: `${(point.y / 3) * 100}%` }}
              onClick={(event) => {
                if (event.detail === 0) appendDot(index)
              }}
              className={`absolute grid size-[17%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border text-[11px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8ce1ff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1015] ${
                active
                  ? 'border-[#8ce1ff] bg-[#58c8f4] text-[#062b3a] shadow-[0_0_0_6px_rgba(88,200,244,0.16)]'
                  : 'border-white/20 bg-[#1b1d25] text-zinc-500 hover:border-[#58c8f4]/60 hover:text-[#8ce1ff]'
              }`}
            >
              {index + 1}
            </button>
          )
        })}
      </div>
      <div className="flex w-full max-w-[248px] items-center justify-between gap-3">
        <p aria-live="polite" className="text-xs text-zinc-400">
          {value.length === 0 ? 'Noktaları sırayla birleştir' : `${value.length} nokta seçildi`}
        </p>
        <button
          type="button"
          disabled={disabled || value.length === 0}
          onClick={() => setValue([])}
          className="text-xs font-semibold text-[#8ce1ff] underline decoration-white/20 underline-offset-4 hover:decoration-[#8ce1ff] disabled:cursor-default disabled:text-zinc-600 disabled:no-underline"
        >
          Temizle
        </button>
      </div>
    </div>
  )
}
