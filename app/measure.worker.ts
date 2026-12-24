import { measure } from '@/lib/mesh'

self.onmessage = async ({ data }: MessageEvent<File>) => {
  try {
    self.postMessage(measure(data.name, await data.arrayBuffer()))
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Unable to measure this model.' })
  }
}
