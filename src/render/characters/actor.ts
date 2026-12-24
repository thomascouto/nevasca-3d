import type * as THREE from 'three'

/** Something alive on the slope: a model plus the code that moves its joints. */
export interface Actor<State> {
  /** Placed and oriented by whoever owns the actor. */
  root: THREE.Group
  animate: (state: State, dt: number) => void
  dispose: () => void
}

/** Runs an expensive factory the first time it is needed and keeps the result. */
export function once<T>(create: () => T): () => T {
  let value: { made: T } | null = null
  return () => (value ??= { made: create() }).made
}
