import * as THREE from 'three'
import { GameLoop } from '../engine/GameLoop'
import { GameRenderer } from '../engine/Renderer'
import { PostProcessing } from '../engine/PostProcessing'
import { InputManager, type InputState } from '../engine/Input'
import { Car } from '../game/Car'
import { ChaseCamera } from '../game/ChaseCamera'
import { CinematicCamera } from '../game/CinematicCamera'
import { SpeedEffects } from '../game/SpeedEffects'
import { CarFx } from '../game/CarFx'
import { ScreenShake } from '../game/ScreenShake'
import { GameAudio } from '../game/Audio'
import { SkySystem } from '../game/Sky'
import { contactShade } from './art/contact'
import { groundCover, treeDetail } from './art/foliage'
const OLD_LOOK = new URLSearchParams(location.search).has('oldlook')
import { setupLighting, followShadow, setShadowMapSize, addFarShadow, setFarShadow, DAY_RIG, type LightRig } from '../game/Lighting'
import { setMaxAnisotropy } from '../game/Textures'
import { AssetLoader } from '../game/AssetLoader'
import { RadarMap } from '../ui/RadarMap'
import { CARS, savedCar, type CarInfo } from '../game/Catalog'
import { savedPaint } from '../game/Progress'
import type { Settings } from '../ui/Settings'
import { carveRoads, tidyProps } from './tidy'
import { roadside } from './art/roadside'
import { LapGhost } from './LapGhost'
import { drift } from './tracks/parts'
import { Circuit } from './Circuit'
import { World } from './World'
import { Dresser } from './dress'
import { buildBase } from './Build'
import { Racer, RESCUE_TIME, type RacerEvents } from './Racer'
import { Rival, lineupDrivers, type Difficulty } from './Rival'
import { RACES } from './tracks'
import { canvasTexture, softDot } from '../game/biomes/kit'
import { atmos, installAtmosphere, windClock } from './art/atmos'
import { Music } from './Music'
import { Items, type ItemKind } from './Items'
import { shortcutRisk } from './shortcutRisk'
import type { BuildKit, FrameInfo, TrackDef } from './types'

const BASE = import.meta.env.BASE_URL
const COLOR_GRADE = [1.08, 1.08, 0, 0, 0, 1, 1, 1, 0.28] as const
/** How far behind the line the wall stands on lap 1 (samples). */
const START_WALL = 36

export interface RaceResultRow { name: string; isPlayer: boolean; timeMs: number; finished: boolean; bestLapMs: number }

export interface KartUI {
  setTime(text: string): void
  setMph(mph: number): void
  setLap(current: number, total: number): void
  setPlace(place: number, of: number): void
  setNitro(level: number, active: boolean): void
  /** The item slot: what's held (null for empty), whether it's still rolling, and how many. */
  setItem(kind: ItemKind | null, rolling: boolean, count: number): void
  warn(text: string | null): void
  countdown(label: string | null): void
  toast(text: string, best?: boolean): void
  raceStarted(): void
  raceEnded(rows: RaceResultRow[]): void
  /** The others are still racing behind the results: the table as it stands now. */
  raceUpdate?(rows: RaceResultRow[]): void
  loading(on: boolean, text?: string): void
  /** A replay has started (true) or run out (false). */
  replay?(on: boolean): void
}

/** One recorded moment of a race: the time, the leader's lap, and every car's position and turn (7 numbers each). */
interface Moment { t: number; lap: number; d: Float32Array; o: Float32Array; im: Float32Array[] }

/** Something in the scene that moved during the race, recorded for the replay: where it started, and where it's attached. */
interface Taped { obj: THREE.Object3D; parent: THREE.Object3D | null; base: Float32Array }

type Phase = 'idle' | 'preview' | 'intro' | 'countdown' | 'racing' | 'finished' | 'replay'

/** One track at a time: everything for a race lives under `root` and is freed afterwards. */
const MUTED = new URLSearchParams(location.search).has('mute')

export class KartApp {
  readonly gfx: GameRenderer
  readonly post: PostProcessing
  readonly input = new InputManager()
  readonly audio = new GameAudio()
  readonly assets = new AssetLoader()
  private readonly sky: SkySystem
  private readonly lights: LightRig
  private readonly loop: GameLoop
  private readonly chase = new ChaseCamera()
  private readonly cine = new CinematicCamera()
  private readonly shake = new ScreenShake()
  private readonly effects: SpeedEffects
  private readonly fx = new CarFx()
  readonly car = new Car()
  phase: Phase = 'idle'

  def: TrackDef | null = null
  circuit: Circuit | null = null
  world: World | null = null
  private root = new THREE.Group()
  private frames: ((f: FrameInfo) => void)[] = []
  readonly music = new Music()
  /** Tests skip the fly-in. */
  noIntro = false
  private introT = 0
  private minimap: RadarMap | null = null
  private loadTicket = 0
  /** How long the last track took to load. */
  loadMs = 0
  /** What the prop clean-up did on this track. */
  tidy = { removed: 0, solid: 0 }
  carved = { triangles: 0, solids: 0 }

  player: Racer | null = null
  readonly racers: Racer[] = []
  rivals: Rival[] = []
  private readonly rivalCars: Car[] = []
  private drones = new Map<Racer, THREE.Group>()
  private wingsOf = new Map<Racer, THREE.Group>()
  items: Items | null = null
  private itemWas = false
  private itemShown = ''
  private readonly shadowMat = new THREE.MeshBasicMaterial({ map: softDot(), color: 0x000000, transparent: true, opacity: 0.62, depthWrite: false })
  private readonly shadows: THREE.Mesh[] = []
  private autoPlayer: Rival | null = null
  private rand = Math.random

  laps = 3
  raceMs = 0
  private countdownT = 0
  private countdownStep = 0
  private revAt = -1
  private finishT = 0
  private startWall: THREE.Mesh | null = null
  private wrongT = 0
  private previewT = 0
  private previewPos = 0
  private bestLap = 0
  private leaderLap = 1
  /** Seconds left once the winner is home (-1: nobody is yet). At 0 the race ends where everyone stands. */
  private timeUp = -1
  private static readonly TIME_UP = 30
  /** Your best lap, raced as a see-through car (single races only: set by the menu). */
  ghostOn = false
  /** Time trial: you alone against the clock and your ghost, no rivals, no items. */
  solo = false
  /** The rivals for the next race, by name (null: a fresh pick). A cup keeps the same five. */
  lineup: string[] | null = null
  private ghost: LapGhost | null = null
  /** The lap whose news has been shown, and a banner waiting its turn. */
  private newsLap = 1
  private newsT = 0
  private newsText = ''
  private place = 1
  private accent = new THREE.Color(0xffffff)
  private readonly _v = new THREE.Vector3()
  private readonly _fwd = new THREE.Vector3()
  private flash = 0
  private readonly flashColor = new THREE.Color(1, 1, 1)
  /** Test hook: replaces the keyboard. */
  driver: (() => InputState) | null = null

  constructor(canvas: HTMLCanvasElement, private readonly mapCanvas: HTMLCanvasElement, private readonly ui: KartUI) {
    installAtmosphere()
    this.gfx = new GameRenderer(canvas)
    this.gfx.camera.far = 7000
    this.gfx.camera.updateProjectionMatrix()
    const hq = new URLSearchParams(location.search).has('hq')
    this.integrated = this.gfx.isIntegratedGpu()
    this.post = new PostProcessing(this.gfx.renderer, this.gfx.scene, this.gfx.camera, { ao: false, smaa: hq, bloom: true, msaa: this.integrated ? 2 : 4 })
    this.fitted = new URLSearchParams(location.search).has('nofit') ? 0 : 1
    setMaxAnisotropy(Math.min(8, this.gfx.renderer.capabilities.getMaxAnisotropy()))
    this.sky = new SkySystem(this.gfx.renderer, this.gfx.scene)
    this.lights = setupLighting(this.gfx.scene, this.sky.sunDir, hq)
    // (?oldlook: the lighting as it was before the graphics upgrade, to compare)
    if (!OLD_LOOK) addFarShadow(this.gfx.scene, this.lights, this.integrated ? 1024 : 2048)
    this.effects = new SpeedEffects(this.gfx.scene)
    this.car.canReverse = true
    this.car.earnNitro = true
    this.gfx.scene.add(this.car.mesh, this.fx.group, this.root)
    window.addEventListener('resize', this.onResize)
    this.loop = new GameLoop(this.update, this.render)
    this.loop.start()
    ;(window as unknown as Record<string, unknown>)['__kart'] = this
  }

  private onResize = (): void => {
    this.gfx.resize(window.innerWidth, window.innerHeight)
    this.post.resize(window.innerWidth, window.innerHeight)
  }

  applySettings(s: Settings): void {
    const tier = this.qualityTier(s)
    const low = tier === 'low', ultra = tier === 'ultra', high = tier === 'high' || ultra
    const dpr = window.devicePixelRatio || 1
    this.maxRatio = low ? Math.min(dpr, 1) * 0.8 : Math.min(dpr, high ? 2 : this.integrated ? 1 : 1.4)
    // ultra holds its sharpness: the resolution fitter may only shave a little off
    this.minRatio = low ? 0.6 : ultra ? 0.85 : 0.7
    this.gfx.renderer.setPixelRatio(this.maxRatio)
    setShadowMapSize(this.lights, low ? 1024 : high ? 4096 : 2048)
    setFarShadow(this.lights, !low)
    // hills throwing shade on the road: the ground is big, so only where the GPU has room
    this.groundShadows = !OLD_LOOK && (high || (!low && !this.integrated))
    this.setGroundShadows()
    this.post.setOptions({ ao: high || (!low && !this.integrated), smaa: high, bloom: !low })
    // grass and flowers: how much is drawn and how far off; trees: how far they keep full detail
    groundCover.density = OLD_LOOK ? 1 : low ? 0.3 : ultra ? 1 : high ? 0.82 : this.integrated ? 0.55 : 0.62
    groundCover.reach = low ? 110 : ultra ? 280 : high ? 210 : 170
    treeDetail.near = low ? 120 : ultra ? 300 : high ? 220 : 170
    this.onResize()
    this.post.setMotionBlur(s.motionBlur)
    // ?mute in the address (automated test runs): silent whatever the settings say
    const vol = MUTED ? 0 : s.volume
    this.audio.setVolume(vol)
    this.music.setVolume(vol)
    this.chase.setDistanceScale(s.camera === 'near' ? 0.8 : s.camera === 'far' ? 1.25 : 1)
  }

  /** The level actually used: Auto picks Medium on built-in graphics, High on a graphics card. */
  qualityTier(s: Settings): 'low' | 'medium' | 'high' | 'ultra' {
    return s.quality === 'auto' ? (this.integrated ? 'medium' : 'high') : s.quality
  }

  /** Holds the frame rate by trading resolution, a step at a time. */
  private fitResolution(dt: number): void {
    if (!this.fitted || this.phase === 'idle') return
    this.fitT += dt
    this.fitN++
    if (this.fitT < 1.6) return
    const ms = (this.fitT / this.fitN) * 1000
    this.fitT = 0
    this.fitN = 0
    this.sinceFit += 1.6
    // every change rebuilds all the screen buffers, so change rarely: only
    // after two slow (or two fast) readings in a row, and never more than
    // once every six seconds, so a busy moment can't make it flicker
    const want = ms > 30 ? -1 : ms < 15 ? 1 : 0
    this.fitVote = want !== 0 && want === this.fitLast ? this.fitVote + 1 : 0
    this.fitLast = want
    if (this.fitVote < 1 || this.sinceFit < 6) return
    const r = this.gfx.renderer, now = r.getPixelRatio()
    const fit = THREE.MathUtils.clamp(now + want * 0.1, this.minRatio, this.maxRatio)
    if (Math.abs(fit - now) < 0.01) return
    this.fitVote = 0
    this.sinceFit = 0
    r.setPixelRatio(fit)
    this.onResize()
  }
  private fitVote = 0
  private fitLast = 0
  private sinceFit = 0
  private fitted = 1
  private readonly integrated: boolean
  /** Between pressing Race and the rivals being ready. */
  private starting = false
  private fitT = 0
  private fitN = 0
  private maxRatio = 1.4
  private minRatio = 0.7

