import * as THREE from 'three'
import type { Player } from '../core/player'
import { PALETTE } from './palette'
import { heightAt } from './terrain'

const SEGMENTS = 360
const SEGMENT_LENGTH = 0.55
const SKI_OFFSET = 0.24
const HALF_WIDTH = 0.08
const LIFT = 0.04
const VERTICES_PER_SEGMENT = 12

interface Contact {
  x: number
  d: number
  heading: number
}

/** Ring buffer of quads drawn wherever the skis touched the snow. */
export class SkiTracks {
  readonly mesh: THREE.Mesh

  private readonly positions = new THREE.BufferAttribute(
    new Float32Array(SEGMENTS * VERTICES_PER_SEGMENT * 3),
    3,
  )
  private cursor = 0
  private last: Contact | null = null

  constructor() {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', this.positions)
    this.mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({
        color: PALETTE.track,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    )
    this.mesh.frustumCulled = false
  }

  update(player: Player): void {
    if (player.phase !== 'skiing') {
      this.last = null
      return
    }
    const here = { x: player.x, d: player.d, heading: player.heading }
    if (!this.last) {
      this.last = here
      return
    }
    if (Math.hypot(here.x - this.last.x, here.d - this.last.d) < SEGMENT_LENGTH) return
    this.stamp(this.last, here)
    this.last = here
  }

  reset(): void {
    ;(this.positions.array as Float32Array).fill(0)
    this.positions.needsUpdate = true
    this.cursor = 0
    this.last = null
  }

  private stamp(from: Contact, to: Contact): void {
    let index = this.cursor * VERTICES_PER_SEGMENT
    for (const side of [-SKI_OFFSET, SKI_OFFSET]) {
      const corner = ({ x, d, heading }: Contact, offset: number) => {
        const px = x + Math.cos(heading) * offset
        const pd = d - Math.sin(heading) * offset
        this.positions.setXYZ(index++, px, heightAt(px, pd) + LIFT, -pd)
      }
      const inner = side - HALF_WIDTH
      const outer = side + HALF_WIDTH
      corner(from, inner)
      corner(from, outer)
      corner(to, outer)
      corner(from, inner)
      corner(to, outer)
      corner(to, inner)
    }
    this.positions.needsUpdate = true
    this.cursor = (this.cursor + 1) % SEGMENTS
  }
}
