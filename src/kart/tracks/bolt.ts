import * as THREE from 'three'
import { softDot } from '../../game/biomes/kit'
import { Mesher } from '../art/arch'
import { GLSL_NOISE } from '../art/atmos'
import type { BuildKit, FrameInfo, TrackDef, TrackPoint } from '../types'
import type { Circuit } from '../Circuit'
import { cloudTexture, gantry } from './parts'

/*
 * Inside a Lightning Bolt: a storm seen from inside. The road is a bolt of
 * white light frozen in mid-strike, zigzagging round through the cloud, its
 * core blazing down the middle and arcs crawling across it. Forks split off
 * it: shortcuts that live only a while. A fork flickers, then goes out, and
 * anyone still on it drops into the storm; a little later a new bolt strikes
 * in its place. In two places the bolt breaks ahead of you: the road under
 * your wheels fades and you jump for the fresh strike beyond.
 *
 * Lap 2: the storm builds (more strikes, the forks die sooner). Last lap: the
 * forks live only a few seconds at a time.
 */
const R0 = 600
const N = 34
/** The bolt's height going round: long dives and climbs. */
const hAt = (a: number): number => 190 + 60 * Math.sin(a * 2 + 0.6) + 22 * Math.sin(a * 5)
const ring = (a: number, r: number, y: number, o: TrackPoint[3] = {}): TrackPoint => [Math.cos(a) * r, y, Math.sin(a) * r, { raised: true, deck: 'mirror', rail: '', w: 20, ...o }]
const BREAKS = [10, 26]
const POINTS: TrackPoint[] = []
/** Where each of the N steps round landed in POINTS (a break's middle for a break). */
const AT: number[] = []
for (let n = 0; n < N; n++) {
  const a = (n / N) * Math.PI * 2
  if (BREAKS.includes(n)) {
    // the bolt breaks: lip, gap, and the new strike landing a little lower
    const d = 22 / R0, y = hAt(a)
    POINTS.push(ring(a - d, R0, y))
    AT.push(POINTS.length)
    POINTS.push(ring(a, R0, y, { gap: true }))
    POINTS.push(ring(a + d, R0, y - 6))
    continue
  }
  AT.push(POINTS.length)
  const zig = (n % 2 ? 1 : -1) * 16
  const o: TrackPoint[3] = n === 0 ? { w: 24 } : n % 7 === 3 ? { items: true } : n % 9 === 5 ? { pad: 0 } : {}
  POINTS.push(ring(a, R0 + zig, hAt(a), o))
}
/** A fork: a second bolt inside the first, across a stretch of steps round. */
const fork = (name: string, n0: number, n1: number): { name: string; from: number; to: number; odds: number; points: TrackPoint[] } => {
  const pts: TrackPoint[] = []
  for (let n = n0 + 1; n < n1; n++) {
    const a = (n / N) * Math.PI * 2
    // straight across the main bolt's zigzag, a little inside it
    pts.push(ring(a, R0 - 52, hAt(a) - 6, { w: 16 }))
  }
  return { name, from: AT[n0]!, to: AT[n1]!, odds: 0.5, points: pts }
}

