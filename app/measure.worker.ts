import { measure } from '@/lib/mesh'

interface CadMesh {
  attributes: { position: { array: number[] } }
  index: { array: number[] }
}
interface CadRuntime {
  importScripts(path: string): void
  occtimportjs(options: { locateFile: (file: string) => string }): Promise<{
    ReadStepFile(bytes: Uint8Array, options: null): { success: boolean, meshes: CadMesh[] }
  }>
}

// Only load the CAD runtime for STEP. The user's file never leaves this worker.
async function readStep(bytes: ArrayBuffer) {
  const runtime = self as unknown as CadRuntime
  runtime.importScripts('/cad/occt-import-js.js')
  const cad = await runtime.occtimportjs({ locateFile: file => '/cad/' + file })
  const result = cad.ReadStepFile(new Uint8Array(bytes), null)
  if (!result.success || !result.meshes.length) throw new Error('No solid geometry')
  const length = result.meshes.reduce((total, mesh) => total + mesh.index.array.length * 3, 0)
  if (length > 500000 * 9) throw new Error('Too many faces')
  const vertices = new Float32Array(length)
  let offset = 0
  for (const mesh of result.meshes) {
    const positions = mesh.attributes.position.array
    for (const index of mesh.index.array) {
      for (let axis = 0; axis < 3; axis++) vertices[offset++] = positions[index * 3 + axis]
    }
  }
  return vertices
}

function reverse(points:Float32Array,i:number) {
  for(let j=i*9;j<i*9+3;j++) {
    const t=points[j]; points[j]=points[j+3]; points[j+3]=t
  }
}

self.onmessage = async ({ data }: MessageEvent<File>) => {
  try {
    const bytes = await data.arrayBuffer()
    if (/\.ste?p$/i.test(data.name)) {
      const fallback = measure(data.name, bytes)
      try {
        const positions = await readStep(bytes)
        const packed = new Float32Array(positions.length)
        let used=0
        const model = measure(data.name, bytes, (a,b,c)=>{
          packed.set(a,used); packed.set(b,used+3); packed.set(c,used+6); used+=9
        }, positions, i=>reverse(packed,i))
        self.postMessage({ ...model, positions:packed.slice(0,used), cad: true })
      } catch {
        self.postMessage(fallback)
      }
      return
    }
    let positions = new Float32Array(9000)
    let size = 0
    const model = measure(data.name, bytes, (a,b,c) => {
      if (size === positions.length) {
        const larger = new Float32Array(positions.length * 2)
        larger.set(positions)
        positions = larger
      }
      positions.set(a, size)
      positions.set(b, size + 3)
      positions.set(c, size + 6)
      size += 9
    }, undefined, i=>reverse(positions,i))
    self.postMessage({ ...model, positions: positions.slice(0, size) })
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Unable to measure this model.' })
  }
}
