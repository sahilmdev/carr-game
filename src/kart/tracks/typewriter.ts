import * as THREE from 'three'
import { canvasTexture, softDot, trs } from '../../game/biomes/kit'
import { Mesher, place, surface } from '../art/arch'
import type { Platform } from '../World'
import type { BuildKit, FrameInfo, PointOpts, TrackDef, TrackPoint } from '../types'
import { arrows, edgeLights, findGap, gantry, glow, movingDeck } from './parts'
import { ribbon, sampleAt } from './ribbon'

/*
 * Typewriter: a race over an antique typewriter on a writing desk at night,
 * the car the size of a toy, everything lit by one warm desk lamp.
 *
 * The typewriter is typing while you race. Along the two rows of keys the
 * caps are the road: each one goes down as it is struck and springs back, so
 * the rows ripple with dips. Every keystroke moves the carriage one letter
 * across, and the road crosses the carriage: it carries you sideways as it
 * goes, and at the end of each line the bell rings and it snaps back, which
 * throws anyone on it. Then the paper feeds you up, over the letters it has
 * just typed, and off the top edge of the page on wings, down onto a stack of
 * books, round the inkwell and home along the desk on a strip of tape.
 *
 * The space bar is the shortcut: one long smooth bar instead of the bumpy row
 * of keys, but narrow, no edges, and it dips when the typist hits it.
 *
 * Lap 2: the typist speeds up. Last lap: flat out.
 */

const R: PointOpts = { raised: true }
const K: PointOpts = { raised: true, deck: 'steel' }
const T: PointOpts = { deck: 'mirror' }
/** The two rows of keys the road runs along: x from the east end to the west end, z and height. */
const ROW_A = { z: 130, y: 14 }
const ROW_C = { z: 78, y: 24 }
/** The carriage gap and the paper above it. */
const CARRIAGE = { x: 60, y: 46 }
const PAPER = { z0: -96, z1: -212, y0: 52, y1: 80 }
const BOOKS = { x: 80, z: -462, top: 31 }
const INK = { x: -262, z: -540, r: 44 }
const MUG = { x: -700, z: -240, r: 52 }
const DESK = { x0: -780, x1: 780, z0: -840, z1: 540 }
const FLOOR = -300

const POINTS: TrackPoint[] = [
  // 0: along the front of the desk on a strip of tape
  [-380, 0, 330, { ...T, w: 22 }],
  [-150, 0, 350, { ...T, pad: 0 }],
  [90, 0, 345, { ...T, items: true }],
  [270, 0, 300, T],
  // 4: up a ruler leaning on the typewriter
  [322, 1, 228, T],
  [278, 8.5, 170, { ...R, deck: 'mirror', w: 20 }],
  // 6: along the front row of keys, heading west
  [190, ROW_A.y, ROW_A.z + 2, { ...K, w: 22 }],
  [60, ROW_A.y, ROW_A.z, { ...K, items: true }],
  [-80, ROW_A.y, ROW_A.z, K],
  [-170, ROW_A.y + 0.5, ROW_A.z, K],
  // 10: round the end of the frame and up to the third row
  [-214, 18, 110, { ...K, w: 18 }],
  [-210, 22, 86, { ...K, w: 18 }],
  [-165, ROW_C.y, ROW_C.z, { ...K, w: 22 }],
  [-30, ROW_C.y, ROW_C.z, { ...K, pad: 0 }],
  [110, ROW_C.y, ROW_C.z, K],
  // 15: up the side of the frame, round behind the type bars to the carriage
  [168, 29, 48, { ...K, w: 18 }],
  [158, 38, -2, { ...K, w: 18 }],
  [96, 44, -26, { ...K, w: 18, items: true }],
  [CARRIAGE.x, CARRIAGE.y, -44, { ...K, w: 20 }],
  // 19: over the carriage (a gap the carriage deck spans)
  [CARRIAGE.x, CARRIAGE.y, -62, { ...R, gap: true }],
  [CARRIAGE.x, CARRIAGE.y, -80, { ...K, w: 26 }],
  // 21: the paper feeds you up
  [CARRIAGE.x, PAPER.y0, PAPER.z0, { ...R, deck: 'mirror', w: 24, haul: true }],
  [CARRIAGE.x, 66, -150, { ...R, deck: 'mirror', w: 24, haul: true }],
  [CARRIAGE.x, PAPER.y1, -198, { ...R, deck: 'mirror', w: 24, haul: true }],
  [CARRIAGE.x + 1, PAPER.y1 + 0.5, PAPER.z1, { ...R, deck: 'mirror', w: 24, pad: 0 }],
  // 25: off the top of the page on wings
  [CARRIAGE.x + 4, 76, -246, { ...R, gap: true, glide: true }],
  [CARRIAGE.x + 10, 60, -316, { ...R, gap: true, glide: true }],
  [CARRIAGE.x + 16, 44, -378, { ...R, gap: true, glide: true }],
  // 28: down onto the books
  [BOOKS.x, BOOKS.top + 1, -424, { ...R, deck: 'mirror', w: 28 }],
  [BOOKS.x - 4, BOOKS.top + 1, -526, { ...R, deck: 'mirror', w: 22 }],
  // 30: down a second ruler to the desk
  [30, 14, -588, { ...R, deck: 'mirror', w: 20 }],
  [-62, 0, -614, T],
  // 32: round the inkwell
  [-170, 0, -640, { ...T, items: true }],
  [-296, 0, -632, T],
  [-352, 0, -548, { ...T, pad: 0 }],
  [-330, 0, -452, T],
  // 36: home down the west side of the desk, past the coffee
  [-440, 0, -350, T],
  [-560, 0, -220, T],
  [-585, 0, -40, { ...T, items: true }],
  [-565, 0, 140, T],
  [-495, 0, 290, { ...T, pad: 0 }],
]