export const bolt: TrackDef = {
  id: 'bolt',
  biome: 'space',
  roadside: { skip: true },
  name: 'Lightning Bolt',
  news: ['THE STORM IS BUILDING', 'THE FORKS ARE DYING FAST'],
  ambience: 'sky',
  width: 20,
  bank: 0,
  shoulder: 1,
  accent: 0xb8c8ff,
  booms: false,
  rails: 'none',
  piers: 'none',
  deck: 'mirror',
  sea: -1000,
  groundBelow: 1e6,
  farY: -1e6,
  road: { lines: 'plain', grime: 0x202040, edgeLine: 0xd8e4ff, lift: 0.1 },
  terrain: { layers: ['snow_02', 'snow_02', 'snow_02', 'snow_02'], tile: [20, 20, 20, 20], tints: [0x202030, 0x202030, 0x202030, 0x202030] },
  look: {
    tod: 'night', generatedSky: true, top: [0.02, 0.02, 0.06], horizon: [0.16, 0.12, 0.3], mix: 1,
    fog: [0.1, 0.08, 0.2], fogDensity: 0.00045, fogBase: 0, fogFall: 0.004, sunGlow: 0, shafts: 0,
    exposure: 0.85, sun: 0.3, hemi: 0.4, bloom: 0.45, env: 0.5,
    grade: [1.1, 1.12, 0.0, 0.004, 0.02, 0.96, 0.98, 1.1, 0.3],
  },
  intro: [
    { a: [1200, 420, -400], b: [900, 380, 500], la: [0, 200, 0], lb: [0, 180, 0] },
    { a: [700, 240, -120], b: [760, 230, 120], la: [600, 200, 300], lb: [500, 200, 450] },
    { a: [-400, 320, 900], b: [-800, 300, 500], la: [-500, 200, 0], lb: [-300, 200, -400] },
  ],
  points: POINTS,
  // (the two Strike branches lie dark until the storm strikes one open for a few seconds)
  branches: [fork('Fork', 3, 7), fork('Second fork', 18, 22), fork('Strike', 13, 16), fork('Far strike', 29, 32)],
  ground: () => -2000,
  surfaceAt: () => 'concrete',
  async build(k) {
    const { circuit: c, root } = k
    gantry(k, 'Lightning Bolt', '#b8c8ff')
    const U = { uT: { value: 0 }, uFlash: { value: 0 } }
    // the main bolt: always there, fading where it breaks ahead
    const fade = new Float32Array(c.count)
    for (let i = 0; i < c.count; i++) if (c.gap[i]) for (let q = 1; q <= 26; q++) { const j = (i - q + c.count) % c.count; if (!c.gap[j]) fade[j] = Math.max(fade[j]!, 1 - q / 30) }
    const cut = { value: new THREE.Vector2(-9, -9) }
    boltRoad(k, c, 0, c.count, U, { value: 1 }, fade, true, cut)
    for (let i = 0; i < c.count; i++) if (!c.gap[i] && !c.gap[(i + 1) % c.count] && !c.gap[(i - 1 + c.count) % c.count]) c.railL[i] = c.railR[i] = true
    // open where the forks leave and rejoin, so you can take them
    for (const br of c.branches) for (const [a, b] of [[br.join!.from - 12, br.join!.from + 110], [br.join!.to - 110, br.join!.to + 12]] as const) for (let i = a; i <= b; i++) { const j = (i + c.count) % c.count; c.railL[j] = c.railR[j] = false }
    // the forks: they live, flicker, go out, and strike again
    const isStrike = (br: Circuit) => /strike/i.test(br.join?.name ?? '')
    const forks = c.all.filter((b) => b !== c && !isStrike(b)).map((br, q) => {
      const f = { value: 1 }
      const sparks = boltRoad(k, br, 0, br.count, U, f, null, false)
      for (let i = 40; i < br.count - 40; i++) br.railL[i] = br.railR[i] = true
      return { br, f, sparks, off: q * 11 }
    })
    const storm2 = stormStrikes(k, c, c.all.filter((b) => b !== c && isStrike(b)), U, cut)
    const storm = stormClouds(k, U)
    const strikes = farStrikes(k)
    const amb = new THREE.AmbientLight(0xb8a8ff, 0)
    root.add(amb)
    let flash = 0, nextStrike = 2
    k.onFrame((f: FrameInfo) => {
      const mode = f.totalLaps > 1 && f.lap >= f.totalLaps ? 2 : f.lap >= 2 ? 1 : 0
      U.uT.value = f.time
      // thunder and lightning out in the storm
      nextStrike -= f.dt
      if (nextStrike <= 0) {
        flash = Math.max(flash, 0.6 + Math.random() * 0.6)
        strikes(f.time)
        nextStrike = (mode === 0 ? 2.5 : 1.6) + Math.random() * 3
      }
      flash = Math.max(0, flash - f.dt * 3)
      const flick = flash > 0.05 ? flash * (0.6 + 0.4 * Math.sin(f.time * 90)) : 0
      U.uFlash.value = flick
      amb.intensity = flick * 2.5
      storm(flick)
      // each fork in turn: alive, flickering, out, struck anew
      const live = mode === 2 ? 9 : mode === 1 ? 13 : 17
      const P = live + 2.5 + 6 + 0.6
      for (const fk of forks) {
        const ph = (f.time + fk.off) % P
        const flicker = ph >= live && ph < live + 2.5, dead = ph >= live + 2.5 && ph < P - 0.6, strike = ph >= P - 0.6
        const shut = flicker || dead || strike
        fk.br.shut = shut
        if (fk.br.join) fk.br.join.odds = shut ? 0 : 0.5
        // the entry shuts first; the fork itself only goes out once nobody is still on it
        // (a car already committed always gets to the end of it)
        const riding = f.racers.some((o) => o.racer.path === fk.br && !o.racer.finished)
        const gone = (dead || strike) && !riding
        if (gone !== !!fk.br.gap[0]) fk.br.gap.fill(gone)
        fk.f.value = riding && (dead || strike) ? 0.55 + 0.2 * Math.sin(f.time * 30) : flicker ? (Math.random() < 0.55 ? 1 : 0.08) : dead ? 0 : strike ? 2.2 : 1
        if (strike && ph - f.dt < P - 0.6) flash = 1.4
        fk.sparks.visible = !gone
      }
      // the storm striking the road ahead
      if (storm2(f, mode)) flash = 1.6
    })
  },
}