  setPaused(on: boolean): void {
    if (on) this.loop.stop()
    else this.loop.start()
    this.audio.setPaused(on)
    this.music.setPaused(on)
  }

  // ── Cars ──
  private async model(info: CarInfo): Promise<THREE.Group | null> {
    if (!this.assets.get(info.model)) {
      await this.assets.loadAll({ [info.model]: `${BASE}models/${info.file ?? (info.model === 'carHQ' ? 'car_hq.glb' : 'car_wedge.glb')}` }, () => undefined, () => false)
    }
    const m = this.assets.get(info.model)
    if (m && (info.drop || info.paint || info.file?.startsWith('cars/'))) prepareCar(m, info)
    return m
  }

  private ticket = 0
  async setCar(info: CarInfo): Promise<void> {
    const t = ++this.ticket
    const m = await this.model(info)
    if (t !== this.ticket || !m) return
    const yaw = this.car.heading, x = this.car.mesh.rotation.x
    this.car.setStats(info.stats)
    this.car.applyModel(m, 4.5, 0, !!info.hq)
    this.car.mesh.rotation.set(x, yaw, 0)
    this.car.setPaint(savedPaint().hex)
  }

  setPaint(hex: number): void { this.car.setPaint(hex) }

  // ── Track loading ──
  private clearTrack(): void {
    this.gfx.scene.remove(this.root)
    this.root.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh || m.userData['shared']) return
      m.geometry.dispose()
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) mat.dispose()
      if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose()
    })
    this.root = new THREE.Group()
    this.gfx.scene.add(this.root)
    this.frames = []
    for (const c of this.rivalCars) this.gfx.scene.remove(c.mesh)
    this.rivalCars.length = 0
    this.racers.length = 0
    this.rivals = []
    for (const d of this.drones.values()) this.gfx.scene.remove(d)
    this.drones.clear()
    this.dropWings()
    this.items = null
    this.effects.clear()
  }

  /** Build one track and put the player's car on the grid. */
  /** @param quiet behind the menu: no full-screen loading card */
  loadTrack(id: string, quiet = false): Promise<void> {
    this.endShowcase()
    this.pending = this.load(id, quiet)
    return this.pending
  }

  /** Resolves when the latest track has finished loading. */
  async settled(): Promise<void> {
    let p: Promise<void> | null = null
    while (p !== this.pending) { p = this.pending; await p }
  }
  private pending: Promise<void> = Promise.resolve()

  /** The last track asked for (it may still be loading: `def` is the one before until then). */
  wantId = ''
  private async load(id: string, quiet: boolean): Promise<void> {
    const ticket = ++this.loadTicket
    this.wantId = id
    const t0 = performance.now()
    if (!quiet) this.ui.loading(true, RACES[id]!.name)
    this.phase = 'idle'
    this.audio.stopEngine()
    await new Promise((r) => setTimeout(r, 30)) // let the loading card paint
    if (ticket !== this.loadTicket) return // another track was picked meanwhile
    this.clearTrack()
    const def = RACES[id]!
    const circuit = Circuit.withBranches(def), world = new World(def, circuit)
    this.def = def
    this.circuit = circuit
    this.world = world
    this.leaderLap = 1
    this.newsLap = 1
    this.newsT = 0
    this.accent.set(def.accent)
    const base = buildBase(def, circuit, world, this.root)
    this.items = new Items(this.root, circuit, world, this.rand)
    this.items.onEvent = this.itemEvent
    const d = new Dresser(this.root, circuit, world, this.assets, id.length * 97 + 11)
    d.biome = def.biome
    d.trackId = def.id
    const kit: BuildKit = { track: def, world, circuit, root: this.root, d, road: base.road, water: base.water, onFrame: (fn) => { if (ticket === this.loadTicket) this.frames.push(fn) }, flash: (r, g, b, a) => { if (this.phase === 'idle') return; this.flashColor.setRGB(r, g, b); this.flash = Math.max(this.flash, a) }, sfx: (name, vol) => { if (this.phase === 'racing' || this.phase === 'finished' || this.phase === 'replay') this.audio.sfx(name, vol) }, loop: (name, lvl) => { this.audio.setLoop(name, this.phase === 'racing' || this.phase === 'finished' ? Math.max(0, Math.min(1, lvl)) : 0) }, note: (midi, vol) => { if (this.phase === 'racing') this.music.bell(midi, vol) }, layers: (n) => { this.music.layers = n }, light: (sun, hemi, env) => { this.lights.sun.intensity = this.baseLight[0] * sun; this.lights.hemi.intensity = this.baseLight[1] * hemi; this.gfx.scene.environmentIntensity = this.baseLight[2] * env }, announce: (text) => { if (this.phase === 'racing') this.ui.toast(text, true) } }
    await def.build(kit)
    // the shared roadside layer, from the track's biome, round its own landmarks
    roadside(kit)
    this.frames.push((f) => d.tick(f.camera.position))
    const pads = this.root.getObjectByName('pads') as THREE.Mesh | undefined
    if (pads) {
      const tex = (pads.material as THREE.MeshBasicMaterial).map!
      this.frames.push((f) => { tex.offset.y = -(f.time * 2.4) % 1 })
    }
    await d.ready()
    this.tidy = tidyProps(this.root, circuit, world)
    this.carved = carveRoads(this.root, circuit, world)
    // soft baked shade where trees and rocks meet the ground (after the clean-up, so props it removed leave none)
    if (!OLD_LOOK) contactShade(this.root, world)
    this.setGroundShadows()
    // shortcuts: quicker, but guarded by swinging booms
    // (only where a track asks for them: the barrier arms read as junk on the road)
    if (def.booms === true) shortcutRisk(this.root, circuit, world, (fn) => { if (ticket === this.loadTicket) this.frames.push(fn) })
    await this.loadSky(def)
    if (ticket !== this.loadTicket) return
    this.applyLook(def)
    this.rollWeather(def, base.road)
    this.minimap = new RadarMap(this.mapCanvas, circuit.samples, circuit.branches.map((b) => b.samples), '#' + new THREE.Color(def.accent).getHexString())
    this.minimap.drawStatic()
    this.toGrid()
    await this.warm()
    if (ticket !== this.loadTicket) return
    this.loadMs = performance.now() - t0
    this.ui.loading(false)
  }

  /** Weather picked for this race, shown with the track name. */
  weatherNow: 'rain' | 'fog' | 'snow' | null = null
  /**
   * Now and then a daytime track gets weather for the race: rain (a wet,
   * shining road), fog or snowfall, so no two visits feel the same.
   */
  private rollWeather(def: TrackDef, road: { wet: { value: number } }): void {
    this.weatherNow = null
    const opts = def.weather
    // (?noweather: test runs, so shots of the same spot can be compared)
    if (!opts?.length || this.rand() > 0.35 || new URLSearchParams(location.search).has('noweather')) return
    const w = opts[Math.floor(this.rand() * opts.length)]!
    this.weatherNow = w
    const fog = this.gfx.scene.fog as THREE.FogExp2
    const kit = { root: this.root, circuit: this.circuit, onFrame: (fn: (f: FrameInfo) => void) => this.frames.push(fn) } as unknown as BuildKit
    if (w === 'rain') {
      drift(kit, 1100, 0xaab8c6, 1.5, 44, true)
      road.wet.value = Math.max(road.wet.value, 0.85)
      this.frames.push(() => { road.wet.value = Math.max(road.wet.value, 0.85) })
      fog.density *= 1.5
      atmos.params.x = fog.density
      this.lights.sun.intensity *= 0.6
    } else if (w === 'snow') {
      drift(kit, 900, 0xffffff, 0.6, 5)
      fog.density *= 1.7
      atmos.params.x = fog.density
    } else {
      fog.density *= 2.6
      atmos.params.x = fog.density
      this.lights.sun.intensity *= 0.75
    }
  }

  /** Build every shader now so the race doesn't stutter on first sight. */
  private async warm(): Promise<void> {
    await this.gfx.renderer.compileAsync(this.gfx.scene, this.gfx.camera)
  }

  private readonly skies = new Set<string>()
  /** The photographed sky for this time of day, fetched the first time it's needed. */
  private async loadSky(def: TrackDef): Promise<void> {
    const tod = def.look.tod
    if (tod === 'night' || def.look.generatedSky || this.skies.has(tod)) return
    this.skies.add(tod)
    await this.sky.loadHdris({ [tod]: `${BASE}hdri/${tod}.hdr` })
  }

  private applyLook(def: TrackDef): void {
    const l = def.look, sky = this.sky, r = this.gfx.renderer
    sky.usePhotos = !l.generatedSky
    sky.setVisible(!l.noSky)
    sky.setConditions(l.tod, !!l.rain)
    const mix = l.mix ?? 0
    const col = (a?: [number, number, number]) => new THREE.Color(...(a ?? [0.5, 0.6, 0.8]))
    sky.setMood(mix, col(l.top), col(l.horizon), l.stars ?? 0, 0)
    const fog = this.gfx.scene.fog as THREE.FogExp2
    fog.color.setRGB(...l.fog)
    fog.density = l.fogDensity
    atmos.params.x = l.fogDensity
    atmos.params.y = l.fogBase ?? 0
    atmos.params.z = l.fogFall ?? 0.006
    atmos.params.w = l.sunGlow ?? 0.7
    atmos.caustic.x = l.caustics ?? 0
    atmos.sun.x = sky.sunDir.x; atmos.sun.y = sky.sunDir.y; atmos.sun.z = sky.sunDir.z
    atmos.tint.x = sky.sunColor.r * 1.05 + 0.1; atmos.tint.y = sky.sunColor.g * 0.95 + 0.08; atmos.tint.z = sky.sunColor.b * 0.8 + 0.06
    const L = this.lights
    L.sun.color.copy(sky.sunColor)
    // By day, more of the light comes from the sun and less from the flat sky
    // fill: lit and shaded sides differ, so shapes read and shadows mean something
    const day = l.tod !== 'night' && !l.rain && !OLD_LOOK, key = day ? 1.2 : 1, fillK = day ? 0.7 : 1
    L.sun.intensity = DAY_RIG.sunIntensity * sky.sunStrength * (l.sun ?? 1) * key
    L.hemi.intensity = DAY_RIG.hemiIntensity * sky.ambientScale * (l.hemi ?? 1) * (day ? 0.6 : 1)
    r.toneMappingExposure = l.exposure ?? 1
    this.gfx.scene.environmentIntensity = sky.envIntensity * (l.env ?? 1) * fillK
    this.baseLight = [L.sun.intensity, L.hemi.intensity, this.gfx.scene.environmentIntensity]
    // (threshold above white paint in full sun: only lamps, lava, neon and the sun glow)
    this.post.setBloom(l.bloom ?? 0.3, 1.25)
    this.post.setGrade(new Float32Array(l.grade ?? COLOR_GRADE))
    this.car.setHeadlights(l.headlights ?? 0)
    for (const c of this.rivalCars) c.setHeadlights(l.headlights ?? 0)
    this.effects.smokeColor.setRGB(l.fog[0], l.fog[1], l.fog[2]).lerp(new THREE.Color(1, 1, 1), 0.5)
  }

  private baseLight: [number, number, number] = [1, 1, 1]
  private groundShadows = true
  private setGroundShadows(): void {
    this.root.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh && m.userData['ground']) m.castShadow = this.groundShadows
    })
  }
  private toGrid(): void {
    const c = this.circuit!, w = this.world!
    if (!this.player) this.player = new Racer(this.car, 'You', true, w, c)
    else {
      // a new track: same car, new world
      this.player = new Racer(this.car, 'You', true, w, c)
    }
    this.player.events = this.events
    const spot = c.gridSpot(5)
    this.player.place(spot.pos, spot.yaw, spot.i)
    this.car.mesh.visible = true
    this.gfx.camera.position.copy(spot.pos).add(new THREE.Vector3(8, 3, 8))
  }

  /** The chosen car waits on the grid, with the slow menu camera. */
  showGrid(): void {
    this.endShowcase()
    this.phase = 'idle'
    this.toGrid()
  }

  /**
   * The end of a cup: the top three cars on a podium beside the start line,
   * gold, silver and bronze, the camera circling slowly. Names are as in the
   * standings ('You' for the player).
   */
  private podium: THREE.Group | null = null
  private podiumT = 0
  showPodium(names: string[]): void {
    const c = this.circuit
    if (!c) return
    this.phase = 'idle'
    this.ui.countdown(null)
    if (this.ghost) this.ghost.mesh.visible = false
    if (this.podium) this.gfx.scene.remove(this.podium)
    const i = 20 % c.count, p = c.samples[i]!, t = c.tangents[i]!
    const g = new THREE.Group()
    g.position.copy(p)
    g.rotation.y = Math.atan2(t.x, t.z)
    // second on the left, first in the middle, third on the right
    const steps = [{ x: 0, h: 1.8, col: 0xf2c230 }, { x: 6, h: 1.2, col: 0xc8ccd4 }, { x: -6, h: 0.7, col: 0xc88a4a }]
    const gold = new THREE.MeshStandardMaterial({ color: 0x2a2e38, roughness: 0.5 })
    // only the top three in the picture
    for (const r of this.racers) r.car.mesh.visible = false
    steps.forEach((st, q) => {
      const block = new THREE.Mesh(new THREE.BoxGeometry(5.6, st.h, 6), gold)
      block.position.set(st.x, st.h / 2, 0)
      const top = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.12, 6.1), new THREE.MeshStandardMaterial({ color: st.col, metalness: 0.6, roughness: 0.3, emissive: new THREE.Color(st.col).multiplyScalar(0.25) }))
      top.position.set(st.x, st.h + 0.06, 0)
      g.add(block, top)
      const r = this.racers.find((x) => (names[q] === 'You' ? x.isPlayer : x.name === names[q]))
      if (!r) return
      const m = r.car.mesh
      g.updateMatrixWorld(true)
      const at = g.localToWorld(new THREE.Vector3(st.x, st.h + 0.12, 0))
      m.position.copy(at)
      m.rotation.set(0, g.rotation.y, 0) // facing the camera
      m.visible = true
    })
    this.gfx.scene.add(g)
    this.podium = g
    this.podiumT = 0
  }
  private podiumCam(dt: number): void {
    this.podiumT += dt
    const g = this.podium!, cam = this.gfx.camera
    const a = g.rotation.y + Math.PI + Math.sin(this.podiumT * 0.25) * 0.6
    cam.position.set(g.position.x + Math.sin(a) * 19, g.position.y + 6, g.position.z + Math.cos(a) * 19)
    cam.lookAt(g.position.x, g.position.y + 2, g.position.z)
    if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix() }
  }

  /** On the car screen: the camera circles the car close up, slowly, so you see the whole of it in your paint. */
  turntable = false
  private turnA = 0
  private turn(dt: number): void {
    this.turnA += dt * 0.35
    const cam = this.gfx.camera, p = this.car.mesh.position, a = this.car.heading + 2.2 + this.turnA
    cam.position.set(p.x + Math.sin(a) * 7.2, p.y + 2.1, p.z + Math.cos(a) * 7.2)
    // aim a little to the car's left on screen, so it sits clear of the car panel
    const side = this._v.set(Math.cos(a), 0, -Math.sin(a))
    cam.lookAt(p.x - side.x * 1.6, p.y + 0.6, p.z - side.z * 1.6)
    if (cam.fov !== 45) { cam.fov = 45; cam.updateProjectionMatrix() }
  }

  /**
   * Behind the menu: a real race, silent and without the HUD. The player's car
   * is driven by the same driver as the rivals, items are picked up and used,
   * and the camera cuts between chase, trackside and flyover shots.
   */
  startPreview(): void {
    // a preview that finishes loading after Race was pressed must not take
    // the car away from the grid
    if (this.starting || this.showcase || this.phase === 'intro' || this.phase === 'countdown' || this.phase === 'racing' || this.phase === 'finished') return
    void this.runShowcase()
  }

  private showcase = false
  private showcaseTicket = 0
  private saved: { ui: KartUI; audio: GameAudio; music: Music; noIntro: boolean; solo: boolean } | null = null
  private scT = 0
  private scK = 0
  private itemHeld = 0
  private lastDt = 1 / 60

  private async runShowcase(): Promise<void> {
    const ticket = ++this.showcaseTicket
    this.showcase = true
    const self = this as unknown as { ui: KartUI; audio: GameAudio; music: Music }
    // nothing on screen and nothing heard from it: every call to the HUD, the
    // sound and the music does nothing while it runs
    const none = new Proxy({}, { get: () => () => undefined })
    this.saved = { ui: this.ui, audio: this.audio, music: this.music, noIntro: this.noIntro, solo: this.solo }
    self.ui = none as KartUI
    const audio = new Proxy(this.audio, { get: (t, k) => (k === 'unlock' ? t.unlock.bind(t) : () => undefined) })
    self.audio = audio
    self.music = none as Music
    this.noIntro = true
    this.solo = false
    await this.startRace(99, 'medium', true)
    if (ticket !== this.showcaseTicket || !this.showcase || !this.player || !this.rivals.length) return
    // straight off the line, no countdown
    this.phase = 'racing'
    this.car.launch = 3
    for (const r of this.rivals) r.racer.car.launch = 3
    const RivalCls = this.rivals[0]!.constructor as new (...a: unknown[]) => Rival
    const ap = new RivalCls(this.player, { name: 'You', pace: 1, mistakes: 0, bold: 0.5, color: 0, car: 'rotor' }, 'hard', Math.random)
    ap.level = 1
    this.itemHeld = 0
    this.driver = () => {
      ap.drive(this.lastDt, 0)
      // use what it picks up a moment later, like a player would
      const held = this.items?.held_(this.player!)
      this.itemHeld = held?.kind ? this.itemHeld + this.lastDt : 0
      const use = this.itemHeld > 1.4 && Math.floor(this.itemHeld * 4) % 2 === 0
      return { ...ap.input, item: use }
    }
    this.scT = 0
    this.scK = 0
  }

  /** Back to the menu's own state: the HUD, the sound and the music answer again. */
  private endShowcase(): void {
    if (!this.showcase) return
    this.showcase = false
    this.showcaseTicket++
    const self = this as unknown as { ui: KartUI; audio: GameAudio; music: Music }
    if (this.saved) {
      self.ui = this.saved.ui
      self.audio = this.saved.audio
      self.music = this.saved.music
      this.noIntro = this.saved.noIntro
      this.solo = this.saved.solo
      this.saved = null
    }
    this.driver = null
    this.exitRace()
  }

  /** The showcase camera: a chase most of the time, cut with trackside and flyover shots. */
  private showcaseCam(dt: number): void {
    this.scT += dt
    const len = this.scK % 4 === 0 ? 7 : 4.5
    if (this.scT > len) { this.scT = 0; this.scK++ }
    const kind = this.scK % 4
    if (kind === 0) return // the race's own chase camera
    const cam = this.gfx.camera, car = this.car, p = car.mesh.position
    const fx = -Math.sin(car.heading), fz = -Math.cos(car.heading), rx = -fz, rz = fx
    const u = this.scT / len
    if (kind === 1) {
      // low, just ahead and to the side, the car coming past
      cam.position.set(p.x + fx * (14 - u * 10) + rx * 4.5, p.y + 1.1, p.z + fz * (14 - u * 10) + rz * 4.5)
      cam.lookAt(p.x, p.y + 0.9, p.z)
    } else if (kind === 2) {
      // tracking alongside
      cam.position.set(p.x - fx * 3 + rx * 9, p.y + 2.2, p.z - fz * 3 + rz * 9)
      cam.lookAt(p.x + fx * 6, p.y + 0.8, p.z + fz * 6)
    } else {
      // high behind, sweeping over: the track ahead and the pack
      cam.position.set(p.x - fx * (16 - u * 6) - rx * 5, p.y + 9 - u * 3, p.z - fz * (16 - u * 6) - rz * 5)
      cam.lookAt(p.x + fx * 7, p.y, p.z + fz * 7)
    }
    if (cam.fov !== 58) { cam.fov = 58; cam.updateProjectionMatrix() }
  }

  // ── Race ──
  private readonly events: RacerEvents = {
    crash: (r, strength, at) => {
      if (!r.isPlayer) return
      this.shake.addTrauma(0.2 + strength * 0.45)
      this.car.bump(0.4 + strength)
      this.audio.playCollision()
      this.effects.sparks(this._v.copy(at).setY(at.y + 0.6), this.car.getForwardDir(this._fwd).multiplyScalar(-10), 26)
      if (strength > 0.72) this.effects.crash(this.car, 1)
    },
    landed: (r, hard) => {
      r.car.nitro = Math.min(1, r.car.nitro + 0.12 + hard * 0.1)
      if (!r.isPlayer) return
      this.shake.addTrauma(0.15 + hard * 0.3)
      this.car.bump(0.3 + hard)
      this.effects.landing(this.car, hard, this.dust())
      if (hard > 0.15) this.audio.playCollision()
    },
    trick: (r, clean) => {
      if (!r.isPlayer) return
      if (clean) {
        this.audio.playBoost()
        this.chase.kick(8)
        this.ui.toast('TRICK BOOST')
      } else this.ui.toast('SLOPPY LANDING')
    },
    hit: (r, blocked) => {
      if (!r.isPlayer) return
      if (blocked) { this.audio.sfx('ring', 0.7); this.ui.toast('SHIELD HELD'); return }
      this.audio.sfx('boom', 0.6)
      this.shake.addTrauma(0.55)
      this.flashColor.setRGB(1, 0.45, 0.25)
      this.flash = 0.5
      this.ui.toast('HIT!')
    },
    rescued: (r) => {
      if (r.isPlayer) {
        this.ui.toast('RECOVERY DRONE')
        this.audio.sfx('splash', 0.5)
      }
      this.drone(r).visible = true
    },
    smashed: (r) => {
      if (r.isPlayer) { this.audio.sfx('rockImpact', 0.5); this.shake.addTrauma(0.1) }
    },
    boosted: (r) => {
      if (!r.isPlayer) return
      this.audio.playBoost()
      this.chase.kick(10)
      this.shake.addTrauma(0.14)
      this.flashColor.setRGB(0.5, 0.9, 1)
      this.flash = 0.34
    },
  }

  private readonly itemEvent = (ev: string, r: Racer, kind: ItemKind | null, at?: THREE.Vector3): void => {
    const near = at ? at.distanceTo(this.car.position) < 120 : r.isPlayer
    if (ev === 'pickup' && r.isPlayer) this.audio.sfx('shatter', 0.35, 0.4)
    if (ev === 'got' && r.isPlayer) this.audio.playCheckpoint()
    if (ev === 'use' && r.isPlayer) {
      if (kind === 'turbo' || kind === 'triple' || kind === 'comet') { this.audio.playBoost(); this.chase.kick(14); this.shake.addTrauma(0.2) }
      else if (kind === 'shield') this.audio.sfx('ring', 0.6)
      else this.audio.sfx('rocketLaunch', 0.35)
    }
    if (ev === 'boom' && near && at) {
      if (!r.isPlayer) this.audio.sfx('boom', 0.35)
      this.effects.sparks(at, this._v.set(0, 6, 0), 30)
    }
  }

  /** Wings that fold out of the roof over a glide drop. */
  private wings(r: Racer): THREE.Group {
    let g = this.wingsOf.get(r)
    if (g) return g
    g = new THREE.Group()
    const shape = new THREE.Shape()
    shape.moveTo(0, 1.6); shape.lineTo(4.6, -1.2); shape.lineTo(3.8, -1.6); shape.lineTo(0, -0.9); shape.lineTo(-3.8, -1.6); shape.lineTo(-4.6, -1.2); shape.closePath()
    // a striped fabric sail, tipped up at the front so it reads from behind
    const geo = new THREE.ShapeGeometry(shape)
    const pos = geo.getAttribute('position'), uv = geo.getAttribute('uv')
    for (let q = 0; q < pos.count; q++) uv.setXY(q, pos.getX(q) / 9.2 + 0.5, pos.getY(q) / 3.2 + 0.5)
    const tint = r.isPlayer ? '#' + this.accent.getHexString() : ['#e8463c', '#f2b21c', '#3a8ae8', '#18b67a', '#c23ae0'][this.racers.indexOf(r) % 5]!
    const tex = canvasTexture(256, 128, (c, W, H) => {
      c.fillStyle = '#f4f1ea'; c.fillRect(0, 0, W, H)
      c.fillStyle = tint
      for (let x = -H; x < W + H; x += 64) { c.beginPath(); c.moveTo(x, H); c.lineTo(x + 32, H); c.lineTo(x + 32 + H * 0.6, 0); c.lineTo(x + H * 0.6, 0); c.fill() }
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, H - 8, W, 8)
    })
    const sail = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, side: THREE.DoubleSide, emissive: new THREE.Color(0x222222), emissiveMap: tex }))
    sail.rotation.x = -Math.PI / 2 + 0.32
    g.add(sail)
    const frame = new THREE.MeshStandardMaterial({ color: 0x22262c, metalness: 0.7, roughness: 0.35 })
    for (const s of [-1, 1]) {
      const spar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 5.6, 6), frame)
      spar.position.set(s * 2.3, 0.02, 0.15)
      spar.rotation.set(Math.PI / 2, 0, s * -1.1)
      g.add(spar)
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 6), frame)
      strut.position.set(s * 0.5, -0.65, 0)
      strut.rotation.z = s * 0.35
      g.add(strut)
    }
    const tipMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.2, 1.6), toneMapped: false })
    for (const s of [-1, 1]) {
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), tipMat)
      tip.position.set(s * 4.5, 0, 1.25)
      g.add(tip)
    }
    g.position.y = 2.1
    g.scale.setScalar(0.001)
    g.visible = false
    r.car.mesh.add(g)
    this.wingsOf.set(r, g)
    return g
  }

  /** Take every glider off its car (the player's car outlives a race, so it would keep its wings). */
  private dropWings(): void {
    for (const g of this.wingsOf.values()) g.parent?.remove(g)
    this.wingsOf.clear()
  }

  private updateWings(dt: number): void {
    for (const r of this.racers) {
      if (!r.gliding && !this.wingsOf.has(r)) continue
      const g = this.wings(r)
      const want = r.gliding ? 1 : 0
      const s = THREE.MathUtils.lerp(g.scale.x, want, Math.min(1, dt * (want ? 6 : 10)))
      g.scale.setScalar(Math.max(0.001, s))
      g.visible = s > 0.02
    }
  }

  private dust(): THREE.Color {
    const s = this.player?.surface
    return this._dust.set(s === 'snow' ? 0xeef4fb : s === 'sand' ? 0xd8ab6e : s === 'mud' ? 0x5a4630 : 0x8c8378)
  }
  private readonly _dust = new THREE.Color()

  private drone(r: Racer): THREE.Group {
    let d = this.drones.get(r)
    if (d) return d
    d = new THREE.Group()
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.35, 1.8), new THREE.MeshStandardMaterial({ color: 0x20242e, metalness: 0.5, roughness: 0.4 }))
    d.add(body)
    const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 2, 0.4), toneMapped: false })
    for (const [x, z] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]] as const) {
      const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.05, 12), lamp)
      rotor.position.set(x, 0.2, z)
      d.add(rotor)
    }
    d.visible = false
    this.gfx.scene.add(d)
    this.drones.set(r, d)
    return d
  }

  private spawnTicket = 0
  private async spawnRivals(difficulty: Difficulty): Promise<boolean> {
    // two starts overlapping (a double press, a restart mid-load) used to leave
    // both sets of rivals on the grid: 8+ cars, pairs splitting from one spot
    const ticket = ++this.spawnTicket
    const c = this.circuit!, w = this.world!
    for (const car of this.rivalCars) this.gfx.scene.remove(car.mesh)
    this.rivalCars.length = 0
    this.rivals = []
    this.racers.length = 0
    this.racers.push(this.player!)
    let k = 0
    for (const d of this.solo ? [] : lineupDrivers(this.lineup)) {
      const info = CARS.find((x) => x.id === d.car)!
      const model = await this.model(info)
      if (ticket !== this.spawnTicket) return false
      const car = new Car(undefined, true)
      car.earnNitro = true
      car.canReverse = true
      car.setStats(info.stats)
      if (model) car.applyModel(model, 4.5, 0, !!info.hq)
      car.setPaint(d.color)
      if (d.trim) car.setTrim(d.trim.color, d.trim.pattern, d.trim.matte)
      car.setHeadlights(this.def?.look.headlights ?? 0)
      car.bake()
      car.mesh.traverse((o) => { o.castShadow = false })
      this.gfx.scene.add(car.mesh)
      this.rivalCars.push(car)
      const r = new Racer(car, d.name, false, w, c)
      r.events = this.events
      const spot = c.gridSpot(k)
      r.place(spot.pos, spot.yaw, spot.i)
      this.racers.push(r)
      const rv = new Rival(r, d, difficulty, this.rand)
      rv.player = this.player
      rv.onTrack(this.def?.id ?? '', this.def?.rivalPace ?? 1)
      this.rivals.push(rv)
      k++
    }
    return true
  }

  /** Grid up and count down. Rivals are optional for tests. */
  async startRace(laps: number, difficulty: Difficulty, forShowcase = false): Promise<void> {
    if (!forShowcase) this.endShowcase()
    this.tape = []
    this.taped = []
    this.tapedSet.clear()
    this.tapedIM = []
    this.seen = new WeakMap()
    this.seenIM = new WeakMap()
    this.scanN = 0
    this.laps = laps
    if (this.items) this.items.lastLap = laps
    this.dropWings()
    this.starting = true
    this.phase = 'idle'
    this.toGrid()
    let mine = false
    try { mine = await this.spawnRivals(difficulty) } finally { this.starting = false }
    if (!mine) return // a newer start took over
    // the racer list must hold the player that is actually driving
    if (this.racers[0] !== this.player) {
      const at = this.racers.findIndex((r) => r.isPlayer)
      if (at >= 0) this.racers.splice(at, 1)
      this.racers.unshift(this.player!)
      for (const rv of this.rivals) rv.player = this.player
    }
    // anything that moved the car while the rivals loaded: back on the grid
    const spot = this.circuit!.gridSpot(this.solo ? 0 : 5)
    this.player!.place(spot.pos, spot.yaw, spot.i)
    this.car.nitro = 0.25
    for (const r of this.racers) r.car.nitro = 0.25
    this.raceMs = 0
    this.finishT = 0
    this.ended = false
    this.wrongT = 0
    this.leaderLap = 1
    this.timeUp = -1
    this.newsLap = 1
    this.newsT = 0
    this.autoPlayer = null
    this.bestLap = Infinity
    this.buildStartWall()
    if (this.ghost) this.gfx.scene.remove(this.ghost.mesh)
    this.ghost = new LapGhost(this.def!.id)
    this.ghost.setLook(this.car.mesh)
    this.gfx.scene.add(this.ghost.mesh)
    this.items?.clear()
    if (this.items) this.items.group.visible = !this.solo
    this.itemShown = ''
    this.ui.setItem(null, false, 0)
    this.effects.clear()
    this.chase.snap(this.gfx.camera, this.car)
    this.audio.unlock()
    this.audio.startEngine()
    this.music.start(this.def!.id)
    this.ui.raceStarted()
    // the place shown is this race's grid slot, not where the last race ended
    this.place = this.order().indexOf(this.player!) + 1
    this.ui.setPlace(this.place, this.racers.length)
    this.ui.setLap(1, laps)
    this.ui.setNitro(this.car.nitro, false)
    // a fresh race shows a fresh HUD straight away: nothing carried over from the last one
    this.ui.setTime('00:00:000')
    this.ui.setMph(0)
    this.rushFx = 0
    this.post.setSpeed(0)
    if (this.minimap && this.player) this.minimap.update(this.car.position, this.car.heading, 0, [], this.rivalCars.map((c) => c.position))
    this.phase = this.noIntro ? 'countdown' : 'intro'
    this.introT = 0
    if (!this.noIntro) this.ui.toast(this.def!.name.toUpperCase() + (this.weatherNow ? `  ·  ${({ rain: 'RAIN', fog: 'FOG', snow: 'SNOWFALL' })[this.weatherNow]}` : ''))
    this.countdownT = 0
    this.countdownStep = 0
    this.revAt = -1
  }

  private buildStartWall(): void {
    const c = this.circuit!
    if (this.startWall) this.root.remove(this.startWall)
    const i = (c.count - START_WALL) % c.count, p = c.samples[i]!, t = c.tangents[i]!
    const stripes = new THREE.MeshStandardMaterial({ color: 0xf2b21c, roughness: 0.6, emissive: 0x3a2a00 })
    this.startWall = new THREE.Mesh(new THREE.BoxGeometry(c.widths[i]! + 2, 1.2, 0.6), stripes)
    this.startWall.position.set(p.x, p.y + 0.6, p.z)
    this.startWall.rotation.y = Math.atan2(t.x, t.z) + Math.PI / 2 - Math.PI / 2
    // the wall itself is invisible: it stops you by how far back you've gone, not by being seen
    this.startWall.visible = false
    this.root.add(this.startWall)
  }

  exitRace(): void {
    // a start still loading its rivals is dropped: it would race with a player that is no longer on the grid ("0th", no item shown)
    this.spawnTicket++
    this.starting = false
    if (this.showcase) { this.endShowcase(); return }
    this.dropWings()
    if (this.phase === 'replay') this.ui.replay?.(false)
    if (this.ghost) { this.gfx.scene.remove(this.ghost.mesh); this.ghost = null }
    if (this.podium) { this.gfx.scene.remove(this.podium); this.podium = null }
    this.phase = 'idle'
    this.tape = []
    this.leaderLap = 1
    this.newsLap = 1
    this.newsT = 0
    this.audio.stopEngine()
    this.music.stop()
    this.audio.setLoop('crowd', 0)
    for (const c of this.rivalCars) this.gfx.scene.remove(c.mesh)
    this.rivalCars.length = 0
    this.racers.length = 0
    this.rivals = []
    if (this.startWall) { this.root.remove(this.startWall); this.startWall = null }
    if (this.circuit) this.toGrid()
  }

  private update = (dt: number, time: number): void => {
    windClock.value = time
    this.lastDt = dt || 1 / 60
    atmos.caustic.y = time
    const f: FrameInfo = { time, dt, lap: this.leaderLap, totalLaps: this.laps, camera: this.gfx.camera, player: this.car.position, racers: this.racers.map((r) => ({ s: r.s, path: r.path, drifts: r.driftCount, isPlayer: r.isPlayer, racer: r })) }
    for (const fn of this.frames) fn(f)
    switch (this.phase) {
      case 'idle':
        if (this.podium) this.podiumCam(dt)
        else if (this.circuit && this.turntable) this.turn(dt)
        else if (this.circuit) this.cine.update(this.gfx.camera, dt, this.car.mesh.position, this.car.heading)
        this.post.setSpeed(0)
        break
      case 'preview': this.updatePreview(dt); break
      case 'intro': this.updateIntro(dt); break
      case 'countdown': this.updateCountdown(dt); break
      case 'racing': this.updateRacing(dt); if (this.showcase) this.showcaseCam(dt); break
      case 'finished': this.updateFinished(dt); break
      case 'replay': this.updateReplay(dt); break
    }
    // the replay ends a little after the results come up, not whenever you leave them
    if (this.phase === 'racing' || (this.phase === 'finished' && !this.ended)) this.record(dt)
    // never let a broken number reach the camera: one NaN there and every pixel is lost
    const cp = this.gfx.camera.position, cq = this.gfx.camera.quaternion
    if (!Number.isFinite(cp.x + cp.y + cp.z + cq.x + cq.y + cq.z + cq.w)) {
      if (Number.isFinite(this.car.position.x + this.car.position.y + this.car.position.z)) this.chase.snap(this.gfx.camera, this.car)
      else { this.gfx.camera.position.set(0, 50, 0); this.gfx.camera.quaternion.identity() }
    }
    const inRace = this.phase === 'racing' || this.phase === 'countdown' || this.phase === 'finished'
    if (this.phase !== 'racing' && this.phase !== 'finished') this.items?.idle(time)
    this.spinRivals(dt)
    // the wind streaks round the car come with nitro, not with plain speed
    this.fx.update(dt, time, this.car.mesh, this.car.heading, inRace ? Math.min(1.1, this.rushFx * 0.8) : 0, this.accent, inRace && !this.player?.air, this.gfx.camera, this.sky.sunDir, 0)
    if (this.def) this.audio.setWorld(this.def.ambience, 0, 0, false, dt)
    this.updateShadows()
    this.flash = Math.max(0, this.flash - dt * 2.4)
    this.post.setFlash(this.flashColor.r, this.flashColor.g, this.flashColor.b, this.flash * this.flash * 0.5)
    this.post.setTime(time)
    this.updateShafts()
    this.sky.update(time)
    this.sky.follow(this.gfx.camera.position)
    this.shake.update(this.gfx.camera, dt)
    const cam = this.gfx.camera
    cam.getWorldDirection(this._fwd)
    this._fwd.y = 0
    this._fwd.normalize()
    this._v.copy(cam.position).addScaledVector(this._fwd, 35)
    this._v.y = this.car.position.y
    followShadow(this.lights, this._v, this.sky.sunDir)
  }

  private render = (dt: number): void => { this.fitResolution(dt); this.post.render(dt) }

  /** Where the sun falls on screen, for the light shafts. */
  private updateShafts(): void {
    const k = this.def?.look.shafts ?? 0, cam = this.gfx.camera
    if (k <= 0) { this.post.setSun(0.5, 0.5, 0); return }
    this._v.copy(cam.position).addScaledVector(this.sky.sunDir, 1000).project(cam)
    cam.getWorldDirection(this._fwd)
    const facing = this._fwd.dot(this.sky.sunDir)
    const edge = Math.max(Math.abs(this._v.x), Math.abs(this._v.y))
    const s = facing > 0.05 ? k * THREE.MathUtils.smoothstep(1.7 - edge, 0, 0.7) : 0
    this.post.setSun(this._v.x * 0.5 + 0.5, this._v.y * 0.5 + 0.5, s)
  }

  /** The fly-in: a low pass over the track, then down to the grid. */
  private updateIntro(dt: number): void {
    const c = this.circuit!, cam = this.gfx.camera, n = c.count
    this.introT += dt
    const T = 13, u = this.introT / T
    const keys = this.keys()
    if (u >= 1 || (this.introT > 0.6 && (keys.accelerate || keys.brake))) {
      this.phase = 'countdown'
      this.chase.snap(cam, this.car)
      return
    }
    const own = this.def?.intro
    if (own?.length) {
      const N = own.length + 1, q = Math.min(N - 1, Math.floor(u * N)), w = u * N - q
      if (q < own.length) {
        const s = own[q]!, e = w * w * (3 - 2 * w), m = (a: number[], b: number[], j: number) => a[j]! + (b[j]! - a[j]!) * e
        cam.up.set(0, 1, 0)
        cam.position.set(m(s.a, s.b, 0), m(s.a, s.b, 1), m(s.a, s.b, 2))
        cam.lookAt(m(s.la, s.lb, 0), m(s.la, s.lb, 1), m(s.la, s.lb, 2))
        if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix() }
        this.post.setSpeed(0)
        return
      }
    }
    const shot = own?.length ? 2 : Math.min(2, Math.floor(u * 3)), v = own?.length ? u * (own.length + 1) - own.length : u * 3 - shot
    const i = Math.floor(n * (0.12 + shot * 0.27 + v * 0.05)) % n
    const p = c.samples[i]!.clone(), r = c.rights[i]!, t = c.tangents[i]!
    // (the camera glides between road points: stepping from one to the next jerks at this slow pace)
    { const fi = n * (0.12 + shot * 0.27 + v * 0.05); p.lerp(c.samples[(i + 1) % n]!, fi - Math.floor(fi)) }
    if (shot === 0) {
      cam.position.set(p.x + r.x * (30 - v * 12), p.y + 34 - v * 16, p.z + r.z * (30 - v * 12))
      cam.lookAt(p.x + t.x * 90, p.y + 2, p.z + t.z * 90)
    } else if (shot === 1) {
      cam.position.set(p.x - t.x * 12 + r.x * 6, p.y + 4 + v * 3, p.z - t.z * 12 + r.z * 6)
      cam.lookAt(p.x + t.x * 70, p.y + 6, p.z + t.z * 70)
    } else {
      const g = this.car.position, a = this.car.heading + 0.9 + v * 1.5, d = 16 - v * 7
      cam.position.set(g.x + Math.sin(a) * d, g.y + 3.5 - v * 2, g.z + Math.cos(a) * d)
      cam.lookAt(g.x, g.y + 1, g.z)
    }
    if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix() }
    this.post.setSpeed(0)
  }

  private spinRivals(dt: number): void {
    for (const c of this.rivalCars) c.spinWheels(c.getSpeed() * dt)
  }

  private updatePreview(dt: number): void {
    const c = this.circuit
    if (!c) return
    this.previewT += dt
    this.previewPos = (this.previewPos + 42 * dt / 2) % c.count
    const k = Math.floor(this.previewPos), fr = this.previewPos - k
    const i = k % c.count, t = c.tangents[i]!, car = this.car
    this._v.lerpVectors(c.samples[i]!, c.samples[(i + 1) % c.count]!, fr)
    car.setPose(this._v, Math.atan2(-t.x, -t.z))
    car.setSlopePitch(Math.asin(THREE.MathUtils.clamp(t.y, -1, 1)), 0.2)
    car.spinWheels(42 * dt)
    const cam = this.gfx.camera, p = this._v
    const fx = -Math.sin(car.heading), fz = -Math.cos(car.heading), rx = -fz, rz = fx
    const shot = Math.floor(this.previewT / 6) % 3, s = Math.sin(this.previewT * 0.35)
    if (shot === 0) {
      cam.position.set(p.x - fx * 10 + rx * s * 4, p.y + 3, p.z - fz * 10 + rz * s * 4)
      cam.lookAt(p.x + fx * 12, p.y + 1.6, p.z + fz * 12)
    } else if (shot === 1) {
      cam.position.set(p.x + fx * 13 + rx * 6, p.y + 1.8, p.z + fz * 13 + rz * 6)
      cam.lookAt(p.x, p.y + 1, p.z)
    } else {
      cam.position.set(p.x - fx * 5 + rx * 12, p.y + 7, p.z - fz * 5 + rz * 12)
      cam.lookAt(p.x + fx * 8, p.y + 1, p.z + fz * 8)
    }
    if (cam.fov !== 56) { cam.fov = 56; cam.updateProjectionMatrix() }
    this.post.setSpeed(0.2)
  }

  private keys(): InputState { return this.driver ? this.driver() : this.input.get() }

  private updateCountdown(dt: number): void {
    this.countdownT += dt
    const labels = ['3', '2', '1', 'GO']
    const step = 0.9
    const due = Math.floor(this.countdownT / step)
    if (due >= this.countdownStep && this.countdownStep < labels.length) {
      const l = labels[this.countdownStep]!
      this.ui.countdown(l)
      if (l === 'GO') this.audio.playGoBeep()
      else this.audio.playCountdownBeep()
      this.countdownStep++
    }
    const accel = this.keys().accelerate
    if (!accel) this.revAt = -1
    else if (this.revAt < 0) this.revAt = this.countdownT
    this.audio.updateEngine(accel ? 0.55 : 0.05)
    this.chase.update(this.gfx.camera, this.car, dt)
    for (const r of this.racers) r.car.mesh.position.y = r.car.position.y
    this.post.setSpeed(0)
    if (this.countdownT >= step * 3) {
      this.phase = 'racing'
      const perfect = this.revAt >= step * 3 - 0.7
      this.car.launch = perfect ? 6 : 3
      for (const r of this.rivals) r.racer.car.launch = 3
      if (perfect) {
        this.car.setSpeed(26)
        this.chase.kick(12)
        this.shake.addTrauma(0.25)
        this.audio.playBoost()
        this.ui.toast('PERFECT LAUNCH', true)
      }
      for (const r of this.racers) r.lapStart = 0
      setTimeout(() => this.ui.countdown(null), 700)
    }
  }

  private updateRacing(dt: number): void {
    const pl = this.player!, car = this.car
    this.raceMs += dt * 1000
    const keys = this.keys()
    pl.step(dt, keys, true)
    if (pl.air) car.nitro = Math.min(1, car.nitro + dt * 0.1)
    this.stepRivals(dt)
    this.pairs()
    const press = !!keys.item && !this.itemWas
    this.itemWas = !!keys.item
    if (!this.solo) this.stepItems(dt, press, !!keys.brake)
    this.holdStartWall()
    this.laps_()
    if (this.phase === 'racing') this.clockOut(dt)
    if (this.ghost && this.phase === 'racing') {
      const t = (this.raceMs - this.player!.lapStart) / 1000
      this.ghost.record(t, this.car.mesh)
      this.ghost.show(t, this.ghostOn)
    }
    if (this.phase !== 'racing') return
    this.wrongWay(dt)
    // what changes on the track this lap: a banner, a moment after the lap time
    const news = this.def?.news
    if (news && this.leaderLap > this.newsLap) {
      this.newsLap = this.leaderLap
      const last = this.laps > 1 && this.leaderLap >= this.laps
      if (last || this.leaderLap === 2) { this.newsText = last ? news[1] : news[0]; this.newsT = 2.6 }
    }
    if (this.newsT > 0) { this.newsT -= dt; if (this.newsT <= 0) this.ui.toast(this.newsText, true) }
    this.shared(dt)
    this.ui.setTime(fmt(this.raceMs))
    this.ui.setMph(Math.round(Math.abs(car.getSpeedMph())))
    // (lit while a drift is filling it too, so you can see drifting pays)
    this.ui.setNitro(car.nitro, car.boosting || car.drifting)
    const offroad = !pl.onRoad && !pl.air ? 1 : 0
    this.audio.updateDriving({ speed: car.getNormalizedSpeed(), throttle: car.throttle, slip: car.getSlip(), offroad })
    // what the wheels throw up: from the deck under them, patches of mud or water, or the sea
    {
      const deck = pl.onRoad ? pl.path.deck[pl.pi] ?? 0 : -1
      const patch = this.world?.patchAt(car.position.x, car.position.z)
      const shoal = !!this.def?.wade?.(car.position.x, car.position.z) && !pl.onRoad
      const sea = !shoal && this.def?.sea !== undefined && car.position.y < this.def.sea + 0.9
      const ground = this.def?.surfaceAt?.(car.position.x, car.position.z)
      this.effects.surface = deck === 6 || shoal ? 'road' : sea || patch === 'mud' && this.def?.id !== 'jungle' ? 'water'
        : deck === 4 ? 'steel'
        : (this.def?.biome === 'arid' && deck >= 0) ? 'road' // (pale sand thrown up on the road hid the whole car)
        : deck === 1 || patch === 'mud' || (deck < 0 && (ground === 'sand' || ground === 'mud')) ? 'dirt'
        : deck === 3 || patch === 'snow' || ground === 'snow' && deck < 0 ? 'snow' : 'road'
      this.effects.dustTint.copy(this.dust())
    }
    this.effects.update(car, dt, offroad, car.position.y)
    const boost = car.boosting
    if (boost && !this.wasBoost) { this.audio.playBoost(); this.shake.addTrauma(0.15) }
    this.wasBoost = boost
    this.drifted(dt)
    // (the chase camera carries on from where IT was, not from a look-round)
    if (this.looked) { this.gfx.camera.position.copy(this._chasePos); this.looked = false }
    this.chase.update(this.gfx.camera, car, dt)
    this.rampCamera(dt)
    this.unblockCamera(car.position)
    this.lookAround(dt)
    // a rival right up against the camera (they roll round the tube walls past
    // it) hides until it moves off, instead of filling the screen with its body
    const cp = this.gfx.camera.position
    for (const r of this.racers) if (!r.isPlayer) r.car.mesh.visible = r.car.mesh.position.distanceTo(cp) > 3.6
    this.music.setIntensity(Math.min(1, car.getNormalizedSpeed() + (this.laps > 1 && pl.lap + 1 >= this.laps ? 0.3 : 0)))
    // speed lines and the rush blur only while using nitro, fading in and out
    // nitro only: not boost strips, drift boosts or turbo items
    const rush = boost ? Math.min(1, car.getNormalizedSpeed()) + 0.45 : 0
    this.rushFx += (rush - this.rushFx) * Math.min(1, dt * (rush > this.rushFx ? 6 : 2.5))
    this.post.setSpeed(this.rushFx)
    this.updateMap()
  }

  /** The round map: kept live through the finish too, until the results come up. */
  private updateMap(): void {
    const car = this.car
    if (this.minimap && this.player) {
      // the next ~350 m of your own road, lit on the map
      const p = this.player.path, n = p.count, ahead: THREE.Vector3[] = []
      const main = this.circuit!
      for (let j = 0; j < 180; j++) {
        const i = this.player.pi + j
        if (p.closed || i < n) { ahead.push(p.samples[i % n]!); continue }
        // off the end of a fork: on along the main road from where it rejoins
        const m = ((p.join?.to ?? 0) + i - n) % main.count
        ahead.push(main.samples[m]!)
      }
      // a shortcut that is shut isn't on the map until it opens
      this.minimap.closed = this.circuit!.branches.map((b) => !!b.join && b.join.odds <= 0)
      this.minimap.update(car.position, car.heading, car.getSpeed(), ahead, this.rivalCars.map((c) => c.position))
    }
  }
  private wasBoost = false
  private rushFx = 0

  /**
   * Hold Z, X or C to look left, right or behind: the camera swings round to
   * look out that way from just above the car, and back when you let go.
   */
  /**
   * Look left, right or behind. The camera swings round the car on the chase
   * camera's own (already smoothed) offset, so it never jitters with drifting:
   * behind is an instant cut, like the look-back in kart racers; the sides
   * swing round quickly and ease out.
   */
  private lookAround(dt: number): void {
    const i = this.input, left = i.isDown('KeyZ'), right = i.isDown('KeyX'), back = i.isDown('KeyC')
    const on = (left || right || back) && !this.driver
    // left: the camera goes round to the car's right and looks across it
    const want = !on ? 0 : back ? Math.PI : left ? Math.PI / 2 : -Math.PI / 2
    if (back || this.lookBack) this.lookA = want
    else this.lookA += (want - this.lookA) * Math.min(1, dt * 16)
    this.lookBack = back && on
    if (Math.abs(this.lookA) < 0.003) { this.lookA = 0; return }
    const p = this.car.position, cam = this.gfx.camera
    this._chasePos.copy(cam.position)
    this.looked = true
    const v = this._camTo.subVectors(cam.position, p)
    const h = v.y
    v.y = 0
    const dist = Math.max(5, v.length())
    v.applyAxisAngle(this._yAxis, this.lookA).setLength(dist)
    cam.position.set(p.x + v.x, p.y + Math.max(h, 1.8), p.z + v.z)
    cam.up.set(0, 1, 0)
    cam.lookAt(p.x - v.x * 0.6, p.y + 1.1, p.z - v.z * 0.6)
  }
  private lookA = 0
  private looked = false
  private readonly _chasePos = new THREE.Vector3()
  private lookBack = false
  private readonly _yAxis = new THREE.Vector3(0, 1, 0)

  private rampK = 0
  /**
   * Up a steep ramp in a tunnel the level chase camera ended up over the roof:
   * there it lies down along the slope instead, right behind the car.
   */
  private rampCamera(dt: number): void {
    const pl = this.player!, t = pl.path.tangents[pl.pi]!, cam = this.gfx.camera
    const want = pl.path.tunnel[pl.pi] && !pl.air && !pl.tubeC ? THREE.MathUtils.smoothstep(t.y, 0.12, 0.35) : 0
    this.rampK += (want - this.rampK) * Math.min(1, dt * 5)
    if (this.rampK < 0.01) return
    const h = Math.hypot(t.x, t.z) || 1, p = this.car.position
    // the slope's own "up", leaning back from the climb
    const ux = -t.x / h * t.y, uy = h, uz = -t.z / h * t.y
    this._camTo.set(p.x - t.x * 8 + ux * 3, p.y - t.y * 8 + uy * 3, p.z - t.z * 8 + uz * 3)
    cam.position.lerp(this._camTo, this.rampK)
    const q = cam.quaternion.clone()
    cam.up.set(0, 1, 0)
    cam.lookAt(p.x + t.x * 8 + ux * 2, p.y + t.y * 8 + uy * 2, p.z + t.z * 8 + uz * 2)
    cam.quaternion.slerpQuaternions(q, cam.quaternion.clone(), this.rampK)
  }

  private readonly _camTo = new THREE.Vector3()
  private readonly _camAt = new THREE.Vector3()
  /**
   * Keep rock out from between the camera and the car: walking from the car
   * back to the camera, the first point inside the ground (and not inside a
   * tunnel's bore) is where the camera stops. Coming up out of a shaft or
   * round a cutting the camera used to stay behind in the rock, showing the
   * outside of the mountain and no car.
   */
  private unblockCamera(at: THREE.Vector3): void {
    const w = this.world, c = this.circuit
    if (!w || !c) return
    const cam = this.gfx.camera.position
    const bore = (x: number, y: number, z: number): boolean => {
      for (const road of c.all) for (const j of road.near(x, z) ?? []) {
        if (!road.tunnel[j]) continue
        const s = road.samples[j]!, R = road.widths[j]! / 2 + 2
        if (Math.hypot(s.x - x, s.z - z) < R + 1 && y > s.y - 1 && y < s.y + R * 1.6) return true
      }
      return false
    }
    this._camTo.copy(cam).sub(at)
    const len = this._camTo.length()
    if (len < 1) return
    const STEPS = 14
    let safe = 0
    for (let q = 1; q <= STEPS; q++) {
      const u = q / STEPS
      this._camAt.copy(at).addScaledVector(this._camTo, u)
      this._camAt.y += 1.2 * (1 - u)
      if (w.terrainAt(this._camAt.x, this._camAt.z) > this._camAt.y + 0.3 && !bore(this._camAt.x, this._camAt.y, this._camAt.z)) break
      safe = u
    }
    if (safe < 1) {
      cam.copy(at).addScaledVector(this._camTo, Math.max(0.12, safe - 0.05))
      cam.y = Math.max(cam.y, at.y + 1.6)
    }
  }

  private stepItems(dt: number, use: boolean, back: boolean): void {
    const it = this.items
    if (!it) return
    const order = this.order()
    it.update(dt, this.raceMs / 1000, order, this.phase === 'racing' ? this.player : null, use, back)
    for (const a of this.rivals) { const h = it.carrying(a.racer); a.wantItem = !h.kind && h.roll <= 0 }
    this.updateWings(dt)
    if (!this.player) return
    const h = it.carrying(this.player)
    const key = `${h.kind}|${h.roll > 0}|${h.count}`
    if (key !== this.itemShown) { this.itemShown = key; this.ui.setItem(h.kind, h.roll > 0, h.count) }
  }

  /** Sparks under a held drift, changing colour as it charges, and the kick when it pays. */
  private drifted(dt: number): void {
    const car = this.car, level = car.driftCharge > 2.2 ? 3 : car.driftCharge > 1.3 ? 2 : car.driftCharge > 0.7 ? 1 : 0
    if (level) {
      this.driftAcc += dt * 40
      if (this.driftAcc > 1) {
        this.driftAcc = 0
        const f = car.getForwardDir(this._fwd)
        const s = Math.random() < 0.5 ? -1 : 1
        this._v.copy(car.position).addScaledVector(f, -1.6)
        this._v.x += -f.z * s * 0.9; this._v.z += f.x * s * 0.9; this._v.y += 0.2
        this.effects.sparks(this._v, f.multiplyScalar(-8), level * 2)
      }
    }
    if (car.driftPaid) {
      this.audio.playBoost()
      this.chase.kick(5 + car.driftPaid * 3)
      this.shake.addTrauma(0.08 + car.driftPaid * 0.05)
      // each drift pays into the tank, on top of what it filled as you slid
      car.nitro = Math.min(1, car.nitro + car.driftPaid * 0.05)
      this.ui.toast(['', 'DRIFT BOOST  +NITRO', 'SUPER DRIFT  +NITRO', 'ULTRA DRIFT  +NITRO'][car.driftPaid]!)
    }
  }
  private driftAcc = 0

  private stepRivals(dt: number): void {
    const n = this.circuit!.count, pl = this.player!
    for (const a of this.rivals) {
      const gap = (pl.progress - a.racer.progress) / n * this.circuit!.length
      if (a.racer.rescue <= 0) a.drive(dt, gap)
      a.racer.step(dt, a.input, !a.racer.finished || true)
    }
  }

  /** Cars bump: each is pushed clear, and the one behind loses a little. */
  private pairs(): void {
    const list = this.racers
    for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
      const A = list[a]!, B = list[b]!
      if (A.rescue > 0 || B.rescue > 0) continue
      const pa = A.car.position, pb = B.car.position
      const dx = pb.x - pa.x, dz = pb.z - pa.z, d = Math.hypot(dx, dz)
      if (d > 3.4 || d < 1e-3 || Math.abs(pa.y - pb.y) > 1.8) continue
      const push = (3.4 - d) / 2, nx = dx / d, nz = dz / d
      pa.x -= nx * push; pa.z -= nz * push
      pb.x += nx * push; pb.z += nz * push
      const behind = A.progress < B.progress ? A : B
      behind.car.scrubSpeed(0.985)
      if ((A.isPlayer || B.isPlayer) && this.bumpCool <= 0) {
        this.bumpCool = 0.5
        this.shake.addTrauma(0.15)
        this.audio.playCollision()
      }
    }
    this.bumpCool -= 1 / 60
  }
  private bumpCool = 0

  /** Nobody drives back past the wall behind the grid on lap 1. */
  private holdStartWall(): void {
    const c = this.circuit!
    const wall = -START_WALL + 2
    let anyOver = false
    for (const r of this.racers) {
      if (r.progress < wall && r.lap === 0) {
        const i = (c.count - START_WALL + 6) % c.count, p = c.samples[i]!
        r.car.position.lerp(this._v.set(p.x, r.car.position.y, p.z), 0.12)
        r.car.setSpeed(0)
      }
      if (r.progress > 40) anyOver = true
    }
    if (anyOver && this.startWall && this.player!.progress > 200) {
      this.root.remove(this.startWall)
      this.startWall = null
    }
  }

  private laps_(): void {
    const pl = this.player!
    for (const r of this.racers) {
      if (r.finished) continue
      const ev = r.updateLap(this.raceMs, this.laps)
      if (!ev) continue
      if (r.isPlayer) {
        this.ghost?.lapDone(r.lastLapMs)
        const best = r.lastLapMs < this.bestLap
        this.bestLap = Math.min(this.bestLap, r.lastLapMs)
        if (ev === 'lap') {
          this.ui.setLap(r.lap + 1, this.laps)
          this.ui.toast(r.lap + 1 === this.laps ? `FINAL LAP  ${fmt(r.lastLapMs)}` : `LAP ${r.lap + 1}  ${fmt(r.lastLapMs)}`, best)
          this.audio.playCheckpoint()
        }
      }
      this.leaderLap = Math.max(this.leaderLap, r.lap + 1)
      if (ev === 'finish') {
        r.finished = true
        r.finishMs = this.raceMs
        if (r.isPlayer) { this.finish(); return }
      }
    }
    void pl
  }

  /** Once the winner is home the rest get a set time; then the race ends and places stand as they are. */
  private clockOut(dt: number): void {
    if (this.timeUp < 0) {
      if (!this.racers.some((r) => r.finished)) return
      this.timeUp = KartApp.TIME_UP
    }
    this.timeUp -= dt
    if (this.timeUp > 0) return
    this.timeUp = -1
    // everyone still out is placed by how far round they are, with the time their pace would bring them home in
    const total = this.laps * (this.circuit?.count ?? 1)
    let last = Math.max(0, ...this.racers.filter((r) => r.finished).map((r) => r.finishMs))
    for (const r of this.order()) {
      if (r.finished) continue
      r.finished = true
      r.finishMs = last = Math.max(last + 350, this.raceMs * total / Math.max(r.progress, total * 0.05))
    }
    this.ui.toast('TIME UP')
    this.finish()
  }

  private wrongWay(dt: number): void {
    const pl = this.player!, t = pl.path.tangents[pl.pi]!
    const f = this.car.getForwardDir(this._fwd)
    const wrong = f.x * t.x + f.z * t.z < -0.35 && this.car.getSpeed() > 6
    this.wrongT = wrong ? this.wrongT + dt : 0
    this.ui.warn(this.wrongT > 1 ? 'WRONG WAY' : this.timeUp >= 0 ? `RACE ENDS IN ${Math.ceil(this.timeUp)}` : null)
  }

  /** Soft contact shadows, so cars sit on the road. */
  private updateShadows(): void {
    const list = this.racers.length ? this.racers : this.player ? [this.player] : []
    while (this.shadows.length < list.length) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 6.2), this.shadowMat)
      m.rotation.order = 'YXZ'
      m.rotation.x = -Math.PI / 2
      m.renderOrder = 1
      this.gfx.scene.add(m)
      this.shadows.push(m)
    }
    this.shadows.forEach((m, k) => {
      const r = list[k]
      m.visible = !!r && r.rescue <= 0 && r.car.mesh.visible
      if (!r || !m.visible) return
      const p = r.car.position
      m.position.set(p.x, r.groundY + 0.09, p.z)
      m.rotation.y = r.car.heading
    })
  }

  private shared(dt: number): void {
    // places
    const order = this.order()
    const place = order.indexOf(this.player!) + 1
    if (place !== this.place) { this.place = place }
    this.ui.setPlace(place, this.racers.length)
    for (const r of this.racers) {
      const d = this.drones.get(r)
      if (d) {
        d.visible = r.rescue > 0
        if (d.visible) { d.position.copy(r.car.position).setY(r.car.position.y + 2.3); d.rotation.y += dt * 2 }
      }
    }
  }

  private order(): Racer[] {
    return [...this.racers].sort((a, b) => {
      if (a.finished && b.finished) return a.finishMs - b.finishMs
      if (a.finished !== b.finished) return a.finished ? -1 : 1
      return b.progress - a.progress
    })
  }

  private finish(): void {
    const pl = this.player!
    this.phase = 'finished'
    this.finishT = 0
    this.audio.playFinish()
    this.music.stop()
    this.audio.sfx('cheer')
    this.ui.warn(null)
    this.shake.addTrauma(0.3)
    if (this.ghost) this.ghost.mesh.visible = false
    // a win: the moment over the line in slow motion, from beside the track
    this.won = this.order()[0] === pl
    this.finishAt.copy(this.car.position)
    this.car.getForwardDir(this.finishFwd)
    // the car keeps circulating on its own while the others come home
    this.autoPlayer = new Rival(pl, { name: 'You', pace: 0.8, mistakes: 0, bold: 0.2, color: 0, car: 'rotor' }, 'hard', this.rand)
  }

  private won = false
  private readonly finishAt = new THREE.Vector3()
  private readonly finishFwd = new THREE.Vector3()
  private updateFinished(real: number): void {
    this.finishT += real
    const SLOW = 1.9
    const slow = this.won && this.finishT < SLOW
    // time runs at a third for the moment of the win, then eases back
    const dt = this.won ? real * (slow ? 0.28 + 0.72 * THREE.MathUtils.smoothstep(this.finishT, SLOW * 0.6, SLOW) : 1) : real
    const pl = this.player!, car = this.car
    this.autoPlayer!.drive(dt, 0)
    pl.step(dt, this.autoPlayer!.input, true)
    this.stepRivals(dt)
    this.pairs()
    if (!this.solo) this.stepItems(dt, false, false)
    this.raceMs += dt * 1000
    for (const r of this.racers) {
      if (r.finished) continue
      if (r.updateLap(this.raceMs, this.laps) === 'finish') { r.finished = true; r.finishMs = this.raceMs }
    }
    this.shared(dt)
    this.audio.updateEngine(car.getNormalizedSpeed() * 0.4)
    this.updateMap()
    this.post.setSpeed(0)
    const cam = this.gfx.camera
    if (slow) {
      // low beside the line, a little ahead, watching the car go through
      const f = this.finishFwd, side = this._v.set(-f.z, 0, f.x)
      cam.position.set(this.finishAt.x + side.x * 7 + f.x * 9, this.finishAt.y + 1.1, this.finishAt.z + side.z * 7 + f.z * 9)
      cam.lookAt(car.position.x, car.position.y + 0.9, car.position.z)
      if (cam.fov !== 42) { cam.fov = 42; cam.updateProjectionMatrix() }
    } else {
      const t = this.finishT - (this.won ? SLOW : 0)
      const a = t * 0.25 + car.heading + 2.4
      cam.position.set(car.position.x + Math.sin(a) * 9, car.position.y + 2.6, car.position.z + Math.cos(a) * 9)
      cam.lookAt(car.position.x, car.position.y + 1, car.position.z)
    }
    if (this.finishT > (this.won ? 3 + SLOW : 3) && !this.ended) { this.ended = true; this.endNow() }
    // the race carries on behind the results: refresh the table as cars come home
    if (this.ended) {
      this.tableT -= real
      if (this.tableT <= 0) { this.tableT = 0.5; this.ui.raceUpdate?.(this.resultRows()) }
    }
  }
  private ended = false
  private tableT = 0

  // ── replays: every car's position and turn, 30 times a second, for the whole race
  private tape: Moment[] = []
  private tapeT = 0
  private playT = 0
  private playI = 0
  private shot = -1
  private shotT = 0
  private readonly shotAt = new THREE.Vector3()
  private readonly _q = new THREE.Quaternion()
  private readonly _q2 = new THREE.Quaternion()

  // everything else that moves (trains, lifts, doors, bumper cars, item shots) is
  // found by watching the scene: anything whose place changes joins the tape
  private taped: Taped[] = []
  private tapedSet = new Set<THREE.Object3D>()
  private seen = new WeakMap<THREE.Object3D, Float32Array>()
  private tapedIM: { m: THREE.InstancedMesh; v: number }[] = []
  private seenIM = new WeakMap<THREE.InstancedMesh, number>()
  private scanN = 0

  private static pose(o: THREE.Object3D, out = new Float32Array(11)): Float32Array {
    out[0] = o.position.x; out[1] = o.position.y; out[2] = o.position.z
    out[3] = o.quaternion.x; out[4] = o.quaternion.y; out[5] = o.quaternion.z; out[6] = o.quaternion.w
    out[7] = o.scale.x; out[8] = o.scale.y; out[9] = o.scale.z
    out[10] = o.visible ? 1 : 0
    return out
  }

  /** Look over the scene for things that have moved since last time, and start taping them. */
  private scanMovers(): void {
    const cars = new Set<THREE.Object3D>(this.racers.map((r) => r.car.mesh))
    const tmp = new Float32Array(11)
    const walk = (o: THREE.Object3D): void => {
      if (cars.has(o) || o === this.gfx.camera) return
      if (!this.tapedSet.has(o) && this.taped.length < 260) {
        KartApp.pose(o, tmp)
        const was = this.seen.get(o)
        if (!was) this.seen.set(o, tmp.slice())
        else {
          let moved = false
          for (let q = 0; q < 11 && !moved; q++) moved = Math.abs(was[q]! - tmp[q]!) > 1e-3
          // things that ride with the camera (a sky dome, the water around you) aren't taped
          const withCam = o.getWorldPosition(this._v).distanceTo(this.gfx.camera.position) < 3
          if (withCam) this.tapedSet.add(o)
          else if (moved) { this.taped.push({ obj: o, parent: o.parent, base: was }); this.tapedSet.add(o) }
        }
      }
      const im = o as THREE.InstancedMesh
      if (im.isInstancedMesh && im.count <= 24 && !this.tapedIM.some((t) => t.m === im)) {
        // only instanced sets that actually move (the bumper cars, not a row of lamps)
        const v0 = this.seenIM.get(im)
        if (v0 === undefined) this.seenIM.set(im, im.instanceMatrix.version)
        else if (v0 !== im.instanceMatrix.version && this.tapedIM.length < 12) this.tapedIM.push({ m: im, v: v0 })
      }
      for (const ch of o.children) walk(ch)
    }
    walk(this.gfx.scene)
  }

  private record(dt: number): void {
    this.tapeT += dt
    if (this.tapeT < 1 / 15 && this.tape.length) return
    this.tapeT = 0
    if (this.scanN++ % 8 === 0) this.scanMovers()
    const d = new Float32Array(this.racers.length * 7)
    this.racers.forEach((r, k) => {
      const m = r.car.mesh, o = k * 7
      d[o] = m.position.x; d[o + 1] = m.position.y; d[o + 2] = m.position.z
      d[o + 3] = m.quaternion.x; d[o + 4] = m.quaternion.y; d[o + 5] = m.quaternion.z; d[o + 6] = m.quaternion.w
    })
    const o = new Float32Array(this.taped.length * 12)
    this.taped.forEach((t, k) => {
      KartApp.pose(t.obj, o.subarray(k * 12, k * 12 + 11))
      o[k * 12 + 11] = t.obj.parent ? 1 : 0
    })
    const im = this.tapedIM.map((t) => (t.m.instanceMatrix.array as Float32Array).slice(0, t.m.count * 16))
    this.tape.push({ t: this.raceMs / 1000, lap: this.leaderLap, d, o, im })
  }

  /** Put the scene's moving things where they were at this moment. */
  private playMovers(a: Moment): void {
    this.taped.forEach((t, k) => {
      const has = k * 12 + 11 < a.o.length
      const src = has ? a.o.subarray(k * 12, k * 12 + 11) : t.base
      const attached = has ? a.o[k * 12 + 11]! > 0.5 : true
      const ob = t.obj
      if (attached && !ob.parent && t.parent) t.parent.add(ob)
      ob.position.set(src[0]!, src[1]!, src[2]!)
      ob.quaternion.set(src[3]!, src[4]!, src[5]!, src[6]!)
      ob.scale.set(src[7]!, src[8]!, src[9]!)
      ob.visible = attached && src[10]! > 0.5
    })
    this.tapedIM.forEach((t, k) => {
      const m = a.im[k]
      if (!m) return
      ;(t.m.instanceMatrix.array as Float32Array).set(m)
      t.m.instanceMatrix.needsUpdate = true
    })
  }

  /** Is there a race on tape to watch? */
  get hasReplay(): boolean { return this.tape.length > 30 && this.racers.length > 0 }

  /** Watch the race just run again, with changing camera angles. */
  startReplay(): boolean {
    if (!this.hasReplay) return false
    this.phase = 'replay'
    this.playT = this.tape[0]!.t
    this.playI = 0
    this.shot = -1
    this.shotT = 0
    for (const d of this.drones.values()) d.visible = false
    this.ui.replay?.(true)
    return true
  }

  /** Stop watching. */
  stopReplay(): void {
    if (this.phase !== 'replay') return
    this.phase = 'idle'
    this.ui.replay?.(false)
  }

  private updateReplay(dt: number): void {
    const tape = this.tape
    this.playT += dt
    while (this.playI < tape.length - 2 && tape[this.playI + 1]!.t <= this.playT) this.playI++
    const a = tape[this.playI]!, b = tape[this.playI + 1]!
    if (this.playT >= tape[tape.length - 1]!.t) { this.stopReplay(); return }
    const u = THREE.MathUtils.clamp((this.playT - a.t) / Math.max(1e-3, b.t - a.t), 0, 1)
    this.leaderLap = a.lap
    this.playMovers(u < 0.5 ? a : b)
    this.racers.forEach((r, k) => {
      const o = k * 7, m = r.car.mesh
      const x = a.d[o]! + (b.d[o]! - a.d[o]!) * u, y = a.d[o + 1]! + (b.d[o + 1]! - a.d[o + 1]!) * u, z = a.d[o + 2]! + (b.d[o + 2]! - a.d[o + 2]!) * u
      const moved = Math.hypot(x - m.position.x, z - m.position.z)
      m.position.set(x, y, z)
      r.car.position.set(x, y, z)
      this._q.set(a.d[o + 3]!, a.d[o + 4]!, a.d[o + 5]!, a.d[o + 6]!)
      this._q2.set(b.d[o + 3]!, b.d[o + 4]!, b.d[o + 5]!, b.d[o + 6]!)
      m.quaternion.copy(this._q).slerp(this._q2, u)
      if (moved < 20) r.car.spinWheels(moved)
      m.visible = true
    })
    // the camera: a new angle every few seconds, always on your car
    const car = this.car.mesh, cam = this.gfx.camera
    this.shotT -= dt
    fwdOf(car, this._fwd)
    if (this.shotT <= 0) {
      this.shot = (this.shot + 1) % 4
      this.shotT = this.shot === 1 ? 3.2 : 4.5
      // a trackside camera stands ahead of the car, off to one side
      this.shotAt.copy(car.position).addScaledVector(this._fwd, 46).add(this._v.set(-this._fwd.z, 0, this._fwd.x).multiplyScalar(this.shot === 1 ? 11 : -14))
      this.shotAt.y = car.position.y + 3
    }
    if (this.shot === 0) {
      // behind, as you drove it
      this._v.copy(car.position).addScaledVector(this._fwd, -8.5)
      this._v.y += 3
      cam.position.lerp(this._v, Math.min(1, dt * 6))
      cam.lookAt(car.position.x + this._fwd.x * 6, car.position.y + 1.2, car.position.z + this._fwd.z * 6)
    } else if (this.shot === 1 || this.shot === 3) {
      // trackside: the car comes past
      cam.position.copy(this.shotAt)
      cam.lookAt(car.position.x, car.position.y + 1, car.position.z)
    } else {
      // low alongside, then a high helicopter view
      const side = this._v.set(-this._fwd.z, 0, this._fwd.x)
      cam.position.set(car.position.x + side.x * 6 - this._fwd.x * 2, car.position.y + 1.4, car.position.z + side.z * 6 - this._fwd.z * 2)
      cam.lookAt(car.position.x + this._fwd.x * 4, car.position.y + 1, car.position.z + this._fwd.z * 4)
    }
    this.post.setSpeed(0)
  }

  /** Where everyone stands: real times for those home, the rest still racing. */
  resultRows(): RaceResultRow[] {
    return this.order().map((r) => ({ name: r.name, isPlayer: r.isPlayer, timeMs: r.finished ? r.finishMs : 0, finished: r.finished, bestLapMs: r.bestLapMs }))
  }

  /** The results come up, but nobody stops: the others race on to the line and your car drives itself. */
  private endNow(): void {
    this.tableT = 0.5
    this.ui.raceEnded(this.resultRows())
  }

  /** Leave the results: anyone still out gets the time their pace so far would bring them home in. */
  finalRows(): RaceResultRow[] {
    const total = this.laps * (this.circuit?.count ?? 1)
    let last = 0
    return this.order().map((r) => {
      let t = r.finishMs
      if (!r.finished) t = Math.max(last + 350, this.raceMs * total / Math.max(r.progress, total * 0.05))
      last = t
      return { name: r.name, isPlayer: r.isPlayer, timeMs: t, finished: true, bestLapMs: r.bestLapMs }
    })
  }
}

