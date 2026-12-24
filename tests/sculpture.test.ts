import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { type CharacterSpec, buffersOf, buildCharacter } from '../src/render/sculpture/build'
import { CharacterModel } from '../src/render/sculpture/character'
import { solveLimb } from '../src/render/sculpture/limbSolver'
import { meshField } from '../src/render/sculpture/mesher'
import { ellipsoid, limb } from '../src/render/sculpture/shapes'
import { Streamer } from '../src/render/sculpture/streamer'

describe('meshField', () => {
  const sphere = meshField((x, y, z) => Math.sqrt(x * x + y * y + z * z) - 1, { min: [-1, -1, -1], max: [1, 1, 1] }, 0.15)

  it('puts every vertex on the surface with an outward unit normal', () => {
    for (let i = 0; i < sphere.positions.length; i += 3) {
      const position = new THREE.Vector3().fromArray(sphere.positions, i)
      const normal = new THREE.Vector3().fromArray(sphere.normals, i)
      expect(position.length()).toBeCloseTo(1, 2)
      expect(normal.length()).toBeCloseTo(1, 3)
      expect(normal.dot(position)).toBeGreaterThan(0.98)
    }
  })

  it('is watertight: each edge is shared by two triangles in opposite directions', () => {
    const edges = new Set<string>()
    for (let i = 0; i < sphere.indices.length; i += 3) {
      const [a, b, c] = sphere.indices.slice(i, i + 3)
      for (const [from, to] of [[a, b], [b, c], [c, a]]) edges.add(`${from}>${to}`)
    }
    expect(edges.size).toBe(sphere.indices.length)
    for (const edge of edges) expect(edges.has(edge.split('>').reverse().join('>'))).toBe(true)
  })
})

describe('CharacterModel', () => {
  const spec: CharacterSpec<'hip' | 'knee'> = {
    joints: { hip: { parent: null, at: [0, 0, 0] }, knee: { parent: 'hip', at: [0, 1, 0] } },
    organic: [
      {
        surface: 'soft',
        cell: 0.1,
        shapes: [
          limb([0, 0, 0], [0, 1, 0], 0.3, 0.25, { bone: 'hip', color: 0xffffff }),
          ellipsoid([0, 1.4, 0], [0.3, 0.5, 0.3], { bone: 'knee', color: 0xffffff, blend: 0.2 }),
        ],
      },
    ],
    solids: [],
  }
  const model = new CharacterModel<'hip' | 'knee'>(buildCharacter(spec))

  it('survives the trip between threads', () => {
    const data = buildCharacter(spec)
    const copy = structuredClone(data, { transfer: buffersOf(data) })
    expect(copy).toEqual(buildCharacter(spec))
    expect(data.index.length).toBe(0)
  })

  it('spreads skin weights that add up to one', () => {
    const weights = model.geometry.getAttribute('skinWeight')
    for (let i = 0; i < weights.count; i++) {
      expect(weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i)).toBeCloseTo(1, 3)
    }
  })

  it('gives each spawned character its own joints over shared geometry', () => {
    const [first, second] = [model.spawn(), model.spawn()]
    first.joints.knee.rotation.x = 1
    expect(second.joints.knee.rotation.x).toBe(0)
    expect(first.mesh.geometry).toBe(second.mesh.geometry)
  })
})

describe('solveLimb', () => {
  const rest = { root: new THREE.Vector3(0.2, 1, 0), upper: new THREE.Vector3(0, -0.5, 0), lower: new THREE.Vector3(0, -0.4, 0.1) }
  const endOf = (target: THREE.Vector3) => {
    const pose = solveLimb(rest, target, new THREE.Vector3(0, 0, -1))
    const forearm = rest.lower.clone().applyQuaternion(pose.lower)
    return forearm.add(rest.upper).applyQuaternion(pose.upper).add(rest.root)
  }

  it('lands the end of the limb on a reachable target', () => {
    const target = new THREE.Vector3(0.4, 0.5, -0.4)
    expect(endOf(target).distanceTo(target)).toBeLessThan(1e-4)
  })

  it('stretches towards a target out of reach', () => {
    const target = new THREE.Vector3(0.2, 1, -5)
    const end = endOf(target).sub(rest.root)
    expect(end.length()).toBeLessThan(0.92)
    expect(end.normalize().z).toBeCloseTo(-1, 2)
  })
})

describe('Streamer', () => {
  const nobody = { centre: new THREE.Vector3(0, 100, 0), radius: 0.1 }

  it('trails behind a moving skier without stretching', () => {
    const cloth = new Streamer(6, 0.1)
    const anchor = new THREE.Vector3()
    for (let frame = 0; frame < 240; frame++) cloth.step(anchor.setZ(anchor.z - 20 / 60), nobody, 1 / 60)
    const tip = cloth.points[6]
    expect(tip.z).toBeGreaterThan(anchor.z + 0.3)
    expect(tip.distanceTo(anchor)).toBeLessThan(0.6 * 1.15)
  })

  it('hangs down at rest and never enters the body', () => {
    const cloth = new Streamer(6, 0.1)
    const body = { centre: new THREE.Vector3(0, -0.3, 0), radius: 0.2 }
    for (let frame = 0; frame < 300; frame++) cloth.step(new THREE.Vector3(0, 0, 0.05), body, 1 / 60)
    expect(cloth.points[6].y).toBeLessThan(-0.3)
    for (const point of cloth.points) expect(point.distanceTo(body.centre)).toBeGreaterThan(0.19)
  })
})
