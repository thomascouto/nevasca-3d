import * as THREE from 'three'

export type SurfaceName = 'soft' | 'snow' | 'gloss' | 'lens' | 'glow' | 'glass'

const shared = { vertexColors: true } as const

/** Materials shared by every character, so they batch and light alike. */
export const SURFACES: Record<SurfaceName, THREE.Material> = {
  soft: new THREE.MeshPhysicalMaterial({
    ...shared,
    roughness: 0.82,
    sheen: 0.55,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(0xffd9d2),
  }),
  snow: new THREE.MeshPhysicalMaterial({
    ...shared,
    roughness: 0.6,
    sheen: 0.5,
    sheenRoughness: 0.3,
    sheenColor: new THREE.Color(0xa9c4ff),
    emissive: new THREE.Color(0x4a4f9a),
    emissiveIntensity: 0.16,
  }),
  gloss: new THREE.MeshPhysicalMaterial({ ...shared, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.18 }),
  lens: new THREE.MeshPhysicalMaterial({ ...shared, roughness: 0.08, metalness: 0.55, clearcoat: 1 }),
  glow: new THREE.MeshBasicMaterial({ ...shared, fog: false }),
  glass: new THREE.MeshPhysicalMaterial({
    ...shared,
    roughness: 0.05,
    clearcoat: 1,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  }),
}

/** Gives the shiny surfaces something to reflect. */
export function setReflections(environment: THREE.Texture): void {
  for (const name of ['gloss', 'lens', 'glass'] as const) {
    const material = SURFACES[name]
    if (!(material instanceof THREE.MeshPhysicalMaterial)) continue
    material.envMap = environment
    material.envMapIntensity = name === 'lens' ? 1.1 : 0.55
    material.needsUpdate = true
  }
}
