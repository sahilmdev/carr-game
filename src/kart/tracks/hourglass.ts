import * as THREE from 'three'
import { canvasTexture, fbm2, softDot, trs } from '../../game/biomes/kit'
import { GLSL_NOISE } from '../art/atmos'
import { Mesher, place, surface } from '../art/arch'
import type { BuildKit, FrameInfo, TrackDef, TrackPoint } from '../types'
import type { Circuit } from '../Circuit'
import type { Solid } from '../World'
import { gantry, glow, mist } from './parts'

/*
 * Hourglass: a race inside a giant hourglass hanging in an endless golden
 * sky. From the brass cap, down through its mouth onto the dunes of the top
 * glass; round and down the neck beside the falling sand; round the wall of
 * the bottom glass; out through its side and up the brass frame back to the
 * cap.
 *
 * The sand moves: on lap 1 the top glass is full and the sand chute (straight
 * down through the falling sand, very fast) is open. By lap 2 the top has
 * drained into the bottom: the chute has gone, but a dune has piled up across
 * the bottom glass and a road runs over it. On the last lap the whole
 * hourglass turns over, the sky wheeling round it: the top is full again,
 * the chute opens, the bottom's dune is gone.
 */
const NECK = 75
const NECK_R = 52
/** The glass's radius at a height. */
const glassR = (y: number): number => {
  const u = Math.min(1, Math.abs(y - NECK) / 71)
  return NECK_R + 130 * Math.pow(Math.sin(Math.PI * u * 0.85), 0.8)
}
const pol = (deg: number, r: number, y: number, o?: TrackPoint[3]): TrackPoint => {
  const a = (deg * Math.PI) / 180
  return [Math.cos(a) * r, y, Math.sin(a) * r, o]
}
const RAW: TrackPoint[] = [
  // 0: on the cap
  pol(0, 130, 156.5, { w: 22 }),
  pol(55, 132, 156.5, { pad: 0 }),
  pol(105, 128, 156.5, { items: true }),
  // 3: down through the cap's mouth into the top glass
  pol(150, 92, 152),
  pol(192, 52, 141),
  // 5: over the dunes of the top glass (the chute leaves)
  pol(245, 96, 130, { w: 18 }),
  pol(292, 124, 118, { w: 18, items: true }),
  pol(342, 116, 106, { w: 18 }),
  pol(30, 92, 96, { w: 18, pad: 0 }),
  // 9: round and down the neck beside the falling sand
  pol(85, 60, 88, { w: 15 }),
  pol(140, 42, 84, { w: 14 }),
  pol(200, 40, 80, { w: 14 }),
  pol(260, 40, 76, { w: 14 }),
  pol(320, 40, 72, { w: 14 }),
  pol(20, 44, 68, { w: 14 }),
  pol(80, 60, 63, { w: 15 }),
  // 16: round the wall of the bottom glass (the chute joins; the dune bridge leaves)
  pol(135, 96, 56, { w: 18, items: true }),
  pol(190, 126, 48, { w: 18 }),
  pol(245, 136, 40, { w: 18, pad: 0 }),
  pol(300, 134, 32, { w: 18 }),
  pol(355, 128, 25, { w: 18 }),
  pol(50, 128, 19, { w: 18, items: true }),
  // 22: the dune bridge rejoins; out through the glass
  pol(105, 140, 15, { w: 18 }),
  pol(160, 186, 14, { w: 18 }),
  // 24: up the brass frame, round the whole hourglass, to the cap
  pol(205, 224, 22, { w: 18, pad: 0 }),
  pol(250, 226, 38, { w: 18 }),
  pol(295, 226, 58, { w: 18, items: true }),
  pol(340, 226, 80, { w: 18 }),
  pol(25, 226, 102, { w: 18, pad: 0 }),
  pol(70, 226, 122, { w: 18 }),
  pol(115, 226, 140, { w: 18 }),
  pol(160, 224, 152, { w: 18 }),
  pol(215, 210, 156.5, { w: 20 }),
  pol(275, 172, 156.5, { w: 22 }),
  pol(320, 140, 156.5, { w: 22 }),
]
const ALL = (q: TrackPoint): TrackPoint => [q[0], q[1], q[2], { raised: true, rail: 'LR', ...q[3] }]
const POINTS = RAW.map(ALL)

