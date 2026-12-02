import * as THREE from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { canvasTexture, softDot, trs } from '../../game/biomes/kit'
import { Mesher, place } from '../art/arch'
import type { BuildKit, FrameInfo, TrackDef, TrackPoint } from '../types'
import { arrows, edgeLights, findGap, gantry, glow, movingDeck } from './parts'

/*
 * Shattered Mirror World: a city of mirror broken into shards, hanging in a
 * dawn sky over a mirror lake that holds everything upside down. The road is
 * the shards: tilted pieces you bank across, drops from one to the next, a
 * tall shard standing on its edge to ride along, and a long sliver that
 * drifts sideways under you on its way to the next. Far below, the lake shows
 * you your own car, racing upside down.
 *
 * Lap 2: the shards drift further apart. Last lap: they start to come back
 * together, and the drifting sliver swings wide.
 */
const R = { raised: true } as const
const RL = { raised: true, rail: 'LR' } as const
const S = 1.4
const RAW: TrackPoint[] = [
  // 0: the first shard
  [0, 40, 0, { ...RL, w: 22 }],
  [200, 42, -20, { ...RL, pad: 0 }],
  // 2: banking across tilted shards
  [360, 48, 40, { ...R, bank: 9 }],
  [480, 58, 150, { ...R, bank: 10 }],
  [520, 66, 300, { ...RL, items: true }],
  // 5: off the top shard, down onto the next
  [470, 70, 410, { ...R, pad: 0 }],
  [446, 70, 434, { ...R, gap: true }],
  [420, 64, 458, { ...RL }],
  [376, 62, 500, { ...RL }],
  // 8: along the standing shard (ride its face)
  [240, 60, 560, { ...R, rail: 'L', w: 20 }],
  [80, 60, 570, { ...R, rail: 'L', w: 20 }],
  [-80, 58, 530, { ...RL, pad: 0 }],
  // 11: off another edge
  [-196, 54, 454, { ...R, pad: 0 }],
  [-218, 54, 432, { ...R, gap: true }],
  [-240, 48, 410, { ...RL }],
  [-272, 46, 378, { ...RL }],
  [-380, 42, 260, { ...R, bank: 9, items: true }],
  [-420, 36, 100, { ...R, bank: 8 }],
  // 16: the drifting sliver
  [-370, 32, -40, { ...RL, pad: 0 }],
  [-330, 32, -110, { ...R, gap: true }],
  [-280, 32, -180, { ...RL }],
  [-160, 34, -260, { ...RL, items: true }],
  [-40, 36, -230, { ...RL, pad: 0 }],
  [-110, 38, -110, { ...R, bank: 8 }],
  [-90, 40, -20, { ...RL }],
]
const sc = (q: TrackPoint): TrackPoint => [q[0] * S, q[1], q[2] * S, { w: 18, ...q[3] }]
/** The jumps keep their size as the shards spread: these points sit at their raw distance from the point before. */
const NEAR = new Set([6, 7, 13, 14])
const POINTS: TrackPoint[] = []
for (const [n, q] of RAW.entries()) {
  const prev = POINTS[n - 1], pr = RAW[n - 1]
  POINTS.push(NEAR.has(n) && prev && pr ? [prev[0] + q[0] - pr[0], q[1], prev[2] + q[2] - pr[2], { w: 18, ...q[3] }] : sc(q))
}

