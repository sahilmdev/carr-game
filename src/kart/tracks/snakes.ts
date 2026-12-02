import * as THREE from 'three'
import { canvasTexture } from '../../game/biomes/kit'
import { Mesher } from '../art/arch'
import type { BuildKit, FrameInfo, TrackDef, TrackPoint } from '../types'
import type { Circuit } from '../Circuit'
import { cloudTexture, findGap, gantry, movingDeck } from './parts'

/*
 * Snakes and Ladders Sky: a board game the size of a city, floating in the
 * clouds. You race across its squares, climb the ladders (steep straight
 * ramps between giant wooden stiles), and come down on the snakes: their
 * bodies are the road, alive, writhing under you, and their heads carry you
 * down fast. The second snake passes high over the first.
 *
 * Lap 2: the snakes writhe harder. Last lap: they lift their bodies in a great
 * hump, and the way down becomes a rollercoaster.
 */
const B = { deck: 'mirror', rail: '', w: 22 } as const // across the board's squares (the board is the road)
const L = { raised: true, deck: 'wood', rail: 'LR', w: 18 } as const // a ladder or a bridge in the air
const G = { raised: true, gap: true, rail: '', w: 18 } as const // a snake's body (drawn and driven as moving decks)
const POINTS: TrackPoint[] = [
  // 0: along the bottom row
  [-250, 0, -440, { ...B, w: 26 }],
  [0, 0, -450, { ...B, pad: 0 }],
  [250, 0, -440, { ...B, items: true }],
  [400, 0, -400, { ...B }],
  // 4: ladder one, up the east side
  [450, 0.5, -290, { ...L }],
  [450, 30, -160, { ...L }],
  [450, 60, -30, { ...L }],
  [430, 64, 80, { ...L }],
  // 8: onto the first snake's head, and down its body
  [340, 66, 150, { ...L, pad: 0 }],
  [230, 56, 124, { ...G }],
  [110, 46, 146, { ...G }],
  [-10, 36, 108, { ...G }],
  [-130, 26, 146, { ...G }],
  [-250, 14, 108, { ...G }],
  [-350, 3, 160, { ...L, rail: '' }],
  // 15: up the west side of the board
  [-430, 0, 260, { ...B }],
  [-400, 0, 400, { ...B, items: true }],
  // 17: ladder two, along the top row, and up into the sky
  [-280, 0.5, 450, { ...L }],
  [-140, 26, 450, { ...L }],
  [0, 52, 450, { ...L }],
  [140, 70, 440, { ...L, items: true }],
  [240, 86, 360, { ...L }],
  // 22: the second snake's head, and the long way down, over the first
  [230, 92, 250, { ...L, pad: 0 }],
  [130, 82, 170, { ...G }],
  [20, 70, 60, { ...G }],
  [-80, 56, -60, { ...G }],
  [-180, 42, -150, { ...G }],
  [-260, 28, -250, { ...G }],
  [-320, 14, -330, { ...L, rail: '' }],
  // 29: back down onto the board and round to the line
  [-390, 4, -360, { ...L, rail: '' }],
  [-440, 0, -420, { ...B }],
]
const HALF = 520