export const hourglass: TrackDef = {
  id: 'hourglass',
  biome: 'arid',
  roadside: { skip: true },
  name: 'Hourglass',
  news: ['THE TOP HAS DRAINED - THE DUNE BRIDGE IS OPEN', 'THE HOURGLASS TURNS'],
  ambience: 'desert',
  width: 18,
  bank: 2.4,
  shoulder: 2,
  accent: 0xf0c050,
  booms: false,
  rails: 'steel',
  piers: 'none',
  sea: -60,
  groundBelow: 1e6,
  farY: -1e6,
  road: { lines: 'circuit', kerbColors: [0xc89030, 0xfff0c8], grime: 0x8a6a40, edgeLine: 0xffe8b0, tone: 0.95, lift: 0.05, steel: 0xc8a050, steelMetal: 0.8 },
  terrain: { layers: ['aerial_sand', 'aerial_sand', 'aerial_sand', 'aerial_sand'], tile: [20, 20, 20, 20], tints: [0xffffff, 0xffffff, 0xffffff, 0xffffff] },
  look: {
    tod: 'sunset', generatedSky: true, noSky: true, fog: [0.98, 0.78, 0.48], fogDensity: 0.0005, fogBase: -100, fogFall: 0.01, sunGlow: 0.8,
    exposure: 1.0, sun: 1.8, hemi: 1.1, bloom: 0.45, shafts: 0.4, env: 1,
    grade: [1.12, 1.08, 0.01, 0.005, 0.0, 1.06, 1.0, 0.9, 0.3],
  },
  intro: [
    { a: [420, 220, 300], b: [300, 200, 380], la: [0, 100, 0], lb: [0, 120, 0] },
    { a: [80, 130, 60], b: [-60, 120, 80], la: [0, 75, 0], lb: [0, 60, 0] },
    { a: [300, 40, -260], b: [200, 30, -330], la: [0, 30, 0], lb: [-100, 40, 0] },
  ],
  points: POINTS,
  branches: [
    {
      // straight down through the falling sand, while the top glass is full
      name: 'Sand chute', from: 6, to: 18, odds: 0,
      points: [pol(300, 96, 112, { w: 14, deck: 'dirt' }), pol(320, 50, 94, { w: 14, deck: 'dirt' }), pol(0, 0, 75, { w: 14, deck: 'dirt', pad: 0 }), pol(160, 50, 56, { w: 14, deck: 'dirt' }), pol(205, 100, 42, { w: 14, deck: 'dirt' })].map(ALL),
    },
    {
      // over the dune piled up across the bottom glass, once the sand is down
      name: 'Dune bridge', from: 19, to: 22, odds: 0,
      points: [pol(325, 90, 30, { w: 16, deck: 'dirt' }), pol(10, 30, 26, { w: 16, deck: 'dirt', items: true }), pol(70, 70, 20, { w: 16, deck: 'dirt' })].map(ALL),
    },
  ],
  ground: () => -400,
  surfaceAt: () => 'sand',
  async build(k) {
    const { circuit: c, root } = k
    gantry(k, 'Hourglass', '#f0c050')
    // everything far off turns with the hourglass on the last lap
    const world = new THREE.Group()
    world.userData['keep'] = true
    root.add(world)
    const sky = skyDome(world)
    farThings(k, world)
    glassBulb(k)
    frame(k)
    const sand = sandFx(k)

    // the shut ways: a wall of light across each branch's mouth while it's closed
    const gate = (br: Circuit): ((shut: boolean) => void) => {
      let bi = 4
      for (; bi < br.count - 1; bi++) { const q = br.samples[bi]!; if (c.samples.every((m) => Math.hypot(m.x - q.x, m.z - q.z) > 22 || Math.abs(m.y - q.y) > 6)) break }
      const p = br.samples[bi]!, t = br.tangents[bi]!, yaw = Math.atan2(-t.x, -t.z), half = br.widths[bi]! / 2 + 1
      const solid: Solid = { x: p.x, z: p.z, r: half + 1, hx: half, hz: 0.8, cos: Math.cos(yaw), sin: Math.sin(yaw), top: p.y + 9, floor: p.y - 4 }
      k.world.movers.push(solid)
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.6, 0.5), transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }))
      wall.position.set(p.x, p.y + 2.5, p.z)
      wall.rotation.y = yaw
      wall.userData['keep'] = true
      root.add(wall)
      return (shut) => { solid.top = shut ? p.y + 9 : -1e6; wall.visible = shut; br.shut = shut; br.join!.odds = shut ? 0 : 0.5 }
    }
    const chute = gate(c.branches[0]!), dune = gate(c.branches[1]!)
    let flipT = -1, flipped = false, fullTop = 1
    k.onFrame((f: FrameInfo) => {
      const last = f.totalLaps > 1 && f.lap >= f.totalLaps
      // the sand: draining from the top on lap 1 and 2, full again after the turn
      const want = last ? 1 : f.lap >= 2 ? 0 : 1
      if (last && !flipped) { flipped = true; flipT = 0; k.announce('THE HOURGLASS TURNS'); k.sfx('boom', 0.8); k.sfx('whumpf', 0.8) }
      if (flipT >= 0) {
        flipT += f.dt
        const u = Math.min(1, flipT / 4.5), e = u * u * (3 - 2 * u)
        world.rotation.x = e * Math.PI
        if (flipT > 2.2 && flipT - f.dt <= 2.2) for (const o of f.racers) if (!o.racer.air) o.racer.launch(6, false)
        if (u >= 1) flipT = -1
      }
      fullTop += (want - fullTop) * Math.min(1, f.dt * (flipT >= 0 ? 1.2 : 0.25))
      sand(f.time, fullTop)
      chute(fullTop < 0.6)
      dune(fullTop > 0.4)
      sky(f.time)
    })
  },
}

