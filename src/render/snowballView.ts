import * as THREE from 'three'
import type { Snowball } from '../core/snowballs'
import { packedSnowball } from './characters/hailer'
import { alignToSlope, toWorld } from './terrain'

const HAND_HEIGHT = 3.2
const ARC = 3.6
const MARK_LIFT = 0.12
const CLOSING_SCALE = 2.6
const POINTER_HEIGHT = 3
const MARK_COLOR = 0xe2265f

const flat = (geometry: THREE.BufferGeometry) => geometry.rotateX(-Math.PI / 2)

const MARK = {
  disc: flat(new THREE.CircleGeometry(1, 40)),
  edge: flat(new THREE.RingGeometry(0.86, 1, 40)),
  closing: flat(new THREE.RingGeometry(0.93, 1, 40)),
  pointer: new THREE.ConeGeometry(0.42, 0.9, 4).rotateX(Math.PI),
}

const inks = (opacity: number) =>
  new THREE.MeshBasicMaterial({ color: MARK_COLOR, transparent: true, opacity, depthWrite: false, fog: false })

const INKS = { disc: inks(0.28), edge: inks(0.95), closing: inks(0.75), pointer: inks(1) }

/** One snowball in flight, with the target painted where it will land and an arrow above it. */
class Shot {
  readonly group = new THREE.Group()

  private readonly ball: THREE.Mesh
  private readonly mark = new THREE.Group()
  private readonly pointer = new THREE.Mesh(MARK.pointer, INKS.pointer)
  private readonly closing = new THREE.Mesh(MARK.closing, INKS.closing)

  constructor(private readonly snowball: Snowball) {
    const { geometry, material } = packedSnowball()
    this.ball = new THREE.Mesh(geometry, material)
    this.ball.castShadow = true
    this.mark.add(new THREE.Mesh(MARK.disc, INKS.disc), new THREE.Mesh(MARK.edge, INKS.edge), this.closing)
    this.mark.position.copy(toWorld(snowball.x, snowball.d, MARK_LIFT))
    this.mark.scale.setScalar(snowball.spec.radius)
    alignToSlope(this.mark, snowball.x, snowball.d, 0)
    this.group.add(this.ball, this.mark, this.pointer)
  }

  update(): void {
    const { from, x, d, age, spec } = this.snowball
    const t = Math.min(1, age / spec.flight)
    const height = HAND_HEIGHT * (1 - t) + 4 * ARC * t * (1 - t)
    this.ball.position.copy(toWorld(from.x + (x - from.x) * t, from.d + (d - from.d) * t, height))
    this.ball.rotation.set(-age * 9, age * 4, 0)
    this.pointer.position.copy(toWorld(x, d, POINTER_HEIGHT - t * 1.6 + Math.sin(age * 14) * 0.18))
    this.pointer.rotation.y = age * 5
    this.closing.scale.setScalar(1 + (CLOSING_SCALE - 1) * (1 - t))
  }
}

/** Draws every snowball in the air. */
export class SnowballView {
  readonly group = new THREE.Group()

  private readonly shots = new Map<Snowball, Shot>()

  sync(snowballs: readonly Snowball[]): void {
    const flying = new Set(snowballs)
    for (const [snowball, shot] of this.shots) {
      if (flying.has(snowball)) continue
      this.group.remove(shot.group)
      this.shots.delete(snowball)
    }
    for (const snowball of snowballs) {
      const shot = this.shots.get(snowball) ?? this.add(snowball)
      shot.update()
    }
  }

  private add(snowball: Snowball): Shot {
    const shot = new Shot(snowball)
    this.shots.set(snowball, shot)
    this.group.add(shot.group)
    return shot
  }
}