export const snakes: TrackDef = {
  id: 'snakes',
  biome: 'fantasy',
  roadside: { skip: true },
  name: 'Snakes and Ladders',
  news: ['THE SNAKES ARE RESTLESS', 'THE SNAKES RISE UP'],
  ambience: 'sky',
  width: 20,
  bank: 2,
  shoulder: 2,
  accent: 0xffc83a,
  booms: false,
  rails: 'wood',
  piers: 'none',
  deck: 'wood',
  sea: -1000,
  groundBelow: 1e6,
  farY: -1e6,
  road: { lines: 'plain', grime: 0x6a4a2a, edgeLine: 0xfff2c8, lift: 0.1 },
  terrain: { layers: ['grass_01', 'grass_01', 'grass_01', 'grass_01'], tile: [20, 20, 20, 20], tints: [0xffffff, 0xffffff, 0xffffff, 0xffffff] },
  look: {
    tod: 'morning', generatedSky: true, top: [0.14, 0.36, 0.9], horizon: [0.7, 0.84, 1.0], mix: 1,
    fog: [0.76, 0.85, 0.97], fogDensity: 0.00024, fogBase: -120, fogFall: 0.01, sunGlow: 0.6, shafts: 0.25,
    exposure: 0.92, sun: 1.4, hemi: 0.95, bloom: 0.15, env: 0.9,
    grade: [1.12, 1.08, 0.004, 0.004, 0.006, 1.02, 1.0, 1.0, 0.2],
  },
  intro: [
    { a: [-700, 260, -900], b: [700, 240, -900], la: [0, 0, 0], lb: [0, 0, 0] },
    { a: [500, 90, 260], b: [380, 80, 240], la: [230, 56, 80], lb: [0, 36, 100] },
    { a: [0, 160, 700], b: [300, 150, 640], la: [230, 92, 250], lb: [0, 70, 60] },
  ],
  points: POINTS,
  branches: [{
    // the first snake's tail, moved: from lap 2 it lands further on, on the west side
    // (nearer the second ladder), and the landing square glows before you ride it
    name: 'Long tail', from: 7, to: 16, odds: 0,
    points: [
      [400, 66, 210, { ...L, pad: 0 }],
      [320, 60, 270, { ...G }],
      [190, 50, 305, { ...G }],
      [50, 40, 330, { ...G }],
      [-90, 28, 350, { ...G }],
      [-225, 14, 378, { ...G }],
      [-330, 3, 395, { ...L, rail: '' }],
    ],
  }],
  ground: (x, z) => (Math.abs(x) < HALF && Math.abs(z) < HALF ? 0 : -400),
  // never down into the board (the curve dipped under it at the feet of the ramps)
  roadFloor: (x, z) => (Math.abs(x) < HALF + 12 && Math.abs(z) < HALF + 12 ? 0.04 : null),
  surfaceAt: () => 'concrete',
  async build(k) {
    const { circuit: c, root } = k
    gantry(k, 'Snakes and Ladders', '#ffc83a')
    board(k, c)
    ladders(k, c)
    const s1 = snake(k, c, 110, 146, ['#3fbf4a', '#f2d23a', '#1e6a2a'], 11)
    const s2 = snake(k, c, -80, -60, ['#e2453a', '#ffd84a', '#7a1a20'], 12)
    const tailRoad = c.branches[0]!
    const s3 = snake(k, tailRoad, 50, 330, ['#8a5ae0', '#7ae0d8', '#3a1a6a'], 11)
    const decor = playthings(k)
    const tokens = boardTokens(k, c)
    const glowSq = landingGlow(k, tailRoad)
    s1(0, 0)
    s2(3, 0)
    s3(1.5, 0)
    let wasOpen = false
    // the sea of cloud the board floats on
    const tex = cloudTexture().clone()
    tex.needsUpdate = true
    tex.repeat.set(14, 14)
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, color: 0xc8d6ea, transparent: true, opacity: 0.95 }))
    sea.position.y = -160
    sea.userData['keep'] = true
    root.add(sea)
    const under = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xa8bcd8 }))
    under.position.y = -175
    under.userData['keep'] = true
    root.add(under)
    k.onFrame((f: FrameInfo) => {
      const mode = f.totalLaps > 1 && f.lap >= f.totalLaps ? 2 : f.lap >= 2 ? 1 : 0
      s1(f.time, mode)
      s2(f.time + 3, mode)
      // the moved tail: open from lap 2, its landing square glowing; it only goes once nobody is on it
      const open = f.lap >= 2
      const riding = f.racers.some((o) => o.racer.path === tailRoad && !o.racer.finished)
      tailRoad.shut = !open
      if (tailRoad.join) tailRoad.join.odds = open ? 0.5 : 0
      s3.shown(open || riding)
      if (open || riding) s3(f.time + 1.5, mode)
      glowSq(f.time, open)
      if (open && !wasOpen) k.announce("THE SNAKE'S TAIL HAS MOVED")
      wasOpen = open
      tokens(f)
      decor(f.time)
    })
  },
}

