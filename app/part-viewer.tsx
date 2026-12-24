'use client'
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RotateCcw, ScanLine } from 'lucide-react'

export default function PartViewer({ positions, color }: { positions: Float32Array, color: string }) {
  const container = useRef<HTMLDivElement>(null)
  const api = useRef<{ reset: () => void, update: (hex: string, cut: number) => void }>()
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
    controls.enablePan = false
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
      reset: () => controls.reset(),
      update(hex, percent) {
        plane.constant = height * (percent / 100 - 0.5) + 0.0001
        surface.color.set(hex)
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
  }, [positions])
  useEffect(() => api.current?.update(color, cut), [positions, color, cut])
  if (failed) return <p>3D preview requires WebGL. You can still configure your print.</p>
  return (
    <div className="part-viewer">
      <div ref={container} className="h-72" aria-label="3D print preview"/>
      <div className="flex gap-3 items-center px-4 pb-3">
        <ScanLine size={18}/> <span>Section</span>
        <input aria-label="Section height" className="min-w-0 flex-1" type="range" min="1" max="100" value={cut} onChange={e => setCut(+e.target.value)}/>
        <span>{cut}%</span>
        <button type="button" aria-label="Reset view" onClick={() => {setCut(100); api.current?.reset()}}><RotateCcw size={16}/></button>
      </div>
      <p className="text-xs pb-4 text-center">Drag to rotate · Pinch or scroll to zoom</p>
    </div>
  )
}
