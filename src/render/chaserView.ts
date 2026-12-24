import * as THREE from 'three'
import type { Chaser, ChaserKind } from '../core/chaser'
import { clamp, lerp } from '../core/math'
import { CHASER_LAYER, type Framing, MIRROR_FOV } from './cameraRig'
import type { Actor } from './characters/actor'
import { createHailer } from './characters/hailer'
import { createRumbler } from './characters/rumbler'
import type { SculptureName } from './characters/sculptures'
import { alignToSlope, toWorld } from './terrain'

/** What an actor needs to know to play a chaser. */
export type ChaserMotion = Chaser & { isAiming: boolean }

interface ChaserLook {
  /** Models it is made of. */
  sculptures: readonly SculptureName[]
  create: () => Actor<ChaserMotion>
  /** Depth it rises from when it wakes. */
  sinkDepth: number
  /** How far it surges over the skier it caught. */
  lunge: number
  spray: { width: number; count: number; power: number; size: number }
  capture: Framing
  /** Mirror field of view that keeps it readable at a given gap. */
  mirrorFov: (gap: number) => number
}

/** How each chaser looks and moves through the snow. */
export const CHASER_LOOKS: Record<ChaserKind, ChaserLook> = {
  rumbler: {
    sculptures: ['rumbler', 'looseSnowball'],
    create: createRumbler,
    sinkDepth: 9,
    lunge: 4.6,
    spray: { width: 5.5, count: 3, power: 5.5, size: 3.2 },
    capture: { side: 5, ahead: 12, height: 3, focus: 2.2 },
    mirrorFov: () => MIRROR_FOV,
  },
  hailer: {
    sculptures: ['hailer'],
    create: createHailer,
    sinkDepth: 5.6,
    lunge: 1.5,
    spray: { width: 0.9, count: 1, power: 2, size: 0.9 },
    capture: { side: 3, ahead: 7.6, height: 2.4, focus: 2 },
    mirrorFov: (gap) => lerp(MIRROR_FOV, 15, clamp((gap - 8) / 26, 0, 1)),
  },
}

const SINK_SECONDS = 1.6
const LUNGE_SPEED = 5

/** Shows one chaser, which rises from the snow and sinks back when it gives up. */
export class ChaserView {
  readonly group = new THREE.Group()

  private readonly look: ChaserLook
  private actor: Actor<ChaserMotion> | null = null
  private buried = 1
  private lunge = 0

  constructor(readonly kind: ChaserKind) {
    this.look = CHASER_LOOKS[kind]
    this.group.visible = false
  }

  update(chaser: Chaser | undefined, isAiming: boolean, dt: number): void {
    const awake = chaser !== undefined && chaser.phase !== 'asleep'
    const change = dt / SINK_SECONDS
    this.buried = Math.min(1, Math.max(0, this.buried + (awake ? -change : change)))
    this.group.visible = chaser !== undefined && this.buried < 1
    if (!chaser || !this.group.visible) return

    this.actor ??= this.awaken()
    if (chaser.phase === 'fed') this.lunge = Math.min(this.look.lunge, this.lunge + LUNGE_SPEED * dt)
    this.group.position.copy(toWorld(chaser.x, chaser.d + this.lunge, -this.buried * this.look.sinkDepth))
    alignToSlope(this.group, chaser.x, chaser.d, 0)
    this.actor.animate({ ...chaser, isAiming }, dt)
  }

  reset(): void {
    this.buried = 1
    this.lunge = 0
  }

  private awaken(): Actor<ChaserMotion> {
    const actor = this.look.create()
    this.group.add(actor.root)
    this.group.traverse((node) => node.layers.set(CHASER_LAYER))
    return actor
  }
}
