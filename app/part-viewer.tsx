'use client'
import { useEffect, useRef, useState } from 'react'
import type { layers } from '@/lib/layers'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RotateCcw, ScanLine } from 'lucide-react'

export default function PartViewer({ positions, color, scaleMM, solid }: { scaleMM:number,solid:boolean,positions: Float32Array, color: string }) {
  const [step,pitch]=useState(0.2)
  const [heat,toggle]=useState(false)
  const [report,show]=useState<ReturnType<typeof layers>>()
  useEffect(()=>{
    show(undefined)
    if(!solid) return
    const worker=new Worker(new URL('./layers.worker.ts',import.meta.url))
    worker.onmessage=e=>{show(e.data);worker.terminate()}
    worker.onerror=()=>show(null)
    worker.postMessage({positions,scale:scaleMM,step})
    return ()=>worker.terminate()
  },[scaleMM,positions,step,solid])
  const mask=heat?report?.danger:undefined
  const container = useRef<HTMLDivElement>(null)
  const [wire,showWire]=useState(false)
  const api = useRef<{ view:(index:number)=>void, reset: () => void, update: (hex: string, cut: number, wire: boolean) => void }>()
  const [cut, setCut] = useState(100)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const root = container.current!
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({antialias: true, alpha: true})
    } catch {
      setFailed(true)
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    root.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(36, 1, 0.01, 100)
    camera.up.set(0,0,1)
    camera.position.set(3,-4,2.8)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.minDistance = 1
    controls.maxDistance = 16
    controls.enablePan = true
    controls.update()
    controls.saveState()
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions.slice(), 3))
    geo.center()
    geo.computeBoundingSphere()
    const scale = 1.45 / geo.boundingSphere!.radius
    geo.scale(scale, scale, scale)
    geo.computeVertexNormals()
    geo.computeBoundingBox()
    const height = geo.boundingBox!.max.z * 2
    const plane = new THREE.Plane(new THREE.Vector3(0,0,-1), height)
    renderer.localClippingEnabled = true
    const surface = new THREE.MeshStandardMaterial({ roughness: 0.68, side: THREE.DoubleSide, clippingPlanes: [plane] })
    if(mask){
      const colors=new Float32Array(positions.length)
      for(let i=0;i<mask.length;i++) {
        const tint=new THREE.Color(mask[i]?'#ed003a':'#abb7c2')
        for(let j=0;j<3;j++) tint.toArray(colors,i*9+j*3)
      }
      geo.setAttribute('color',new THREE.BufferAttribute(colors,3))
      surface.vertexColors=true
    }
    const key = new THREE.DirectionalLight(0xfff6e9, 2.6)
    key.position.set(2,-4,6)
    const rim = new THREE.DirectionalLight(0xffffff, 1.6)
    rim.position.set(-4,4,2)
    scene.add(new THREE.Mesh(geo, surface), new THREE.HemisphereLight(0xffffff,0x999999,1.6), key, rim)
    const draw = () => renderer.render(scene, camera)
    controls.addEventListener('change', draw)
    const observer = new ResizeObserver(() => {
      if (!root.clientWidth || !root.clientHeight) return
      camera.aspect = root.clientWidth / root.clientHeight
      camera.updateProjectionMatrix()
      renderer.setSize(root.clientWidth, root.clientHeight)
      draw()
    })
    observer.observe(root)
    api.current = {
      view(index){
        controls.reset()
        const [x,y,z]=[[0,-5,0],[0,-.0001,5],[5,0,0]][index]
        camera.position.set(x,y,z)
        controls.update()
        draw()
      },
      reset: () => controls.reset(),
      update(hex, percent,lines) {
        surface.wireframe=lines
        plane.constant = height * (percent / 100 - 0.5) + 0.0001
        surface.color.set(mask?'#ffffff':hex)
        draw()
      },
    }
    return () => {
      observer.disconnect()
      controls.dispose()
      geo.dispose()
      surface.dispose()
      renderer.dispose()
      renderer.domElement.remove()
      api.current = undefined
    }
  }, [positions,mask])
  useEffect(() => api.current?.update(color, cut,wire), [positions, color, cut, mask,wire])
  if (failed) return <p>3D preview requires WebGL. You can still configure your print.</p>
  return (
    <div className="part-viewer">
      <div className="flex flex-wrap gap-2 text-xs p-3">
        {['Front','Top','Side'].map((v,i)=><button className="rounded border px-2 py-1" type="button" key={v} onClick={()=>api.current?.view(i)}>{v}</button>)}
        <button className="rounded border px-2 py-1 aria-pressed:bg-orange-600 aria-pressed:text-white" type="button" aria-pressed={wire} onClick={()=>showWire(!wire)}>Wireframe</button>
      </div>
      <div ref={container} className="h-72" aria-label="3D print preview"/>
      <div className="flex gap-3 items-center px-4 pb-3">
        <ScanLine size={18}/> <span>Section</span>
        <input aria-label="Section height" className="min-w-0 flex-1" type="range" min="1" max="100" value={cut} onChange={e => setCut(+e.target.value)}/>
        <span>{cut}%</span>
        <button type="button" aria-label="Reset view" onClick={() => {setCut(100); api.current?.reset()}}><RotateCcw size={16}/></button>
      </div>
      {solid && <div className="m-3 rounded-xl bg-white p-4 space-y-3">
        <div className="flex justify-between items-center"><strong>Layer inspection</strong>
          <select aria-label="Layer thickness" className="border rounded p-1" value={step} onChange={e=>pitch(+e.target.value)}>
            {[0.12,0.2,0.28].map(h=><option key={h} value={h}>{h} mm</option>)}
          </select>
        </div>
        {report ? <>
          <p>{report.count} layers · {(report.area/100).toFixed(1)} cm² surface</p>
          <p>Layer {Math.ceil(cut*report.count/100)} · {report.lengths[Math.ceil(cut*report.count/100)-1].toFixed(1)} mm contour</p>
          <button type="button" aria-pressed={heat} className="text-rose-700 font-semibold underline" onClick={()=>toggle(!heat)}>{heat?'Hide':'Highlight'} steep overhangs · {report.risk.toFixed(1)}%</button>
          <p className="text-xs">Red marks downward faces beyond 45° off vertical in the original Z orientation. Geometric preview only. Check bridges and supports in a slicer.</p>
        </> : report===null?'Too many layers for browser analysis.':'Slicing geometry…'}
      </div>}
      <p className="text-xs pb-4 text-center">Drag to rotate · Pinch or scroll to zoom</p>
    </div>
  )
}
