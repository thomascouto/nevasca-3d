import * as THREE from 'three'
import { PALETTE } from './palette'

const DROP = 0.3
const STEP = 3
const COLUMNS = 104
const ROWS_BEHIND = 40
const ROWS_AHEAD = 84

/** Tilt that lays a flat object on the slope. */
export const SLOPE_TILT = -Math.atan(DROP)

/** World height of the snow at a slope position. */
export const heightAt = (x: number, d: number): number =>
  -d * DROP +
  Math.sin(x * 0.045 + 1.3) * Math.cos(d * 0.031) * 0.7 +
  Math.sin(d * 0.052 + x * 0.018) * 0.55

/** Converts slope coordinates to world space: downhill is -Z. */
export const toWorld = (x: number, d: number, h = 0): THREE.Vector3 =>
  new THREE.Vector3(x, heightAt(x, d) + h, -d)

const PROBE = 0.6

/** Orients an object on the snow, facing a heading. */
export function alignToSlope(object: THREE.Object3D, x: number, d: number, heading: number): void {
  const slopeX = (heightAt(x + PROBE, d) - heightAt(x - PROBE, d)) / (2 * PROBE)
  const slopeD = (heightAt(x, d + PROBE) - heightAt(x, d - PROBE)) / (2 * PROBE)
  const up = new THREE.Vector3(-slopeX, 1, slopeD).normalize()
  const forward = new THREE.Vector3(Math.sin(heading), 0, -Math.cos(heading))
  forward.addScaledVector(up, -forward.dot(up)).normalize()
  const right = new THREE.Vector3().crossVectors(forward, up)
  object.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, forward.negate()))
}

const grain = (column: number, row: number): number => {
  const value = Math.sin(column * 127.1 + row * 311.7) * 43758.5453
  return value - Math.floor(value)
}

/** Snow surface that follows the skier, snapped to its own grid so it never swims. */
export class Terrain {
  readonly mesh: THREE.Mesh

  private readonly positions: THREE.BufferAttribute
  private readonly colors: THREE.BufferAttribute
  private anchor = ''
  private readonly shades = [PALETTE.snow, PALETTE.snowShade, PALETTE.snowWarm].map(
    (color) => new THREE.Color(color),
  )

  constructor() {
    const rows = ROWS_BEHIND + ROWS_AHEAD + 1
    const columns = COLUMNS + 1
    this.positions = new THREE.BufferAttribute(new Float32Array(rows * columns * 3), 3)
    this.colors = new THREE.BufferAttribute(new Float32Array(rows * columns * 3), 3)
    const indices: number[] = []
    for (let row = 0; row < rows - 1; row++) {
      for (let column = 0; column < columns - 1; column++) {
        const near = row * columns + column
        const far = near + columns
        indices.push(near, near + 1, far + 1, near, far + 1, far)
      }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', this.positions)
    geometry.setAttribute('color', this.colors)
    geometry.setIndex(indices)
    this.mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    )
    this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
  }

  follow(x: number, d: number): void {
    const centreColumn = Math.round(x / STEP)
    const centreRow = Math.round(d / STEP)
    const anchor = `${centreColumn}:${centreRow}`
    if (anchor === this.anchor) return
    this.anchor = anchor

    let index = 0
    const color = new THREE.Color()
    const [base, shade, warm] = this.shades
    for (let row = centreRow - ROWS_BEHIND; row <= centreRow + ROWS_AHEAD; row++) {
      for (let column = centreColumn - COLUMNS / 2; column <= centreColumn + COLUMNS / 2; column++) {
        const px = column * STEP
        const pd = row * STEP
        this.positions.setXYZ(index, px, heightAt(px, pd), -pd)
        const noise = grain(column, row)
        color.copy(base).lerp(noise < 0.5 ? shade : warm, Math.abs(noise - 0.5) * 0.9)
        this.colors.setXYZ(index, color.r, color.g, color.b)
        index++
      }
    }
    this.positions.needsUpdate = true
    this.colors.needsUpdate = true
  }
}