/** The board: a hundred squares, numbered, with the road painted across it as a board-game path. */
function board(k: BuildKit, c: Circuit): void {
  const S = 2048, sq = S / 10
  const colors = ['#f6e7c1', '#ef6a5a', '#f6e7c1', '#5ab0ef', '#f6e7c1', '#7ad06a', '#f6e7c1', '#ffd04a']
  const tex = canvasTexture(S, S, (g) => {
    for (let r = 0; r < 10; r++) for (let q = 0; q < 10; q++) {
      g.fillStyle = colors[(r * 3 + q) % colors.length]!
      g.fillRect(q * sq, r * sq, sq, sq)
      g.strokeStyle = 'rgba(80,50,20,0.55)'
      g.lineWidth = 6
      g.strokeRect(q * sq + 3, r * sq + 3, sq - 6, sq - 6)
      // numbered 1 to 100 from the bottom left, snaking up the rows
      const row = 9 - r, n = row * 10 + (row % 2 ? 9 - q : q) + 1
      g.fillStyle = 'rgba(70,40,20,0.7)'
      g.font = 'bold 64px sans-serif'
      g.textAlign = 'left'
      g.textBaseline = 'top'
      g.fillText(String(n), q * sq + 16, r * sq + 12)
    }
    // the road across it: a board-game path with a dark edge
    const px = (x: number) => ((x + HALF) / (HALF * 2)) * S, pz = (z: number) => ((z + HALF) / (HALF * 2)) * S, k1 = S / (HALF * 2)
    const runs: THREE.Vector3[][] = []
    let run: THREE.Vector3[] = []
    for (let i = 0; i <= c.count; i++) {
      const p = c.samples[i % c.count]!
      if (p.y < 1.2 && !c.raised[i % c.count]) run.push(p)
      else if (run.length) { runs.push(run); run = [] }
    }
    if (run.length) runs.push(run)
    for (const [lw, col] of [[c.widths[0]! + 2.4, '#5a3a1a'], [c.widths[0]! - 0.4, '#fff6dc']] as const) {
      g.strokeStyle = col
      g.lineWidth = lw * k1
      g.lineCap = 'round'
      g.lineJoin = 'round'
      for (const r of runs) { g.beginPath(); r.forEach((p, n) => (n ? g.lineTo(px(p.x), pz(p.z)) : g.moveTo(px(p.x), pz(p.z)))); g.stroke() }
    }
    // footprints of a pawn's hops along it
    g.fillStyle = 'rgba(240,160,40,0.5)'
    for (const r of runs) for (let n = 0; n < r.length; n += 16) { g.beginPath(); g.arc(px(r[n]!.x), pz(r[n]!.z), 1.6 * k1, 0, 7); g.fill() }
  })
  tex.anisotropy = 8
  const top = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }))
  top.position.y = 0.02
  top.receiveShadow = true
  top.userData['keep'] = true
  k.root.add(top)
  // its thickness: a wooden slab with a gold trim, and the underside
  const m = new Mesher()
  for (const [x, z, w, d] of [[0, HALF + 3, HALF * 2 + 12, 6], [0, -HALF - 3, HALF * 2 + 12, 6], [HALF + 3, 0, 6, HALF * 2], [-HALF - 3, 0, 6, HALF * 2]] as const) {
    m.box(w, 26, d, x, -12.5, z, 0x8a4a22)
    m.box(w + 0.4, 1.6, d + 0.4, x, 0.2, z, 0xf0c040)
  }
  m.box(HALF * 2, 2, HALF * 2, 0, -25, 0, 0x6a3a1a)
  const slab = new THREE.Mesh(m.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }))
  slab.userData['keep'] = true
  k.root.add(slab)
}

/** The ladders: great wooden stiles either side of the climbs, rungs under the deck sticking out past them. */
function ladders(k: BuildKit, c: Circuit): void {
  const m = new Mesher()
  const at = (n: number) => c.track(POINTS[n]![0], POINTS[n]![2], 0, c.count, POINTS[n]![1])
  for (const [a, b] of [[4, 6], [17, 19]] as const) {
    const i0 = at(a), i1 = at(b)
    for (let i = i0; i < i1; i += 2) {
      const p = c.samples[i]!, q = c.samples[i + 2]!, r = c.rights[i]!, half = c.widths[i]! / 2
      const len = p.distanceTo(q) + 0.3, pitch = Math.atan2(q.y - p.y, Math.hypot(q.x - p.x, q.z - p.z)), yaw = Math.atan2(q.x - p.x, q.z - p.z)
      for (const sd of [-1, 1]) {
        const o = half + 2.4
        m.add(new THREE.BoxGeometry(2.6, 2.6, len), new THREE.Matrix4().compose(new THREE.Vector3((p.x + q.x) / 2 + r.x * sd * o, (p.y + q.y) / 2 - 0.4, (p.z + q.z) / 2 + r.z * sd * o), new THREE.Quaternion().setFromEuler(new THREE.Euler(-pitch, yaw, 0, 'YXZ')), new THREE.Vector3(1, 1, 1)), 0xb8783a)
      }
      if ((i - i0) % 6 === 0) {
        const yaw2 = Math.atan2(r.x, r.z)
        m.add(new THREE.CylinderGeometry(0.9, 0.9, half * 2 + 10, 10).rotateX(Math.PI / 2), new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y - 1.4, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw2, 0)), new THREE.Vector3(1, 1, 1)), 0xd89a52)
      }
    }
  }
  const mesh = new THREE.Mesh(m.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }))
  mesh.castShadow = true
  mesh.userData['keep'] = true
  k.root.add(mesh)
}