/** A texture's light and shade without its colour, lifted so the darkest is still mid-grey (cached per texture). */
const greyMaps = new WeakMap<THREE.Texture, THREE.Texture>()
function greyMap(t: THREE.Texture): THREE.Texture {
  const done = greyMaps.get(t)
  if (done) return done
  const img = t.image as CanvasImageSource & { width: number; height: number }
  if (!img?.width) return t
  const cv = document.createElement('canvas')
  cv.width = img.width; cv.height = img.height
  const g = cv.getContext('2d')!
  g.drawImage(img, 0, 0)
  const px = g.getImageData(0, 0, cv.width, cv.height), d = px.data
  let max = 1
  for (let i = 0; i < d.length; i += 4) max = Math.max(max, 0.3 * d[i]! + 0.59 * d[i + 1]! + 0.11 * d[i + 2]!)
  for (let i = 0; i < d.length; i += 4) {
    const l = (0.3 * d[i]! + 0.59 * d[i + 1]! + 0.11 * d[i + 2]!) / max
    const v = Math.round(255 * (0.55 + 0.45 * l))
    d[i] = d[i + 1] = d[i + 2] = v
  }
  g.putImageData(px, 0, 0)
  const out = new THREE.CanvasTexture(cv)
  out.colorSpace = t.colorSpace
  out.flipY = t.flipY
  out.wrapS = t.wrapS; out.wrapT = t.wrapT
  out.offset.copy(t.offset); out.repeat.copy(t.repeat)
  greyMaps.set(t, out)
  return out
}

