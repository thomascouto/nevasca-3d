import * as THREE from 'three'
import { clamp, easeTo, lerp } from '../../../core/math'
import { Streamer } from '../../sculpture/streamer'
import type { Actor } from '../actor'
import { type CapybaraJoint, TAIL_SEGMENTS, TAIL_SEGMENT_LENGTH } from './joints'
import type { Capybara } from './model'
import { type HandPose, STANDING, type SkierPose, applyPose } from './pose'

/** What a skier is doing, independent of who is steering it. */
export interface SkierMotion {
  speed: number
  heading: number
  isBraking: boolean
  isTucking: boolean
  /** Rotation in the air, or null on the ground. */
  air: { yaw: number; pitch: number; isGrabbing: boolean } | null
  /** Seconds since falling and seconds until up again, or null while standing. */
  fall: { elapsed: number; left: number } | null
  /** 0 to 1: how close something hungry is. */
  threat: number
  /** Unsteady beginner style. */
  isNovice: boolean
}

interface Context {
  motion: SkierMotion
  seconds: number
  turning: number
}

const EASE_RATE = 11
const POLING_SPEED = 9
const PUSH_RHYTHM = 5.2

const hand = (x: number, y: number, z: number, pitch = 0, roll = 0): HandPose => ({
  at: [x, y, z],
  turn: [pitch, 0, roll],
})

const standing = ({ seconds }: Context): Partial<SkierPose> => {
  const breath = Math.sin(seconds * 1.9)
  return {
    crouch: 0.2 + breath * 0.025,
    hinge: 0.1 + breath * 0.015,
    headYaw: Math.sin(seconds * 0.55) * 0.42 + Math.sin(seconds * 1.31) * 0.12,
    headPitch: Math.sin(seconds * 0.8) * 0.07,
    headRoll: Math.sin(seconds * 0.47) * 0.09,
  }
}

const gliding = ({ motion, turning, seconds }: Context): Partial<SkierPose> => {
  const pace = clamp(motion.speed / 22, 0, 1.3)
  const carve = clamp(turning * 0.28, -0.62, 0.62)
  const bounce = Math.sin(seconds * 9) * 0.03 * pace
  return {
    crouch: 0.3 + pace * 0.22 + Math.abs(carve) * 0.35 + bounce,
    hinge: 0.24 + pace * 0.24,
    lean: carve,
    twist: -carve * 0.7,
    stagger: carve,
    headRoll: -carve * 0.25,
    eyes: 0.85,
    handR: hand(0.5 + Math.max(0, -carve) * 0.2, 0.16 - Math.max(0, carve) * 0.3, -0.34, 0.15),
    handL: hand(0.5 + Math.max(0, carve) * 0.2, 0.16 + Math.min(0, carve) * 0.3, -0.34, 0.15),
  }
}

const poling = ({ seconds }: Context): Partial<SkierPose> => {
  const push = Math.sin(seconds * PUSH_RHYTHM)
  const reach = push * 0.5 + 0.5
  const pole = hand(0.4, lerp(-0.02, 0.36, reach), lerp(0.18, -0.5, reach), lerp(-0.45, 0.75, reach))
  return {
    crouch: lerp(0.6, 0.2, reach),
    hinge: lerp(0.85, 0.2, reach),
    eyes: 0.9,
    brows: 0.6,
    handR: pole,
    handL: pole,
  }
}

const tucking = ({ seconds, turning }: Context): Partial<SkierPose> => ({
  crouch: 0.98 + Math.sin(seconds * 23) * 0.015,
  hinge: 1.08,
  lean: clamp(turning * 0.22, -0.45, 0.45),
  headPitch: -0.12,
  goggles: 1,
  brows: 1,
  eyes: 0.8,
  handR: hand(0.2, 0.12, -0.58, -0.62, 0.12),
  handL: hand(0.2, 0.12, -0.58, -0.62, 0.12),
})

const braking = ({ seconds }: Context): Partial<SkierPose> => ({
  crouch: 0.52,
  hinge: 0.02,
  wedge: 0.4,
  eyes: 1,
  jaw: 0.35,
  brows: -0.6,
  handR: hand(0.62, 0.28 + Math.sin(seconds * 21) * 0.02, -0.3, 0.3, 0.3),
  handL: hand(0.62, 0.28 + Math.cos(seconds * 19) * 0.02, -0.3, 0.3, 0.3),
})

