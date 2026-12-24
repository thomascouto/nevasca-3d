import type { Soundscape } from './audio/soundscape'
import type { ModeId } from './core/modes'
import { rankedValue } from './core/scoring'
import { GameSession } from './core/session'
import type { MenuAction, PlayerInput } from './platform/input'
import type { ScoreBoard } from './platform/scoreBoard'
import type { Stage } from './render/stage'
import type { Hud } from './ui/hud'
import type { Screens } from './ui/screens'

type Phase = 'menu' | 'loading' | 'playing' | 'paused' | 'ending' | 'result'

const ENDING_SECONDS = 2.2

interface AppParts {
  stage: Stage
  hud: Hud
  screens: Screens
  input: PlayerInput
  sound: Soundscape
  scores: ScoreBoard
  newSeed: () => number
  onMuteChange: (muted: boolean) => void
}

/** Moves between menu, run, pause and result, and feeds each frame to the parts. */
export class App {
  session: GameSession

  private phase: Phase = 'menu'
  private endingLeft = 0

  constructor(private readonly parts: AppParts) {
    this.session = new GameSession('free', parts.newSeed())
  }

  /** Whether the skier's controls count. Keys pressed while loading are kept for the start. */
  get takesControls(): boolean {
    return this.phase === 'playing' || this.phase === 'loading'
  }

  openMenu(): void {
    this.phase = 'menu'
    this.parts.input.release()
    this.loadSession(new GameSession('free', this.parts.newSeed()))
    this.parts.hud.show(false)
    this.parts.screens.show('menu')
  }

  play(mode: ModeId): void {
    if (this.phase === 'loading') return
    this.parts.sound.unlock()
    this.parts.input.release()
    if (this.parts.stage.isCastReady) this.begin(mode)
    else void this.waitForCast(mode)
  }

  private async waitForCast(mode: ModeId): Promise<void> {
    this.phase = 'loading'
    this.parts.screens.show('loading')
    await this.parts.stage.castReady()
    this.begin(mode)
  }

  private begin(mode: ModeId): void {
    this.loadSession(new GameSession(mode, this.parts.newSeed()))
    this.parts.hud.reset(this.session)
    this.resume()
  }

  restart(): void {
    if (this.phase !== 'menu' && this.phase !== 'loading') this.play(this.session.modeId)
  }

  pause(): void {
    if (this.phase !== 'playing') return
    this.phase = 'paused'
    this.parts.input.release()
    this.parts.screens.show('pause')
  }

  resume(): void {
    this.phase = 'playing'
    this.parts.hud.show(true)
    this.parts.screens.show(null)
  }

  quit(): void {
    this.session.abandon()
    this.finish()
  }

  perform(action: MenuAction): void {
    const actions: Record<MenuAction, () => void> = {
      pause: () => (this.phase === 'paused' ? this.resume() : this.pause()),
      restart: () => this.restart(),
      mute: () => this.toggleMute(),
    }
    actions[action]()
  }

  toggleMute(): void {
    this.parts.onMuteChange(this.parts.sound.toggleMute())
  }

  frame(dt: number): void {
    const { stage, hud, sound } = this.parts
    if (this.phase === 'playing') this.advance(dt)
    else if (this.phase === 'loading') this.parts.screens.showProgress(stage.castProgress)
    else if (this.phase === 'ending') {
      this.endingLeft -= dt
      if (this.endingLeft <= 0) this.finish()
    }

    const { player, threats } = this.session
    const isMoving = this.phase === 'playing' && player.phase !== 'crashed'
    const carving = player.phase === 'skiing' ? Math.abs(Math.sin(player.heading)) * player.speed : 0
    sound.setAmbience(
      this.phase === 'playing' || this.phase === 'ending'
        ? {
            speed: isMoving ? player.speed : 0,
            carving: Math.min(1, (carving + (player.braking ? 12 : 0)) / 14),
            rumbleGap: threats.find(({ kind }) => kind === 'rumbler')?.gap ?? null,
          }
        : null,
    )
    const drawnDt = this.phase === 'paused' ? 0 : dt
    const isBackdrop = this.phase === 'menu' || this.phase === 'loading'
    stage.draw(this.session, drawnDt, isBackdrop ? 'showcase' : 'chase', hud.mirrorArea())
  }

  private advance(dt: number): void {
    const { stage, hud, sound, input } = this.parts
    const { session } = this
    const events = session.step(dt, input.read(session.player.phase === 'airborne'))
    stage.react(events, session)
    sound.react(events)
    hud.react(events, session)
    hud.update(session, dt)
    if (!session.endReason) return
    this.phase = 'ending'
    this.endingLeft = ENDING_SECONDS
  }

  private finish(): void {
    this.phase = 'result'
    const { session } = this
    const value = rankedValue(session.mode, session.tally)
    const rank = value ? this.parts.scores.submit(session.modeId, value) : null
    this.parts.hud.show(false)
    this.parts.screens.fillResult(session, rank)
    this.parts.screens.show('result')
  }

  private loadSession(session: GameSession): void {
    this.session = session
    this.parts.stage.load(session)
  }
}