/**
 * Get a downloaded car ready: take away whatever in its scene isn't the car
 * (a showroom floor, a backdrop, a painted-on shadow), give this copy its own
 * materials (copies share them otherwise, and every rival would end up the
 * same colour), and mark which material is the paint. A car without one
 * keeps its livery.
 */
function prepareCar(m: THREE.Object3D, info: CarInfo): void {
  bakeSkin(m)
  if (info.turn) m.userData['turn'] = true
  if (info.tint) m.userData['tint'] = true
  if (info.drop) {
    const re = new RegExp(info.drop, 'i'), gone: THREE.Object3D[] = []
    m.traverse((o) => { if (o !== m && re.test(o.name)) gone.push(o) })
    for (const o of gone) o.parent?.remove(o)
  }
  // wheels under other names (tyre, rotor): give them the name the wheel splitter looks for
  if (info.wheels) {
    const re = new RegExp(info.wheels, 'i')
    m.traverse((o) => { if (re.test(o.name) && !/^wheels_/i.test(o.name)) o.name = `wheels_${o.name}` })
  }
  splitWheels(m)
  m.traverse((o) => {
    // only a single wheel counts as a wheel: one mesh with all four, or the
    // arch over one, would be spun about the wrong centre
    if (/^wheels[_ ]|wheel-arch/i.test(o.name)) o.name = o.name.replace(/wheel/gi, 'roll')
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((x) => {
      const c = x.clone()
      // the car's own paint name would be repainted: rename it unless it's the one to paint
      if (/^paint/i.test(c.name) && c.name !== info.paint) c.name = 'livery'
      if (info.paint && c.name === info.paint) {
        c.name = 'paint'
        // a painted texture (the Stiletto's is yellow) tints every colour put
        // over it: white came out yellow, dark blue black. Keep its shading
        // but drain the colour, so the paint you pick is the paint you get.
        const std = c as THREE.MeshStandardMaterial
        if (info.tint && std.map) std.map = greyMap(std.map)
      }
      // a brake disc or caliper isn't a brake light
      if (/brake/i.test(c.name) && /disc|caliper|pad/i.test(c.name)) c.name = c.name.replace(/brake/gi, 'rotor')
      return c
    })
    mesh.material = Array.isArray(mesh.material) ? mats : mats[0]!
  })
}

