import { CHASER_KINDS } from '../core/chaser'
import type { GameEvent, GameSession, Threat } from '../core/session'
import type { Rect } from '../render/stage'
import { element } from './dom'
import { CHASER_TEXTS, type Notice, formatInteger, formatTime, noticeFor } from './texts'

const NOTICE_SECONDS = 2.2
const KMH = 3.6

/** Heads-up display drawn over the canvas. */
export class Hud {
  private readonly root = element('hud')
  private readonly time = element('hud-time')
  private readonly distance = element('hud-distance')
  private readonly speed = element('hud-speed')
  private readonly score = element('hud-score')
  private readonly scoreBox = element('hud-score-box')
  private readonly gates = element('hud-gates')
  private readonly gatesBox = element('hud-gates-box')
  private readonly turbo = element('hud-turbo')
  private readonly mirror = element('hud-mirror')
  private readonly threats = CHASER_KINDS.map((kind) => {
    const label = document.createElement('span')
    element('hud-threats').append(label)
    return { kind, label }
  })
  private readonly notice = element('hud-notice')
  private noticeLeft = 0

  show(visible: boolean): void {
    this.root.hidden = !visible
  }

  reset(session: GameSession): void {
    this.noticeLeft = 0
    this.notice.hidden = true
    this.mirror.hidden = true
    this.gatesBox.hidden = !session.mode.course?.gates.length
    this.scoreBox.hidden = session.mode.ranking === 'lowestTime'
  }

  react(events: readonly GameEvent[], session: GameSession): void {
    const penalty = session.mode.course?.missPenalty ?? 0
    for (const event of events) {
      if (event.type === 'ended') this.notice.hidden = true
      const notice = noticeFor(event, penalty)
      if (notice) this.announce(notice)
    }
  }

  update(session: GameSession, dt: number): void {
    const { player, progress, mode, threats } = session
    const limit = mode.course?.timeLimit
    this.time.textContent = formatTime(limit ? Math.max(0, limit - session.seconds) : session.time)
    this.distance.textContent = `${formatInteger(Math.max(0, player.d))} m`
    this.speed.textContent = String(Math.round(player.speed * KMH))
    this.score.textContent = formatInteger(session.score)
    if (progress) this.gates.textContent = `${progress.passed}/${mode.course?.gates.length ?? 0}`
    this.turbo.style.setProperty('--charge', player.turbo.toFixed(3))
    this.turbo.dataset.active = String(player.turboActive)
    this.mirror.hidden = threats.length === 0
    this.showThreats(threats)

    if (this.noticeLeft > 0) {
      this.noticeLeft -= dt
      if (this.noticeLeft <= 0) this.notice.hidden = true
    }
  }

  /** Screen area reserved for the rear view, or null while it is hidden. */
  mirrorArea(): Rect | null {
    if (this.root.hidden || this.mirror.hidden) return null
    const { left, top, width, height } = this.mirror.getBoundingClientRect()
    return { left, top, width, height }
  }

  private showThreats(active: readonly Threat[]): void {
    for (const { kind, label } of this.threats) {
      const threat = active.find((candidate) => candidate.kind === kind)
      label.hidden = !threat
      if (!threat) continue
      const { name, aiming } = CHASER_TEXTS[kind]
      label.dataset.aiming = String(threat.isAiming)
      label.textContent = `${name} ${threat.isAiming ? aiming : `a ${Math.max(0, Math.round(threat.gap))} m`}`
    }
  }

  announce({ text, tone }: Notice): void {
    this.notice.textContent = text
    this.notice.dataset.tone = tone
    this.notice.hidden = false
    this.noticeLeft = NOTICE_SECONDS
  }
}
