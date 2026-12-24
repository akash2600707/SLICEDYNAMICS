export type Model = {
  name: string
  dimensions?: number[]
  volume?: number
}

const invalid = 'Use a closed, consistently oriented STL or OBJ solid, or a valid STEP file.'

// Integrate signed tetrahedra. Every edge must have exactly one opposite mate.
export function measure(name: string, bytes: ArrayBuffer): Model {
  const extension = name.split('.').pop()?.toLowerCase()
  const fail = (): never => { throw new Error(invalid) }
  const view = new DataView(bytes)
  const count = bytes.byteLength >= 84 ? view.getUint32(80, true) : 0
  const binary = extension === 'stl' && count > 0 && 84 + count * 50 === bytes.byteLength
  const text = binary ? '' : new TextDecoder().decode(bytes)
  if (extension === 'step' || extension === 'stp') {
    if (!/^\s*ISO-10303-21;/i.test(text) || !/DATA;[\s\S]*#\d+\s*=[\s\S]+END-ISO-10303-21;/i.test(text)) fail()
    return { name }
  }

  const low = [Infinity, Infinity, Infinity]
  const high = [-Infinity, -Infinity, -Infinity]
  const ids = new Map<string, number>()
  const edges = new Map<number, number>()
  let signed = 0
  let faces = 0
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
    if (a === b) fail()
    const key = Math.min(a,b) * 10000000 + Math.max(a,b)
    const direction = a < b ? 1 : -1
    const previous = edges.get(key)
    if (previous !== undefined && previous !== -direction) fail()
    edges.set(key, previous === undefined ? direction : 0)
  }
  function triangle(a: number[], b: number[], c: number[]) {
    if (!a || !b || !c) fail()
    if (++faces > 500000) throw new Error('Simplify the mesh to 500,000 triangles or fewer.')
    const i = vertex(a), j = vertex(b), k = vertex(c)
    edge(i,j)
    edge(j,k)
    edge(k,i)
    signed += a[0]*(b[1]*c[2]-b[2]*c[1]) + a[1]*(b[2]*c[0]-b[0]*c[2]) + a[2]*(b[0]*c[1]-b[1]*c[0])
  }
  if (binary) {
    const read = (offset: number) => [0,4,8].map(n => view.getFloat32(offset+n, true))
    for (let i = 0; i < count; i++) {
      const offset = 96 + i*50
      triangle(read(offset), read(offset+12), read(offset+24))
    }
  } else if (extension === 'stl') {
    if (!/^\s*solid\b/i.test(text) || !/\bendsolid\b/i.test(text)) fail()
    const points: number[][] = []
    for (const line of text.split(/\r?\n/)) {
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
    for (const line of text.split(/\r?\n/)) {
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
  const volume = Math.abs(signed)/6
  if (!Number.isFinite(volume) || !volume || dimensions.some(x => !Number.isFinite(x) || x <= 0)) fail()
  edges.forEach(balance => { if (balance) fail() })
  return { name, dimensions, volume }
}