/**
 * A model rigged on bones (the Vortex) holds its vertices in the rig's own
 * space: merged into a rival's few meshes without the bones it shrank to a
 * speck, so that rival was an invisible car with a shadow. Pose it once and
 * keep the plain mesh.
 */
function bakeSkin(m: THREE.Object3D): void {
  const skinned: THREE.SkinnedMesh[] = []
  m.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) skinned.push(o as THREE.SkinnedMesh) })
  if (!skinned.length) return
  m.updateMatrixWorld(true)
  const v = new THREE.Vector3(), n = new THREE.Vector3()
  for (const s of skinned) {
    s.skeleton.update()
    const g = s.geometry.clone(), pos = g.getAttribute('position'), nor = g.getAttribute('normal')
    const P = new Float32Array(pos.count * 3), N = new Float32Array(pos.count * 3)
    for (let q = 0; q < pos.count; q++) {
      v.fromBufferAttribute(pos, q)
      if (nor) n.fromBufferAttribute(nor, q).multiplyScalar(0.01).add(v)
      s.applyBoneTransform(q, v)
      P.set([v.x, v.y, v.z], q * 3)
      if (nor) { s.applyBoneTransform(q, n); n.sub(v).normalize(); N.set([n.x, n.y, n.z], q * 3) }
    }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3))
    if (nor) g.setAttribute('normal', new THREE.BufferAttribute(N, 3))
    g.deleteAttribute('skinIndex')
    g.deleteAttribute('skinWeight')
    const mat = s.material as THREE.Material
    const plain = new THREE.Mesh(g, s.material)
    // its wheels are known by what they're made of
    plain.name = !Array.isArray(s.material) && /^(TIRE|RIMS|ROTOR)$/i.test(mat.name) ? `wheels_${mat.name}` : s.name
    plain.position.copy(s.position)
    plain.quaternion.copy(s.quaternion)
    plain.scale.copy(s.scale)
    s.parent?.add(plain)
    s.parent?.remove(s)
  }
}