export const mirror: TrackDef = {
  id: 'mirror',
  biome: 'space',
  roadside: { skip: true },
  name: 'Shattered Mirror',
  news: ['THE SHARDS DRIFT APART', 'THE MIRROR IS MENDING'],
  ambience: 'sky',
  width: 18,
  bank: 2.6,
  shoulder: 2,
  accent: 0xb8e8ff,
  booms: false,
  rails: 'steel',
  piers: 'none',
  deck: 'glass',
  sea: -20,
  groundBelow: 1e6,
  farY: -1e6,
  road: { lines: 'plain', grime: 0x8aa0b8, edgeLine: 0xf4fbff, steel: 0xc8d4e0, steelMetal: 0.9, lift: 0.12 },
  terrain: { layers: ['snow_02', 'snow_02', 'snow_02', 'snow_02'], tile: [20, 20, 20, 20], tints: [0xffffff, 0xffffff, 0xffffff, 0xffffff] },
  look: {
    tod: 'morning', generatedSky: true, top: [0.1, 0.16, 0.46], horizon: [1.0, 0.56, 0.62], mix: 0.9,
    // (turned down: the glass road read washed out in full light)
    fog: [0.5, 0.42, 0.6], fogDensity: 0.00018, fogBase: -60, fogFall: 0.004, sunGlow: 0.55, shafts: 0.25,
    exposure: 0.78, sun: 1.15, hemi: 0.55, bloom: 0.36, env: 0.72,
    grade: [1.1, 1.06, 0.006, 0.006, 0.012, 1.02, 1.0, 1.04, 0.26],
  },
  intro: [
    { a: [840, 120, -280], b: [980, 110, 140], la: [560, 50, 140], lb: [728, 66, 420] },
    { a: [280, 100, 1120], b: [-140, 90, 1064], la: [140, 60, 868], lb: [-140, 58, 784] },
    { a: [-840, 60, -420], b: [-700, 30, -560], la: [-462, 32, -154], lb: [-280, 34, -392] },
  ],
  points: POINTS,
  branches: [{
    // the glass spine: a thin straight sliver across the middle, no rails
    name: 'Glass spine', from: 16, to: 21, odds: 0.4,
    points: ([[-300, 40, 180, { ...R, w: 12 }], [-230, 38, 40, { ...R, w: 11, pad: 0 }], [-190, 36, -110, { ...R, w: 12 }]] as TrackPoint[]).map(sc),
  }],
  ground: () => -400,
  surfaceAt: () => 'concrete',
  async build(k) {
    const { circuit: c, world: w, root } = k
    gantry(k, 'Shattered Mirror', '#b8e8ff')
    arrows(k, 0xb8e8ff)
    edgeLights(k, new THREE.Color(1.6, 2.2, 2.8), { spacing: 22 })
    const glass = mirrorMaterial()

    // ── the shards under the road: each stretch a jagged plate of mirror
    const plates = new Mesher()
    for (const road of c.all) for (let i = 0; i < road.count; i += 10) {
      if (road.gap[i]) continue
      const p = road.samples[i]!, t = road.tangents[i]!, wd = road.widths[i]! + 6
      const yaw = Math.atan2(t.x, t.z)
      const sh = new THREE.Shape()
      const n = 7, pts: THREE.Vector2[] = []
      for (let q = 0; q < n; q++) { const a = (q / n) * Math.PI * 2, r = 0.75 + Math.random() * 0.45; pts.push(new THREE.Vector2(Math.cos(a) * wd * 0.62 * r, Math.sin(a) * 15 * r)) }
      sh.setFromPoints(pts)
      const g = new THREE.ExtrudeGeometry(sh, { depth: 1.4, bevelEnabled: false })
      g.rotateX(Math.PI / 2)
      plates.add(g, trs(p.x, p.y - 0.25, p.z, yaw, 1, 0, Math.atan(road.banks[i] ?? 0) * 0.9), 0xdfeaf4)
      // a splinter hanging under it
      if (i % 30 === 0) { const ch = 10 + Math.random() * 22, lat = (Math.random() - 0.5) * wd * 0.6, rt = road.rights[i]!; plates.add(new THREE.ConeGeometry(3 + Math.random() * 4, ch, 3 + Math.floor(Math.random() * 3)), trs(p.x + rt.x * lat, p.y - 1.8 - ch / 2, p.z + rt.z * lat, Math.random() * 6, 1, Math.PI), 0xc8d8e8) }
    }
    const pm = new THREE.Mesh(plates.build(), glass)
    pm.userData['keep'] = true
    root.add(pm)
    const pe = new THREE.LineSegments(new THREE.EdgesGeometry(pm.geometry, 40), new THREE.LineBasicMaterial({ color: new THREE.Color(1.6, 2.2, 2.8), toneMapped: false }))
    pe.userData['keep'] = true
    root.add(pe)

    // ── the standing shard: a tall mirror on its edge beside the road, to ride along
    const a0 = c.track(POINTS[9]![0], POINTS[9]![2], 0, c.count, 60), a1 = c.track(POINTS[11]![0], POINTS[11]![2], 0, c.count, 58)
    w.wallRides.push({ c, i0: a0, i1: a1, side: 1, h: 7 })
    for (let i = a0 - 4; i <= a1 + 4; i++) c.railR[i] = true
    const wall = new Mesher()
    for (let i = a0; i < a1; i += 3) {
      const p = c.samples[i]!, r = c.rights[i]!, t = c.tangents[i]!, off = c.widths[i]! / 2 + 0.8
      wall.box(0.8, 14, (c.length / c.count) * 3.2, p.x + r.x * off, p.y + 6.5, p.z + r.z * off, 0xeef6ff, Math.atan2(-t.x, -t.z))
    }
    const wm = new THREE.Mesh(wall.build(), new THREE.MeshStandardMaterial({ color: 0x9ab0d8, metalness: 1, roughness: 0.02, envMapIntensity: 1.5 }))
    wm.userData['keep'] = true
    root.add(wm)
    const we = new THREE.LineSegments(new THREE.EdgesGeometry(wm.geometry, 30), new THREE.LineBasicMaterial({ color: new THREE.Color(2.4, 2.8, 3.2), toneMapped: false }))
    we.userData['keep'] = true
    root.add(we)

    // ── the drifting sliver: a deck over the gap that slides sideways and back
    const g = findGap(c, -330 * S, -110 * S)
    const lip = c.samples[g.i0 - 1]!, land = c.samples[g.i1 + 1]!
    const yaw = Math.atan2(land.x - lip.x, land.z - lip.z), len = Math.hypot(land.x - lip.x, land.z - lip.z) + 4
    const sliver = movingDeck(k, 13, len, 0xdfeaf4, 0xbfe8ff, 1.4)
    ;(sliver.mesh.children[0] as THREE.Mesh).material = glass
    const mid = new THREE.Vector3((lip.x + land.x) / 2, 0, (lip.z + land.z) / 2)
    const side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw))

    // ── the broken city drifting round: tower chunks, plates and splinters of mirror, slowly turning
    const bits: { m: THREE.Object3D; spin: THREE.Vector3; bob: number; y: number }[] = []
    const chunk = new THREE.BoxGeometry(1, 1, 1), shard = new THREE.TetrahedronGeometry(1, 0)
    const edgeBox = new THREE.EdgesGeometry(chunk), edgeShard = new THREE.EdgesGeometry(shard)
    const edgeMat = new THREE.LineBasicMaterial({ color: new THREE.Color(2.2, 2.6, 3.0), toneMapped: false })
    for (let q = 0; q < 160; q++) {
      const a = Math.random() * 6.28, r = 260 + Math.random() * 1200, y = -20 + Math.random() * 220
      const x = Math.cos(a) * r, z = Math.sin(a) * r
      if (k.d.roadGap(x, z) < 110) continue
      const tower = q % 3 === 0
      const m = new THREE.Mesh(tower ? chunk : shard, glass)
      if (tower) m.scale.set(20 + Math.random() * 30, 40 + Math.random() * 90, 20 + Math.random() * 30)
      else m.scale.set(8 + Math.random() * 30, 2 + Math.random() * 8, 8 + Math.random() * 30)
      m.position.set(x, y, z)
      m.rotation.set(Math.random(), Math.random() * 6, Math.random())
      m.userData['keep'] = true
      // a bright cut edge round each piece, so it reads as glass
      const e = new THREE.LineSegments(tower ? edgeBox : edgeShard, edgeMat)
      m.add(e)
      root.add(m)
      bits.push({ m, spin: new THREE.Vector3((Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.08, (Math.random() - 0.5) * 0.05), bob: Math.random() * 6, y })
    }

    // ── the mirror lake far below: it holds everything, your car too, upside down
    const lake = new Reflector(new THREE.CircleGeometry(6600, 96), { textureWidth: 1024, textureHeight: 1024, color: 0x7a8aa8, clipBias: 0.003 })
    lake.rotation.x = -Math.PI / 2
    lake.position.y = -18
    lake.userData['keep'] = true
    root.add(lake)
    const sheen = new THREE.Mesh(new THREE.CircleGeometry(6600, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe8f0, transparent: true, opacity: 0.05, depthWrite: false }))
    sheen.position.y = -17.8
    sheen.userData['keep'] = true
    root.add(sheen)

    const worlds = otherWorlds(k)

    // a few bright glints across the sky
    const glints: THREE.Mesh[] = []
    for (let q = 0; q < 30; q++) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(1.4, 0), glow(3, 3, 3.2))
      m.position.set((Math.random() - 0.5) * 1600, 40 + Math.random() * 160, (Math.random() - 0.5) * 1600)
      m.userData['keep'] = true
      root.add(m)
      glints.push(m)
    }

    k.onFrame((f: FrameInfo) => {
      const last = f.totalLaps > 1 && f.lap >= f.totalLaps
      // the sliver drifts across the gap and back: further every lap
      const amp = last ? 5.5 : f.lap >= 2 ? 4.2 : 2.6
      const off = Math.sin(f.time * 0.55) * amp
      const v = Math.cos(f.time * 0.55) * amp * 0.55
      sliver.set(mid.x + side.x * off, mid.z + side.z * off, yaw, lip.y, land.y, side.x * v, side.z * v)
      for (const b of bits) {
        b.m.rotation.x += b.spin.x * f.dt
        b.m.rotation.y += b.spin.y * f.dt
        b.m.rotation.z += b.spin.z * f.dt
        b.m.position.y = b.y + Math.sin(f.time * 0.3 + b.bob) * (last ? 2 : 6)
      }
      for (const [q, m] of glints.entries()) m.scale.setScalar(0.5 + Math.abs(Math.sin(f.time * 2 + q)) * 1.4)
      worlds(f)
    })
  },
}

