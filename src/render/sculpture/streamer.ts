import * as THREE from 'three'

const GRAVITY = 9
const AIR_DRAG = 3.4
const MAX_STEP = 1 / 90
const CONSTRAINT_PASSES = 4
const TELEPORT_DISTANCE = 4

/** Cloth strip simulated as linked points in world space: it trails, sags and flutters on its own. */
export class Streamer {
  readonly points: THREE.Vector3[]

  private readonly velocities: THREE.Vector3[]
  private time = 0

  constructor(
    segments: number,
    private readonly segmentLength: number,
    private readonly phase = 0,
  ) {
    this.points = Array.from({ length: segments + 1 }, (_, index) => new THREE.Vector3(0, -index * segmentLength, 0))
    this.velocities = this.points.map(() => new THREE.Vector3())
  }

  /** Moves the pinned end to `anchor`; `body` is a sphere the cloth may not enter. */
  step(anchor: THREE.Vector3, body: { centre: THREE.Vector3; radius: number }, dt: number): void {
    if (this.points[0].distanceTo(anchor) > TELEPORT_DISTANCE) this.hang(anchor)
    const start = this.points[0].clone()
    const steps = Math.ceil(dt / MAX_STEP)
    for (let step = 1; step <= steps; step++) {
      this.tick(start.clone().lerp(anchor, step / steps), body, dt / steps)
    }
  }

  private hang(anchor: THREE.Vector3): void {
    this.points.forEach((point, index) => point.copy(anchor).setY(anchor.y - index * this.segmentLength))
    this.velocities.forEach((velocity) => velocity.set(0, 0, 0))
  }

  private tick(anchor: THREE.Vector3, body: { centre: THREE.Vector3; radius: number }, dt: number): void {
    this.time += dt
    const pace = anchor.distanceTo(this.points[0]) / dt
    const before = this.points.map((point) => point.clone())
    this.points[0].copy(anchor)
    for (let index = 1; index < this.points.length; index++) {
      const velocity = this.velocities[index]
      const gust = Math.min(1, pace / 12) * 26
      const wave = this.time * 15 - index * 1.4 + this.phase
      velocity.y -= GRAVITY * dt
      velocity.x += Math.sin(wave) * gust * dt
      velocity.y += Math.cos(wave * 0.83) * gust * 0.7 * dt
      velocity.multiplyScalar(Math.exp(-AIR_DRAG * dt))
      this.points[index].addScaledVector(velocity, dt)
    }
    for (let pass = 0; pass < CONSTRAINT_PASSES; pass++) {
      for (let index = 1; index < this.points.length; index++) this.constrain(index, body)
    }
    for (let index = 1; index < this.points.length; index++) {
      this.velocities[index].copy(this.points[index]).sub(before[index]).divideScalar(dt)
    }
  }

  private constrain(index: number, body: { centre: THREE.Vector3; radius: number }): void {
    const point = this.points[index]
    const out = point.clone().sub(body.centre)
    if (out.length() < body.radius) point.copy(body.centre).addScaledVector(out.normalize(), body.radius)
    const link = point.clone().sub(this.points[index - 1])
    if (link.lengthSq() < 1e-9) link.set(0, -1, 0)
    point.copy(this.points[index - 1]).addScaledVector(link.normalize(), this.segmentLength)
  }
}
