import type { CharacterData } from '../sculpture/build'
import { CharacterModel } from '../sculpture/character'
import { type JointOf, type SculptureName, sculpt } from './sculptures'

/** Produces the data of a sculpture, usually on another thread. */
export type Sculptor = (name: SculptureName) => Promise<CharacterData>

const models = new Map<SculptureName, CharacterModel<string>>()

function keep(name: SculptureName, data: CharacterData): CharacterModel<string> {
  const model = new CharacterModel<string>(data)
  models.set(name, model)
  return model
}

/** The finished model. If nobody delivered it yet it is sculpted here, which blocks but never fails. */
export const modelOf = <Name extends SculptureName>(name: Name): CharacterModel<JointOf<Name>> =>
  (models.get(name) ?? keep(name, sculpt(name))) as unknown as CharacterModel<JointOf<Name>>

/** Has a sculptor make a model, unless it already exists. A failure is left for `modelOf` to make up for. */
export async function deliver(name: SculptureName, sculptor: Sculptor): Promise<void> {
  if (models.has(name)) return
  const data = await sculptor(name).catch(() => null)
  if (data && !models.has(name)) keep(name, data)
}
