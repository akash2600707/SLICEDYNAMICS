import { layers } from '@/lib/layers'
self.onmessage=({data})=>self.postMessage(layers(data.positions,data.scale,data.step))