const flying = ({ motion: { air }, seconds }: Context): Partial<SkierPose> => {
  if (air?.isGrabbing) {
    return {
      crouch: 0.95,
      hinge: 0.8,
      twist: -0.35,
      tuckLegs: 1,
      stagger: 0.7,
      jaw: 0.9,
      eyes: 1,
      headPitch: -0.2,
      goggles: 1,
      handR: hand(0.36, -0.32, -0.02, 1.1),
      handL: hand(0.66, 0.72, 0.05, 0.5, 0.9),
    }
  }
  const flipping = Math.abs(Math.sin((air?.pitch ?? 0) / 2))
  const spinning = Math.abs(Math.sin((air?.yaw ?? 0) / 2))
  const flap = Math.sin(seconds * 13) * 0.05
  const spread = lerp(0.68, 0.36, Math.max(flipping, spinning))
  const height = lerp(0.52, 0.2, flipping) + flap
  return {
    crouch: lerp(0.35, 0.95, flipping),
    hinge: lerp(0.15, 0.7, flipping),
    tuckLegs: lerp(0.35, 0.85, flipping),
    stagger: 0.25,
    jaw: 0.85,
    eyes: 1,
    handR: hand(spread, height, -0.12, 0.35, 0.55),
    handL: hand(spread, height - flap * 2, -0.12, 0.35, 0.55),
  }
}

const fallen = ({ motion: { fall }, seconds }: Context): Partial<SkierPose> => {
  const struggle = Math.sin(seconds * 17)
  const calm = clamp((fall?.elapsed ?? 0) * 1.3, 0, 1)
  return {
    crouch: lerp(0.8, 0.15, calm),
    hinge: lerp(0.9, -0.1, calm),
    stagger: 1.6,
    wedge: -0.35,
    jaw: lerp(1, 0.45, calm),
    eyes: 0.06,
    brows: -1,
    headRoll: struggle * 0.16,
    headPitch: -0.25,
    handR: hand(0.72, 0.5 + struggle * 0.07 * (1.4 - calm), -0.1, 1.2, 1),
    handL: hand(0.72, 0.42 - struggle * 0.07 * (1.4 - calm), 0.1, -0.7, 1.1),
  }
}

function stanceFor(context: Context): (context: Context) => Partial<SkierPose> {
  const { motion } = context
  if (motion.fall) return fallen
  if (motion.air) return flying
  if (motion.isBraking) return braking
  if (motion.isTucking) return tucking
  if (motion.speed < 0.4) return standing
  return motion.speed < POLING_SPEED && !motion.isNovice ? poling : gliding
}

/** Beginners ski in a snowplough, arms out, always about to fall. */
const unsteady = (pose: SkierPose, seconds: number): SkierPose => {
  const wobble = Math.sin(seconds * 4.7) * 0.5 + Math.sin(seconds * 7.9) * 0.5
  return {
    ...pose,
    wedge: 0.3,
    crouch: 0.5 + wobble * 0.08,
    hinge: pose.hinge + 0.12 + wobble * 0.12,
    lean: pose.lean + wobble * 0.08,
    eyes: 1,
    brows: -0.8,
    jaw: 0.3 + wobble * 0.15,
    handR: hand(0.62, 0.34 + wobble * 0.2, -0.24, 0.5, 0.45),
    handL: hand(0.62, 0.34 - wobble * 0.2, -0.24, 0.5, 0.45),
  }
}

const frightened = (pose: SkierPose, threat: number, seconds: number): SkierPose => ({
  ...pose,
  eyes: lerp(pose.eyes, 1, threat),
  brows: lerp(pose.brows, -1, threat),
  jaw: Math.max(pose.jaw, threat * 0.5),
  headYaw: pose.headYaw + threat * 1.15 * Math.max(0, Math.sin(seconds * 2.1) - 0.35),
})

const blend = <T extends SkierPose | HandPose | number[] | number>(from: T, to: T, amount: number): T => {
  if (typeof from === 'number') return lerp(from, to as number, amount) as T
  if (Array.isArray(from)) return from.map((value, index) => lerp(value, (to as number[])[index], amount)) as T
  const entries = Object.entries(from).map(([key, value]) => [key, blend(value, to[key as keyof T] as typeof value, amount)])
  return Object.fromEntries(entries) as T
}

const isBlinking = (seconds: number): boolean => seconds % 3.4 < 0.13 || (seconds + 0.9) % 7.8 < 0.11

/** Poses, scarf and loose bits of a capybara on skis. */
export class CapybaraActor implements Actor<SkierMotion> {
  readonly root: THREE.Group

