import * as THREE from 'three'
import { CHASER_KINDS } from '../core/chaser'
import type { GameEvent, GameSession } from '../core/session'
import { CameraRig } from './cameraRig'
import { Casting } from './casting'
import { CHASER_LOOKS, ChaserView } from './chaserView'
import { CourseView } from './courseView'
import { LiftView } from './liftView'
import type { Sculptor } from './characters/library'
import { ObstacleField } from './obstacleField'
import { PALETTE } from './palette'
import { setReflections } from './sculpture/surfaces'
import { Sky } from './sky'
import { SkierView } from './skierView'
import { SkiTracks } from './skiTracks'
import { SnowballView } from './snowballView'
import { SnowPuffs } from './snowPuffs'
import { Terrain, toWorld } from './terrain'
import { TrafficView } from './trafficView'

export interface Rect {
  left: number
  top: number
  width: number
  height: number
}

interface StageOptions {
  canvas: HTMLCanvasElement
  reducedMotion: boolean
  sculptor: Sculptor
}

/** Lets the page paint and answer input between two heavy steps. */
const pause = () => new Promise<void>((resolve) => setTimeout(resolve))

type EventEffect = (event: GameEvent, session: GameSession) => void

/** Owns the scene and draws a session. Reads the simulation, never changes it. */
export class Stage {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly cameras: CameraRig
  private readonly terrain = new Terrain()
  private readonly obstacles = new ObstacleField()
  private readonly traffic = new TrafficView()
  private readonly skier = new SkierView()
  private readonly chasers = CHASER_KINDS.map((kind) => new ChaserView(kind))
  private readonly snowballs = new SnowballView()
  private readonly tracks = new SkiTracks()
  private readonly puffs = new SnowPuffs()
  private readonly lift = new LiftView()
  private readonly sky = new Sky()
  private readonly casting: Casting
  private course: CourseView | null = null
  private seconds = 0
  private obstaclesDirty = true
  private isLit = false

  private readonly effects: Partial<Record<GameEvent['type'], EventEffect>> = {
    launched: (_, session) => this.puffAt(session, 14, 3),
    landed: (_, session) => {
      this.puffAt(session, 26, 4)
      this.cameras.jolt(0.14)
    },
    crashed: (_, session) => {
      this.puffAt(session, 60, 6)
      this.cameras.jolt(0.5)
    },
    stumbled: (_, session) => {
      this.puffAt(session, 30, 5)
      this.cameras.jolt(0.2)
      this.obstaclesDirty = true
    },
    chaserWoke: () => this.cameras.jolt(0.6),
    snowballLanded: (event) => {
      if (event.type === 'snowballLanded') this.puffs.burst(toWorld(event.x, event.d), 34, 5, 0.7, 1.5)
    },
    gatePassed: (event) => event.type === 'gatePassed' && this.course?.markGate(event.index, 'passed'),
    gateMissed: (event) => event.type === 'gateMissed' && this.course?.markGate(event.index, 'missed'),
  }

