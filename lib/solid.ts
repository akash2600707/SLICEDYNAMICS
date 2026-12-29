import { Shape, Path, ExtrudeGeometry } from 'three'
import type { Blueprint } from './blueprint'

// Closed height field with a flat bottom, shared perimeter and outward normals.
function relief(p: Blueprint, preview: boolean) {
  const n = preview ? 20 : 63,
    points: number[] = []
  const vertex = (i: number, j: number, top: boolean) => {
    const grey = p.pixels![Math.round((i * 63) / n) + Math.round((j * 63) / n) * 64]
    return [(p.width * i) / n, (p.depth * j) / n, top ? 0.8 + ((p.height - 0.8) * grey) / 255 : 0]
  }
  const quad = (a: number[], b: number[], c: number[], d: number[]) =>
    points.push(...a, ...b, ...c, ...a, ...c, ...d)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const corners = [
        [i, j],
        [i + 1, j],
        [i + 1, j + 1],
        [i, j + 1],
      ]
      const t = corners.map(([x, y]) => vertex(x, y, true)),
        b = corners.map(([x, y]) => vertex(x, y, false))
      quad(t[0], t[1], t[2], t[3])
      quad(b[3], b[2], b[1], b[0])
      ;[j === 0, i === n - 1, j === n - 1, i === 0].forEach((edge, k) => {
        const l = (k + 1) % 4
        if (edge) quad(b[k], b[l], t[l], t[k])
      })
    }
  return new Float32Array(points)
}

export function geometry(p: Blueprint, preview = false) {
  if (p.shape === 'relief') return relief(p, preview)
  const { width: x, depth: y, inset: r, height: h } = p
  const s = new Shape()
  function rect(path: Path, d: number) {
    path.moveTo(d, d)
    path.lineTo(x - d, d)
    path.lineTo(x - d, y - d)
    path.lineTo(d, y - d)
    path.closePath()
  }
  function drill(a: number, b: number) {
    const hole = new Path()
    hole.absarc(a, b, p.hole / 2, 0, Math.PI * 2, true)
    s.holes.push(hole)
  }
  if (p.shape === 'tray') {
    // Top rim and recessed bottom join the outside along shared edges.
    const a: number[] = []
    const ring = (d: number, z: number) => {
      return [
        [d, d, z],
        [x - d, d, z],
        [x - d, y - d, z],
        [d, y - d, z],
      ]
    }
    const base = ring(0, 0),
      outer = ring(0, h),
      inner = ring(r, h),
      floor = ring(r, r)
    const quad = (v: number[][]) => a.push(...v[0], ...v[1], ...v[2], ...v[0], ...v[2], ...v[3])
    quad([...base].reverse())
    quad(floor)
    for (const [u, v] of [
      [base, outer],
      [outer, inner],
      [inner, floor],
    ])
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4
        quad([u[i], u[j], v[j], v[i]])
      }
    return new Float32Array(a)
  }
  if (p.shape === 'cylinder' || p.shape === 'spacer') {
    s.absarc(0, 0, x / 2, 0, 2 * Math.PI, false)
    if (p.shape === 'spacer') drill(0, 0)
  } else {
    rect(s, 0)
    if (p.shape === 'plate') for (const i of [r, x - r]) for (const j of [r, y - r]) drill(i, j)
  }
  const g = new ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: preview ? 10 : 64 })
  const a = Float32Array.from(g.getAttribute('position').array, (v) => (Math.abs(v) < 1e-7 ? 0 : v))
  g.dispose()
  return a
}
export function obj(p: Blueprint) {
  const points = geometry(p),
    ids = new Map<string, number>(),
    faces: string[] = []
  for (let i = 0; i < points.length; i += 9) {
    const face = []
    for (let j = i; j < i + 9; j += 3) {
      const key = points.slice(j, j + 3).join(' ')
      if (!ids.has(key)) ids.set(key, ids.size + 1)
      face.push(ids.get(key))
    }
    faces.push('f ' + face.join(' '))
  }
  return ['# SliceDynamics / mm', ...Array.from(ids.keys(), (k) => 'v ' + k), ...faces].join('\n')
}
