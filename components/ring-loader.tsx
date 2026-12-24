'use client'

import { useEffect, useRef } from 'react'

const SPAN = [29.1, 32, 35.8, 42.8, 49.5, 56.2, 63.5, 70.3, 76.6, 83.1, 92.2, 101.1, 110.8, 119.9, 127.8, 135.3, 141, 147.8, 154.9, 161.1, 168.2, 174.3, 179.8, 182.3, 181.8, 179, 174.4, 168.3, 161.4, 153.8, 146, 135.4, 126, 117.6, 107.6, 98.3, 89.5, 81.1, 73.9, 67.5, 61, 54.3, 46.7, 38.5, 30.6, 26.6, 24.4, 29.1]
const MID = [0, 20.1, 33.1, 54.7, 76.2, 96.8, 118.3, 139, 156.7, 176.3, 200.1, 223.3, 248.2, 272.7, 296, 318.4, 337.5, 361.9, 385.7, 409.6, 432.4, 454.3, 476.3, 501.5, 526.3, 553.4, 577.3, 599.1, 621.3, 645.4, 670.4, 699.9, 726.1, 749.2, 775.3, 799.9, 824.4, 848, 869.4, 890.1, 910.8, 934.1, 960.3, 987.6, 1014.3, 1038.9, 1057.4, 1080]

function sample(values: number[], progress: number) {
  const position = Math.max(0, Math.min(1, progress)) * (values.length - 1)
  const index = Math.floor(position)
  const next = Math.min(index + 1, values.length - 1)
  return values[index] + (values[next] - values[index]) * (position - index)
}

export function RingLoader({ size = 180, className = '' }: { size?: number; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    const drawingContext = context

    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(size * ratio)
    canvas.height = Math.round(size * ratio)
    drawingContext.setTransform(ratio, 0, 0, ratio, 0, 0)

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0

    function draw(timestamp: number) {
      const center = size / 2
      const diameter = size * 0.76
      const radius = diameter / 2
      const thickness = Math.max(3.5, diameter * 0.115)
      const progress = reducedMotion ? 0.5 : ((timestamp / 1000) % 2.3) / 2.3
      const span = sample(SPAN, progress)
      const middle = 299 + sample(MID, progress)
      const start = ((middle - span / 2) * Math.PI) / 180
      const end = ((middle + span / 2) * Math.PI) / 180

      drawingContext.clearRect(0, 0, size, size)
      drawingContext.lineCap = 'round'
      drawingContext.lineWidth = thickness
      drawingContext.strokeStyle = 'rgba(255,255,255,0.15)'
      drawingContext.beginPath()
      drawingContext.arc(center, center, radius, 0, Math.PI * 2)
      drawingContext.stroke()
      drawingContext.lineWidth = thickness * 2.2
      drawingContext.strokeStyle = 'rgba(88,200,244,0.25)'
      drawingContext.beginPath()
      drawingContext.arc(center, center, radius, start, end)
      drawingContext.stroke()
      drawingContext.lineWidth = thickness
      drawingContext.strokeStyle = 'rgba(255,255,255,0.98)'
      drawingContext.beginPath()
      drawingContext.arc(center, center, radius, start, end)
      drawingContext.stroke()

      if (!reducedMotion) frame = window.requestAnimationFrame(draw)
    }

    frame = window.requestAnimationFrame(draw)
    return () => window.cancelAnimationFrame(frame)
  }, [size])

  return <canvas ref={canvasRef} className={className} style={{ width: size, height: size }} aria-hidden="true" />
}
