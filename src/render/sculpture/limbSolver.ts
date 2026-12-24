import * as THREE from 'three'

export interface LimbRest {
  /** Shoulder or hip, in the parent joint's space. */
  root: THREE.Vector3
  /** From shoulder to elbow in the bind pose. */
  upper: THREE.Vector3
  /** From elbow to wrist in the bind pose. */
  lower: THREE.Vector3
}

export interface LimbPose {
  upper: THREE.Quaternion
  /** Relative to the upper joint. */
  lower: THREE.Quaternion
}

const FULL_REACH = 0.999

/**
 * Two-joint inverse kinematics: bends an arm or leg so its end lands on `target`
 * (parent space), folding towards `bend`. Out-of-reach targets are approached in a straight line.
 */
export function solveLimb(rest: LimbRest, target: THREE.Vector3, bend: THREE.Vector3): LimbPose {
  const upperLength = rest.upper.length()
  const lowerLength = rest.lower.length()
  const toTarget = target.clone().sub(rest.root)
  const shortest = Math.abs(upperLength - lowerLength) + 1e-3
  const longest = (upperLength + lowerLength) * FULL_REACH
  const distance = Math.min(longest, Math.max(shortest, toTarget.length()))
  const direction = toTarget.lengthSq() > 1e-9 ? toTarget.normalize() : new THREE.Vector3(0, -1, 0)

  const along = (upperLength ** 2 - lowerLength ** 2 + distance ** 2) / (2 * distance)
  const aside = Math.sqrt(Math.max(0, upperLength ** 2 - along ** 2))
  const side = bend.clone().addScaledVector(direction, -bend.dot(direction))
  if (side.lengthSq() < 1e-9) side.set(direction.y, -direction.x, 0.01)
  side.normalize()

  const elbow = direction.clone().multiplyScalar(along).addScaledVector(side, aside)
  const end = direction.clone().multiplyScalar(distance)
  const upper = new THREE.Quaternion().setFromUnitVectors(
    rest.upper.clone().normalize(),
    elbow.clone().normalize(),
  )
  const forearm = new THREE.Quaternion().setFromUnitVectors(
    rest.lower.clone().normalize(),
    end.sub(elbow).normalize(),
  )
  return { upper, lower: upper.clone().invert().multiply(forearm) }
}