/**
 * The bolt's road: a ribbon of light over the road's samples, a blazing core
 * down the middle, plasma flowing along it, arcs crawling across, glowing
 * edges either side, a jagged white-hot core under it and sparks crackling off
 * its edges. `fade` marks where it flickers (ahead of a break). Returns the
 * sparks, so a fork can hide them while it's out.
 */
function boltRoad(k: BuildKit, c: Circuit, i0: number, i1: number, U: { uT: { value: number }; uFlash: { value: number } }, fade: { value: number }, flick: Float32Array | null, loop: boolean, cut: { value: THREE.Vector2 } = { value: new THREE.Vector2(-9, -9) }): THREE.Object3D {
  const pos: number[] = [], uv: number[] = [], zone: number[] = [], idx: number[] = [], sid: number[] = []
  let along = 0
  const n = loop ? i1 - i0 + 1 : i1 - i0
  for (let q = 0; q < n; q++) {
    const i = (i0 + q) % c.count, p = c.samples[i]!, r = c.rights[i]!, h = c.widths[i]! / 2 + 0.4
    if (q > 0) along += p.distanceTo(c.samples[(i0 + q - 1) % c.count]!)
    for (const [s, v] of [[-1, 0], [1, 1]] as const) {
      pos.push(p.x + r.x * h * s, p.y + 0.03, p.z + r.z * h * s)
      uv.push(along, v)
      zone.push(flick ? flick[i]! : 0)
      sid.push(i)
    }
    // no ribbon over a gap: the bolt is broken there
    if (q > 0 && !c.gap[i] && !c.gap[(i0 + q - 1) % c.count]) { const a = (q - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('zone', new THREE.Float32BufferAttribute(zone, 1))
  g.setAttribute('sid', new THREE.Float32BufferAttribute(sid, 1))
  g.setIndex(idx)
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U, uFade: fade, uCut: cut }, transparent: true, side: THREE.DoubleSide,
    vertexShader: 'attribute float zone; attribute float sid; varying vec2 vUv; varying float vZone; varying float vSid; void main(){ vUv = uv; vZone = zone; vSid = sid; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT; uniform float uFlash; uniform float uFade; uniform vec2 uCut; varying vec2 vUv; varying float vZone; varying float vSid; ${GLSL_NOISE}
      void main(){
        // where a strike has broken the bolt: nothing there
        if (vSid > uCut.x && vSid < uCut.y) discard;
        float u = vUv.x, v = vUv.y;
        float core = exp(-pow((v - 0.5) / 0.045, 2.0));
        float pl = aFbm(vec2(u * 0.035 - uT * 1.6, v * 3.0 + uT * 0.3));
        // thin electric filaments crawling across it
        float arcs = 1.0 - smoothstep(0.0, 0.022, abs(aFbm(vec2(u * 0.06 - uT * 3.0, v * 3.0 + sin(u * 0.05) * 1.5)) - 0.5));
        vec3 col = vec3(0.02, 0.02, 0.07) + vec3(0.12, 0.14, 0.45) * pl * 0.6;
        col += vec3(1.1, 1.25, 2.0) * core * (0.55 + 0.45 * pl);
        col += vec3(0.9, 1.0, 1.8) * arcs * 0.45;
        float edge = smoothstep(0.035, 0.0, v) + smoothstep(0.965, 1.0, v);
        col += vec3(1.3, 1.5, 2.4) * edge;
        // chevrons, pointing the way round
        float chev = smoothstep(0.9, 0.95, fract(u * 0.04 - abs(v - 0.5) * 0.7));
        col += vec3(0.5, 0.6, 1.3) * chev * 0.4 * (1.0 - core);
        col *= 1.0 + uFlash * 0.5;
        // ahead of a break the bolt flickers, dying
        float on = mix(1.0, step(0.4, aHash(vec2(floor(uT * 15.0), floor(u * 0.06)))) * 0.85 + 0.15, vZone);
        col = mix(col, vec3(3.0, 3.1, 3.4), clamp(uFade - 1.0, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(uFade, 0.0, 1.0) * on * 0.93);
      }`,
  })
  const m = new THREE.Mesh(g, mat)
  m.frustumCulled = false
  m.userData['keep'] = true
  k.root.add(m)
  const hot = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.7, 3.2), toneMapped: false, transparent: true })
  // keep the core's and the sparks' visibility in step with the ribbon
  const group = new THREE.Group()
  group.userData['keep'] = true
  k.root.add(group)
  // the jagged core under the road
  const core = new Mesher()
  const up = new THREE.Vector3(0, 1, 0)
  let prev: THREE.Vector3 | null = null
  for (let q = 0; q < n; q += 7) {
    const i = (i0 + q) % c.count, p = c.samples[i]!, r = c.rights[i]!
    if (c.gap[i]) { prev = null; continue }
    const lat = (Math.random() - 0.5) * c.widths[i]! * 0.5
    const cur = new THREE.Vector3(p.x + r.x * lat, p.y - 3.5 - Math.random() * 2, p.z + r.z * lat)
    if (prev) {
      const d = cur.clone().sub(prev), len = d.length()
      core.add(new THREE.CylinderGeometry(0.9, 0.9, len, 6, 1, true), new THREE.Matrix4().compose(prev.clone().add(cur).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(up, d.normalize()), new THREE.Vector3(1, 1, 1)), 0xffffff)
    }
    prev = cur
  }
  const cm = new THREE.Mesh(core.build(), hot)
  cm.userData['keep'] = true
  group.add(cm)
  // sparks crackling off its edges, down and away into the cloud
  const seg: number[] = []
  for (let q = 0; q < n; q += 26) {
    const i = (i0 + q) % c.count, p = c.samples[i]!, r = c.rights[i]!
    if (c.gap[i]) continue
    const sd = Math.random() < 0.5 ? -1 : 1, h = c.widths[i]! / 2 + 1.5
    let x = p.x + r.x * h * sd, y = p.y - 1, z = p.z + r.z * h * sd
    const steps = 4 + Math.floor(Math.random() * 5)
    for (let s = 0; s < steps; s++) {
      const nx = x + r.x * sd * (3 + Math.random() * 6) + (Math.random() - 0.5) * 6, ny = y - 3 - Math.random() * 7, nz = z + r.z * sd * (3 + Math.random() * 6) + (Math.random() - 0.5) * 6
      seg.push(x, y, z, nx, ny, nz)
      if (Math.random() < 0.3) seg.push(nx, ny, nz, nx + (Math.random() - 0.5) * 10, ny - 4 - Math.random() * 6, nz + (Math.random() - 0.5) * 10)
      x = nx; y = ny; z = nz
    }
  }
  const sg = new THREE.BufferGeometry()
  sg.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3))
  const sparks = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: new THREE.Color(2.2, 2.4, 3.4), toneMapped: false, transparent: true }))
  sparks.userData['keep'] = true
  sparks.onBeforeRender = () => { (sparks.material as THREE.LineBasicMaterial).opacity = Math.random() < 0.25 ? 0.15 : 0.9 }
  group.add(sparks)
  return group
}

/** The storm round the bolt: walls and floors of dark cloud, lit from inside by the flashes. */
function stormClouds(k: BuildKit, _U: unknown): (flash: number) => void {
  const tex = softDot()
  const mats = [0x1a1638, 0x110e24, 0x26204a].map((c) => new THREE.SpriteMaterial({ map: tex, color: c, transparent: true, depthWrite: false, opacity: 0.6, fog: true }))
  const base = mats.map((m) => m.color.clone())
  for (let q = 0; q < 260; q++) {
    const a = Math.random() * Math.PI * 2
    // a thick shell outside the ring and a lid and a floor of cloud
    const band = q % 3
    const r = band === 0 ? R0 + 160 + Math.random() * 900 : Math.random() * (R0 + 900)
    const y = band === 0 ? 40 + Math.random() * 380 : band === 1 ? 420 + Math.random() * 200 : -40 - Math.random() * 120
    const x = Math.cos(a) * r, z = Math.sin(a) * r
    if (band !== 0 && Math.abs(r - R0) < 200 && y > 0 && y < 380) continue
    const s = new THREE.Sprite(mats[q % 3]!)
    s.position.set(x, y, z)
    s.scale.setScalar(160 + Math.random() * 320)
    s.userData['keep'] = true
    k.root.add(s)
  }
  // a floor of cloud far below
  const ct = cloudTexture().clone()
  ct.needsUpdate = true
  ct.repeat.set(10, 10)
  ct.wrapS = ct.wrapT = THREE.RepeatWrapping
  const floorMat = new THREE.MeshBasicMaterial({ map: ct, color: 0x2a2448, transparent: true, opacity: 0.9 })
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), floorMat)
  floor.position.y = -120
  floor.userData['keep'] = true
  k.root.add(floor)
  const fBase = floorMat.color.clone(), lit = new THREE.Color(0.9, 0.85, 1.4)
  return (flash) => {
    mats.forEach((m, q) => m.color.copy(base[q]!).lerp(lit, Math.min(1, flash * 0.7)))
    floorMat.color.copy(fBase).lerp(lit, Math.min(1, flash * 0.6))
  }
}

/** Lightning striking out in the storm: forked bolts that blaze for a moment and are gone. */
function farStrikes(k: BuildKit): (t: number) => void {
  const mat = new THREE.LineBasicMaterial({ color: new THREE.Color(3, 3.1, 3.6), toneMapped: false })
  const bolts: { m: THREE.LineSegments; until: number }[] = []
  for (let q = 0; q < 10; q++) {
    const a = Math.random() * Math.PI * 2, r = R0 + 450 + Math.random() * 900
    const seg: number[] = []
    const branch = (x: number, y: number, z: number, len: number, depth: number): void => {
      for (let s = 0; s < len; s++) {
        const nx = x + (Math.random() - 0.5) * 50, ny = y - 20 - Math.random() * 30, nz = z + (Math.random() - 0.5) * 50
        seg.push(x, y, z, nx, ny, nz)
        if (depth < 2 && Math.random() < 0.25) branch(nx, ny, nz, 3 + Math.floor(Math.random() * 4), depth + 1)
        x = nx; y = ny; z = nz
      }
    }
    branch(Math.cos(a) * r, 560, Math.sin(a) * r, 16, 0)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3))
    const m = new THREE.LineSegments(g, mat)
    m.visible = false
    m.userData['keep'] = true
    k.root.add(m)
    bolts.push({ m, until: 0 })
  }
  let now = 0
  k.onFrame((f: FrameInfo) => {
    now = f.time
    for (const b of bolts) b.m.visible = now < b.until && Math.sin(now * 70) > -0.3
  })
  return (t) => {
    const b = bolts[Math.floor(Math.random() * bolts.length)]!
    b.until = t + 0.25 + Math.random() * 0.2
  }
}

/**
 * The storm strikes the road ahead. Every few seconds a strike picks a spot a
 * little way ahead of one of the cars (somewhere new each time, so no lap is
 * the same): first a flickering leader comes down out of the cloud onto it,
 * then the bolt lands. Where one of the dark Strike branches leaves the road,
 * the strike lights it up as a shortcut for a few seconds; anywhere else it
 * breaks the road, leaving a gap with a launch just before it to jump it.
 * A car right under a strike isn't hurt: it gets a burst of speed.
 * Returns true on the frame a strike lands (for the flash).
 */
function stormStrikes(k: BuildKit, c: Circuit, branches: Circuit[], U: { uT: { value: number }; uFlash: { value: number } }, cut: { value: THREE.Vector2 }): (f: FrameInfo, mode: number) => boolean {
  const n = c.count
  // the dark strike branches: drawn but out, shut, until struck
  const lanes = branches.map((br) => {
    const fade = { value: 0 }
    const sparks = boltRoad(k, br, 0, br.count, U, fade, null, false)
    for (let i = 40; i < br.count - 40; i++) br.railL[i] = br.railR[i] = true
    br.shut = true
    br.gap.fill(true)
    if (br.join) br.join.odds = 0
    sparks.visible = false
    return { br, fade, sparks, until: -1 }
  })
  // the leader and the strike: a jagged line from the cloud to the spot
  const boltMat = new THREE.LineBasicMaterial({ color: new THREE.Color(2.6, 2.8, 3.6), toneMapped: false, transparent: true })
  const leader = new THREE.LineSegments(new THREE.BufferGeometry(), boltMat)
  leader.frustumCulled = false
  leader.visible = false
  leader.userData['keep'] = true
  k.root.add(leader)
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.4, 3.4), transparent: true, opacity: 0.7, toneMapped: false, depthWrite: false, side: THREE.DoubleSide })
  const ring = new THREE.Mesh(new THREE.RingGeometry(7, 8.4, 48).rotateX(-Math.PI / 2), ringMat)
  ring.visible = false
  ring.userData['keep'] = true
  k.root.add(ring)
  // the launch strip before a break: bright chevrons on the road
  const padMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 2.6, 3.4), transparent: true, opacity: 0.85, toneMapped: false, depthWrite: false, side: THREE.DoubleSide })
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), padMat)
  pad.visible = false
  pad.userData['keep'] = true
  k.root.add(pad)
  const draw = (from: THREE.Vector3, to: THREE.Vector3) => {
    const seg: number[] = []
    let x = from.x, y = from.y, z = from.z
    const steps = 14
    for (let s = 1; s <= steps; s++) {
      const u = s / steps, j = s === steps ? 0 : 1
      const nx = from.x + (to.x - from.x) * u + (Math.random() - 0.5) * 18 * j, ny = from.y + (to.y - from.y) * u, nz = from.z + (to.z - from.z) * u + (Math.random() - 0.5) * 18 * j
      seg.push(x, y, z, nx, ny, nz)
      if (Math.random() < 0.35 && s < steps - 1) seg.push(nx, ny, nz, nx + (Math.random() - 0.5) * 30, ny - 10 - Math.random() * 20, nz + (Math.random() - 0.5) * 30)
      x = nx; y = ny; z = nz
    }
    leader.geometry.dispose()
    leader.geometry = new THREE.BufferGeometry()
    leader.geometry.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3))
  }
  // what the storm is doing: waiting, warning (the leader coming down), or a road broken
  type Plan = { kind: 'break'; i0: number; i1: number } | { kind: 'lane'; lane: (typeof lanes)[number] }
  let state: 'wait' | 'warn' = 'wait', t = 0, next = 6, plan: Plan | null = null
  const at = new THREE.Vector3(), sky = new THREE.Vector3()
  let broken: { i0: number; i1: number; until: number } | null = null
  const launched = new Set<object>()
  // where a break may go: not near the line, a fork, a jump or another break
  const free = (i0: number, i1: number): boolean => {
    for (let i = i0 - 40; i <= i1 + 20; i++) { const j = ((i % n) + n) % n; if (c.gap[j] || j < 60 || j > n - 40) return false }
    for (const b of c.branches) for (const e of [b.join!.from, b.join!.to]) { const d = Math.min(Math.abs(e - i0), n - Math.abs(e - i0)); if (d < 90) return false }
    // only on a straight, level stretch: launched off a bend or up a climb a car misses the far side
    const ta = c.tangents[(i0 - 24 + n) % n]!, tb = c.tangents[(i1 + 10) % n]!
    if (ta.x * tb.x + ta.z * tb.z < 0.985) return false
    if (c.samples[(i1 + 2) % n]!.y > c.samples[(i0 - 1 + n) % n]!.y + 0.5) return false
    return true
  }
  return (f, mode) => {
    let landed = false
    t += f.dt
    // a break heals after a few seconds
    if (broken && f.time > broken.until) {
      for (let i = broken.i0; i <= broken.i1; i++) c.gap[i] = false
      broken = null
      cut.value.set(-9, -9)
      pad.visible = false
      landed = true
    }
    // a struck lane goes dark again once its time is up and nobody is on it
    for (const ln of lanes) {
      if (ln.until < 0) continue
      const riding = f.racers.some((o) => o.racer.path === ln.br && !o.racer.finished)
      if (f.time > ln.until - 2) { ln.br.shut = true; if (ln.br.join) ln.br.join.odds = 0 }
      if (f.time > ln.until - 2 && f.time < ln.until) ln.fade.value = Math.random() < 0.55 ? 1 : 0.08
      if (f.time >= ln.until && !riding) { ln.until = -1; ln.br.gap.fill(true); ln.fade.value = 0; ln.sparks.visible = false }
      else if (f.time >= ln.until) ln.fade.value = 0.55 + 0.2 * Math.sin(f.time * 30)
    }
    if (state === 'wait' && t > next && f.racers.length && !broken) {
      // a spot a little ahead of one of the cars on the main bolt
      const who = f.racers[Math.floor(Math.random() * f.racers.length)]!.racer
      const ahead = who.path === c ? who.pi : c.track(who.car.position.x, who.car.position.z, 0, n)
      const idle = lanes.filter((ln) => ln.until < 0)
      // a dark lane whose entry is coming up for that car: strike it open
      const lane = idle.find((ln) => { const d = (ln.br.join!.from - ahead + n) % n; return d > 70 && d < 260 })
      if (lane && Math.random() < 0.6) {
        plan = { kind: 'lane', lane }
        at.copy(c.samples[(lane.br.join!.from + 6) % n]!)
      } else {
        const i0 = (ahead + 110 + Math.floor(Math.random() * 90)) % n, i1 = i0 + 9
        if (i1 >= n || !free(i0, i1)) { t = next - 0.5; return false }
        plan = { kind: 'break', i0, i1 }
        at.copy(c.samples[i0 + 7]!)
      }
      sky.set(at.x + (Math.random() - 0.5) * 80, at.y + 260, at.z + (Math.random() - 0.5) * 80)
      draw(sky, at)
      ring.position.set(at.x, at.y + 0.2, at.z)
      state = 'warn'
      t = 0
    }
    if (state === 'warn' && plan) {
      // the leader flickering down: a faint, broken line and a ring on the road
      const WARN = 1.4
      leader.visible = Math.random() < 0.6
      boltMat.opacity = 0.25 + 0.3 * Math.random()
      ring.visible = true
      ring.scale.setScalar(1 + 0.2 * Math.sin(f.time * 20))
      if (t >= WARN) {
        // the strike lands
        draw(sky, at)
        boltMat.opacity = 1
        leader.visible = true
        landed = true
        if (plan.kind === 'lane') {
          const ln = plan.lane
          ln.br.gap.fill(false)
          ln.br.shut = false
          if (ln.br.join) ln.br.join.odds = 0.6
          ln.fade.value = 2.2
          ln.sparks.visible = true
          ln.until = f.time + (mode === 2 ? 6 : 8)
          k.announce('THE STORM STRUCK A NEW BOLT')
        } else {
          const { i0, i1 } = plan
          for (let i = i0; i <= i1; i++) c.gap[i] = true
          cut.value.set(i0 - 0.5, i1 + 0.5)
          broken = { i0, i1, until: f.time + (mode === 2 ? 5 : 6.5) }
          launched.clear()
          // the launch strip: sixteen metres of chevrons just before the gap
          const a = c.samples[i0 - 12]!, b = c.samples[i0 - 1]!, tt = c.tangents[i0 - 6]!
          pad.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + 0.15, (a.z + b.z) / 2)
          pad.scale.set(c.widths[i0]! - 2, a.distanceTo(b), 1)
          pad.rotation.set(-Math.PI / 2, 0, Math.atan2(-tt.x, -tt.z))
          pad.visible = true
        }
        // anyone right under it gets a burst of speed
        for (const o of f.racers) if (o.racer.car.position.distanceTo(at) < 14) { o.racer.car.kick(1.2); o.racer.events?.boosted(o.racer) }
        state = 'wait'
        t = 0
        next = (mode === 2 ? 3.5 : mode === 1 ? 4.5 : 6) + Math.random() * 3
        plan = null
      }
    } else if (leader.visible && state === 'wait') {
      // the strike's afterglow fades
      boltMat.opacity = Math.max(0, boltMat.opacity - f.dt * 3)
      if (boltMat.opacity <= 0.02) { leader.visible = false; ring.visible = false }
    }
    // the launch before a break: anyone running onto the strip is thrown over the gap
    if (broken) {
      padMat.opacity = 0.6 + 0.3 * Math.sin(f.time * 16)
      for (const o of f.racers) {
        const r = o.racer
        if (r.path !== c || r.air || launched.has(r)) continue
        if (r.pi >= broken.i0 - 6 && r.pi < broken.i0) {
          launched.add(r)
          r.car.setSpeed(Math.max(r.car.getSpeed(), 46))
          r.launch(13, false)
        }
      }
    }
    return landed
  }
}