/** The golden sky: an endless dusk, a low sun, slow bands of cloud. Turns with the world. */
function skyDome(world: THREE.Group): (t: number) => void {
  const U = { uT: { value: 0 } }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vD; uniform float uT; ${GLSL_NOISE}
      void main(){
        vec3 d = normalize(vD);
        float h = d.y;
        vec3 c = mix(vec3(1.0, 0.62, 0.3), vec3(0.32, 0.18, 0.42), smoothstep(-0.05, 0.75, h));
        c = mix(c, vec3(0.55, 0.32, 0.25), smoothstep(-0.05, -0.6, h));
        vec3 sd = normalize(vec3(0.8, 0.12, -0.5));
        float s = max(dot(d, sd), 0.0);
        c += vec3(1.6, 0.9, 0.4) * (pow(s, 600.0) * 4.0 + pow(s, 12.0) * 0.35);
        vec2 p = d.xz / (abs(h) + 0.2) * 1.2 + uT * 0.004;
        float cl = smoothstep(0.55, 0.85, aFbm(p) * 0.7 + aFbm(p * 2.3) * 0.35);
        c = mix(c, vec3(1.1, 0.75, 0.55), cl * 0.55 * (1.0 - smoothstep(0.5, 0.9, abs(h))));
        gl_FragColor = vec4(c, 1.0);
      }`,
  }))
  dome.renderOrder = -10
  dome.frustumCulled = false
  dome.userData['keep'] = true
  world.add(dome)
  return (t) => { U.uT.value = t }
}

/** Floating islands of sand and stone, and other hourglasses far off in the gold. */
function farThings(k: BuildKit, world: THREE.Group): void {
  const m = new Mesher()
  for (let q = 0; q < 26; q++) {
    const a = Math.random() * 6.28, r = 800 + Math.random() * 1800, y = -200 + Math.random() * 600, s = 30 + Math.random() * 90
    m.add(new THREE.ConeGeometry(s, s * 1.6, 7), trs(Math.cos(a) * r, y - s * 0.8, Math.sin(a) * r, Math.random(), 1, Math.PI), 0x8a6a4a)
    m.add(new THREE.SphereGeometry(s * 1.02, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), trs(Math.cos(a) * r, y, Math.sin(a) * r, 0, new THREE.Vector3(1, 0.3, 1)), 0xe8c088)
  }
  for (let q = 0; q < 6; q++) {
    const a = q * 1.05 + 0.4, r = 1400 + q * 220, y = 100 + Math.sin(q * 2) * 300, s = 0.18 + Math.random() * 0.15
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r
    m.post(200 * s, 200 * s, 20 * s, cx, y, cz, 0xc89040, 16)
    m.post(200 * s, 200 * s, 20 * s, cx, y + 150 * s, cz, 0xc89040, 16)
    m.add(new THREE.LatheGeometry([...Array(16)].map((_, n) => new THREE.Vector2(glassR(4 + n * 9.4) * s, (4 + n * 9.4) * s)), 16), trs(cx, y, cz), 0xffe6b0)
  }
  const mesh = new THREE.Mesh(m.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, fog: true }))
  mesh.userData['keep'] = true
  world.add(mesh)
  const spots: THREE.Vector3[] = []
  for (let q = 0; q < 60; q++) { const a = Math.random() * 6.28, r = 500 + Math.random() * 2000; spots.push(new THREE.Vector3(Math.cos(a) * r, -150 + Math.random() * 500, Math.sin(a) * r)) }
  const before = k.root.children.length
  mist(k, spots, [260, 110], 0xffd8b0, 0.6)
  // the mist joins the world so it turns too
  for (const o of k.root.children.slice(before)) world.add(o)
}

/** The glass: lathed round, a bright rim, faint gold reflections; open where the road passes through it. */
function glassBulb(k: BuildKit): void {
  const prof: THREE.Vector2[] = []
  for (let y = 4; y <= 146; y += 3) prof.push(new THREE.Vector2(glassR(y), y))
  const g = new THREE.LatheGeometry(prof, 96)
  // where the road goes out through the glass
  const c = k.circuit
  const doors: THREE.Vector4[] = []
  for (const cc of c.all) for (let i = 0; i < cc.count; i += 2) {
    const p = cc.samples[i]!, rr = Math.hypot(p.x, p.z), gr = glassR(p.y)
    if (p.y > 4 && p.y < 146 && Math.abs(rr - gr) < 6 && !doors.some((dd) => Math.hypot(dd.x - p.x, dd.z - p.z) < 14)) doors.push(new THREE.Vector4(p.x, p.y, p.z, 15))
  }
  while (doors.length < 8) doors.push(new THREE.Vector4(0, -1e4, 0, 0))
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uDoors: { value: doors.slice(0, 8) } },
    vertexShader: 'varying vec3 vN; varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec4 uDoors[8]; varying vec3 vN; varying vec3 vW;
      void main(){
        vec3 v = normalize(cameraPosition - vW);
        float f = pow(1.0 - abs(dot(normalize(vN), v)), 2.4);
        float streak = smoothstep(0.92, 1.0, sin(vW.y * 0.05 + atan(vW.z, vW.x) * 3.0));
        float a = 0.05 + f * 0.55 + streak * 0.12;
        for (int i = 0; i < 8; i++) { float d = length(vW - uDoors[i].xyz); a *= smoothstep(uDoors[i].w * 0.7, uDoors[i].w, d); }
        gl_FragColor = vec4(mix(vec3(1.0, 0.93, 0.78), vec3(1.0, 0.8, 0.45), f) * (0.7 + f), a);
      }`,
  })
  const m = new THREE.Mesh(g, mat)
  m.renderOrder = 5
  m.userData['keep'] = true
  k.root.add(m)
}

