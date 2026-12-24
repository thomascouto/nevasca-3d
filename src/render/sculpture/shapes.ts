import * as THREE from 'three'

export type Vec3 = readonly [x: number, y: number, z: number]

export interface ShapeOptions {
  /** Bone that carries this volume. Names ending in `R` get an `L` twin from `mirrored`. */
  bone: string
  color: number
  /** Radius over which it melts into the shapes before it. */
  blend?: number
  /** Carves instead of adding. */
  cut?: boolean
  /** Padded rings along the shape's axis, like a puffer jacket. */
  quilt?: { step: number; depth: number }
  /** Ridges around the shape's axis, like knitwear. */
  ribs?: { count: number; depth: number }
}

/** A volume described by its signed distance: negative inside, positive outside. */
export interface Shape extends Required<Pick<ShapeOptions, 'bone' | 'color' | 'blend' | 'cut'>> {
  distance: (x: number, y: number, z: number) => number
  centre: Vec3
  /** Radius around `centre` that contains the whole shape. */
  reach: number
  mirror: () => Shape
}

type Local = (x: number, y: number, z: number) => number

// Math.hypot is an order of magnitude slower, and these run millions of times per character.
const length2 = (x: number, y: number): number => Math.sqrt(x * x + y * y)
const length3 = (x: number, y: number, z: number): number => Math.sqrt(x * x + y * y + z * z)

const flipBone = (bone: string): string => bone.replace(/R(\d*)$/, 'L$1')

const flipX = ([x, y, z]: Vec3): Vec3 => [-x, y, z]

const flipTurn = ([x, y, z]: Vec3): Vec3 => [x, -y, -z]

/** Relief added on top of a smooth surface; `along` follows the axis, `angle` goes around it. */
function relief({ quilt, ribs }: ShapeOptions): ((along: number, angle: number) => number) | null {
  if (!quilt && !ribs) return null
  return (along, angle) => {
    const puff = quilt ? quilt.depth * (1 - Math.sqrt(Math.abs(Math.sin((along / quilt.step) * Math.PI)))) : 0
    const ridge = ribs ? ribs.depth * (0.5 - 0.5 * Math.cos(angle * ribs.count)) : 0
    return puff + ridge
  }
}

function place(
  centre: Vec3,
  turn: Vec3,
  reach: number,
  options: ShapeOptions,
  local: Local,
  mirror: () => Shape,
): Shape {
  const e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).transpose().elements
  const [cx, cy, cz] = centre
  return {
    bone: options.bone,
    color: options.color,
    blend: options.blend ?? 0.05,
    cut: options.cut ?? false,
    centre,
    reach,
    mirror,
    distance: (px, py, pz) => {
      const x = px - cx
      const y = py - cy
      const z = pz - cz
      return local(
        e[0] * x + e[4] * y + e[8] * z,
        e[1] * x + e[5] * y + e[9] * z,
        e[2] * x + e[6] * y + e[10] * z,
      )
    },
  }
}

const flipOptions = (options: ShapeOptions): ShapeOptions => ({ ...options, bone: flipBone(options.bone) })

export function ellipsoid(at: Vec3, radii: Vec3, options: ShapeOptions, turn: Vec3 = [0, 0, 0]): Shape {
  const [rx, ry, rz] = radii
  const texture = relief(options)
  return place(
    at,
    turn,
    Math.max(...radii),
    options,
    (x, y, z) => {
      const scaled = length3(x / rx, y / ry, z / rz)
      const slope = length3(x / (rx * rx), y / (ry * ry), z / (rz * rz))
      const smooth = slope < 1e-6 ? -Math.min(rx, ry, rz) : (scaled * (scaled - 1)) / slope
      return texture ? smooth + texture(y, Math.atan2(z, x)) : smooth
    },
    () => ellipsoid(flipX(at), radii, flipOptions(options), flipTurn(turn)),
  )
}

/** Rounded limb between two points, with its own radius at each end. */
export function limb(from: Vec3, to: Vec3, startRadius: number, endRadius: number, options: ShapeOptions): Shape {
  const axis = new THREE.Vector3(...to).sub(new THREE.Vector3(...from))
  const length = axis.length()
  const spin = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize())
  const { x, y, z } = new THREE.Euler().setFromQuaternion(spin)
  const texture = relief(options)
  const middle: Vec3 = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2]
  return place(
    middle,
    [x, y, z],
    length / 2 + Math.max(startRadius, endRadius),
    options,
    (lx, ly, lz) => {
      const along = Math.min(length, Math.max(0, ly + length / 2))
      const radius = startRadius + ((endRadius - startRadius) * along) / length
      const smooth = length3(lx, ly + length / 2 - along, lz) - radius
      return texture ? smooth + texture(along, Math.atan2(lz, lx)) : smooth
    },
    () => limb(flipX(from), flipX(to), startRadius, endRadius, flipOptions(options)),
  )
}

export function pillow(at: Vec3, half: Vec3, rounding: number, options: ShapeOptions, turn: Vec3 = [0, 0, 0]): Shape {
  const [hx, hy, hz] = [half[0] - rounding, half[1] - rounding, half[2] - rounding]
  const texture = relief(options)
  return place(
    at,
    turn,
    Math.hypot(...half),
    options,
    (x, y, z) => {
      const qx = Math.abs(x) - hx
      const qy = Math.abs(y) - hy
      const qz = Math.abs(z) - hz
      const outside = length3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0))
      const smooth = outside + Math.min(Math.max(qx, qy, qz), 0) - rounding
      return texture ? smooth + texture(y, Math.atan2(z, x)) : smooth
    },
    () => pillow(flipX(at), half, rounding, flipOptions(options), flipTurn(turn)),
  )
}

/** Horizontal ring; `depth` stretches it along Z and `height` flattens or thickens the band. */
export function ring(
  at: Vec3,
  radius: number,
  thickness: number,
  options: ShapeOptions & { depth?: number; height?: number },
  turn: Vec3 = [0, 0, 0],
): Shape {
  const { depth = 1, height = 1 } = options
  const texture = relief(options)
  return place(
    at,
    turn,
    radius * Math.max(1, depth) + thickness * Math.max(1, height),
    options,
    (x, y, z) => {
      const across = length2(x, z / depth) - radius
      const smooth = (length2(across, y / height) - thickness) * Math.min(1, height, depth)
      return texture ? smooth + texture(y, Math.atan2(z / depth, x)) : smooth
    },
    () => ring(flipX(at), radius, thickness, { ...options, ...flipOptions(options) }, flipTurn(turn)),
  )
}

/** The given right-side shapes plus their left-side twins. */
export const mirrored = (...shapes: Shape[]): Shape[] => [...shapes, ...shapes.map((shape) => shape.mirror())]
