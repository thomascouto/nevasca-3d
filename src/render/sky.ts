import * as THREE from 'three'
import { createRandom, between } from '../core/random'
import { PALETTE as C } from './palette'
import { cone, part, sculpt } from './sculpt'

const DOME_RADIUS = 420
const PEAKS = 30
const PEAK_DEPTH = 118
const FLAKES = 500
const FLAKE_BOX = 44

const buildDome = (): THREE.Mesh => {
  const geometry = new THREE.SphereGeometry(DOME_RADIUS, 24, 24)
  const positions = geometry.getAttribute('position')
  const [top, middle, low] = [C.skyTop, C.skyMiddle, C.horizon].map((color) => new THREE.Color(color))
  const colors = new Float32Array(positions.count * 3)
  const color = new THREE.Color()
  for (let index = 0; index < positions.count; index++) {
    const height = Math.max(0, positions.getY(index) / DOME_RADIUS + 0.08)
    if (height < 0.3) color.copy(low).lerp(middle, height / 0.3)
    else color.copy(middle).lerp(top, Math.min(1, (height - 0.3) / 0.5))
    color.toArray(colors, index * 3)
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }),
  )
}

const buildPeaks = (): THREE.Mesh => {
  const random = createRandom(21)
  const peaks = Array.from({ length: PEAKS }, (_, index) => {
    const angle = (index / PEAKS) * Math.PI * 2 + between(random, -0.05, 0.05)
    const far = index % 2 === 0
    const distance = far ? 390 : 340
    const height = between(random, far ? 140 : 110, far ? 185 : 150)
    const width = between(random, 60, 100)
    const x = Math.sin(angle) * distance
    const z = Math.cos(angle) * distance
    const turn = [0, random() * 3, 0] as const
    const cap = between(random, 0.18, 0.3)
    return [
      part(cone(width, height, 6), far ? C.peakFar : C.peak, { at: [x, height / 2 - PEAK_DEPTH, z], turn }),
      part(cone(width * cap * 1.06, height * cap * 1.06, 6), C.snow, {
        at: [x, height * (1 - cap / 2) - PEAK_DEPTH + 1, z],
        turn,
      }),
    ]
  }).flat()
  return new THREE.Mesh(
    sculpt(...peaks),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false }),
  )
}

const buildFlakes = (): THREE.Points => {
  const random = createRandom(5)
  const positions = Float32Array.from({ length: FLAKES * 3 }, () => random() * FLAKE_BOX)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const flakes = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ color: C.white, size: 0.09, transparent: true, opacity: 0.8 }),
  )
  flakes.frustumCulled = false
  return flakes
}

const wrap = (value: number, centre: number): number => {
  const offset = value - centre + FLAKE_BOX / 2
  return centre + (((offset % FLAKE_BOX) + FLAKE_BOX) % FLAKE_BOX) - FLAKE_BOX / 2
}

/** Backdrop, sun and falling snow, all travelling with the skier. */
export class Sky {
  readonly group = new THREE.Group()

  /** Sky dome, mountains and sun disc: everything distant enough to be reflected. */
  readonly backdrop = new THREE.Group().add(buildDome(), buildPeaks())
  private readonly flakes = buildFlakes()
  private readonly sun = new THREE.DirectionalLight(0xffd2a6, 2.7)

  constructor() {
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(20, 28),
      new THREE.MeshBasicMaterial({ color: 0xfff0cf, fog: false }),
    )
    disc.position.set(150, 46, -350)
    disc.lookAt(0, 0, 0)
    this.backdrop.add(disc)

    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.bias = -0.0006
    this.sun.shadow.normalBias = 0.05
    Object.assign(this.sun.shadow.camera, { left: -55, right: 55, top: 70, bottom: -45, near: 1, far: 190 })
    this.group.add(
      this.backdrop,
      this.flakes,
      this.sun,
      this.sun.target,
      new THREE.HemisphereLight(0xc9c6ff, 0xe8c4c9, 1.75),
    )
  }

  update(focus: THREE.Vector3, camera: THREE.Vector3, dt: number): void {
    this.backdrop.position.copy(camera)
    this.sun.target.position.copy(focus)
    this.sun.position.copy(focus).add(new THREE.Vector3(62, 60, -42))

    const positions = this.flakes.geometry.getAttribute('position')
    for (let index = 0; index < positions.count; index++) {
      positions.setXYZ(
        index,
        wrap(positions.getX(index) + dt * 0.8, focus.x),
        wrap(positions.getY(index) - dt * 2.6, focus.y),
        wrap(positions.getZ(index), focus.z),
      )
    }
    positions.needsUpdate = true
  }
}