/** The brass frame: the cap and the base, rims of rope moulding, twisted pillars and their ring. */
function frame(k: BuildKit): void {
  const m = new Mesher(), dark = new Mesher()
  // the cap, with its mouth, and the base
  const ring = (r0: number, r1: number, y: number, h: number): THREE.BufferGeometry => {
    const s = new THREE.Shape(); s.absarc(0, 0, r1, 0, Math.PI * 2, false)
    const hole = new THREE.Path(); hole.absarc(0, 0, r0, 0, Math.PI * 2, true); s.holes.push(hole)
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 64 })
    g.rotateX(-Math.PI / 2); g.translate(0, y, 0)
    return g
  }
  m.add(ring(142, 200, 146, 10), new THREE.Matrix4(), 0xc8963a)
  m.add(new THREE.CylinderGeometry(200, 200, 10, 64), trs(0, -1, 0), 0xc8963a)
  // (no moulding round the cap's top edge: the road crosses it there)
  for (const y of [146, -6, 4]) m.add(new THREE.TorusGeometry(200, 2.2, 8, 96), trs(0, y, 0, 0, 1, Math.PI / 2), 0xe8b85a)
  // six twisted pillars well outside the climbing road, and the ring that crowns them
  for (let q = 0; q < 6; q++) {
    const a = q * Math.PI / 3 + 0.26, x = Math.cos(a) * 258, z = Math.sin(a) * 258
    m.post(9, 10, 8, x, -6, z, 0xc8963a, 16)
    for (let s = 0; s < 3; s++) {
      let prev: THREE.Vector3 | null = null
      for (let y = 2; y <= 172; y += 6) {
        const t = y * 0.06 + s * 2.09, p = new THREE.Vector3(x + Math.cos(t) * 3.2, y, z + Math.sin(t) * 3.2)
        if (prev) m.bar(prev, p, 2.6, 0xd8a848, 6)
        prev = p
      }
    }
    m.post(9, 9, 8, x, 172, z, 0xc8963a, 16)
    k.world.addPost(x, z, 11)
  }
  m.add(new THREE.TorusGeometry(258, 5, 10, 120), trs(0, 182, 0, 0, 1, Math.PI / 2), 0xe8b85a)
  // the engraved bands round the cap's edge
  for (let q = 0; q < 72; q++) { const a = q * Math.PI / 36; dark.box(4, 6, 1, Math.cos(a) * 201, 151, Math.sin(a) * 201, 0x5a3a14, -a) }
  const brass = surface('metal', { rough: 0.32, metal: 0.95 })
  place(k, m, brass, false).userData['keep'] = true
  place(k, dark, brass, false).userData['keep'] = true
  const lamps = new THREE.Mesh(new THREE.TorusGeometry(258, 1.2, 6, 120), glow(2.6, 1.8, 0.7))
  lamps.position.y = 188
  lamps.rotation.x = Math.PI / 2
  lamps.userData['keep'] = true
  k.root.add(lamps)
}

