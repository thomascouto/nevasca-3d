export type DistanceField = (x: number, y: number, z: number) => number

export interface Box {
  min: [number, number, number]
  max: [number, number, number]
}

export interface Surface {
  positions: Float32Array
  normals: Float32Array
  indices: number[]
}

const POLISH_STEPS = 2
/** Cells per side of the blocks tested first, so empty space is skipped. */
const BLOCK = 4
/** Stretched ellipsoids overestimate distance, so blocks near the surface are never skipped. */
const SKIP_MARGIN = 2.2

/**
 * Turns a distance field into a smooth closed mesh (surface nets), then slides every
 * vertex onto the exact surface and takes its normal from the field itself.
 */
export function meshField(field: DistanceField, { min, max }: Box, cell: number): Surface {
  const size = min.map((low, axis) => Math.ceil((max[axis] - low) / cell) + 3)
  const [nx, ny, nz] = size
  const origin = min.map((low) => low - cell)
  const strides = [1, nx, nx * ny]
  const values = new Float32Array(nx * ny * nz)
  const blockRadius = (BLOCK / 2) * cell * Math.sqrt(3)
  for (let bk = 0; bk < nz; bk += BLOCK) {
    for (let bj = 0; bj < ny; bj += BLOCK) {
      for (let bi = 0; bi < nx; bi += BLOCK) {
        const middle = field(
          origin[0] + (bi + BLOCK / 2) * cell,
          origin[1] + (bj + BLOCK / 2) * cell,
          origin[2] + (bk + BLOCK / 2) * cell,
        )
        const isEmpty = Math.abs(middle) > blockRadius * SKIP_MARGIN
        for (let k = bk; k < Math.min(nz, bk + BLOCK); k++) {
          for (let j = bj; j < Math.min(ny, bj + BLOCK); j++) {
            for (let i = bi; i < Math.min(nx, bi + BLOCK); i++) {
              values[i + j * strides[1] + k * strides[2]] = isEmpty
                ? middle
                : field(origin[0] + i * cell, origin[1] + j * cell, origin[2] + k * cell)
            }
          }
        }
      }
    }
  }

  const vertexAt = new Int32Array(values.length).fill(-1)
  const positions: number[] = []
  const corners = Array.from({ length: 8 }, (_, corner) => {
    const at = [corner & 1, (corner >> 1) & 1, corner >> 2]
    return { at, step: at[0] + at[1] * strides[1] + at[2] * strides[2] }
  })
  const steps = corners.map(({ step }) => step)
  const edges = corners.flatMap((from, a) =>
    [1, 2, 4].filter((bit) => !(a & bit)).map((bit) => ({ from, to: corners[a | bit] })),
  )
  const isCrossed = (base: number): boolean => {
    const inside = values[base] < 0
    for (let corner = 1; corner < 8; corner++) if (values[base + steps[corner]] < 0 !== inside) return true
    return false
  }
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const base = i + j * strides[1] + k * strides[2]
        if (!isCrossed(base)) continue
        const sum = [0, 0, 0]
        let crossings = 0
        for (const { from, to } of edges) {
          const start = values[base + from.step]
          const end = values[base + to.step]
          if (start < 0 === end < 0) continue
          const ratio = start / (start - end)
          for (let axis = 0; axis < 3; axis++) sum[axis] += from.at[axis] + (to.at[axis] - from.at[axis]) * ratio
          crossings++
        }
        vertexAt[base] = positions.length / 3
        positions.push(
          origin[0] + (i + sum[0] / crossings) * cell,
          origin[1] + (j + sum[1] / crossings) * cell,
          origin[2] + (k + sum[2] / crossings) * cell,
        )
      }
    }
  }

  const indices: number[] = []
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const base = i + j * strides[1] + k * strides[2]
        if (vertexAt[base] < 0) continue
        const inside = values[base] < 0
        for (let axis = 0; axis < 3; axis++) {
          if (inside === values[base + strides[axis]] < 0) continue
          const u = strides[(axis + 1) % 3]
          const v = strides[(axis + 2) % 3]
          const quad = [vertexAt[base - u - v], vertexAt[base - v], vertexAt[base], vertexAt[base - u]]
          const [a, b, c, d] = inside ? quad : quad.reverse()
          indices.push(a, b, c, a, c, d)
        }
      }
    }
  }

  return { ...polish(field, new Float32Array(positions), cell), indices }
}

function polish(field: DistanceField, positions: Float32Array, cell: number) {
  const normals = new Float32Array(positions.length)
  const probe = cell * 0.35
  for (let index = 0; index < positions.length; index += 3) {
    let [x, y, z] = [positions[index], positions[index + 1], positions[index + 2]]
    const [startX, startY, startZ] = [x, y, z]
    let normal = [0, 1, 0]
    for (let step = 0; step <= POLISH_STEPS; step++) {
      const gx = field(x + probe, y, z) - field(x - probe, y, z)
      const gy = field(x, y + probe, z) - field(x, y - probe, z)
      const gz = field(x, y, z + probe) - field(x, y, z - probe)
      const length = Math.hypot(gx, gy, gz) || 1
      normal = [gx / length, gy / length, gz / length]
      if (step === POLISH_STEPS) break
      const slope = Math.max(0.3, length / (2 * probe))
      const move = Math.max(-cell * 0.5, Math.min(cell * 0.5, field(x, y, z) / slope))
      const next = [x - normal[0] * move, y - normal[1] * move, z - normal[2] * move]
      if (Math.hypot(next[0] - startX, next[1] - startY, next[2] - startZ) > cell) break
      ;[x, y, z] = next
    }
    positions.set([x, y, z], index)
    normals.set(normal, index)
  }
  return { positions, normals }
}