export const typewriter: TrackDef = {
  id: 'typewriter',
  biome: 'indoor',
  roadside: { skip: true },
  name: 'Typewriter',
  news: ['THE TYPIST SPEEDS UP', 'FLAT OUT - THE LAST LINE'],
  ambience: 'city',
  width: 20,
  // (flat: the tape lies on the desk, and a tilted strip dipped one edge under it)
  bank: 0,
  shoulder: 2,
  accent: 0xe8c070,
  booms: false,
  rails: 'none',
  piers: 'none',
  deck: 'steel',
  sea: FLOOR + 60,
  far: 0x120c08,
  farY: FLOOR - 10,
  groundBelow: 1e6,
  road: { lines: 'plain', kerb: false, grime: 0x101012, tone: 1, steel: 0x1c1c20, steelMetal: 0.55, edgeLine: 0xd8c08a, lift: 0.05 },
  terrain: { layers: ['volcanic_rock_tiles', 'volcanic_rock_tiles', 'volcanic_rock_tiles', 'volcanic_rock_tiles'], tile: [30, 30, 30, 30], tints: [0x5a3820, 0x5a3820, 0x5a3820, 0x5a3820] },
  look: {
    tod: 'sunset', generatedSky: true, noSky: true, top: [0.06, 0.04, 0.03], horizon: [0.6, 0.38, 0.18], mix: 1,
    fog: [0.09, 0.06, 0.035], fogDensity: 0.00045, sunGlow: 0,
    exposure: 1.3, sun: 0.8, hemi: 1.45, bloom: 0.4, env: 1.1, headlights: 0.45,
    grade: [1.1, 1.08, 0.01, 0.006, 0.0, 1.1, 1.0, 0.86, 0.42],
  },
  intro: [
    { a: [520, 140, 520], b: [260, 90, 300], la: [0, 30, 60], lb: [0, 20, 100] },
    { a: [-160, 140, -320], b: [40, 120, -360], la: [60, 60, -120], lb: [70, 40, -300] },
  ],
  points: POINTS,
  branches: [{
    // the space bar: one long, smooth, narrow bar instead of the row of keys
    name: 'Space bar', from: 4, to: 10, odds: 0.45,
    points: [
      [236, 7.5, 169, { ...R, deck: 'steel', w: 13 }],
      [130, 9.5, 154, { ...R, deck: 'steel', w: 11 }],
      [0, 9.5, 154, { ...R, deck: 'steel', w: 11, pad: 0 }],
      [-130, 9.5, 154, { ...R, deck: 'steel', w: 11 }],
      [-196, 13, 140, { ...R, deck: 'steel', w: 13 }],
    ],
  }],
  ground(x, z) {
    return x > DESK.x0 && x < DESK.x1 && z > DESK.z0 && z < DESK.z1 ? 0 : FLOOR
  },
  surfaceAt: () => 'concrete',
  async build(k) {
    const { circuit: c, world: w, root } = k
    gantry(k, 'Typewriter', '#e8c070')
    arrows(k, 0xe8c070)
    edgeLights(k, new THREE.Color(1.6, 1.1, 0.55), { spacing: 34 })
    desk(k)
    const at = (n: number): number => sampleAt(c, POINTS[n]![0], POINTS[n]![1], POINTS[n]![2])

    // ── the tape road on the desk, and the two rulers
    const tape = tapeMaterial()
    ribbon(k, c, at(0), at(4) + 2, tape, { per: 26 })
    ribbon(k, c, at(31) - 2, c.count + 1, tape, { per: 26 })
    const rulerMat = rulerMaterial()
    ribbon(k, c, at(4) - 2, at(6) + 1, rulerMat, { per: 30, extra: 1.5 })
    ribbon(k, c, at(29) - 1, at(31) + 3, rulerMat, { per: 30, extra: 1.5 })
    rulerBody(k, at(4) - 2, at(6) + 1)
    rulerBody(k, at(29) - 1, at(31) + 3)
    books(k, at(28) - 4, at(29) + 2)
    ribbon(k, c, at(27) + 2, at(29) + 1, tape, { per: 26 })

    // ── the typewriter
    const body = typewriterBody(k, at)
    const keys = keyRows(k, [[at(6) + 3, at(9) - 2, ROW_A.y], [at(12) + 2, at(14) - 1, ROW_C.y]])
    const space = spaceBar(k)
    const paper = paperSheet(k, at(20) + 1, at(24) + 1)
    const carriage = carriageDeck(k)
    const bars = typeBars(k)

    // ── things on the desk
    inkwell(k)
    mug(k)
    clutter(k)
    const lamp = deskLamp(k)
    void w

    // ── the typist: a stream of keystrokes, faster every lap
    const TEXT = 'the quick toy car races over the keys and up the page, faster every lap. hold the line, wait for the bell, and fly off the top of the paper. '
    let ch = 0, col = 0, line = 0, clock = 0, snap = 0
    const COLS = 46
    k.onFrame((f: FrameInfo) => {
      const last = f.totalLaps > 1 && f.lap >= f.totalLaps
      const gapS = last ? 0.075 : f.lap >= 2 ? 0.1 : 0.135
      clock += f.dt
      while (clock > gapS) {
        clock -= gapS
        if (snap > 0) break
        const letter = TEXT[ch % TEXT.length]!
        ch++
        keys.strike(letter, f.time)
        bars.strike(letter, f.time)
        if (letter === ' ') space.strike(f.time)
        paper.type(letter, col, line)
        col++
        // the bell rings a few letters before the end of the line
        if (col === COLS - 5) k.note(96, 0.55)
        if (col >= COLS) { snap = 0.55; col = 0; line++; paper.feed(line) }
      }
      if (snap > 0) snap = Math.max(0, snap - f.dt)
      carriage(f, col / COLS, snap)
      keys.update(f.time)
      bars.update(f.time)
      space.update(f, f.time)
      paper.update(f.dt)
      lamp(f.time)
      body(f.time)
    })
  },
}

// ───────────────────────────── materials

/** Cream masking tape with a pencilled centre line and inked edges. */
function tapeMaterial(): THREE.MeshStandardMaterial {
  const tex = canvasTexture(256, 512, (g, W, H) => {
    g.fillStyle = '#e8dcb8'; g.fillRect(0, 0, W, H)
    // paper fibre and a little crinkle
    for (let q = 0; q < 1400; q++) { g.fillStyle = `rgba(${150 + Math.random() * 60},${130 + Math.random() * 50},${90 + Math.random() * 40},${0.05 + Math.random() * 0.08})`; g.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 3, 1 + Math.random() * 2) }
    for (let q = 0; q < 8; q++) { g.fillStyle = 'rgba(120,100,60,0.06)'; g.fillRect(0, Math.random() * H, W, 2 + Math.random() * 6) }
    // inked edge lines
    g.fillStyle = '#1a1a2a'; g.fillRect(10, 0, 7, H); g.fillRect(W - 17, 0, 7, H)
    // pencilled dashes down the middle
    g.fillStyle = 'rgba(70,70,80,0.75)'
    for (let y = 0; y < H; y += 128) g.fillRect(W / 2 - 3, y + 20, 6, 70)
  })
  tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 8
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
}

