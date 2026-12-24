import * as THREE from 'three'
import type { Character } from '../../sculpture/character'
import { solveLimb } from '../../sculpture/limbSolver'
import type { CapybaraJoint } from './joints'

type Triple = [x: number, y: number, z: number]

export interface HandPose {
  /** Wrist position relative to the hips joint, for the right hand (X mirrors for the left). */
  at: Triple
  /** Extra rotation of the mitten and pole. */
  turn: Triple
}

/** Every dial of a skiing capybara. Angles in radians, distances in metres. */
export interface SkierPose {
  /** 0 standing, 1 deep tuck. */
  crouch: number
  /** Leans the body forward over the skis. */
  hinge: number
  /** Leans into a turn; positive tips to the right. */
  lean: number
  /** Turns the upper body relative to the skis. */
  twist: number
  /** Snowplough: ski tips together. */
  wedge: number
  /** Lifts the feet towards the body, for grabs. */
  tuckLegs: number
  /** Slides one ski ahead of the other. */
  stagger: number
  headPitch: number
  headYaw: number
  headRoll: number
  jaw: number
  /** 0 shut, 1 wide open. */
  eyes: number
  /** -1 worried, 0 calm, 1 determined. */
  brows: number
  /** 0 resting on the forehead, 1 over the eyes. */
  goggles: number
  handR: HandPose
  handL: HandPose
}

export const STANDING: SkierPose = {
  crouch: 0.22,
  hinge: 0.12,
  lean: 0,
  twist: 0,
  wedge: 0,
  tuckLegs: 0,
  stagger: 0,
  headPitch: 0,
  headYaw: 0,
  headRoll: 0,
  jaw: 0,
  eyes: 0.75,
  brows: 0,
  goggles: 0,
  handR: { at: [0.5, 0.12, -0.26], turn: [0.1, 0, 0] },
  handL: { at: [0.5, 0.12, -0.26], turn: [0.1, 0, 0] },
}

const HIP_DROP = 0.27
const LID_CLOSED = -0.55
const LID_OPEN = 1.05

const mirrorX = ([x, y, z]: Triple, side: 1 | -1) => new THREE.Vector3(x * side, y, z)

/** Applies a pose to the skeleton, solving arms and legs so hands and boots stay where they should. */
export function applyPose({ joints, rest }: Character<CapybaraJoint>, pose: SkierPose): void {
  const { hips, chest, head } = joints
  hips.position.set(
    rest.hips.x + Math.sin(pose.lean) * 0.16,
    rest.hips.y - pose.crouch * HIP_DROP,
    rest.hips.z + pose.crouch * 0.13 - pose.hinge * 0.05,
  )
  hips.rotation.set(-pose.hinge * 0.55, pose.twist * 0.3, -pose.lean * 0.45)
  chest.rotation.set(-pose.hinge * 0.65, pose.twist * 0.7, -pose.lean * 0.4)
  head.rotation.set(
    pose.hinge * 0.85 + pose.headPitch,
    pose.headYaw - pose.twist * 0.6,
    pose.lean * 0.5 + pose.headRoll,
    'YXZ',
  )
  hips.updateMatrix()
  chest.updateMatrix()

  joints.jaw.rotation.x = pose.jaw * 0.5
  const raised = 1 - pose.goggles
  joints.goggles.rotation.x = raised * 0.3
  joints.goggles.position.set(0, rest.goggles.y + raised * 0.085, rest.goggles.z - raised * 0.012)
  for (const side of [1, -1] as const) {
    const name = side === 1 ? 'R' : 'L'
    joints[`lid${name}`].rotation.x = LID_CLOSED + (LID_OPEN - LID_CLOSED) * pose.eyes
    joints[`brow${name}`].rotation.z = side * pose.brows * -0.4
    joints[`brow${name}`].position.y = rest[`brow${name}`].y - pose.brows * 0.012
    poseLeg({ joints, rest }, pose, side)
    poseArm({ joints, rest }, side === 1 ? pose.handR : pose.handL, side)
  }
}

type Rig = Pick<Character<CapybaraJoint>, 'joints' | 'rest'>

function poseLeg({ joints, rest }: Rig, pose: SkierPose, side: 1 | -1): void {
  const name = side === 1 ? 'R' : 'L'
  const foot = joints[`foot${name}`]
  foot.position.copy(rest[`foot${name}`])
  foot.position.y += pose.tuckLegs * 0.2
  foot.position.z += side * pose.stagger * 0.16 - pose.tuckLegs * 0.04
  foot.position.x += side * pose.wedge * 0.12
  foot.rotation.set(-pose.tuckLegs * 0.3, side * pose.wedge, -pose.lean * 0.55)
  foot.updateMatrix()

  const toHips = joints.hips.matrix.clone().invert()
  const target = foot.position.clone().applyMatrix4(toHips)
  const knee = new THREE.Vector3(side * 0.25, 0, -1).transformDirection(toHips)
  const solved = solveLimb(
    { root: rest[`legUpper${name}`], upper: rest[`legLower${name}`], lower: footFromKnee(rest, name) },
    target,
    knee,
  )
  joints[`legUpper${name}`].quaternion.copy(solved.upper)
  joints[`legLower${name}`].quaternion.copy(solved.lower)
}

/** The boot hangs from the pivot, so its offset from the knee is rebuilt from absolute positions. */
function footFromKnee(rest: Rig['rest'], name: 'R' | 'L'): THREE.Vector3 {
  return rest[`foot${name}`]
    .clone()
    .sub(rest.hips)
    .sub(rest[`legUpper${name}`])
    .sub(rest[`legLower${name}`])
}

function poseArm({ joints, rest }: Rig, hand: HandPose, side: 1 | -1): void {
  const name = side === 1 ? 'R' : 'L'
  const toChest = joints.chest.matrix.clone().invert()
  const target = mirrorX(hand.at, side).applyMatrix4(toChest)
  const elbow = new THREE.Vector3(side * 1, -0.35, 0.55).transformDirection(toChest)
  const solved = solveLimb(
    { root: rest[`armUpper${name}`], upper: rest[`armLower${name}`], lower: rest[`hand${name}`] },
    target,
    elbow,
  )
  const upper = joints[`armUpper${name}`]
  const lower = joints[`armLower${name}`]
  upper.quaternion.copy(solved.upper)
  lower.quaternion.copy(solved.lower)
  // The mitten keeps its orientation relative to the hips, so poles do not swing with the elbows.
  const steady = joints.chest.quaternion.clone().multiply(solved.upper).multiply(solved.lower).invert()
  const [x, y, z] = hand.turn
  joints[`hand${name}`].quaternion
    .copy(steady)
    .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y * side, z * side)))
}
