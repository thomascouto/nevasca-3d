import * as THREE from 'three'
import { easeTo } from '../core/math'
import type { Player } from '../core/player'
import { heightAt, toWorld } from './terrain'

const BASE_FOV = 58
const TURBO_FOV = 72
const THREAT_GAP = 22

/** Default field of view of the rear mirror, in degrees. */
export const MIRROR_FOV = 48

/** Layer for things only the rear view and the capture shot may show. */
export const CHASER_LAYER = 1

/** Where the capture shot is taken from, relative to the skier. */
export interface Framing {
  side: number
  ahead: number
  height: number
  /** Height the camera looks at. */
  focus: number
}

/** Chase camera, plus the rear view shown while something hunts the skier. */
export class CameraRig {
  readonly main = new THREE.PerspectiveCamera(BASE_FOV, 1, 0.1, 900)
  readonly rear = new THREE.PerspectiveCamera(MIRROR_FOV, 2.6, 0.1, 900)

  private x = 0
  private lift = 0
  private shake = 0

  constructor(private readonly allowShake: boolean) {
    this.rear.layers.enable(CHASER_LAYER)
  }

  resize(aspect: number): void {
    this.main.aspect = aspect
    this.main.updateProjectionMatrix()
  }

  jolt(strength: number): void {
    if (this.allowShake) this.shake = Math.max(this.shake, strength)
  }

  reset(player: Player): void {
    this.x = player.x
    this.lift = 0
    this.shake = 0
  }

  follow(player: Player, chaserGap: number | null, dt: number, seconds: number): void {
    // The chaser would block the chase camera, so up close it is felt here and seen in the mirror.
    this.main.layers.disable(CHASER_LAYER)
    if (chaserGap !== null && chaserGap < THREAT_GAP) this.jolt(0.1 * (1 - chaserGap / THREAT_GAP))
    this.x = easeTo(this.x, player.x, 5, dt)
    this.lift = easeTo(this.lift, player.h, 7, dt)
    this.shake = easeTo(this.shake, 0, 5, dt)

    const distance = 8.5 + player.speed * 0.05
    const height = 4.6 + this.lift * 0.55
    const d = player.d - distance
    const jitter = (phase: number) => Math.sin(seconds * 61 + phase) * this.shake
    this.main.position.set(
      this.x + jitter(0),
      Math.max(heightAt(this.x, d) + 1.5, heightAt(player.x, player.d - 4) + 1 + height) + jitter(2),
      -d,
    )
    const target = toWorld(this.x + (player.x - this.x) * 0.5, player.d + 9, 0.7 + this.lift * 0.5)
    this.main.lookAt(target)
    this.zoomTo(easeTo(this.main.fov, player.turboActive ? TURBO_FOV : BASE_FOV, 3, dt))

    this.rear.position.copy(toWorld(player.x, player.d + 5, player.h + 4))
    this.rear.lookAt(toWorld(player.x, player.d - 30, 2))
  }

  /** Zooms the mirror; the caller sets its aspect and refreshes the projection when drawing. */
  zoomMirror(fov: number, dt: number): void {
    this.rear.fov = easeTo(this.rear.fov, fov, 4, dt)
  }

  /** Looks back up the slope to show the chaser swallowing the skier. */
  capture(player: Player, { side, ahead, height, focus }: Framing, seconds: number): void {
    this.main.layers.enable(CHASER_LAYER)
    this.main.position.copy(toWorld(player.x + side, player.d + ahead, height + Math.sin(seconds * 40) * 0.05))
    this.main.lookAt(toWorld(player.x, player.d - 2, focus))
    this.zoomTo(BASE_FOV)
  }

  /** Slow front view used behind the menu. */
  showcase(player: Player, seconds: number): void {
    const angle = Math.sin(seconds * 0.22) * 0.45 + 0.35
    this.main.position.copy(
      toWorld(player.x + Math.sin(angle) * 5.6, player.d + Math.cos(angle) * 5.6, 2.1),
    )
    this.main.lookAt(toWorld(player.x, player.d, 1.2))
    // The menu covers the left of the screen, so the skier is framed in what remains.
    this.main.rotateY(0.3)
    this.zoomTo(BASE_FOV)
  }

  private zoomTo(fov: number): void {
    if (Math.abs(fov - this.main.fov) < 0.001) return
    this.main.fov = fov
    this.main.updateProjectionMatrix()
  }
}
