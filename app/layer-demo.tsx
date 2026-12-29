import { useEffect, useRef, useState } from 'react'
import s from './studio.module.css'

// Stack obliquely projected contours. Draw back to front so each new layer occludes the previous one.
function render(canvas: HTMLCanvasElement, layers: number) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, 1000, 880)
  ctx.lineJoin = 'round'
  const n = 360
  for (let i = 0; i <= layers; i++) {
    const h = i / 360
    const radius = 228 + 85 * Math.sin(2 * Math.PI * h + 0.12) + 18 * h
    const points = Array.from({ length: n }, (_, k) => {
      const angle = (k * 2 * Math.PI) / n
      const phase = 12 * (angle - 1.6 * h)
      const r = radius * (1 + 0.115 * Math.cos(phase))
      return [500 + r * Math.cos(angle), 756 - i * 1.76 + 0.33 * r * Math.sin(angle)]
    })
    ctx.beginPath()
    points.forEach(([x, y]) => ctx.lineTo(x, y))
    ctx.closePath()
    ctx.fillStyle = '#522011'
    ctx.fill()
    ctx.strokeStyle = '#ff9956'
    ctx.lineWidth = 3
    ctx.stroke()
    for (let j = 0; j < n; j++) {
      const [x, y] = points[j],
        [u, v] = points[(j + 1) % n]
      const dx = u - x,
        dy = (v - y) / 0.33
      const light = Math.max(0, (-0.8 * dy - 0.6 * dx) / Math.hypot(dx, dy))
      const shine = Math.pow(light, 16)
      ctx.strokeStyle =
        'rgb(' +
        (148 + 128 * light) +
        ',' +
        (36 + 69 * light + 55 * shine) +
        ',' +
        (5 + 22 * light + 69 * shine) +
        ')'
      ctx.lineWidth = 2.6
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(u, v)
      ctx.stroke()
    }
    if (i === layers) {
      ctx.strokeStyle = '#ffc097'
      ctx.lineWidth = 7
      ctx.beginPath()
      points.forEach(([x, y]) => ctx.lineTo(x, y))
      ctx.closePath()
      ctx.stroke()
    }
  }
}
export default function LayerDemo() {
  const [layers, set] = useState(360)
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (ref.current) render(ref.current, layers)
    })
    return () => cancelAnimationFrame(frame)
  }, [layers])
  return (
    <figure className={s.demo}>
      <figcaption>
        <span>01 / Helix vase</span>
        <span>PLA · FDM</span>
      </figcaption>
      <canvas ref={ref} width="1000" height="880" aria-label="Orange spiral vase shown layer by layer" />
      <label>
        Layer preview
        <input
          aria-label="Preview layers"
          type="range"
          min="1"
          max="360"
          value={layers}
          onChange={(e) => set(+e.target.value)}
        />
        <output>{layers} / 360</output>
      </label>
    </figure>
  )
}