  constructor({ canvas, reducedMotion, sculptor }: StageOptions) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.autoClear = false
    this.cameras = new CameraRig(!reducedMotion)
    this.scene.fog = new THREE.Fog(PALETTE.horizon, 70, 215)
    this.scene.add(
      this.terrain.mesh,
      this.obstacles.group,
      this.traffic.group,
      this.skier.root,
      ...this.chasers.map((view) => view.group),
      this.snowballs.group,
      this.tracks.mesh,
      this.puffs.mesh,
      this.lift.group,
      this.sky.group,
    )
    const lights = this.light()
    const compile = async (root: THREE.Object3D) => {
      await lights
      await this.renderer.compileAsync(root, this.cameras.main, this.scene)
    }
    this.casting = new Casting({ sculptor, compile, enterHero: () => this.skier.enter(compile) })
  }

  /** Whether a run can start without waiting. */
  get isCastReady(): boolean {
    return this.casting.isOpen
  }

  /** Share of the characters needed to start that are already sculpted, from 0 to 1. */
  get castProgress(): number {
    return this.casting.progress
  }

  /** Settles once a run can start. */
  castReady(): Promise<void> {
    return this.casting.opening
  }

  /** Prepares the scene for a new run. */
  load(session: GameSession): void {
    if (this.course) {
      this.scene.remove(this.course.group)
      this.course.dispose()
    }
    this.course = session.mode.course ? new CourseView(session.mode.course) : null
    if (this.course) this.scene.add(this.course.group)
    this.tracks.reset()
    for (const view of this.chasers) view.reset()
    this.traffic.reset()
    this.cameras.reset(session.player)
    this.obstaclesDirty = true
  }

  resize(width: number, height: number, pixelRatio: number): void {
    this.renderer.setPixelRatio(Math.min(2, pixelRatio))
    this.renderer.setSize(width, height, false)
    this.cameras.resize(width / height)
  }

  react(events: readonly GameEvent[], session: GameSession): void {
    for (const event of events) this.effects[event.type]?.(event, session)
  }

  /** Draws one frame. `mirror` is the screen area for the rear view, if it is showing. */
  draw(session: GameSession, dt: number, view: 'chase' | 'showcase', mirror: Rect | null): void {
    if (!this.isLit) return
    this.seconds += dt
    const { player, slope, traffic, chasers, progress, caughtBy } = session
    const { threats } = session
    const closestGap = threats[0]?.gap ?? null
    this.terrain.follow(player.x, player.d)
    this.obstacles.sync(slope.visible, (obstacle) => session.isToppled(obstacle), this.obstaclesDirty)
    this.obstaclesDirty = false
    this.traffic.sync(traffic?.movers ?? [], dt)
    this.skier.update(player, closestGap, dt, this.seconds)
    for (const view of this.chasers) {
      const chaser = chasers.find(({ kind }) => kind === view.kind)
      view.update(chaser, chaser !== undefined && session.isAiming(chaser), dt)
    }
    this.snowballs.sync(session.snowballs)
    if (threats.length > 0) {
      this.cameras.zoomMirror(Math.max(...threats.map(({ kind, gap }) => CHASER_LOOKS[kind].mirrorFov(gap))), dt)
    }
    this.tracks.update(player)
    this.lift.update(player.d, this.seconds)
    if (progress) this.course?.update(progress, this.seconds)
    if (dt > 0) this.spray(session)
    this.puffs.update(dt)

    if (view === 'showcase') this.cameras.showcase(player, this.seconds)
    else if (caughtBy) this.cameras.capture(player, CHASER_LOOKS[caughtBy].capture, this.seconds)
    else this.cameras.follow(player, closestGap, dt, this.seconds)
    this.sky.update(this.skier.root.position, this.cameras.main.position, dt)

    this.renderer.shadowMap.autoUpdate = true
    this.renderer.clear()
    this.renderer.render(this.scene, this.cameras.main)
    if (mirror) this.drawMirror(mirror)
  }

  /** Compiles the scenery before the first frame, so drawing it does not stall the page. */
  private async light(): Promise<void> {
    await pause()
    this.reflectSky()
    await pause()
    await this.renderer.compileAsync(this.scene, this.cameras.main)
    this.isLit = true
  }

  private reflectSky(): void {
    const scene = new THREE.Scene().add(this.sky.backdrop.clone())
    const generator = new THREE.PMREMGenerator(this.renderer)
    setReflections(generator.fromScene(scene, 0.02).texture)
    generator.dispose()
  }

  private drawMirror({ left, top, width, height }: Rect): void {
    const { renderer } = this
    const { clientWidth, clientHeight } = renderer.domElement
    const bottom = clientHeight - top - height
    // The shadow map was just rendered for the main view and is still valid.
    renderer.shadowMap.autoUpdate = false
    this.cameras.rear.aspect = width / height
    this.cameras.rear.updateProjectionMatrix()
    renderer.setScissorTest(true)
    renderer.setScissor(left, bottom, width, height)
    renderer.setViewport(left, bottom, width, height)
    renderer.clear()
    renderer.render(this.scene, this.cameras.rear)
    renderer.setScissorTest(false)
    renderer.setViewport(0, 0, clientWidth, clientHeight)
  }

  private spray({ player, chasers, endReason }: GameSession): void {
    if (endReason) return
    const carving = Math.abs(player.heading) * player.speed
    const throwsSnow = player.braking || player.turboActive || carving > 9
    if (player.phase === 'skiing' && player.speed > 4 && throwsSnow) {
      this.puffs.burst(toWorld(player.x, player.d - 0.6), player.braking ? 4 : 2, 2.4, 0.4)
    }
    for (const { kind, phase, x, d } of chasers) {
      if (phase !== 'hunting') continue
      const { width, count, power, size } = CHASER_LOOKS[kind].spray
      const across = Math.sin(this.seconds * 47) * width
      this.puffs.burst(toWorld(x + across, d + 1), count, power, width * 0.27, size)
    }
  }

  private puffAt({ player }: GameSession, count: number, power: number): void {
    this.puffs.burst(toWorld(player.x, player.d, player.h), count, power, 0.5)
  }
}
