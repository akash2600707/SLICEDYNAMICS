export type Model = {
  name: string
  dimensions?: number[]
  volume?: number
  notice?: string
}

// Use each shared edge to determine the relative winding of its two faces.
// Face IDs are one-based so their signs can encode direction.
function orient(neighbours: number[], terms: number[], flip?: (i:number)=>void) {
  const signs = new Int8Array(terms.length)
  const stack: number[] = []
  let total = 0
  let shells = 0
  let repaired = false
  for (let start = 0; start < terms.length; start++) {
    if (signs[start]) continue
    shells++
    signs[start] = 1
    stack.push(start)
    let signed = 0
    while (stack.length) {
      const i = stack.pop()!
      signed += signs[i] * terms[i]
      for (let side = 0; side < 3; side++) {
        const link = neighbours[3 * i + side]
        const next = Math.abs(link) - 1
        const direction = signs[i] * Math.sign(link)
        if (signs[next] && signs[next] !== direction) {
          return { notice: 'The mesh has conflicting surface directions.' }
        }
        if (!signs[next]) {
          signs[next] = direction
          stack.push(next)
        }
        if (direction < 0) repaired = true
      }
    }
    // Opposing shells could be cavities or separate inward-facing parts.
    if (shells > 1 && (repaired || Math.sign(total) !== Math.sign(signed))) {
      return { notice: 'The file has multiple shells with ambiguous inside and outside surfaces.' }
    }
    total += signed
  }
  const volume = Math.abs(total) / 6
  if (!Number.isFinite(volume) || volume <= 0) return { notice: 'No reliable solid volume was found.' }
  if (flip) signs.forEach((sign,i)=>{ if(sign*Math.sign(total)<0) flip(i) })
  return { volume, notice: repaired ? 'Reversed faces were aligned for this estimate. The original file is unchanged.' : undefined }
}

type EmitTriangle = (a: number[], b: number[], c: number[]) => void

export function measure(name: string, bytes: ArrayBuffer, emit?: EmitTriangle, cad?: Float32Array, flip?: (i:number)=>void): Model {
  const extension = name.split('.').pop()?.toLowerCase()
  const fail = (): never => { throw new Error('Cannot read this ' + extension?.toUpperCase() + ' file. Export the model again from CAD and retry.') }
  const view = new DataView(bytes)
  const count = bytes.byteLength >= 84 ? view.getUint32(80, true) : 0
  const binary = extension === 'stl' && count > 0 && 84 + count * 50 <= bytes.byteLength &&
    (84 + count * 50 === bytes.byteLength || new Uint8Array(bytes, 84 + count * 50).every(b => b === 0 || b === 10 || b === 13))
  const text = binary || cad ? '' : new TextDecoder().decode(bytes)
  if (!cad && (extension === 'step' || extension === 'stp')) {
    if (!/^\s*ISO-10303-21;/i.test(text) || !/DATA\s*(?:\([^;]*\))?\s*;[\s\S]*#\d+\s*=[\s\S]+END-ISO-10303-21;/i.test(text)) fail()
    return { name, notice: 'Automatic volume measurement is unavailable for STEP files.' }
  }

  const low = [Infinity, Infinity, Infinity]
  const high = [-Infinity, -Infinity, -Infinity]
  const ids = new Map<string, number>()
  const edges = new Map<number, number>()
  const terms: number[] = []
  const neighbours: number[] = []
  let nonManifold = false
  let origin: number[] | undefined
  function vertex(p: number[]) {
    if (p.length !== 3 || !p.every(Number.isFinite)) fail()
    for (let i = 0; i < 3; i++) {
      low[i] = Math.min(low[i], p[i])
      high[i] = Math.max(high[i], p[i])
    }
    const key = p.join(',')
    if (!ids.has(key)) ids.set(key, ids.size)
    return ids.get(key)!
  }
  function edge(a: number, b: number) {
    const key = Math.min(a,b) * 10000000 + Math.max(a,b)
    const previous = edges.get(key)
    const slot = neighbours.length
    neighbours.push(0)
    if (previous === undefined) {
      edges.set(key, a < b ? slot + 1 : -(slot + 1))
    } else if (previous === 0) {
      nonManifold = true
    } else {
      const other = Math.abs(previous) - 1
      const sign = (previous > 0) === (a < b) ? -1 : 1
      neighbours[slot] = sign * (Math.floor(other / 3) + 1)
      neighbours[other] = sign * (Math.floor(slot / 3) + 1)
      edges.set(key, 0)
    }
  }
  function triangle(a: number[], b: number[], c: number[]) {
    if (!a || !b || !c) fail()
    if (terms.length >= 500000) throw new Error('Simplify the mesh to 500,000 triangles or fewer.')
    const i = vertex(a), j = vertex(b), k = vertex(c)
    if (i === j || j === k || k === i) return
    emit?.(a,b,c)
    edge(i,j)
    edge(j,k)
    edge(k,i)
    // Translate near the origin to reduce cancellation for distant CAD models.
    const o = origin ??= a
    const x = b[0]-a[0], y = b[1]-a[1], z = b[2]-a[2]
    const u = c[0]-a[0], v = c[1]-a[1], w = c[2]-a[2]
    terms.push((a[0]-o[0])*(y*w-z*v) + (a[1]-o[1])*(z*u-x*w) + (a[2]-o[2])*(x*v-y*u))
  }
  if (cad) {
    const point = (i: number) => [cad[i], cad[i+1], cad[i+2]]
    for (let i = 0; i < cad.length; i += 9) triangle(point(i), point(i+3), point(i+6))
  } else if (binary) {
    const read = (offset: number) => [0,4,8].map(n => view.getFloat32(offset+n, true))
    for (let i = 0; i < count; i++) {
      const offset = 96 + i*50
      triangle(read(offset), read(offset+12), read(offset+24))
    }
  } else if (extension === 'stl') {
    if (!/^\s*solid\b/i.test(text) || !/\bendsolid\b/i.test(text)) fail()
    const points: number[][] = []
    for (const line of text.split(/\r\n?|\n/)) {
      if (!/^\s*vertex\s/i.test(line)) continue
      points.push(line.trim().split(/\s+/).slice(1).map(Number))
      if (points.length === 3) {
        triangle(points[0],points[1],points[2])
        points.length = 0
      }
    }
    if (points.length) fail()
  } else if (extension === 'obj') {
    const positions: number[][] = []
    for (const line of text.split(/\r\n?|\n/)) {
      const [tag, ...parts] = line.split('#')[0].trim().split(/\s+/)
      if (tag === 'v') positions.push(parts.slice(0,3).map(Number))
      if (tag !== 'f') continue
      if (parts.length < 3) fail()
      const face = parts.map(token => {
        const i = Number(token.split('/')[0])
        return positions[i < 0 ? positions.length+i : i-1]
      })
      for (let i = 2; i < face.length; i++) triangle(face[0],face[i-1],face[i])
    }
  } else fail()
  const dimensions = high.map((v,i) => v-low[i])
  if (!terms.length || dimensions.some(x => !Number.isFinite(x) || x <= 0)) {
    throw new Error('No 3D solid found. Export a part with thickness, not a flat surface.')
  }
  if (nonManifold) return { name, notice: 'More than two faces share an edge. Check for duplicate or intersecting faces.' }
  const open = neighbours.reduce((sum, link) => sum + Number(link === 0), 0)
  if (open) return { name, notice: `Found ${open} open edges. Close gaps in CAD and export again.` }
  const result = orient(neighbours, terms, flip)
  if (!result.volume) return { name, notice: result.notice }
  return { name, dimensions, ...result }
}
