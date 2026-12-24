import * as THREE from 'three'
import { LIFT_TOWER_SPACING, LIFT_X } from '../core/slope'
import { PALETTE as C } from './palette'
import { box, painted, part, sculpt, tube } from './sculpt'
import { heightAt } from './terrain'

const CABLE_HEIGHT = 10.8
const CABLE_OFFSET = 2.6
const CABIN_SPACING = 32
const CABIN_SPEED = 4
const CABINS_PER_SIDE = 10
const SPANS = 6

const cableHeight = (d: number): number => {
  const from = Math.floor(d / LIFT_TOWER_SPACING) * LIFT_TOWER_SPACING
  const ratio = (d - from) / LIFT_TOWER_SPACING
  const start = heightAt(LIFT_X, from)
  const end = heightAt(LIFT_X, from + LIFT_TOWER_SPACING)
  return start + (end - start) * ratio + CABLE_HEIGHT - Math.sin(ratio * Math.PI) * 0.9
}

const buildCabin = (): THREE.Object3D =>
  painted(
    sculpt(
      part(tube(0.05, 0.05, 1.3, 4), C.steel, { at: [0, -0.6, 0] }),
      part(box(1.7, 0.2, 2.1), C.plum, { at: [0, -1.3, 0] }),
      part(box(1.6, 0.75, 2), C.ice, { at: [0, -1.75, 0] }),
      part(box(1.75, 0.8, 2.15), C.mustard, { at: [0, -2.5, 0] }),
    ),
  )

/** Gondola line: cabins climb on one cable and descend on the other. */
export class LiftView {
  readonly group = new THREE.Group()

  private readonly cabins = [-1, 1].flatMap((side) =>
    Array.from({ length: CABINS_PER_SIDE }, (_, index) => ({ side, index, object: buildCabin() })),
  )
  private readonly cables = [-1, 1].map((side) => {
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(
        Array.from({ length: SPANS * 8 + 1 }, () => new THREE.Vector3()),
      ),
      new THREE.LineBasicMaterial({ color: C.plum }),
    )
    line.frustumCulled = false
    return { side, line }
  })
  private cableStart = Number.NaN

  constructor() {
    this.group.add(...this.cabins.map(({ object }) => object), ...this.cables.map(({ line }) => line))
  }

  update(d: number, seconds: number): void {
    const start = (Math.floor(d / LIFT_TOWER_SPACING) - 1) * LIFT_TOWER_SPACING
    if (start !== this.cableStart) this.layCables(start)
    const span = CABIN_SPACING * CABINS_PER_SIDE
    for (const { side, index, object } of this.cabins) {
      const travelled = index * CABIN_SPACING + side * seconds * CABIN_SPEED
      const offset = (((travelled - start) % span) + span) % span
      const position = start + offset
      object.position.set(LIFT_X + side * CABLE_OFFSET, cableHeight(position), -position)
      object.rotation.z = Math.sin(seconds * 1.1 + index) * 0.05
    }
  }

  private layCables(start: number): void {
    this.cableStart = start
    for (const { side, line } of this.cables) {
      const positions = line.geometry.getAttribute('position')
      for (let index = 0; index < positions.count; index++) {
        const d = start + index * (LIFT_TOWER_SPACING / 8)
        positions.setXYZ(index, LIFT_X + side * CABLE_OFFSET, cableHeight(d), -d)
      }
      positions.needsUpdate = true
    }
  }
}
