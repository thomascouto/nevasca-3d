import * as THREE from 'three'
import { CRASH_SECONDS, type Player } from '../core/player'
import { clamp } from '../core/math'
import { CapybaraActor } from './characters/capybara/animator'
import { HERO_LOOK } from './characters/capybara/model'
import { modelOf } from './characters/library'
import { alignToSlope, toWorld } from './terrain'

const FEAR_DISTANCE = 45

/** Shows the player's capybara from the simulation state. */
export class SkierView {
  readonly root = new THREE.Group()

  private actor: CapybaraActor | null = null

  /** Puts the capybara on the slope once `prepare` is done with it; until then nothing is shown. */
  async enter(prepare: (root: THREE.Object3D) => Promise<void>): Promise<void> {
    const actor = new CapybaraActor(modelOf('hero').spawn(), { hasPack: HERO_LOOK.hasPack })
    await prepare(actor.root)
    this.actor = actor
    this.root.add(actor.root)
  }

  update(player: Player, chaserGap: number | null, dt: number, seconds: number): void {
    const { air, crashTimer } = player
    this.root.position.copy(toWorld(player.x, player.d, player.h))
    alignToSlope(this.root, player.x, player.d, player.heading)
    this.actor?.animate(
      {
        speed: player.speed,
        heading: player.heading,
        isBraking: player.braking,
        isTucking: player.turboActive,
        air: air && { yaw: air.yaw, pitch: air.pitch, isGrabbing: air.grabbing },
        fall: player.phase === 'crashed' ? { elapsed: CRASH_SECONDS - crashTimer, left: crashTimer } : null,
        threat: chaserGap === null ? 0 : clamp(1.2 - chaserGap / FEAR_DISTANCE, 0, 1),
        isNovice: false,
      },
      dt,
    )
    this.root.visible = player.shield <= 0 || Math.floor(seconds * 12) % 2 === 0
  }
}