/**
 * A snake whose body is the road across one gap: a chain of decks you drive
 * on, lying along the road's line, with heights that ripple down its length.
 * Its body is drawn round the decks (flat-backed, scaled, banded), its head at
 * the top where the road runs onto its crown, its tail tapering away at the
 * bottom. Returns how to move it: 0 a gentle ripple, 1 harder, 2 a great hump.
 */
type Snake = ((t: number, mode: number) => void) & { shown: (on: boolean) => void }
function snake(k: BuildKit, c: Circuit, gx: number, gz: number, cols: [string, string, string], width: number): Snake {
  const g = findGap(c, gx, gz)
  const lip = g.i0 - 1, land = g.i1 + 1
  const STEP = 5
  const J: number[] = []
  for (let i = lip; i < land; i += STEP) J.push(i)
  J.push(land)
  const n = J.length - 1
  const W = c.widths[g.i0]! + 1
  const decks = Array.from({ length: n }, () => {
    const d = movingDeck(k, W, 10, 0x3a8a3a, 0x3a8a3a, 0.4)
    d.mesh.visible = false
    return d
  })
  const total = J.length > 1 ? J.reduce((s, i, q) => (q ? s + c.samples[i]!.distanceTo(c.samples[J[q - 1]!]!) : 0), 0) : 1
  const U = J.map((_, q) => q / n)
  // the road line over the snake rides with its body (so the rails and the rivals stay with it); low rails along its flanks
  const base = new Float32Array(land - lip + 1)
  for (let i = lip; i <= land; i++) { base[i - lip] = c.samples[i]!.y; c.railL[i] = c.railR[i] = true }
  const Y = new Float32Array(J.length)
  // the body: rings round the chain, rebuilt as it moves
  const SUB = 3, RAD = 22, RINGS = n * SUB + 1
  const pos = new Float32Array(RINGS * (RAD + 1) * 3), uv = new Float32Array(RINGS * (RAD + 1) * 2), idx: number[] = []
  for (let r = 0; r < RINGS; r++) for (let s = 0; s <= RAD; s++) {
    uv[(r * (RAD + 1) + s) * 2] = (r / (RINGS - 1)) * (total / 44)
    uv[(r * (RAD + 1) + s) * 2 + 1] = s / RAD
    if (r > 0 && s < RAD) { const a = (r - 1) * (RAD + 1) + s, b = r * (RAD + 1) + s; idx.push(a, b, a + 1, a + 1, b, b + 1) }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  geo.setIndex(idx)
  const skin = scales(cols)
  // glossy, like a real snake's skin: a clear coat over the scales
  const body = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ map: skin, roughness: 0.42, metalness: 0.0, clearcoat: 0.8, clearcoatRoughness: 0.25, sheen: 0.4, sheenColor: new THREE.Color(cols[1]) }))
  body.castShadow = true
  body.frustumCulled = false
  body.userData['keep'] = true
  k.root.add(body)
  // the head, facing back up the road toward whoever comes, its crown level with the road
  const head = snakeHead(W, width, cols)
  k.root.add(head.group)
  const p0 = c.samples[lip]!, t0 = c.tangents[lip]!
  head.group.position.set(p0.x, p0.y, p0.z)
  head.group.rotation.y = Math.atan2(t0.x, t0.z)
  const tmp = new THREE.Vector3(), fwd = new THREE.Vector3()
  let on = true
  const move = (t: number, mode: number): void => {
    const A = mode === 2 ? 2.5 : mode === 1 ? 3.6 : 2.0, waves = total / 150
    const hump = mode === 2 ? 13 * (0.5 - 0.5 * Math.cos(t * 0.45)) : 0
    for (let q = 0; q < J.length; q++) {
      const u = U[q]!, env = Math.pow(Math.sin(Math.PI * u), 0.8)
      Y[q] = base[J[q]! - lip]! + env * A * Math.sin(u * waves * Math.PI * 2 - t * 1.4) + hump * Math.exp(-(((u - 0.5) / 0.16) ** 2))
    }
    for (let q = 0; q < n; q++) {
      const a = c.samples[J[q]!]!, b = c.samples[J[q + 1]!]!
      const len = Math.hypot(b.x - a.x, b.z - a.z)
      decks[q]!.pl.hz = len / 2 + 0.7
      decks[q]!.set((a.x + b.x) / 2, (a.z + b.z) / 2, Math.atan2(b.x - a.x, b.z - a.z), Y[q]!, Y[q + 1]!, 0, 0)
      const span = J[q + 1]! - J[q]!
      for (let i = J[q]! + (q ? 1 : 1); i < J[q + 1]!; i++) c.samples[i]!.y = Y[q]! + (Y[q + 1]! - Y[q]!) * (i - J[q]!) / span
    }
    // the body round the decks: flat on top where you drive, round beneath, tapering to the tail
    for (let r = 0; r < RINGS; r++) {
      const q = Math.min(n - 1, Math.floor(r / SUB)), f = r / SUB - q
      const a = c.samples[J[q]!]!, b = c.samples[J[q + 1]!]!
      const y = Y[q]! + (Y[q + 1]! - Y[q]!) * f
      tmp.set(a.x + (b.x - a.x) * f, y, a.z + (b.z - a.z) * f)
      const ii = Math.min(c.count - 1, J[q]! + Math.round(f * STEP)), rt = c.rights[ii]!
      fwd.set(b.x - a.x, Y[q + 1]! - Y[q]!, b.z - a.z).normalize()
      const u = r / (RINGS - 1), taper = u > 0.86 ? Math.max(0.25, 1 - (u - 0.86) / 0.14 * 0.75) : 1
      const hw = (W / 2 + 0.6) * taper, hh = width * taper
      for (let s = 0; s <= RAD; s++) {
        const a2 = (s / RAD) * Math.PI * 2, ca = Math.cos(a2), sa = Math.sin(a2)
        // a superellipse: wide and flat over the back, deep below
        const ex = Math.sign(ca) * Math.pow(Math.abs(ca), 0.45), ey = sa > 0 ? Math.pow(sa, 0.3) * 0.18 : sa
        const lat = ex * hw, up = (ey - 0.18) * hh * 0.95 - 0.35
        const o = (r * (RAD + 1) + s) * 3
        pos[o] = tmp.x + rt.x * lat
        pos[o + 1] = tmp.y + up
        pos[o + 2] = tmp.z + rt.z * lat
      }
    }
    geo.attributes['position']!.needsUpdate = true
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    head.anim(t)
  }
  return Object.assign(move, {
    // gone (a moved tail that is not out this lap): hidden, and its decks dropped out of the way
    shown: (v: boolean) => {
      if (v === on) return
      on = v
      body.visible = v
      head.group.visible = v
      if (!v) for (const d of decks) d.set(0, 0, 0, -600, -600, 0, 0)
    },
  })
}