/**
 * Some models keep all four wheels in one mesh (a node named "Wheels…"), so
 * none can turn on its own. Cut it into four, one per corner, each its own
 * group named as a wheel: the car then spins them like any other.
 */
function splitWheels(m: THREE.Object3D): void {
  const roots: THREE.Object3D[] = []
  m.traverse((o) => { if (/^wheels[_ ]/i.test(o.name) && !roots.some((r) => isUnder(o, r))) roots.push(o) })
  if (!roots.length) return
  m.updateMatrixWorld(true)
  const toRoot = new THREE.Matrix4().copy(m.matrixWorld).invert()
  const parts: { geo: THREE.BufferGeometry; mat: THREE.Material | THREE.Material[]; mesh: THREE.Mesh }[] = []
  for (const r of roots) r.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    const geo = (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone())
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toRoot, mesh.matrixWorld))
    parts.push({ geo, mat: mesh.material, mesh })
  })
  if (!parts.length) return
  const box = new THREE.Box3()
  for (const p of parts) { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox!) }
  const c = box.getCenter(new THREE.Vector3())
  const groups = [0, 1, 2, 3].map((q) => { const g = new THREE.Group(); g.name = `wheel_q${q}`; m.add(g); return g })
  for (const p of parts) {
    const pos = p.geo.getAttribute('position')
    const attrs = Object.keys(p.geo.attributes)
    const buckets: Record<string, number[]>[] = [0, 1, 2, 3].map(() => Object.fromEntries(attrs.map((a) => [a, [] as number[]])))
    for (let t = 0; t < pos.count; t += 3) {
      const cx = (pos.getX(t) + pos.getX(t + 1) + pos.getX(t + 2)) / 3, cz = (pos.getZ(t) + pos.getZ(t + 1) + pos.getZ(t + 2)) / 3
      const q = (cx > c.x ? 1 : 0) + (cz > c.z ? 2 : 0)
      for (const a of attrs) {
        const at = p.geo.getAttribute(a)
        for (let v = t; v < t + 3; v++) for (let k = 0; k < at.itemSize; k++) buckets[q]![a]!.push(at.getComponent(v, k))
      }
    }
    buckets.forEach((b, q) => {
      if (!b['position']!.length) return
      const g = new THREE.BufferGeometry()
      for (const a of attrs) g.setAttribute(a, new THREE.Float32BufferAttribute(b[a]!, p.geo.getAttribute(a).itemSize))
      const piece = new THREE.Mesh(g, p.mat)
      piece.name = `wheelpart_${q}`
      groups[q]!.add(piece)
    })
    p.mesh.parent?.remove(p.mesh)
  }
}

function isUnder(o: THREE.Object3D, root: THREE.Object3D): boolean {
  for (let p = o.parent; p; p = p.parent) if (p === root) return true
  return false
}

/** The flat direction a car mesh faces. */
function fwdOf(m: THREE.Object3D, out: THREE.Vector3): THREE.Vector3 {
  out.set(0, 0, -1).applyQuaternion(m.quaternion)
  out.y = 0
  return out.lengthSq() > 1e-6 ? out.normalize() : out.set(0, 0, -1)
}

export function fmt(ms: number): string {
  const m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000), t = Math.floor(ms % 1000)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}:${String(t).padStart(3, '0')}`
}

export { RESCUE_TIME, savedCar }