  private pose = STANDING
  private seconds: number
  private lastHeading: number | null = null
  private turning = 0
  private sway = 0
  private swaySpeed = 0
  private readonly tails: { streamer: Streamer; joints: THREE.Bone[]; anchor: THREE.Vector3 }[]
  private readonly bodyRadius: number

  constructor(
    private readonly character: Capybara,
    { hasPack, phase = 0 }: { hasPack: boolean; phase?: number },
  ) {
    this.root = character.root
    this.seconds = phase * 1.7
    this.bodyRadius = hasPack ? 0.5 : 0.39
    this.tails = (['A', 'B'] as const).map((letter, index) => ({
      streamer: new Streamer(TAIL_SEGMENTS, TAIL_SEGMENT_LENGTH, phase + index * 2),
      joints: Array.from(
        { length: TAIL_SEGMENTS },
        (_, segment) => character.joints[`tail${letter}${segment + 1}` as CapybaraJoint],
      ),
      anchor: character.rest[`tail${letter}1`],
    }))
  }

  animate(motion: SkierMotion, dt: number): void {
    this.seconds += dt
    const { seconds } = this
    if (dt > 0) {
      const rate = (motion.heading - (this.lastHeading ?? motion.heading)) / dt
      this.turning = easeTo(this.turning, clamp(rate, -4, 4), 8, dt)
    }
    this.lastHeading = motion.heading

    const context: Context = { motion, seconds, turning: this.turning }
    let target: SkierPose = { ...STANDING, ...stanceFor(context)(context) }
    if (motion.isNovice && !motion.fall) target = unsteady(target, seconds)
    if (!motion.fall) target = frightened(target, motion.threat, seconds)
    this.pose = blend(this.pose, target, 1 - Math.exp(-EASE_RATE * dt))
    applyPose(this.character, !motion.fall && isBlinking(seconds) ? { ...this.pose, eyes: 0 } : this.pose)
    this.turnWholeBody(motion)
    this.jiggle(motion, dt)
    this.blowScarf(dt)
  }

  dispose(): void {
    this.character.dispose()
  }

  private turnWholeBody({ air, fall }: SkierMotion): void {
    const { pivot } = this.character.joints
    const { pivot: rest } = this.character.rest
    pivot.position.copy(rest)
    if (!fall) {
      pivot.rotation.set(-(air?.pitch ?? 0), -(air?.yaw ?? 0), 0, 'YXZ')
      return
    }
    const roll = clamp(fall.elapsed * 2.1, 0, 1)
    const rise = clamp(1 - fall.left / 0.4, 0, 1)
    const eased = 1 - (1 - roll) ** 2
    const down = eased * (1 - rise)
    pivot.rotation.set(down * (1.32 - Math.PI * 2 * (1 - eased)), down * 0.7, down * 0.25, 'YXZ')
    pivot.position.y = rest.y - down * 0.42 + Math.sin(roll * Math.PI) * 0.45
  }

  private jiggle({ speed }: SkierMotion, dt: number): void {
    const { joints } = this.character
    this.swaySpeed += (-this.turning * 9 - this.sway * 130) * dt
    this.swaySpeed *= Math.exp(-5 * dt)
    this.sway += this.swaySpeed * dt
    const flutter = Math.min(1, speed / 25) * Math.sin(this.seconds * 31) * 0.09
    joints.pompom.rotation.set(Math.min(0.45, speed * 0.014) + flutter, 0, this.sway)
    joints.earR.rotation.set(0, -Math.min(0.5, speed * 0.016) - flutter, this.sway * 0.4)
    joints.earL.rotation.set(0, Math.min(0.5, speed * 0.016) + flutter, this.sway * 0.4)
  }

  private blowScarf(dt: number): void {
    const { chest } = this.character.joints
    chest.updateWorldMatrix(true, false)
    const chestTurn = chest.getWorldQuaternion(new THREE.Quaternion())
    const centre = chest.localToWorld(new THREE.Vector3(0, -0.02, 0.07))
    for (const { streamer, joints, anchor } of this.tails) {
      if (dt > 0) streamer.step(chest.localToWorld(anchor.clone()), { centre, radius: this.bodyRadius }, dt)
      const parentTurn = chestTurn.clone()
      joints.forEach((joint, index) => {
        const direction = streamer.points[index + 1].clone().sub(streamer.points[index]).normalize()
        direction.applyQuaternion(parentTurn.clone().invert())
        joint.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), direction)
        parentTurn.multiply(joint.quaternion)
      })
    }
  }
}
