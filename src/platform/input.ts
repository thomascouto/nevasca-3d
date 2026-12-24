import { type Controls, NEUTRAL_CONTROLS } from '../core/controls'

export type MenuAction = 'pause' | 'restart' | 'mute'

type Held = 'left' | 'right' | 'up' | 'down' | 'turbo' | 'action'

const HOLD_KEYS: Readonly<Record<string, Held>> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ShiftLeft: 'turbo',
  ShiftRight: 'turbo',
  Space: 'action',
}

const ACTION_KEYS: Readonly<Record<string, MenuAction>> = {
  KeyP: 'pause',
  Escape: 'pause',
  KeyR: 'restart',
  KeyM: 'mute',
}

const MOUSE_BUTTONS: Readonly<Record<number, Held>> = { 0: 'action', 2: 'turbo' }

/** Where the skier sits on screen, as fractions of the viewport. */
const SKIER_ANCHOR = { x: 0.5, y: 0.62 }

const TRICK_THRESHOLD = 0.18

interface InputOptions {
  /** Receives keyboard events; normally `window`. */
  keys: EventTarget
  /** Receives pointer events; normally the game canvas. */
  surface: EventTarget
  viewport: () => { width: number; height: number }
  /** While false, keys keep their normal browser behaviour. */
  isPlaying: () => boolean
  onAction: (action: MenuAction) => void
}

/** Merges keyboard and mouse into `Controls`; whichever steered last is in charge. */
export class PlayerInput {
  private readonly held = new Set<Held>()
  private readonly mouseHeld = new Set<Held>()
  private pointer: { x: number; y: number } | null = null

  constructor(private readonly options: InputOptions) {
    const { keys, surface } = options
    keys.addEventListener('keydown', (event) => this.keyDown(event as KeyboardEvent))
    keys.addEventListener('keyup', (event) => this.keyUp(event as KeyboardEvent))
    keys.addEventListener('blur', () => this.release())
    keys.addEventListener('pointerup', (event) => this.pointerUp(event as PointerEvent))
    surface.addEventListener('pointermove', (event) => this.pointerMove(event as PointerEvent))
    surface.addEventListener('pointerdown', (event) => this.pointerDown(event as PointerEvent))
    surface.addEventListener('contextmenu', (event) => event.preventDefault())
  }

  /** Forgets everything held, so a new run starts from neutral. */
  release(): void {
    this.held.clear()
    this.mouseHeld.clear()
    this.pointer = null
  }

  read(airborne: boolean): Controls {
    const keyboard = this.readKeyboard()
    return this.pointer ? this.withPointer(keyboard, this.pointer, airborne) : keyboard
  }

  private readKeyboard(): Controls {
    const axis = (negative: Held, positive: Held) =>
      Number(this.held.has(positive)) - Number(this.held.has(negative))
    const isHeld = (control: Held) => this.held.has(control) || this.mouseHeld.has(control)
    return {
      ...NEUTRAL_CONTROLS,
      steer: axis('left', 'right'),
      flip: axis('up', 'down'),
      tuck: this.held.has('down'),
      brake: this.held.has('up'),
      turbo: isHeld('turbo'),
      action: isHeld('action'),
    }
  }

  private withPointer(base: Controls, pointer: { x: number; y: number }, airborne: boolean): Controls {
    const { width, height } = this.options.viewport()
    const dx = pointer.x - width * SKIER_ANCHOR.x
    const dy = height * SKIER_ANCHOR.y - pointer.y
    if (!airborne) return { ...base, aim: Math.atan2(dx, dy) }
    if (!this.mouseHeld.has('action')) return base

    const across = dx / width
    const along = dy / height
    const horizontal = Math.abs(across) >= Math.abs(along)
    const direction = (offset: number) => (Math.abs(offset) > TRICK_THRESHOLD ? Math.sign(offset) : 0)
    return {
      ...base,
      steer: horizontal ? direction(across) : 0,
      flip: horizontal ? 0 : direction(along),
    }
  }

  private keyDown(event: KeyboardEvent): void {
    const action = ACTION_KEYS[event.code]
    if (action && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) {
      this.options.onAction(action)
      return
    }
    const control = HOLD_KEYS[event.code]
    if (!control || !this.options.isPlaying()) return
    event.preventDefault()
    this.held.add(control)
    if (control !== 'turbo' && control !== 'action') this.pointer = null
  }

  private keyUp(event: KeyboardEvent): void {
    const control = HOLD_KEYS[event.code]
    if (control) this.held.delete(control)
  }

  private pointerMove(event: PointerEvent): void {
    if (this.options.isPlaying()) this.pointer = { x: event.clientX, y: event.clientY }
  }

  private pointerDown(event: PointerEvent): void {
    const control = MOUSE_BUTTONS[event.button]
    if (!control || !this.options.isPlaying()) return
    this.pointer = { x: event.clientX, y: event.clientY }
    this.mouseHeld.add(control)
  }

  private pointerUp(event: PointerEvent): void {
    const control = MOUSE_BUTTONS[event.button]
    if (control) this.mouseHeld.delete(control)
  }
}