/** A wooden ruler: varnished, with centimetre and millimetre marks along both edges. */
function rulerMaterial(): THREE.MeshStandardMaterial {
  const tex = canvasTexture(256, 1024, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, W, 0)
    gr.addColorStop(0, '#c89858'); gr.addColorStop(0.5, '#d8aa68'); gr.addColorStop(1, '#c08e50')
    g.fillStyle = gr; g.fillRect(0, 0, W, H)
    for (let q = 0; q < 60; q++) { g.strokeStyle = `rgba(110,70,30,${0.08 + Math.random() * 0.12})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const x = Math.random() * W; g.moveTo(x, 0); g.bezierCurveTo(x + 10, H * 0.3, x - 10, H * 0.6, x + 4, H); g.stroke() }
    g.fillStyle = '#1e140c'
    for (let q = 0; q < 100; q++) {
      const y = (q / 100) * H, len = q % 10 === 0 ? 60 : q % 5 === 0 ? 40 : 22
      g.fillRect(0, y, len, 3); g.fillRect(W - len, y, len, 3)
    }
    g.font = 'bold 34px Georgia'
    for (let q = 0; q < 10; q++) { g.save(); g.translate(W / 2, (q / 10) * H + 12); g.rotate(Math.PI / 2); g.fillText(String(q + 1), -10, 12); g.restore() }
  })
  tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 8
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
}

/** Black enamel, glossy. */
const enamel = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.35, envMapIntensity: 1.1 })
/** Nickel and brass fittings. */
const chrome = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 1, envMapIntensity: 1.4 })

// ───────────────────────────── the room and the desk

/** The desk: a slab of walnut with a thick edge, legs to the floor, and a dark study round it. */
function desk(k: BuildKit): void {
  const { root } = k
  const W = DESK.x1 - DESK.x0, D = DESK.z1 - DESK.z0, cx = (DESK.x0 + DESK.x1) / 2, cz = (DESK.z0 + DESK.z1) / 2
  const grain = canvasTexture(2048, 1024, (g, Wd, H) => {
    g.fillStyle = '#5a3418'; g.fillRect(0, 0, Wd, H)
    // long planks of walnut, each its own shade
    const planks = 6
    for (let p = 0; p < planks; p++) {
      const y0 = (p / planks) * H, h = H / planks
      g.fillStyle = `rgb(${80 + Math.random() * 22},${46 + Math.random() * 14},${22 + Math.random() * 10})`
      g.fillRect(0, y0, Wd, h)
      for (let q = 0; q < 70; q++) {
        g.strokeStyle = `rgba(${30 + Math.random() * 30},${16 + Math.random() * 14},${6},${0.15 + Math.random() * 0.25})`
        g.lineWidth = 1 + Math.random() * 3
        g.beginPath()
        let y = y0 + Math.random() * h
        g.moveTo(0, y)
        for (let x = 0; x <= Wd; x += 64) { y += (Math.random() - 0.5) * 6; g.lineTo(x, Math.max(y0 + 2, Math.min(y0 + h - 2, y))) }
        g.stroke()
      }
      // a knot or two
      for (let q = 0; q < 2; q++) { const x = Math.random() * Wd, y = y0 + h * (0.3 + Math.random() * 0.4); for (let r = 4; r < 40; r += 5) { g.strokeStyle = 'rgba(30,14,4,0.25)'; g.beginPath(); g.ellipse(x, y, r * 2.4, r, 0, 0, 6.3); g.stroke() } }
      g.fillStyle = 'rgba(15,8,2,0.8)'; g.fillRect(0, y0, Wd, 3)
    }
    // a soft sheen of varnish
    g.fillStyle = 'rgba(255,220,170,0.04)'; g.fillRect(0, 0, Wd, H)
  })
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping
  grain.repeat.set(2, 2)
  grain.anisotropy = 8
  const top = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: grain, roughness: 0.5, metalness: 0, envMapIntensity: 0.2 }))
  top.position.set(cx, 0, cz)
  top.receiveShadow = true
  top.userData['keep'] = true
  root.add(top)
  // a green leather blotter in front of the typewriter
  const blot = canvasTexture(512, 512, (g, Wd, H) => {
    g.fillStyle = '#1e3a26'; g.fillRect(0, 0, Wd, H)
    for (let q = 0; q < 3000; q++) { g.fillStyle = `rgba(${Math.random() * 40},${40 + Math.random() * 40},${20 + Math.random() * 30},0.18)`; g.fillRect(Math.random() * Wd, Math.random() * H, 2, 2) }
    g.strokeStyle = '#c8a050'; g.lineWidth = 6; g.strokeRect(14, 14, Wd - 28, H - 28)
  })
  const blotter = new THREE.Mesh(new THREE.PlaneGeometry(620, 300).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: blot, roughness: 0.75 }))
  blotter.position.set(-40, 0.03, 250)
  blotter.userData['keep'] = true
  root.add(blotter)
  // the thick edge and the legs
  const m = new Mesher(), wood = 0x4a2a12
  m.box(W + 8, 36, 8, cx, -18, DESK.z1 + 4, wood)
  m.box(W + 8, 36, 8, cx, -18, DESK.z0 - 4, wood)
  m.box(8, 36, D, DESK.x0 - 4, -18, cz, wood)
  m.box(8, 36, D, DESK.x1 + 4, -18, cz, wood)
  for (const [x, z] of [[DESK.x0 + 40, DESK.z0 + 40], [DESK.x1 - 40, DESK.z0 + 40], [DESK.x0 + 40, DESK.z1 - 40], [DESK.x1 - 40, DESK.z1 - 40]] as const) m.box(56, -FLOOR - 36, 56, x, (FLOOR - 36) / 2, z, wood)
  place(k, m, surface('wood', { rough: 0.5 }), false)
  // the study: a dark rug on the floor, panelled walls, a window with the moon
  const rug = canvasTexture(512, 512, (g, Wd, H) => {
    g.fillStyle = '#3a1410'; g.fillRect(0, 0, Wd, H)
    g.strokeStyle = '#a07030'; g.lineWidth = 10; g.strokeRect(30, 30, Wd - 60, H - 60)
    g.strokeStyle = '#1c2a48'; g.lineWidth = 18; g.strokeRect(70, 70, Wd - 140, H - 140)
    for (let q = 0; q < 8; q++) { g.fillStyle = q % 2 ? '#a07030' : '#1c2a48'; g.beginPath(); g.arc(Wd / 2, H / 2, 150 - q * 18, 0, 6.3); g.fill() }
  })
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: rug, roughness: 1, color: 0x9a8070 }))
  floor.position.y = FLOOR
  floor.userData['keep'] = true
  root.add(floor)
  const walls = new Mesher(), panel = 0x2a1a10
  for (const [x, z, ry] of [[0, -2400, 0], [0, 2400, 0], [-2400, 0, Math.PI / 2], [2400, 0, Math.PI / 2]] as const) {
    walls.box(4800, 2400, 20, x, FLOOR + 1200, z, panel, ry)
    for (let q = -6; q <= 6; q++) walls.box(16, 900, 30, x + (ry ? 0 : q * 360), FLOOR + 450, z + (ry ? q * 360 : 0), 0x3a2414, ry)
    walls.box(4800, 30, 40, x, FLOOR + 900, z, 0x4a2e18, ry)
  }
  place(k, walls, surface('wood', { rough: 0.7 }), false)
  // the window on the far wall: night sky and a full moon
  const sky = canvasTexture(512, 512, (g, Wd, H) => {
    const gr = g.createLinearGradient(0, 0, 0, H)
    gr.addColorStop(0, '#060a1c'); gr.addColorStop(1, '#1a2448')
    g.fillStyle = gr; g.fillRect(0, 0, Wd, H)
    for (let q = 0; q < 300; q++) { g.fillStyle = `rgba(255,255,255,${Math.random()})`; g.fillRect(Math.random() * Wd, Math.random() * H * 0.8, 1.5, 1.5) }
    const mg = g.createRadialGradient(Wd * 0.68, H * 0.3, 10, Wd * 0.68, H * 0.3, 110)
    mg.addColorStop(0, 'rgba(255,250,230,1)'); mg.addColorStop(0.35, 'rgba(255,245,220,1)'); mg.addColorStop(0.4, 'rgba(160,180,230,0.35)'); mg.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = mg; g.fillRect(0, 0, Wd, H)
    // rooftops far off
    g.fillStyle = '#04060e'
    for (let x = 0; x < Wd; x += 40) { const h = 40 + Math.random() * 70; g.fillRect(x, H - h, 42, h) }
    g.fillStyle = '#f0c060'
    for (let q = 0; q < 26; q++) g.fillRect(Math.random() * Wd, H - Math.random() * 60, 4, 5)
  })
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1300, 1000), new THREE.MeshBasicMaterial({ map: sky, fog: false }))
  win.position.set(-200, FLOOR + 1100, -2385)
  win.userData['keep'] = true
  root.add(win)
  const frame = new Mesher()
  frame.box(1360, 40, 40, 0, 520, 0, 0x2a1a10).box(1360, 40, 40, 0, -520, 0, 0x2a1a10).box(40, 1080, 40, -660, 0, 0, 0x2a1a10).box(40, 1080, 40, 660, 0, 0, 0x2a1a10).box(24, 1000, 24, 0, 0, 0, 0x2a1a10).box(1300, 24, 24, 0, 0, 0, 0x2a1a10)
  const fm = place(k, frame, surface('wood'), false)
  fm.position.set(-200, FLOOR + 1100, -2370)
}

// ───────────────────────────── the typewriter

/**
 * The machine: a black enamel body round the keys with nickel trim, the side
 * frames the road climbs, the type-bar basket in the middle, the platen roller
 * at the back, ribbon spools either side, and the name plate on the front.
 * Under every stretch of road on the machine there is body, so it never floats.
 */
function typewriterBody(k: BuildKit, at: (n: number) => number): (t: number) => void {
  const { circuit: c, world: w, root } = k
  const m = new Mesher(), trim = new Mesher()
  const BLACK = 0x141416, DARK = 0x1e1e22
  // the base and the sloping keyboard deck
  m.box(400, 10, 270, 0, 5, 20, BLACK)
  w.addBox(0, 20, 200, 135, 0, 9)
  // the keyboard terraces, one under each row of keys and one between
  for (const [z, y] of [[ROW_A.z, ROW_A.y], [104, 19], [ROW_C.z, ROW_C.y], [52, 28]] as const) m.box(352, y - 10.5, 28, 0, 10 + (y - 10.5) / 2, z, DARK)
  // the side frames, tall and rounded at the top, and the back case
  for (const s of [-1, 1]) {
    // (short of the hairpin at the front corner: it never walls the road in)
    m.box(46, 34, 120, s * 200, 17, -40, BLACK)
    m.add(new THREE.CylinderGeometry(23, 23, 120, 24, 1, false, 0, Math.PI), trs(s * 200, 34, -40, 0, 1, Math.PI / 2, 0), BLACK)
    trim.box(2, 2, 120, s * 223.5, 26, -40, 0xd8d0c0)
  }
  m.box(400, 40, 60, 0, 20, -88, BLACK)
  // under each stretch of road on the machine: body down to the base, so nothing floats
  const fill = (i0: number, i1: number): void => {
    for (let i = i0; i <= i1; i += 3) {
      const p = c.samples[i]!, t = c.tangents[i]!, h = p.y - 1.2
      if (h < 2) continue
      const wd = c.widths[i]! + 6, len = (c.length / c.count) * 3.4
      m.box(wd, h, len, p.x, h / 2, p.z, BLACK, Math.atan2(t.x, t.z))
    }
  }
  fill(at(9) - 2, at(12) + 2)
  fill(at(14) - 2, at(18) + 3)
  fill(at(20) - 2, at(21))
  // the type-bar basket's housing: a half bowl in the middle of the machine
  m.add(new THREE.CylinderGeometry(70, 54, 26, 40, 1, true, -Math.PI / 2, Math.PI), trs(0, 34, 18, Math.PI), BLACK)
  // the platen roller at the back, its knobs, and the paper rest behind
  m.add(new THREE.CylinderGeometry(13, 13, 300, 40), trs(0, 36, -102, 0, 1, 0, Math.PI / 2), 0x1a1a1a)
  for (const s of [-1, 1]) {
    trim.add(new THREE.CylinderGeometry(15, 15, 10, 24), trs(s * 160, 36, -102, 0, 1, 0, Math.PI / 2), 0xd8d0c0)
    m.add(new THREE.CylinderGeometry(18, 16, 16, 24), trs(s * 178, 36, -102, 0, 1, 0, Math.PI / 2), 0x2a2a2a)
  }
  // ribbon spools either side of the basket
  const spools: THREE.Mesh[] = []
  for (const s of [-1, 1]) {
    const sp = new Mesher()
    sp.add(new THREE.CylinderGeometry(24, 24, 3, 32), trs(0, 0, 0), 0xc8c0b0)
    sp.add(new THREE.CylinderGeometry(18, 18, 6, 32), trs(0, 3.5, 0), 0x8a1818)
    for (let q = 0; q < 6; q++) sp.box(20, 1.2, 2.4, Math.cos(q) * 10, 1.8, Math.sin(q) * 10, 0xc8c0b0, q)
    const mesh = place(k, sp, chrome())
    mesh.position.set(s * 112, 36, 0)
    spools.push(mesh)
  }
  // the ribbon running between them, red and black
  m.box(200, 6, 1.4, 0, 39, 0, 0x6a1010)
  // nickel trim along the front of the base, and the name plate
  trim.box(400, 2, 2, 0, 10, 155, 0xd8d0c0)
  trim.box(400, 2, 2, 0, 1, 155, 0xd8d0c0)
  place(k, m, enamel())
  place(k, trim, chrome())
  const plate = canvasTexture(512, 128, (g, W, H) => {
    g.fillStyle = '#c8a050'; g.fillRect(0, 0, W, H)
    g.fillStyle = '#1a1208'; g.fillRect(6, 6, W - 12, H - 12)
    g.fillStyle = '#e8c070'; g.font = 'italic bold 64px Georgia'; g.textAlign = 'center'; g.fillText('Cosmos No. 5', W / 2, 84)
  })
  const pm = new THREE.Mesh(new THREE.PlaneGeometry(60, 15), new THREE.MeshStandardMaterial({ map: plate, roughness: 0.3, metalness: 0.6 }))
  pm.position.set(0, 5.2, 155.2)
  pm.userData['keep'] = true
  root.add(pm)
  return (t) => { for (const [q, s] of spools.entries()) s.rotation.y = t * (q ? 0.3 : -0.3) }
}

/** A round key cap with a white letter on it. */
function keyCapGeometry(): THREE.BufferGeometry {
  const g = new Mesher()
  g.add(new THREE.CylinderGeometry(4.2, 4.4, 1.6, 28), trs(0, -0.8, 0), 0x18181a)
  g.add(new THREE.TorusGeometry(4.25, 0.35, 8, 28), trs(0, -0.05, 0, 0, 1, Math.PI / 2), 0xd8d0c0)
  // the stem under it
  g.add(new THREE.CylinderGeometry(0.8, 0.8, 9, 8), trs(0, -6, 0), 0x2a2a2a)
  return g.build()
}

const LETTERS = 'qwertyuiopasdfghjklzxcvbnm,.-'

/**
 * The rows of keys under the road. Each key is a moving deck: up at rest, just
 * above the road, and down level with it while it is struck, so the row has a
 * dip where each letter goes in. Keys at the ends of a row sit a little lower,
 * so you drive on rather than up a step.
 */
function keyRows(k: BuildKit, rows: [number, number, number][]): { strike(letter: string, t: number): void; update(t: number): void } {
  const { circuit: c, world: w, root } = k
  const UP = 1.1
  type Key = { pl: Platform; m: THREE.Object3D; base: number; rest: number; hit: number; letter: string }
  const keys: Key[] = []
  const byLetter = new Map<string, Key[]>()
  const cap = keyCapGeometry()
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.2 })
  const glyph = new Map<string, THREE.MeshBasicMaterial>()
  const face = (l: string): THREE.MeshBasicMaterial => {
    let m = glyph.get(l)
    if (!m) {
      const tex = canvasTexture(64, 64, (g, W, H) => { g.clearRect(0, 0, W, H); g.fillStyle = '#f4ecd8'; g.font = 'bold 44px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(l.toUpperCase(), W / 2, H / 2 + 2) })
      m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, color: new THREE.Color(1.1, 1.05, 0.95) })
      glyph.set(l, m)
    }
    return m
  }
  const letterGeo = new THREE.PlaneGeometry(4.2, 4.2).rotateX(-Math.PI / 2)
  let n = 0
  for (const [i0, i1] of rows) {
    const step = Math.max(2, Math.round(8.6 / (c.length / c.count)))
    for (let i = i0; i <= i1; i += step) {
      const p = c.samples[i]!, t = c.tangents[i]!, r = c.rights[i]!, half = c.widths[i]! / 2
      const yaw = Math.atan2(t.x, t.z)
      const end = Math.min(i - i0, i1 - i) / (step * 2)
      const rest = UP * Math.min(1, 0.35 + end * 0.65)
      for (const lat of [-half / 2, half / 2]) {
        const letter = LETTERS[n++ % LETTERS.length]!
        const x = p.x + r.x * lat, z = p.z + r.z * lat
        const pl: Platform = { x, z, hx: half / 2, hz: (step * (c.length / c.count)) / 2, cos: Math.cos(yaw), sin: Math.sin(yaw), y0: p.y + rest, y1: p.y + rest, vx: 0, vz: 0, live: true }
        w.platforms.push(pl)
        const g = new THREE.Group()
        const body = new THREE.Mesh(cap, mat)
        body.scale.set(0.86, 1, 0.86)
        body.castShadow = true
        g.add(body)
        const lm = new THREE.Mesh(letterGeo, face(letter))
        lm.position.y = 0.02
        lm.rotation.y = Math.PI
        g.add(lm)
        g.position.set(x, p.y + rest, z)
        g.rotation.y = yaw
        g.userData['keep'] = true
        root.add(g)
        const key: Key = { pl, m: g, base: p.y, rest, hit: -9, letter }
        keys.push(key)
        if (!byLetter.has(letter)) byLetter.set(letter, [])
        byLetter.get(letter)!.push(key)
      }
    }
  }
  return {
    strike(letter, t) {
      const list = byLetter.get(letter)
      if (list) for (const key of list) key.hit = t
      // and a key or two at random, so every part of the row moves
      const r = keys[Math.floor(Math.random() * keys.length)]
      if (r) r.hit = t
    },
    update(t) {
      for (const key of keys) {
        // down fast, held a moment, back up on its spring
        const a = t - key.hit
        const down = a < 0 ? 0 : a < 0.06 ? a / 0.06 : a < 0.32 ? 1 : a < 0.5 ? 1 - (a - 0.32) / 0.18 : 0
        const y = key.base + key.rest * (1 - down) - down * 0.2
        key.pl.y0 = key.pl.y1 = y
        key.m.position.y = y
      }
    },
  }
}

/** The space bar: a long chrome-edged bar at the front. It dips when struck, or when a racer is on it. */
function spaceBar(k: BuildKit): { strike(t: number): void; update(f: FrameInfo, t: number): void } {
  const { circuit: c, root } = k
  const b = c.branches[0]!
  const m = new Mesher()
  // the bar itself is the road; this is the frame under it and its two arms
  for (let i = 4; i < b.count - 4; i += 3) {
    const p = b.samples[i]!, t = b.tangents[i]!, h = p.y - 0.8
    m.box(b.widths[i]! + 2, h, (b.length / b.count) * 3.4, p.x, h / 2, p.z, 0x141416, Math.atan2(t.x, t.z))
  }
  const frame = place(k, m, enamel())
  const edge = new Mesher()
  for (let i = 0; i < b.count - 1; i += 2) {
    const p = b.samples[i]!, r = b.rights[i]!, t = b.tangents[i]!, half = b.widths[i]! / 2
    for (const s of [-1, 1]) edge.box(0.6, 0.6, (b.length / b.count) * 2.2, p.x + r.x * half * s, p.y + 0.1, p.z + r.z * half * s, 0xd8d0c0, Math.atan2(t.x, t.z))
  }
  const rim = place(k, edge, chrome(), false)
  let hit = -9, dip = 0
  void root
  return {
    strike(t) { hit = t },
    update(f, t) {
      const a = t - hit
      const typed = a < 0.3 ? 1 - a / 0.3 : 0
      const want = Math.max(typed * 0.6, 0)
      dip += (want - dip) * Math.min(1, f.dt * 18)
      frame.position.y = -dip
      rim.position.y = -dip
    },
  }
}

/**
 * The page: a sheet of paper from the roller up to the top edge, laid along
 * the road (it is the road). The typist's letters appear on it as they're
 * struck, a line at a time, and the sheet feeds up a line at the end of each.
 */
function paperSheet(k: BuildKit, i0: number, i1: number): { type(letter: string, col: number, line: number): void; feed(line: number): void; update(dt: number): void } {
  const { circuit: c } = k
  const W = 512, H = 2048, LINE = 56, COLS = 46, LEFT = 30
  const cv = document.createElement('canvas')
  cv.width = W; cv.height = H
  const g = cv.getContext('2d')!
  const clean = (): void => {
    g.fillStyle = '#f2ecdc'; g.fillRect(0, 0, W, H)
    for (let q = 0; q < 2600; q++) { g.fillStyle = `rgba(${170 + Math.random() * 40},${160 + Math.random() * 40},${130 + Math.random() * 40},0.08)`; g.fillRect(Math.random() * W, Math.random() * H, 2, 2) }
    // a faint red margin and ruled lines
    g.fillStyle = 'rgba(200,60,60,0.35)'; g.fillRect(LEFT - 8, 0, 2, H)
    g.fillStyle = 'rgba(80,120,200,0.12)'
    for (let y = LINE; y < H; y += LINE) g.fillRect(0, y + 10, W, 1.5)
  }
  clean()
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 8
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide })
  const len = (i1 - i0) * (c.length / c.count)
  const sheet = ribbon(k, c, i0, i1, mat, { extra: 14, lift: 0.03, per: len })
  sheet.castShadow = true
  // the paper's thin edge, and the top edge you fly off
  const p = c.samples[i1]!, r = c.rights[i1]!, half = c.widths[i1]! / 2 + 14
  const lip = new THREE.Mesh(new THREE.BoxGeometry(half * 2, 0.4, 0.4), new THREE.MeshStandardMaterial({ color: 0xf2ecdc, roughness: 0.9 }))
  lip.position.set(p.x, p.y + 0.02, p.z)
  lip.rotation.y = Math.atan2(r.x, r.z) + Math.PI / 2
  lip.userData['keep'] = true
  k.root.add(lip)
  let dirty = false, scroll = 0, want = 0
  // (v runs up the page from the roller: line 0 is drawn at the bottom of the canvas, nearest the roller)
  return {
    type(letter, col, line) {
      if (letter === ' ') return
      const y = H - 40 - (line % Math.floor(H / LINE)) * LINE
      if (col === 0) { g.fillStyle = '#f2ecdc'; g.fillRect(0, y - LINE + 14, W, LINE - 4) }
      g.save()
      g.translate(LEFT + (col / COLS) * (W - LEFT - 20), y)
      g.rotate((Math.random() - 0.5) * 0.06)
      g.fillStyle = `rgba(20,20,30,${0.75 + Math.random() * 0.25})`
      g.font = 'bold 30px "Courier New", monospace'
      g.fillText(letter, 0, 0)
      g.restore()
      dirty = true
    },
    feed(line) { want = line * (LINE / H) },
    update(dt) {
      if (dirty) { tex.needsUpdate = true; dirty = false }
      scroll += (want - scroll) * Math.min(1, dt * 6)
      tex.offset.y = scroll
    },
  }
}

/**
 * The carriage: a chrome deck spanning the gap in the road behind the keys.
 * It slides one letter across with each keystroke, carrying whoever is on it,
 * and at the end of the line it snaps back the whole way in half a second.
 */
function carriageDeck(k: BuildKit): (f: FrameInfo, u: number, snap: number) => void {
  const { circuit: c, root } = k
  const g = findGap(c, CARRIAGE.x, -62)
  const lip = c.samples[g.i0 - 1]!, land = c.samples[g.i1 + 1]!
  const yaw = Math.atan2(land.x - lip.x, land.z - lip.z), len = Math.hypot(land.x - lip.x, land.z - lip.z) + 6
  // (wide enough to lie under the whole road at either end of its travel)
  const deck = movingDeck(k, 56, len, 0x1a1a1e, 0xd8d0c0, 1.6)
  const mid = new THREE.Vector3((lip.x + land.x) / 2, 0, (lip.z + land.z) / 2)
  const side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw))
  // the carriage rail it runs on, and the return lever
  const m = new Mesher()
  m.add(new THREE.CylinderGeometry(2.2, 2.2, 420, 16), trs(mid.x, CARRIAGE.y - 5, mid.z, 0, 1, 0, Math.PI / 2), 0xd8d0c0)
  m.add(new THREE.CylinderGeometry(2.2, 2.2, 420, 16), trs(mid.x, CARRIAGE.y - 5, mid.z - 12, 0, 1, 0, Math.PI / 2), 0xd8d0c0)
  place(k, m, chrome())
  const lever = new Mesher()
  lever.bar(new THREE.Vector3(0, 0, 0), new THREE.Vector3(-16, 18, 10), 1.4, 0xd8d0c0)
  lever.add(new THREE.SphereGeometry(3, 16, 12), trs(-16, 18, 10), 0x111111)
  const lm = place(k, lever, chrome())
  root.add(lm)
  const TRAVEL = 24
  let off = TRAVEL / 2, prev = off
  return (f, u, snap) => {
    // one letter at a time towards the left; snap back to the right at the end of a line
    const want = TRAVEL / 2 - u * TRAVEL
    off = snap > 0 ? off + (TRAVEL / 2 - off) * Math.min(1, f.dt * 9) : off + (want - off) * Math.min(1, f.dt * 14)
    const v = (off - prev) / Math.max(1e-3, f.dt)
    prev = off
    deck.set(mid.x + side.x * off, mid.z + side.z * off, yaw, lip.y, land.y, side.x * v, side.z * v)
    lm.position.set(mid.x + side.x * (off + 20), CARRIAGE.y + 2, mid.z + side.z * (off + 20))
  }
}

/** The type bars: a fan of thin arms in the basket; each one flicks up to the platen when its letter is struck. */
function typeBars(k: BuildKit): { strike(letter: string, t: number): void; update(t: number): void } {
  const { root } = k
  const geo = new Mesher()
  geo.box(1.2, 1.2, 44, 0, 0, 22, 0x9a9488)
  geo.box(3, 3, 3, 0, 0, 44, 0x2a2a2a)
  const arm = geo.build()
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 1 })
  const bars: { m: THREE.Object3D; hit: number }[] = []
  const N = LETTERS.length
  for (let q = 0; q < N; q++) {
    const a = Math.PI * (0.08 + (q / (N - 1)) * 0.84)
    const pivot = new THREE.Group()
    pivot.position.set(Math.cos(a) * 58, 24, 18 + Math.sin(a) * -46 + 40)
    pivot.lookAt(0, 24, -40)
    const m = new THREE.Mesh(arm, mat)
    m.rotation.x = 0.25
    pivot.add(m)
    pivot.userData['keep'] = true
    root.add(pivot)
    bars.push({ m, hit: -9 })
  }
  return {
    strike(letter, t) { const i = LETTERS.indexOf(letter); if (i >= 0) bars[i]!.hit = t },
    update(t) {
      for (const b of bars) {
        const a = t - b.hit
        const up = a < 0 ? 0 : a < 0.07 ? a / 0.07 : a < 0.22 ? 1 - (a - 0.07) / 0.15 : 0
        b.m.rotation.x = 0.25 - up * 1.05
      }
    },
  }
}

// ───────────────────────────── the desk's other things

/** The ruler's thickness under its printed face. */
function rulerBody(k: BuildKit, i0: number, i1: number): void {
  const { circuit: c } = k
  const m = new Mesher()
  for (let i = i0; i < i1; i += 2) {
    const p = c.samples[i]!, t = c.tangents[i]!
    m.box(c.widths[i]! + 3, 2.4, (c.length / c.count) * 2.3, p.x, p.y - 1.2, p.z, 0xb88848, Math.atan2(t.x, t.z), 0, -Math.atan2(t.y, Math.hypot(t.x, t.z)))
  }
  place(k, m, surface('wood', { rough: 0.45 }))
}

/** A stack of three old books the road lands on, with a ribbon bookmark hanging out. */
function books(k: BuildKit, i0: number, i1: number): void {
  const { circuit: c, world: w } = k
  const m = new Mesher(), pages = new Mesher()
  const stack: [number, number, number, number, number][] = [
    // width, depth, thickness, turn, cover colour
    [230, 170, 11, 0.06, 0x5a1a18],
    [212, 156, 10, -0.08, 0x1c3050],
    [196, 150, 9.5, 0.03, 0x2a4a2a],
  ]
  let y = 0
  for (const [W, D, h, ry, col] of stack) {
    m.box(W, 1.2, D, BOOKS.x, y + 0.6, BOOKS.z, col, ry)
    m.box(W, 1.2, D, BOOKS.x, y + h - 0.6, BOOKS.z, col, ry)
    // the spine
    m.box(3, h, D, BOOKS.x - Math.cos(ry) * W / 2, y + h / 2, BOOKS.z + Math.sin(ry) * W / 2, col, ry)
    pages.box(W - 4, h - 2.4, D - 4, BOOKS.x + Math.cos(ry) * 1.5, y + h / 2, BOOKS.z - Math.sin(ry) * 1.5, 0xe8dcc0, ry)
    // gold lettering bands on the spine
    for (const b of [0.25, 0.75]) m.box(3.4, 1, D * 0.6, BOOKS.x - Math.cos(ry) * (W / 2 + 0.2), y + h * b, BOOKS.z + Math.sin(ry) * (W / 2 + 0.2), 0xc8a050, ry)
    y += h
  }
  // a red ribbon bookmark hanging down the side
  m.box(5, y + 6, 0.4, BOOKS.x + 40, (y - 6) / 2, BOOKS.z + 80, 0xa01818)
  place(k, m, surface('paint', { rough: 0.6 }))
  place(k, pages, surface('plaster', { rough: 0.9 }))
  // the lower two books, then the top one (smaller): the road leaves the top cover at its edge
  w.addBox(BOOKS.x, BOOKS.z, 114, 84, 0, 20)
  w.addBox(BOOKS.x, BOOKS.z, 97, 74, 0, y - 1)
  // where the road lies over the top cover: a little crease of shadow, nothing more
  void c; void i0; void i1
}

/** The inkwell: a cut-glass bottle of blue-black ink with a brass collar, and a fountain pen beside it. */
function inkwell(k: BuildKit): void {
  const { world: w, root } = k
  const pts: THREE.Vector2[] = []
  const prof = [[0, 0], [INK.r, 0], [INK.r + 2, 4], [INK.r + 2, 40], [INK.r - 6, 52], [22, 58], [20, 66], [0, 66]]
  for (const [x, y] of prof) pts.push(new THREE.Vector2(x!, y!))
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0xc8d8f0, roughness: 0.05, metalness: 0, transmission: 0.6, thickness: 6, transparent: true, opacity: 0.55, envMapIntensity: 1.4 })
  const bottle = new THREE.Mesh(new THREE.LatheGeometry(pts, 8), glassM)
  bottle.position.set(INK.x, 0, INK.z)
  bottle.userData['keep'] = true
  root.add(bottle)
  const ink = new THREE.Mesh(new THREE.CylinderGeometry(INK.r - 2, INK.r - 2, 30, 8), new THREE.MeshStandardMaterial({ color: 0x0a1440, roughness: 0.1, metalness: 0.2 }))
  ink.position.set(INK.x, 16, INK.z)
  ink.userData['keep'] = true
  root.add(ink)
  const cap = new Mesher()
  cap.post(23, 23, 10, INK.x, 60, INK.z, 0xc8a050, 24)
  place(k, cap, chrome())
  w.addPost(INK.x, INK.z, INK.r + 2)
  // a drip of ink on the desk
  const blot = new THREE.Mesh(new THREE.CircleGeometry(22, 20).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0a1030, roughness: 0.15 }))
  blot.position.set(INK.x + 70, 0.05, INK.z + 30)
  blot.userData['keep'] = true
  root.add(blot)
  // the fountain pen, lying behind the bottle
  const pen = new Mesher()
  pen.add(new THREE.CylinderGeometry(5, 5, 120, 20), trs(0, 0, 0, 0, 1, 0, Math.PI / 2), 0x101014)
  pen.add(new THREE.CylinderGeometry(5.4, 5.4, 6, 20), trs(-20, 0, 0, 0, 1, 0, Math.PI / 2), 0xc8a050)
  pen.add(new THREE.ConeGeometry(5, 22, 20), trs(71, 0, 0, 0, 1, 0, -Math.PI / 2), 0x101014)
  pen.add(new THREE.ConeGeometry(2.2, 10, 12), trs(86, 0, 0, 0, 1, 0, -Math.PI / 2), 0xc8a050)
  pen.box(40, 1.6, 2, -40, 5.5, 0, 0xc8a050)
  const pm = place(k, pen, chrome())
  // (out past the road round the bottle, never on it)
  const PEN = { x: -60, z: -772 }
  pm.position.set(PEN.x, 5, PEN.z)
  pm.rotation.y = 0.2
  w.addBox(PEN.x, PEN.z, 55, 7, -0.2, 10)
}

/** A big coffee cup with steam curling off it. */
function mug(k: BuildKit): void {
  const { world: w, root } = k
  const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(MUG.r - 4, 0), new THREE.Vector2(MUG.r, 6), new THREE.Vector2(MUG.r + 2, 90), new THREE.Vector2(MUG.r - 3, 90), new THREE.Vector2(MUG.r - 4, 10), new THREE.Vector2(0, 10)]
  const cup = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.25 }))
  cup.position.set(MUG.x, 0, MUG.z)
  cup.userData['keep'] = true
  root.add(cup)
  const handle = new THREE.Mesh(new THREE.TorusGeometry(24, 6, 12, 24, Math.PI * 1.2), cup.material)
  handle.position.set(MUG.x + MUG.r + 4, 46, MUG.z)
  handle.rotation.z = -Math.PI * 0.6
  handle.userData['keep'] = true
  root.add(handle)
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(MUG.r - 3, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2a140a, roughness: 0.15 }))
  coffee.position.set(MUG.x, 78, MUG.z)
  coffee.userData['keep'] = true
  root.add(coffee)
  w.addPost(MUG.x, MUG.z, MUG.r + 3)
  // steam
  const N = 90, pos = new Float32Array(N * 3)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const steam = new THREE.Points(g, new THREE.PointsMaterial({ map: softDot(), size: 30, color: 0xd8d0c8, transparent: true, opacity: 0.12, depthWrite: false }))
  steam.frustumCulled = false
  steam.userData['keep'] = true
  root.add(steam)
  const seed = Array.from({ length: N }, () => Math.random())
  k.onFrame((f) => {
    for (let q = 0; q < N; q++) {
      const a = (f.time * 0.12 + seed[q]!) % 1
      pos[q * 3] = MUG.x + Math.sin(a * 9 + q) * (6 + a * 26)
      pos[q * 3 + 1] = 82 + a * 190
      pos[q * 3 + 2] = MUG.z + Math.cos(a * 7 + q) * (6 + a * 20)
    }
    g.getAttribute('position').needsUpdate = true
  })
}

/** Pencils, an eraser, a stack of paper and paper clips: all well off the road. */
function clutter(k: BuildKit): void {
  const { world: w, d, root } = k
  const free = (x: number, z: number, r: number): boolean => d.roadGap(x, z) > r
  const pencil = (x: number, z: number, ry: number, col: number): void => {
    if (!free(x, z, 90)) return
    const m = new Mesher()
    m.add(new THREE.CylinderGeometry(5, 5, 150, 6), trs(0, 0, 0, 0, 1, 0, Math.PI / 2), col)
    m.add(new THREE.ConeGeometry(5, 18, 6), trs(84, 0, 0, 0, 1, 0, -Math.PI / 2), 0xe8c898)
    m.add(new THREE.ConeGeometry(1.6, 6, 6), trs(92, 0, 0, 0, 1, 0, -Math.PI / 2), 0x2a2a2a)
    m.add(new THREE.CylinderGeometry(5.3, 5.3, 8, 12), trs(-77, 0, 0, 0, 1, 0, Math.PI / 2), 0xc8c0a8)
    m.add(new THREE.CylinderGeometry(5, 5, 9, 12), trs(-85, 0, 0, 0, 1, 0, Math.PI / 2), 0xe88a9a)
    const mesh = place(k, m, surface('paint', { rough: 0.5 }))
    mesh.position.set(x, 5, z)
    mesh.rotation.y = ry
    w.addBox(x, z, 95, 6, -ry, 10)
  }
  pencil(330, -300, 0.4, 0xf0c020)
  pencil(470, 80, -1.1, 0x1a5a2a)
  pencil(-250, -760, 0.1, 0xf0c020)
  // an eraser
  if (free(420, -140, 40)) {
    const e = new Mesher().box(60, 18, 30, 0, 9, 0, 0xe87a8a).box(60.2, 6, 30.2, 0, 15, 0, 0x2a5ab0)
    const em = place(k, e, surface('plaster', { rough: 0.95 }))
    em.position.set(420, 0, -140)
    em.rotation.y = 0.3
    w.addBox(420, -140, 32, 17, -0.3, 18)
  }
  // a stack of clean paper
  if (free(470, -520, 140)) {
    const s = new Mesher()
    for (let q = 0; q < 14; q++) s.box(210, 1, 290, (Math.random() - 0.5) * 4, 0.5 + q * 1.05, (Math.random() - 0.5) * 4, 0xf2ecdc, (Math.random() - 0.5) * 0.04)
    const sm = place(k, s, surface('plaster', { rough: 0.9 }))
    sm.position.set(470, 0, -520)
    sm.rotation.y = -0.2
    w.addBox(470, -520, 106, 146, 0.2, 15)
  }
  // paper clips
  const clip = new THREE.TorusGeometry(6, 0.8, 6, 24)
  const clips: THREE.Matrix4[] = []
  for (let q = 0; q < 10; q++) {
    const x = -700 + Math.random() * 1400, z = -800 + Math.random() * 1300
    if (!free(x, z, 40) || w.blocked(x, z, 20)) continue
    clips.push(trs(x, 0.8, z, Math.random() * 6, new THREE.Vector3(2.2, 1, 1), Math.PI / 2))
  }
  if (clips.length) d.instanced(clip, new THREE.MeshStandardMaterial({ color: 0xc0c4cc, metalness: 1, roughness: 0.2 }), clips)
  void root
}

/**
 * The desk lamp: a heavy brass base at the back left, an arm over the desk and
 * a green glass shade, the bulb glowing inside it. It throws a warm pool of
 * light over the typewriter; the lamp itself hums with a faint flicker.
 */
function deskLamp(k: BuildKit): (t: number) => void {
  const { world: w, root } = k
  const BASE = new THREE.Vector3(-330, 0, -258)
  const ELBOW = new THREE.Vector3(-300, 330, -210)
  const HEAD = new THREE.Vector3(-150, 380, -70)
  if (k.d.roadGap(BASE.x, BASE.z) < 95) console.warn('[typewriter] lamp base near the road')
  const m = new Mesher()
  m.post(90, 80, 16, BASE.x, 0, BASE.z, 0xa07830, 40)
  m.post(30, 26, 20, BASE.x, 16, BASE.z, 0xa07830, 24)
  m.bar(new THREE.Vector3(BASE.x, 30, BASE.z), ELBOW, 7, 0xa07830, 12)
  m.bar(ELBOW, HEAD, 6, 0xa07830, 12)
  m.add(new THREE.SphereGeometry(12, 16, 12), trs(ELBOW.x, ELBOW.y, ELBOW.z), 0x806020)
  place(k, m, chrome())
  w.addPost(BASE.x, BASE.z, 92, 20)
  // the shade, opening downwards towards the typewriter
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(26, 96, 80, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0x1a5a32, roughness: 0.25, metalness: 0.3, side: THREE.DoubleSide }))
  const aim = new THREE.Vector3(10, 0, 20)
  shade.position.copy(HEAD)
  shade.lookAt(aim)
  shade.rotateX(Math.PI / 2)
  shade.userData['keep'] = true
  root.add(shade)
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(18, 16, 12), glow(4, 3.2, 1.8))
  bulb.position.copy(HEAD).lerp(aim, 0.08)
  bulb.userData['keep'] = true
  root.add(bulb)
  // the light itself
  const spot = new THREE.SpotLight(0xffd8a0, 3.2, 0, 0.62, 0.55, 0)
  spot.position.copy(bulb.position)
  spot.target.position.copy(aim)
  root.add(spot, spot.target)
  // a soft cone of light through the dusty air
  const coneLen = HEAD.distanceTo(aim)
  const cone = new THREE.Mesh(new THREE.ConeGeometry(Math.tan(0.62) * coneLen, coneLen, 40, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd8a0, transparent: true, opacity: 0.018, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide, fog: false }))
  cone.position.copy(HEAD).lerp(aim, 0.5)
  cone.lookAt(aim)
  cone.rotateX(-Math.PI / 2)
  cone.userData['keep'] = true
  root.add(cone)
  // dust turning in the light
  const N = 400, pos = new Float32Array(N * 3)
  for (let q = 0; q < N; q++) { const u = Math.random(); const p = HEAD.clone().lerp(aim, u); pos.set([p.x + (Math.random() - 0.5) * 300 * u, p.y + (Math.random() - 0.5) * 60, p.z + (Math.random() - 0.5) * 300 * u], q * 3) }
  const dg = new THREE.BufferGeometry()
  dg.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ map: softDot(), size: 2.4, color: 0xffe0b0, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }))
  dust.userData['keep'] = true
  root.add(dust)
  return (t) => {
    spot.intensity = 3.2 * (0.97 + Math.sin(t * 13) * 0.015 + Math.sin(t * 2.3) * 0.015)
    dust.rotation.y = Math.sin(t * 0.05) * 0.02
  }
}