/** Mirror: silvered, faintly tinted, almost perfectly smooth. */
let mirrorMat: THREE.MeshStandardMaterial | null = null
function mirrorMaterial(): THREE.MeshStandardMaterial {
  mirrorMat ??= new THREE.MeshStandardMaterial({ vertexColors: false, color: 0xc8d6ec, metalness: 1, roughness: 0.05, envMapIntensity: 1.2 })
  return mirrorMat
}

/**
 * What the mirror broke out of, all far off the road: huge shards hanging in
 * the sky, each holding a different world (a sunset, a night sky, and one
 * real mirror that shows the race itself from out there), a slow ring of glass
 * dust round the whole track, and the empty frame of the giant mirror on the
 * horizon.
 */
function otherWorlds(k: BuildKit): (f: FrameInfo) => void {
  const { root, d } = k
  const clear = (x: number, z: number, r: number) => d.roadGap(x, z) > r
  // a jagged shard outline, as a flat shape
  const shardShape = (w: number, h: number, seed: number): THREE.ShapeGeometry => {
    const pts: THREE.Vector2[] = []
    const n = 9
    for (let q = 0; q < n; q++) {
      const a = (q / n) * Math.PI * 2, j = 0.7 + 0.3 * Math.abs(Math.sin(seed * 12.9 + q * 3.7))
      pts.push(new THREE.Vector2(Math.cos(a) * w * 0.5 * j, Math.sin(a) * h * 0.5 * j))
    }
    const g = new THREE.ShapeGeometry(new THREE.Shape(pts))
    // uvs across the shard, 0..1
    const p = g.getAttribute('position'), uv: number[] = []
    for (let q = 0; q < p.count; q++) uv.push(p.getX(q) / w + 0.5, p.getY(q) / h + 0.5)
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    return g
  }
  const sunset = canvasTexture(512, 512, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, 0, H)
    gr.addColorStop(0, '#2a1650'); gr.addColorStop(0.45, '#c8406a'); gr.addColorStop(0.7, '#ff9a4a'); gr.addColorStop(0.72, '#ffd890'); gr.addColorStop(1, '#3a1a30')
    g.fillStyle = gr; g.fillRect(0, 0, W, H)
    g.fillStyle = '#fff0c0'; g.beginPath(); g.arc(W * 0.55, H * 0.7, W * 0.11, Math.PI, 0); g.fill()
    g.fillStyle = 'rgba(40,16,40,0.85)'
    for (let q = 0; q < 9; q++) { g.beginPath(); g.ellipse(W * (q / 8), H * 0.74, W * 0.14, H * 0.03, 0, 0, 6.3); g.fill() }
  })
  const night = canvasTexture(512, 512, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, 0, H)
    gr.addColorStop(0, '#02030c'); gr.addColorStop(1, '#0a1a3a')
    g.fillStyle = gr; g.fillRect(0, 0, W, H)
    for (let q = 0; q < 420; q++) { const r = Math.random(); g.fillStyle = `rgba(255,255,255,${0.3 + r * 0.7})`; g.fillRect(Math.random() * W, Math.random() * H, r > 0.95 ? 3 : 1.5, r > 0.95 ? 3 : 1.5) }
    g.fillStyle = 'rgba(120,90,200,0.25)'
    for (let q = 0; q < 40; q++) { g.beginPath(); g.arc(W * (0.2 + q / 60), H * (0.8 - q / 60), 30 + Math.random() * 40, 0, 6.3); g.fill() }
    g.fillStyle = '#f4f0e0'; g.beginPath(); g.arc(W * 0.72, H * 0.24, W * 0.07, 0, 6.3); g.fill()
  })
  const edgeMat = new THREE.LineBasicMaterial({ color: new THREE.Color(2.2, 2.6, 3.0), toneMapped: false })
  const shards: { m: THREE.Object3D; y: number; ph: number }[] = []
  const hang = (geo: THREE.BufferGeometry, mat: THREE.Material | null, obj: THREE.Object3D | null, x: number, y: number, z: number) => {
    const m = obj ?? new THREE.Mesh(geo, mat!)
    m.position.set(x, y, z)
    // turned to face the middle of the track, a little tilted
    m.lookAt(0, y * 0.6, 0)
    m.rotateZ((Math.random() - 0.5) * 0.4)
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat))
    m.userData['keep'] = true
    root.add(m)
    shards.push({ m, y, ph: Math.random() * 6 })
  }
  // spots far round the track, well clear of every road
  const spots: THREE.Vector3[] = []
  for (let q = 0; q < 400 && spots.length < 7; q++) {
    const a = Math.random() * Math.PI * 2, r = 1100 + Math.random() * 500, x = Math.cos(a) * r, z = Math.sin(a) * r
    if (!clear(x, z, 260) || spots.some((s) => Math.hypot(s.x - x, s.z - z) < 500)) continue
    spots.push(new THREE.Vector3(x, 120 + Math.random() * 140, z))
  }
  spots.forEach((s, q) => {
    const w = 190 + Math.random() * 90, h = 260 + Math.random() * 120
    const geo = shardShape(w, h, q)
    if (q === 0) {
      // a real mirror: it shows the race from out here
      const mirror = new Reflector(geo, { textureWidth: 512, textureHeight: 512, color: 0xb8c8e0, clipBias: 0.003 })
      hang(geo, null, mirror, s.x, s.y, s.z)
    } else {
      const map = q % 2 ? sunset : night
      hang(geo, new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, fog: false, color: new THREE.Color(0.9, 0.9, 0.95) }), null, s.x, s.y, s.z)
    }
  })
  // the ring of glass dust round the whole track
  const N = 2600, pos = new Float32Array(N * 3)
  for (let q = 0; q < N; q++) {
    const a = Math.random() * Math.PI * 2, r = 1500 + (Math.random() - 0.5) * 260, y = 60 + (Math.random() - 0.5) * 50 + Math.sin(a * 3) * 30
    pos.set([Math.cos(a) * r, y, Math.sin(a) * r], q * 3)
  }
  const dg = new THREE.BufferGeometry()
  dg.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ map: softDot(), size: 9, color: new THREE.Color(1.6, 1.9, 2.4), transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))
  dust.userData['keep'] = true
  dust.frustumCulled = false
  root.add(dust)
  // the empty frame of the giant mirror, far out on the horizon
  let fx = 0, fz = -2600
  for (let q = 0; q < 24; q++) { const a = (q / 24) * Math.PI * 2; const x = Math.cos(a) * 2600, z = Math.sin(a) * 2600; if (clear(x, z, 900)) { fx = x; fz = z; break } }
  const FW = 900, FH = 1300, T = 70
  const frame = new Mesher()
  frame.box(FW + T * 2, T, T, 0, FH / 2 + T / 2, 0, 0xd8c070)
  frame.box(FW + T * 2, T, T, 0, -FH / 2 - T / 2, 0, 0xd8c070)
  for (const s of [-1, 1]) frame.box(T, FH, T, s * (FW / 2 + T / 2), 0, 0, 0xd8c070)
  // carved scrolls at the corners and the crown
  for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const) frame.add(new THREE.TorusGeometry(T * 0.9, T * 0.28, 8, 20), trs(x * (FW / 2 + T / 2), y * (FH / 2 + T / 2), 0), 0xe8d080)
  frame.add(new THREE.TorusGeometry(T * 1.6, T * 0.32, 8, 28, Math.PI), trs(0, FH / 2 + T, 0), 0xe8d080)
  // a few jagged teeth of glass still caught in the frame
  for (let q = 0; q < 10; q++) {
    const s = q < 5 ? -1 : 1, y = -FH / 2 + (q % 5) * (FH / 5) + 60
    frame.add(new THREE.ConeGeometry(30 + q * 3, 90 + (q % 3) * 50, 3), trs(s * (FW / 2 - 20), y, 0, 0, 1, 0, s * Math.PI / 2), 0xc8d6ec)
  }
  const fm = new THREE.Mesh(frame.build(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.3, fog: false }))
  fm.position.set(fx, FH / 2 - 80, fz)
  fm.lookAt(0, FH / 2 - 80, 0)
  fm.userData['keep'] = true
  root.add(fm)
  return (f) => {
    dust.rotation.y = f.time * 0.012
    for (const s of shards) {
      s.m.position.y = s.y + Math.sin(f.time * 0.25 + s.ph) * 8
      s.m.rotateY(f.dt * 0.01)
    }
  }
}