/** A snake's scales: banded in its two colours, a diamond pattern down the back, every scale outlined. */
function scales(cols: [string, string, string]): THREE.CanvasTexture {
  const tex = canvasTexture(1024, 512, (g, w, h) => {
    // shaded round the body: darker down the flanks, lighter along the back
    const base = g.createLinearGradient(0, 0, 0, h)
    base.addColorStop(0, cols[2]); base.addColorStop(0.25, cols[0]); base.addColorStop(0.5, cols[2])
    base.addColorStop(0.75, cols[0]); base.addColorStop(1, cols[2])
    g.fillStyle = base
    g.fillRect(0, 0, w, h)
    // soft bands round it, edged in the dark colour
    for (let x = 0; x < w; x += 256) {
      g.fillStyle = cols[2]; g.fillRect(x + 150, 0, 62, h)
      g.fillStyle = cols[1]; g.fillRect(x + 158, 0, 46, h)
    }
    // a chain of linked diamonds down the back, each with a pale heart
    for (let x = 0; x < w; x += 128) {
      const cy = h * 0.25
      g.fillStyle = cols[2]; g.beginPath(); g.moveTo(x + 64, cy - 54); g.lineTo(x + 116, cy); g.lineTo(x + 64, cy + 54); g.lineTo(x + 12, cy); g.closePath(); g.fill()
      g.fillStyle = cols[1]; g.beginPath(); g.moveTo(x + 64, cy - 30); g.lineTo(x + 92, cy); g.lineTo(x + 64, cy + 30); g.lineTo(x + 36, cy); g.closePath(); g.fill()
    }
    // overlapping scales, each lit along its top edge
    for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? 9 : 0; x < w; x += 18) {
      g.strokeStyle = 'rgba(0,0,0,0.28)'; g.lineWidth = 2.5
      g.beginPath(); g.arc(x, y, 9, 0.15, Math.PI - 0.15); g.stroke()
      g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 1.5
      g.beginPath(); g.arc(x, y - 2, 8, Math.PI + 0.5, Math.PI * 2 - 0.5); g.stroke()
    }
    // the pale belly
    const gr = g.createLinearGradient(0, h * 0.55, 0, h * 0.95)
    gr.addColorStop(0, 'rgba(255,240,190,0)')
    gr.addColorStop(0.5, 'rgba(255,240,190,0.85)')
    gr.addColorStop(1, 'rgba(255,240,190,0)')
    g.fillStyle = gr
    g.fillRect(0, h * 0.55, w, h * 0.4)
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

/** A cartoon snake's head: broad and flat, its crown level with the road, big eyes either side, a forked tongue flicking out beneath. */
function snakeHead(W: number, deep: number, cols: [string, string, string]): { group: THREE.Group; anim: (t: number) => void } {
  const group = new THREE.Group()
  const skin = new THREE.MeshPhysicalMaterial({ color: cols[0], roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.25 })
  // the skull: a squashed sphere, its top just under the road, reaching back down the road toward you
  const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), skin)
  skull.scale.set(W / 2 + 3, deep * 0.55, 22)
  skull.position.set(0, -deep * 0.55 - 1.1, 4)
  group.add(skull)
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), new THREE.MeshStandardMaterial({ color: 0xffe8b0, roughness: 0.5 }))
  jaw.scale.set(W / 2 + 1.5, deep * 0.32, 19)
  jaw.position.set(0, -deep * 0.95 - 0.6, 2)
  group.add(jaw)
  // eyes, out beside the road
  // eyes, out beside the road: glossy amber with a snake's slit pupil, a glint, and a heavy brow over each
  const iris = new THREE.MeshPhysicalMaterial({ color: 0xffb020, emissive: 0x6a3a00, emissiveIntensity: 0.6, roughness: 0.1, clearcoat: 1 })
  const black = new THREE.MeshStandardMaterial({ color: 0x080808, roughness: 0.1 })
  const shine = new THREE.MeshBasicMaterial({ color: 0xffffff })
  const lids: THREE.Mesh[] = []
  for (const sd of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(3.6, 32, 20), iris)
    e.position.set(sd * (W / 2 + 3.5), -1.6, -2)
    // the slit: a tall thin pupil on the front of the eye
    const p = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), black)
    p.scale.set(0.5, 2.6, 0.5)
    p.position.set(sd * (W / 2 + 4.2), -1.5, -5.2)
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), shine)
    glint.position.set(sd * (W / 2 + 3.4), -0.2, -5.4)
    const lid = new THREE.Mesh(new THREE.SphereGeometry(3.9, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), skin)
    lid.position.copy(e.position)
    lids.push(lid)
    const brow = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10), skin)
    brow.scale.set(4.4, 1.3, 3.2)
    brow.position.set(sd * (W / 2 + 3.2), 1.6, -1.4)
    brow.rotation.z = sd * -0.25
    group.add(e, p, glint, lid, brow)
    // a nostril near the tip of the snout
    const nos = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), black)
    nos.scale.set(1, 0.6, 1.4)
    nos.position.set(sd * 3.2, -1.6, -17.6)
    group.add(nos)
  }
  // the forked tongue, flicking out from under the jaw (below the road)
  const tongue = new THREE.Group()
  const tm = new THREE.MeshStandardMaterial({ color: 0xe0203a, roughness: 0.4 })
  const stem = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.4, 12), tm)
  stem.position.z = -6
  tongue.add(stem)
  for (const sd of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.4, 5), tm)
    f.position.set(sd * 1.2, 0, -13.5)
    f.rotation.y = sd * 0.45
    tongue.add(f)
  }
  tongue.position.set(0, -deep * 0.85, -30)
  group.add(tongue)
  group.traverse((o) => { o.userData['keep'] = true })
  return {
    group,
    anim: (t) => {
      const flick = Math.max(0, Math.sin(t * 2.2))
      tongue.scale.z = 0.3 + flick * 0.9
      tongue.position.z = -26 - flick * 6
      const blink = (t % 5) < 0.15 ? 1 : 0
      for (const l of lids) l.rotation.x = blink ? 0 : -1.2
    },
  }
}

