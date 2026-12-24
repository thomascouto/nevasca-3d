import { type CharacterData, type CharacterSpec, buildCharacter } from '../../sculpture/build'
import { HERO_LOOK, NOVICE_LOOKS, capybaraSculpture } from '../capybara/model'
import { groomerSculpture } from './groomer'
import { hailerSculpture } from './hailer'
import { hareSculpture } from './hare'
import { penguinSculpture } from './penguin'
import { looseSnowballSculpture, rumblerSculpture } from './rumbler'

/** Every sculpted model in the game. Free of DOM and materials, so workers can import it. */
export const SCULPTURES = {
  hero: () => capybaraSculpture(HERO_LOOK),
  novice0: () => capybaraSculpture(NOVICE_LOOKS[0]),
  novice1: () => capybaraSculpture(NOVICE_LOOKS[1]),
  novice2: () => capybaraSculpture(NOVICE_LOOKS[2]),
  hare: hareSculpture,
  penguinScarf: () => penguinSculpture('scarf'),
  penguinBeanie: () => penguinSculpture('beanie'),
  groomer: groomerSculpture,
  rumbler: rumblerSculpture,
  looseSnowball: looseSnowballSculpture,
  hailer: hailerSculpture,
} as const satisfies Record<string, () => CharacterSpec<never>>

export type SculptureName = keyof typeof SCULPTURES

export const SCULPTURE_NAMES = Object.keys(SCULPTURES) as SculptureName[]

/** Builds a sculpture on the current thread. */
export const sculpt = (name: SculptureName): CharacterData => buildCharacter(SCULPTURES[name]() as CharacterSpec<string>)

/** Joints of a sculpture. */
export type JointOf<Name extends SculptureName> =
  ReturnType<(typeof SCULPTURES)[Name]> extends CharacterSpec<infer Joint> ? Joint : never
