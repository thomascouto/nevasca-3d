import * as THREE from 'three'
import type { Mover, MoverKind } from '../core/movers'
import type { Actor } from './characters/actor'
import { createNovice } from './characters/capybara/novice'
import { createGroomer } from './characters/groomer'
import { createHare } from './characters/hare'
import { createPenguin } from './characters/penguin'
import { alignToSlope, toWorld } from './terrain'

/** Who plays each kind of mover. */
export const MOVER_ACTORS: Record<MoverKind, (id: number) => Actor<Mover>> = {
  novice: createNovice,
  hare: createHare,
  penguin: createPenguin,
  groomer: createGroomer,
}

/** Mirrors the simulated traffic with one actor per mover. */
export class TrafficView {
  readonly group = new THREE.Group()

  private readonly actors = new Map<number, Actor<Mover>>()

  sync(movers: readonly Mover[], dt: number): void {
    const alive = new Set(movers.map((mover) => mover.id))
    for (const [id, actor] of this.actors) {
      if (alive.has(id)) continue
      this.group.remove(actor.root)
      actor.dispose()
      this.actors.delete(id)
    }
    for (const mover of movers) {
      const actor = this.actors.get(mover.id) ?? this.add(mover)
      actor.root.position.copy(toWorld(mover.x, mover.d, mover.h))
      alignToSlope(actor.root, mover.x, mover.d, mover.heading)
      actor.animate(mover, dt)
    }
  }

  /** Clears everyone, so ids from a new run never reuse an old actor. */
  reset(): void {
    this.sync([], 0)
  }

  private add(mover: Mover): Actor<Mover> {
    const actor = MOVER_ACTORS[mover.kind](mover.id)
    this.actors.set(mover.id, actor)
    this.group.add(actor.root)
    return actor
  }
}