/** The sand: the top glass's dunes, the bottom's pile, the falling stream. Returns its update. */
function sandFx(k: BuildKit): (t: number, fullTop: number) => void {
  const { circuit: c, root } = k
  const sandTex = canvasTexture(256, 256, (g, W, H) => {
    g.fillStyle = '#e0b070'; g.fillRect(0, 0, W, H)
    for (let y = 0; y < H; y += 3) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,230,170' : '170,120,60'},0.25)`; g.fillRect(0, y + Math.sin(y * 0.2) * 2, W, 2) }
  })
  sandTex.wrapS = sandTex.wrapT = THREE.RepeatWrapping
  sandTex.repeat.set(6, 6)
  const mat = new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.95, color: 0xffe0b0 })
  // the roads in each glass: the sand dips under them
  const roads: THREE.Vector3[] = []
  for (const cc of c.all) for (let i = 0; i < cc.count; i += 2) roads.push(cc.samples[i]!)
  const under = (x: number, z: number, y: number, lo: number, hi: number): number => {
    let out = y
    for (const p of roads) {
      if (p.y < lo || p.y > hi) continue
      const d = Math.hypot(p.x - x, p.z - z)
      if (d < 22) out = Math.min(out, THREE.MathUtils.lerp(p.y - 1.2, y, THREE.MathUtils.smoothstep(d, 12, 22)))
    }
    return out
  }
  /** A dune surface across the glass at height `level`, cut to the glass, dipping under any road. */
  const surf = (lo: number, hi: number, level: number, cone: number): THREE.Mesh => {
    const g = new THREE.CircleGeometry(1, 72, 0, Math.PI * 2)
    const R = 34
    const pos: number[] = [], idx: number[] = [], uv: number[] = []
    for (let i = 0; i <= R; i++) for (let s = 0; s <= 72; s++) {
      const rr = i / R, a = (s / 72) * Math.PI * 2
      const r = rr * (glassR(level) - 2)
      const x = Math.cos(a) * r, z = Math.sin(a) * r
      let y = level + (fbm2(x * 0.03, z * 0.03) - 0.5) * 9 * rr + cone * (1 - rr)
      y = under(x, z, y, lo, hi)
      pos.push(x, y, z); uv.push(x * 0.01, z * 0.01)
      if (i > 0 && s < 72) { const a0 = (i - 1) * 73 + s, b0 = i * 73 + s; idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1) }
    }
    g.dispose()
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    const m = new THREE.Mesh(geo, mat)
    m.receiveShadow = true
    m.userData['keep'] = true
    root.add(m)
    return m
  }
  // the top glass: full (a dune field) and drained (low, with a funnel to the neck)
  const topFull = surf(80, 150, 112, -26), topLow = surf(80, 150, 88, -10)
  // the bottom glass: a low spread, and the dune that piles up across it
  const botLow = surf(0, 70, 8, 6), botHigh = surf(0, 70, 14, 22)
  // the falling stream through the neck
  const streamTex = canvasTexture(64, 256, (g, W, H) => {
    g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, W, H)
    for (let q = 0; q < 400; q++) { g.fillStyle = `rgba(255,${190 + Math.random() * 50},${110 + Math.random() * 60},${(0.4 + Math.random() * 0.6).toFixed(2)})`; g.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 3, 3 + Math.random() * 8) }
  })
  streamTex.wrapS = streamTex.wrapT = THREE.RepeatWrapping
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 3.5, 80, 20, 1, true), new THREE.MeshBasicMaterial({ map: streamTex, transparent: true, depthWrite: false, color: new THREE.Color(1.3, 1.1, 0.8), side: THREE.DoubleSide }))
  stream.position.set(0, 40, 0)
  stream.userData['keep'] = true
  root.add(stream)
  // grains glinting in the air round the neck
  const dot = softDot()
  const grains = Array.from({ length: 40 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: new THREE.Color(1.6, 1.2, 0.6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
    s.scale.setScalar(0.8)
    s.userData['keep'] = true
    root.add(s)
    return { s, a: Math.random() * 6.28, r: 6 + Math.random() * 30, y: Math.random() * 80 }
  })
  return (t, full) => {
    streamTex.offset.y = -t * 1.8
    // fade between the full and drained surfaces by sinking one and raising the other
    topFull.position.y = (1 - full) * -30; topFull.visible = full > 0.05
    topLow.position.y = full * -20; topLow.visible = full < 0.95
    botHigh.position.y = full * -22; botHigh.visible = full < 0.95
    botLow.position.y = (1 - full) * -6; botLow.visible = full > 0.05
    for (const gr of grains) { gr.y = (gr.y - 0.4) % 80; if (gr.y < 0) gr.y += 80; gr.s.position.set(Math.cos(gr.a + t * 0.2) * gr.r, gr.y + 2, Math.sin(gr.a + t * 0.2) * gr.r) }
  }
}
