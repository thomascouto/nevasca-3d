import * as THREE from 'three'
import type { Course, CourseProgress } from '../core/course'
import { PALETTE as C } from './palette'
import { ball, box, cone, painted, part, sculpt, tube } from './sculpt'
import { heightAt, toWorld } from './terrain'

type GateLook = 'pending' | 'passed' | 'missed'

const POLE_HEIGHT = 2.9

const buildFlag = (color: number, side: number): THREE.BufferGeometry =>
  sculpt(
    part(tube(0.08, 0.08, POLE_HEIGHT, 6), C.white, { at: [0, POLE_HEIGHT / 2, 0] }),
    part(box(1.25, 0.95, 0.05), color, { at: [side * 0.68, POLE_HEIGHT - 0.6, 0] }),
    part(box(1.25, 0.2, 0.06), C.white, { at: [side * 0.68, POLE_HEIGHT - 0.6, 0] }),
    part(ball(0.12, 0), color, { at: [0, POLE_HEIGHT + 0.05, 0] }),
  )

const signTexture = (text: string): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 128
  const context = canvas.getContext('2d')
  if (context) {
    context.fillStyle = '#4b2c5e'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.fillStyle = '#f6b93b'
    context.fillRect(0, 108, canvas.width, 20)
    context.fillStyle = '#fff6ea'
    context.font = '900 84px "Trebuchet MS", "DejaVu Sans", sans-serif'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText(text, canvas.width / 2, 58)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

const buildArch = (text: string, width: number): THREE.Group => {
  const group = new THREE.Group()
  const half = width / 2
  group.add(
    painted(
      sculpt(
        part(tube(0.22, 0.3, 5.4, 8), C.orange, { at: [half, 2.5, 0] }),
        part(tube(0.22, 0.3, 5.4, 8), C.orange, { at: [-half, 2.5, 0] }),
        part(cone(0.42, 0.8, 8), C.mustard, { at: [half, 5.6, 0] }),
        part(cone(0.42, 0.8, 8), C.mustard, { at: [-half, 5.6, 0] }),
      ),
    ),
  )
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(width, width / 8),
    new THREE.MeshBasicMaterial({ map: signTexture(text) }),
  )
  sign.position.set(0, 4.6, 0.1)
  group.add(sign)
  return group
}

/** Gates, start and finish arches, and a marker floating over the next gate. */
export class CourseView {
  readonly group = new THREE.Group()

  private readonly gates: THREE.Mesh[][]
  private readonly geometries: Record<GateLook, readonly [THREE.BufferGeometry, THREE.BufferGeometry]>[]
  private readonly marker: THREE.Object3D

  constructor(private readonly course: Course) {
    const flags = (color: number) => [buildFlag(color, -1), buildFlag(color, 1)] as const
    const [passed, missed] = [flags(C.pine), flags(C.rockLight)]
    this.geometries = [C.orange, C.mustard].map((color) => ({ pending: flags(color), passed, missed }))

    this.gates = course.gates.map((gate, index) => {
      const pair = this.geometries[index % 2].pending
      const poles = [-1, 1].map((side, pole) => {
        const mesh = painted(pair[pole])
        mesh.position.copy(toWorld(gate.x + (side * gate.width) / 2, gate.d))
        return mesh
      })
      this.group.add(...poles)
      return poles
    })

    this.marker = painted(sculpt(part(cone(0.55, 1, 4), C.teal, { turn: [Math.PI, 0, 0] })))
    this.group.add(this.marker)
    this.placeArch('LARGADA', course.startAt)
    this.placeArch('CHEGADA', course.finishAt)
  }

  update(progress: CourseProgress, seconds: number): void {
    const next = this.course.gates[progress.nextGate]
    this.marker.visible = next !== undefined
    if (!next) return
    this.marker.position.set(next.x, heightAt(next.x, next.d) + 3.9 + Math.sin(seconds * 5) * 0.3, -next.d)
    this.marker.rotation.y = seconds * 2.5
  }

  markGate(index: number, look: GateLook): void {
    this.gates[index].forEach((flag, pole) => (flag.geometry = this.geometries[index % 2][look][pole]))
  }

  dispose(): void {
    this.group.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return
      node.geometry.dispose()
      if (node.material instanceof THREE.MeshBasicMaterial) {
        node.material.map?.dispose()
        node.material.dispose()
      }
    })
  }

  private placeArch(text: string, d: number): void {
    const arch = buildArch(text, 14)
    arch.position.copy(toWorld(0, d))
    this.group.add(arch)
  }
}