/** Giant dice tumbling through the sky and pawns standing on the board, all clear of the road. */
function playthings(k: BuildKit): (t: number) => void {
  const pips = (n: number) => canvasTexture(256, 256, (g, w) => {
    g.fillStyle = '#fbfbf4'
    g.fillRect(0, 0, w, w)
    g.fillStyle = '#c0202a'
    const spots: Record<number, [number, number][]> = { 1: [[0.5, 0.5]], 2: [[0.25, 0.25], [0.75, 0.75]], 3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]], 4: [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]], 5: [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]], 6: [[0.25, 0.22], [0.75, 0.22], [0.25, 0.5], [0.75, 0.5], [0.25, 0.78], [0.75, 0.78]] }
    for (const [x, y] of spots[n]!) { g.beginPath(); g.arc(x * w, y * w, w * 0.09, 0, 7); g.fill() }
  })
  const faces = [1, 6, 2, 5, 3, 4].map((n) => new THREE.MeshStandardMaterial({ map: pips(n), roughness: 0.25 }))
  const dice: { m: THREE.Mesh; spin: THREE.Vector3; y: number; ph: number }[] = []
  const dieG = new THREE.BoxGeometry(1, 1, 1, 1, 1, 1)
  for (const [x, y, z, s] of [[-760, 120, -200, 70], [780, 160, 300, 90], [0, 260, 900, 80], [-300, 210, 820, 50], [600, 90, -800, 60], [-900, 180, 500, 75]] as const) {
    const m = new THREE.Mesh(dieG, faces)
    m.scale.setScalar(s)
    m.position.set(x, y, z)
    m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6)
    m.userData['keep'] = true
    k.root.add(m)
    dice.push({ m, spin: new THREE.Vector3(Math.random() * 0.2, Math.random() * 0.25, Math.random() * 0.15), y, ph: Math.random() * 6 })
  }
  // pawns: smooth turned pieces standing on squares well away from the road
  const prof = [[0, 0], [16, 0], [16, 3], [12, 5], [8, 14], [6, 30], [10, 33], [6, 36], [9, 42], [7.5, 48], [0, 49]].map(([r, y]) => new THREE.Vector2(r!, y!))
  const pawnG = new THREE.LatheGeometry(prof, 40)
  let placed = 0
  const tints = [0xe8343a, 0x2a7ae8, 0xf2c41a, 0x2ab84a]
  for (let tries = 0; tries < 200 && placed < 4; tries++) {
    const x = (Math.floor(Math.random() * 10) - 4.5) * 104, z = (Math.floor(Math.random() * 10) - 4.5) * 104
    if (k.d.roadGap(x, z) < 70) continue
    const m = new THREE.Mesh(pawnG, new THREE.MeshStandardMaterial({ color: tints[placed]!, roughness: 0.18, metalness: 0.1 }))
    m.scale.setScalar(1.4)
    m.position.set(x, 0, z)
    m.castShadow = true
    m.userData['keep'] = true
    k.root.add(m)
    placed++
  }
  return (t) => {
    for (const d of dice) {
      d.m.rotation.x += d.spin.x * 0.016
      d.m.rotation.y += d.spin.y * 0.016
      d.m.rotation.z += d.spin.z * 0.016
      d.m.position.y = d.y + Math.sin(t * 0.4 + d.ph) * 10
    }
  }
}

