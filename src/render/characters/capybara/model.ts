import type { CharacterSpec } from '../../sculpture/build'
import type { Character } from '../../sculpture/character'
import { type FurColors, capybaraFace, capybaraHead } from './body'
import { CAPYBARA_JOINTS, type CapybaraJoint } from './joints'
import { type Headwear, type OutfitColors, capybaraGear, capybaraOutfit } from './outfit'

export interface CapybaraLook {
  fur: FurColors
  outfit: OutfitColors
  headwear: Headwear
  hasPack: boolean
  /** Grid multiplier: 1 for the hero, higher for characters seen from afar. */
  detail: number
}

const CHESTNUT: FurColors = { base: 0xa8683f, deep: 0x6d3d29, pale: 0xd59d6c }

/** The player's capybara. */
export const HERO_LOOK: CapybaraLook = {
  fur: CHESTNUT,
  headwear: 'beanie',
  hasPack: true,
  detail: 1.15,
  outfit: {
    jacket: 0x12a5a0,
    trim: 0xf6b93b,
    pants: 0x43305f,
    knit: 0xff6a3d,
    knitStripe: 0xfff3e2,
    mittens: 0xf6b93b,
    boots: 0x39304f,
    pack: 0x6a3f86,
    lens: 0xff5a4a,
    skis: 0xf6b93b,
    skiStripe: 0xff6a3d,
  },
}

/** Other skiers on the slope. */
export const NOVICE_LOOKS: readonly CapybaraLook[] = [
  {
    fur: { base: 0xb98055, deep: 0x7d4d33, pale: 0xe0b487 },
    headwear: 'beanie',
    hasPack: false,
    detail: 2.2,
    outfit: { ...HERO_LOOK.outfit, jacket: 0xf2ac2e, trim: 0x5a3472, pants: 0x2f5d74, knit: 0x15948f, knitStripe: 0xfff3e2, mittens: 0x5a3472, lens: 0x35b6c9, skis: 0x6a3f86, skiStripe: 0x15948f },
  },
  {
    fur: { base: 0x8d5738, deep: 0x573124, pale: 0xbd8a63 },
    headwear: 'helmet',
    hasPack: false,
    detail: 2.2,
    outfit: { ...HERO_LOOK.outfit, jacket: 0x5a6fb5, trim: 0xfff3e2, pants: 0x352a49, knit: 0xf6b93b, knitStripe: 0xff6a3d, mittens: 0xff6a3d, lens: 0xf6b93b, skis: 0xff6a3d, skiStripe: 0xfff3e2 },
  },
  {
    fur: { base: 0xa96f4d, deep: 0x6b4031, pale: 0xdaa87f },
    headwear: 'beanie',
    hasPack: true,
    detail: 2.2,
    outfit: { ...HERO_LOOK.outfit, jacket: 0xe8708a, trim: 0xfff3e2, pants: 0x2e6a72, knit: 0x6a3f86, knitStripe: 0xf6b93b, mittens: 0xfff3e2, pack: 0x2e6a72, lens: 0x8a63d2, skis: 0x15948f, skiStripe: 0xfff3e2 },
  },
]

export type Capybara = Character<CapybaraJoint>

/** Describes a capybara with the given look. */
export function capybaraSculpture({ fur, outfit, headwear, hasPack, detail }: CapybaraLook): CharacterSpec<CapybaraJoint> {
  const clothes = capybaraOutfit(outfit, headwear, hasPack)
  return {
    joints: CAPYBARA_JOINTS,
    detail,
    organic: [...capybaraHead(fur), ...clothes.organic],
    solids: [...capybaraFace(fur), ...clothes.solids, ...capybaraGear(outfit)],
  }
}
