import './ui/style.css'
import { App } from './app'
import { Soundscape } from './audio/soundscape'
import { runFrameLoop } from './platform/frameLoop'
import { PlayerInput } from './platform/input'
import { WorkerPool } from './platform/workerPool'
import { type KeyValueStore, ScoreBoard } from './platform/scoreBoard'
import type { SculptureName } from './render/characters/sculptures'
import type { CharacterData } from './render/sculpture/build'
import { Stage } from './render/stage'
import { element } from './ui/dom'
import { Hud } from './ui/hud'
import { Screens } from './ui/screens'

const browserStore: KeyValueStore = {
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
}

const MAX_SCULPTORS = 4

const sculptors = new WorkerPool<SculptureName, CharacterData>(
  () => new Worker(new URL('./render/characters/sculptor.worker.ts', import.meta.url), { type: 'module' }),
  Math.max(1, Math.min(MAX_SCULPTORS, navigator.hardwareConcurrency - 1)),
)

const nextPaint = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve)))

async function start(): Promise<void> {
  const canvas = element<HTMLCanvasElement>('scene')
  const muteButton = element('mute')
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const scores = new ScoreBoard(browserStore, Date.now)
  let open: (app: App) => void = () => {}
  const opening = new Promise<App>((resolve) => (open = resolve))
  const withApp = (act: (app: App) => void) => void opening.then(act)
  const screens = new Screens({
    onPlay: (mode) => withApp((app) => app.play(mode)),
    onResume: () => withApp((app) => app.resume()),
    onRestart: () => withApp((app) => app.restart()),
    onQuit: () => withApp((app) => app.quit()),
    onMenu: () => withApp((app) => app.openMenu()),
    bestOf: (mode) => scores.best(mode),
  })
  screens.show('menu')
  // Setting up WebGL blocks for a while, so the menu is painted first.
  await nextPaint()

  const stage = new Stage({ canvas, reducedMotion, sculptor: (name) => sculptors.run(name) })
  const app: App = new App({
    stage,
    scores,
    screens,
    hud: new Hud(),
    sound: new Soundscape(),
    input: new PlayerInput({
      keys: window,
      surface: canvas,
      viewport: () => ({ width: window.innerWidth, height: window.innerHeight }),
      isPlaying: () => app.takesControls,
      onAction: (action) => app.perform(action),
    }),
    newSeed: () => Math.floor(Math.random() * 0xffffffff),
    onMuteChange: (muted) => {
      muteButton.textContent = muted ? 'Som desligado' : 'Som ligado'
      muteButton.setAttribute('aria-pressed', String(muted))
    },
  })

  const resize = () => stage.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio)
  window.addEventListener('resize', resize)
  window.addEventListener('blur', () => app.pause())
  document.addEventListener('visibilitychange', () => document.hidden && app.pause())
  muteButton.addEventListener('click', () => {
    app.toggleMute()
    muteButton.blur()
  })

  resize()
  app.openMenu()
  open(app)
  runFrameLoop(
    { now: () => performance.now(), requestFrame: (callback) => requestAnimationFrame(callback) },
    (dt) => app.frame(dt),
  )
  if (import.meta.env.DEV) Object.assign(window, { nevasca: app })
}

start().catch((error: unknown) => {
  console.error(error)
  element('fatal').hidden = false
})