/**
 * The board's four tokens (blue, red, yellow, green) standing on the board
 * road. Every couple of seconds the next in turn hops a few squares on along
 * the path: a ring and an arrow in its colour mark where it will land first,
 * so you can steer round. Run into one and you spin out. They only ever stand
 * on the flat board, never on a ladder or a snake, and never on the start grid.
 */
function boardTokens(k: BuildKit, c: Circuit): (f: FrameInfo) => void {
  const n = c.count
  const onBoard = (i: number): boolean => {
    const p = c.samples[i]!
    return !c.raised[i] && !c.gap[i] && p.y < 1.2 && Math.abs(p.x) < HALF - 20 && Math.abs(p.z) < HALF - 20 && i > 70 && i < n - 70
  }
  // runs of board road, as lists of sample indices
  const runs: number[][] = []
  let run: number[] = []
  for (let i = 0; i < n; i++) {
    if (onBoard(i)) run.push(i)
    else if (run.length) { if (run.length > 40) runs.push(run); run = [] }
  }
  if (run.length > 40) runs.push(run)
  if (!runs.length) return () => {}
  const prof = [[0, 0], [16, 0], [16, 3], [12, 5], [8, 14], [6, 30], [10, 33], [6, 36], [9, 42], [7.5, 48], [0, 49]].map(([r, y]) => new THREE.Vector2(r! * 0.11, y! * 0.11))
  const geo = new THREE.LatheGeometry(prof, 32)
  const cols = [0x2a7ae8, 0xe8343a, 0xf2c41a, 0x2ab84a]
  type Tok = { m: THREE.Mesh; warn: THREE.Group; run: number; at: number; lat: number; from: THREE.Vector3; to: THREE.Vector3; next: number; nextLat: number; t: number; phase: 'rest' | 'warn' | 'hop' }
  const toks: Tok[] = cols.map((col, q) => {
    const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1 }))
    m.castShadow = true
    m.userData['keep'] = true
    k.root.add(m)
    // the warning: a glowing ring on the landing spot and an arrow over it, pointing down
    const warn = new THREE.Group()
    const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2.2), transparent: true, opacity: 0.8, toneMapped: false, depthWrite: false, side: THREE.DoubleSide })
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 3.1, 40).rotateX(-Math.PI / 2), glowMat)
    ring.position.y = 0.12
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(1.2, 2.4, 4).rotateX(Math.PI), glowMat)
    arrow.position.y = 7
    warn.add(ring, arrow)
    warn.visible = false
    warn.userData['keep'] = true
    k.root.add(warn)
    const r = q % runs.length, list = runs[r]!
    const at = Math.floor(list.length * (0.25 + 0.17 * q)) % list.length
    return { m, warn, run: r, at, lat: (q % 2 ? 1 : -1) * 3, from: new THREE.Vector3(), to: new THREE.Vector3(), next: at, nextLat: 0, t: 0, phase: 'rest' as const }
  })
  const spot = (tk: { run: number }, at: number, lat: number, out: THREE.Vector3): THREE.Vector3 => {
    const i = runs[tk.run]![at]!
    return c.at(i, lat, 0, out)
  }
  for (const tk of toks) { spot(tk, tk.at, tk.lat, tk.m.position) }
  let turn = 0, clock = 1.5
  const hitCool = new Map<object, number>()
  const WARN = 1.1, HOP = 0.75
  return (f) => {
    // whose turn: one token at a time, blue, red, yellow, green
    clock -= f.dt
    if (clock <= 0) {
      clock = 2.3
      const tk = toks[turn % toks.length]!
      turn++
      if (tk.phase === 'rest') {
        const list = runs[tk.run]!
        // a few squares on along the path; off the end of this stretch of board, onto the next
        let next = tk.at + 14 + Math.floor(Math.random() * 14)
        if (next >= list.length) { tk.run = (tk.run + 1) % runs.length; next = Math.min(runs[tk.run]!.length - 1, 6 + Math.floor(Math.random() * 10)) }
        const half = c.widths[runs[tk.run]![next]!]! / 2 - 3
        tk.next = next
        tk.nextLat = (Math.random() * 2 - 1) * half
        tk.from.copy(tk.m.position)
        spot(tk, next, tk.nextLat, tk.to)
        tk.warn.position.copy(tk.to)
        tk.warn.visible = true
        tk.phase = 'warn'
        tk.t = 0
      }
    }
    for (const tk of toks) {
      tk.t += f.dt
      if (tk.phase === 'warn') {
        tk.warn.scale.setScalar(0.9 + 0.15 * Math.sin(f.time * 14))
        // a little shuffle on the spot before it goes
        tk.m.position.y = tk.from.y + Math.abs(Math.sin(tk.t * 9)) * 0.3
        if (tk.t >= WARN) { tk.phase = 'hop'; tk.t = 0 }
      } else if (tk.phase === 'hop') {
        const u = Math.min(1, tk.t / HOP)
        tk.m.position.lerpVectors(tk.from, tk.to, u)
        tk.m.position.y += Math.sin(u * Math.PI) * 9
        tk.m.rotation.y += f.dt * 6
        if (u >= 1) { tk.phase = 'rest'; tk.at = tk.next; tk.lat = tk.nextLat; tk.warn.visible = false; tk.m.position.copy(tk.to) }
      }
      // standing (or just landing): anything that runs into it spins out
      const live = tk.phase !== 'hop' || tk.t > HOP * 0.85
      if (!live) continue
      for (const o of f.racers) {
        const r = o.racer, q = r.car.position
        if (Math.hypot(q.x - tk.m.position.x, q.z - tk.m.position.z) > 2.8 || Math.abs(q.y - tk.m.position.y) > 3) continue
        const until = hitCool.get(r) ?? 0
        if (f.time < until) continue
        hitCool.set(r, f.time + 1.6)
        r.struck()
      }
    }
  }
}

/** The square a moved snake's tail lands on: glowing and pulsing while that tail is out. */
function landingGlow(k: BuildKit, tail: Circuit): (t: number, on: boolean) => void {
  const end = tail.samples[tail.count - 1]!
  // the board square under the landing (the board is ten squares a side)
  const SQ = (HALF * 2) / 10
  const cx = (Math.floor((end.x + HALF) / SQ) + 0.5) * SQ - HALF, cz = (Math.floor((end.z + HALF) / SQ) + 0.5) * SQ - HALF
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 2.4, 2.2), transparent: true, opacity: 0.45, toneMapped: false, depthWrite: false })
  const sq = new THREE.Mesh(new THREE.PlaneGeometry(SQ - 6, SQ - 6).rotateX(-Math.PI / 2), mat)
  sq.position.set(cx, 0.08, cz)
  sq.userData['keep'] = true
  sq.visible = false
  k.root.add(sq)
  return (t, on) => {
    sq.visible = on
    if (on) mat.opacity = 0.3 + 0.25 * (0.5 + 0.5 * Math.sin(t * 4))
  }
}
