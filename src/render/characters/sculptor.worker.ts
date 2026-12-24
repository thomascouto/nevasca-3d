import { buffersOf } from '../sculpture/build'
import { type SculptureName, sculpt } from './sculptures'

const post = self.postMessage as (message: unknown, transfer: Transferable[]) => void

self.onmessage = ({ data: name }: MessageEvent<SculptureName>) => {
  const data = sculpt(name)
  post(data, buffersOf(data))
}
