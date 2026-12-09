import * as THREE from 'three'
import { canvasTexture, trs, softDot } from '../../game/biomes/kit'
import { grandstand, Mesher, place, surface } from '../art/arch'
import type { BuildKit } from '../types'
import type { Dresser } from '../dress'
import type { Circuit } from '../Circuit'
import type { Platform, Zone } from '../World'

export const glow = (r: number, g: number, b: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false })

const css = (c: number): string => `#${c.toString(16).padStart(6, '0')}`

/** Start gantry over the line: a steel truss on solid legs, with a light board. */
export function gantry(k: BuildKit, text: string, color: string): void {
  const { circuit: c, world: w, root } = k
  const p = c.samples[0]!, r = c.rights[0]!, t = c.tangents[0]!, half = c.widths[0]! / 2 + 1.5
  const yaw = Math.atan2(-t.x, -t.z)
  const m = new Mesher(), H = 11, dark = 0x23262e
  // each leg stands clear of every road: where a side road joins at the line,
  // its leg moves out past that road too
  const legAt = (s: number): number => {
    let h = half
    const onRoad = (): boolean => c.branches.some((b) => b.samples.some((q, j) => Math.abs(q.y - p.y) < 6 && Math.hypot(q.x - p.x - r.x * s * h, q.z - p.z - r.z * s * h) < b.widths[j]! / 2 + 1.4))
    while (h < half + 34 && onRoad()) h += 0.5
    return h < half + 34 ? h : half
  }
  const L = legAt(-1), R = legAt(1)
  // built along local x, then turned to the road
  for (const x of [-L, R]) {
    for (const f of [-1, 1]) m.box(0.34, H + 2, 0.34, x + f * 0.6, H / 2, 0, dark)
    for (let y = 1; y < H; y += 2) m.bar(new THREE.Vector3(x - 0.6, y, 0), new THREE.Vector3(x + 0.6, y + 2, 0), 0.05, dark, 4)
  }
  for (const y of [H - 1.6, H + 1.6]) for (const z of [-0.7, 0.7]) m.box(L + R + 2, 0.2, 0.2, (R - L) / 2, y, z, dark)
  for (let x = -L; x < R; x += 1.6) {
    m.bar(new THREE.Vector3(x, H - 1.6, 0.7), new THREE.Vector3(x + 1.6, H + 1.6, 0.7), 0.06, dark, 4)
    m.bar(new THREE.Vector3(x, H - 1.6, -0.7), new THREE.Vector3(x + 1.6, H + 1.6, -0.7), 0.06, dark, 4)
  }
  const frame = place(k, m, surface('metal'))
  frame.position.copy(p)
  frame.rotation.y = yaw
  for (const x of [-L, R]) w.addPost(p.x + r.x * x, p.z + r.z * x, 1)
  const tex = canvasTexture(1024, 128, (g, W, H2) => {
    g.fillStyle = '#080a10'
    g.fillRect(0, 0, W, H2)
    g.fillStyle = color
    g.fillRect(0, 0, W, 7)
    g.fillRect(0, H2 - 7, W, 7)
    g.fillStyle = '#fff'
    g.font = 'italic 800 84px "Barlow Condensed", Arial, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text.toUpperCase(), W / 2, H2 / 2 + 2)
  })
  const face = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: new THREE.Color(1.2, 1.2, 1.2) })
  for (const z of [-0.85, 0.85]) {
    const board = new THREE.Mesh(new THREE.PlaneGeometry(half * 1.7, half * 1.7 / 8), face)
    board.position.set(p.x + t.x * z, p.y + H, p.z + t.z * z)
    board.rotation.y = yaw + (z > 0 ? Math.PI : 0)
    root.add(board)
  }
}

/** The main grandstand along the start straight: retired (no stadium or crowds on any track). */
export function stands(_k: BuildKit, _from: number, _to: number, _side: number, _shirts: number[], _accent = 0xff8a3c, _brand = 'Nitro Cosmos'): void {
  // kept so track files still call it; set SHOW_STANDS to bring it back
  if (SHOW_STANDS) grandstand(_k, _from, _to, _side, _shirts, _accent, _brand)
}
const SHOW_STANDS = false

/** Chevron boards on the outside of sharp bends. */
export function arrows(k: BuildKit, tint: number, o: { bend?: number; out?: number; lift?: number } = {}): void {
  const { circuit: c, world: w, d } = k
  const n = c.count
  const tex = canvasTexture(256, 128, (g, W, H) => {
    g.fillStyle = '#0b0d14'
    g.fillRect(0, 0, W, H)
    g.fillStyle = css(tint)
    for (let q = 0; q < 3; q++) {
      const x = 20 + q * 76
      g.beginPath()
      g.moveTo(x, 16); g.lineTo(x + 34, 16); g.lineTo(x + 74, H / 2); g.lineTo(x + 34, H - 16); g.lineTo(x, H - 16); g.lineTo(x + 40, H / 2)
      g.closePath()
      g.fill()
    }
  })
  const boards: THREE.Matrix4[] = [], flipped: THREE.Matrix4[] = []
  const poles = new Mesher()
  let last = -999
  for (let i = 0; i < n; i += 4) {
    const a = c.tangents[i]!, b = c.tangents[(i + 18) % n]!
    const cross = a.x * b.z - a.z * b.x
    // (only at bends sharp enough to need one)
    if (Math.abs(cross) < (o.bend ?? 0.28) || i - last < 34 || c.gap[i]) continue
    const j = (i + 8) % n, p = c.samples[j]!, r = c.rights[j]!, t = c.tangents[j]!
    // no bend boards inside a tube or a tunnel: the wall itself is beside you
    if (c.tube[i] || c.tube[j] || c.tunnel[j]) continue
    const side = cross > 0 ? -1 : 1
    const off = side * (c.widths[i]! / 2 + 5 + (o.out ?? 0))
    const x = p.x + r.x * off, z = p.z + r.z * off
    if (d.roadGap(x, z) < 3.5) continue
    last = i
    // (never sunk into a bank or a snow wall that stands higher than the ground: stood on top of it)
    const y = (c.raised[i] ? p.y + 0.5 : Math.max(w.terrainAt(x, z), p.y)) + (o.lift ?? 0)
    // nothing grows in front of a board: trees and bushes keep their distance
    if (!c.raised[i]) w.addPost(x, z, 3.2)
    const yaw = Math.atan2(-t.x, -t.z);
    (cross > 0 ? boards : flipped).push(trs(x, y + 2.3, z, yaw, new THREE.Vector3(6, 2.4, 1)))
    for (const e of [-2, 2]) poles.box(0.14, 2.2 + (o.lift ?? 0), 0.14, x + t.z * e, y + 1.1 - (o.lift ?? 0) / 2, z - t.x * e, 0x3a3d46)
  }
  const col = new THREE.Color(1.25, 1.25, 1.25)
  const face = new THREE.MeshBasicMaterial({ map: tex, color: col, toneMapped: false, side: THREE.DoubleSide })
  const geo = new THREE.PlaneGeometry(1, 1)
  if (boards.length) d.instanced(geo, face, boards, false)
  if (flipped.length) {
    const tex2 = tex.clone()
    tex2.wrapS = THREE.RepeatWrapping
    tex2.repeat.x = -1
    tex2.offset.x = 1
    tex2.needsUpdate = true
    d.instanced(geo, new THREE.MeshBasicMaterial({ map: tex2, color: col, toneMapped: false, side: THREE.DoubleSide }), flipped, false)
  }
  if (!poles.empty) place(k, poles, surface('metal'), false)
}

let crateTex: THREE.CanvasTexture | null = null
/** Crates that smash when hit, and come back next race. */
export function crates(d: Dresser, spots: THREE.Vector3[], color: number): void {
  if (!spots.length) return
  crateTex ??= canvasTexture(128, 128, (g, W) => {
    g.fillStyle = '#c8b698'
    g.fillRect(0, 0, W, W)
    g.fillStyle = '#7d6a4e'
    for (let q = 0; q < 5; q++) g.fillRect(0, q * 26, W, 2)
    g.strokeStyle = '#6a583f'
    g.lineWidth = 12
    g.strokeRect(6, 6, W - 12, W - 12)
    g.lineWidth = 10
    g.beginPath(); g.moveTo(8, 8); g.lineTo(W - 8, W - 8); g.stroke()
  })
  const mats = spots.map((s) => trs(s.x, s.y + 0.6, s.z, d.rand() * 3, 1.2))
  const im = d.instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color, map: crateTex, roughness: 0.85 }), mats)
  im.frustumCulled = false
  const gone = new THREE.Matrix4().makeScale(0, 0, 0)
  spots.forEach((s, k) => d.world.addBreakable({
    x: s.x, z: s.z, y: s.y, r: 0.8, live: true,
    hit: () => { im.setMatrixAt(k, gone); im.instanceMatrix.needsUpdate = true },
  }))
}

/** Slow drifting specks round the camera: petals, ash, rain mist. */
export function drift(k: BuildKit, count: number, color: number, size: number, fall: number, streak = false): THREE.Points {
  // round dots floating past the camera look like dirt on the screen: only
  // streaks (rain, blowing grit) are ever drawn
  if (!streak) {
    const none = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3)), new THREE.PointsMaterial({ transparent: true }))
    none.visible = false
    none.frustumCulled = false
    return none
  }
  const pos = new Float32Array(count * 3), seed = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) seed.set([Math.random() * 90 - 45, Math.random() * 40, Math.random() * 90 - 45], i * 3)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const map = streak ? canvasTexture(16, 64, (c2, W, H) => {
    const gr = c2.createLinearGradient(0, 0, 0, H)
    gr.addColorStop(0, 'rgba(255,255,255,0)')
    gr.addColorStop(0.5, 'rgba(255,255,255,0.9)')
    gr.addColorStop(1, 'rgba(255,255,255,0)')
    c2.fillStyle = gr
    c2.fillRect(W / 2 - 1, 0, 2, H)
  }) : softDot()
  const m = new THREE.Points(g, new THREE.PointsMaterial({ map, color, size, transparent: true, depthWrite: false, opacity: 0.9 }))
  m.frustumCulled = false
  k.root.add(m)
  // no rain or snow in a tunnel or cave: gone under a roof, back outside
  const paths = k.circuit ? k.circuit.all : []
  const covered = (c: THREE.Vector3): boolean => paths.some((p) => (p.near(c.x, c.z) ?? []).some((j) => p.tunnel[j] && c.y < p.samples[j]!.y + 9 && Math.hypot(p.samples[j]!.x - c.x, p.samples[j]!.z - c.z) < p.widths[j]! / 2 + 6))
  const mat = m.material as THREE.PointsMaterial
  if (streak) {
    rainUpgrade(k, m, count, fall, color, covered)
    return m
  }
  k.onFrame((f) => {
    if (!m.visible) return
    const c = f.camera.position
    // (the material, not the object: tracks switch the object on and off for the weather)
    mat.visible = !covered(c)
    if (!mat.visible) return
    for (let i = 0; i < count; i++) {
      const o = i * 3
      const y = ((seed[o + 1]! - f.time * fall) % 40 + 40) % 40
      pos[o] = c.x + ((seed[o]! + Math.sin(f.time * 0.7 + i) * 3 + 45) % 90) - 45
      pos[o + 1] = c.y - 10 + y
      pos[o + 2] = c.z + seed[o + 2]! + Math.cos(f.time * 0.5 + i) * 3
    }
    g.getAttribute('position').needsUpdate = true
  })
  return m
}

/** Soft billboards of cloud or mist, far cheaper than they look. */
export function mist(k: BuildKit, spots: THREE.Vector3[], size: [number, number], color: number, opacity: number): void {
  const tex = cloudTexture()
  const all: { m: THREE.Sprite; mat: THREE.SpriteMaterial; r: number }[] = []
  for (const s of spots) {
    const sc = size[0] + k.d.rand() * (size[1] - size[0])
    const mat = new THREE.SpriteMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, rotation: k.d.rand() * 6.28 })
    const m = new THREE.Sprite(mat)
    m.position.copy(s)
    m.scale.set(sc, sc * 0.55, 1)
    k.root.add(m)
    all.push({ m, mat, r: sc * 0.5 })
  }
  // a bank of mist right on the camera would cover the whole screen (slow to
  // draw, and you can't see through it anyway): fade it out as you get close
  k.onFrame((f) => {
    for (const a of all) {
      const d = a.m.position.distanceTo(f.camera.position)
      const u = THREE.MathUtils.smoothstep(d, a.r * 0.5, a.r * 1.3)
      a.m.visible = u > 0.02
      a.mat.opacity = opacity * u
    }
  })
}

let cloudTex: THREE.CanvasTexture | null = null
export function cloudTexture(): THREE.CanvasTexture {
  cloudTex ??= canvasTexture(256, 256, (g, W) => {
    g.clearRect(0, 0, W, W)
    for (let q = 0; q < 70; q++) {
      const a = Math.random() * 6.28, r = Math.random() ** 0.7 * W * 0.32
      const x = W / 2 + Math.cos(a) * r, y = W / 2 + Math.sin(a) * r * 0.62, s = 22 + Math.random() * 42
      const gr = g.createRadialGradient(x, y, 0, x, y, s)
      gr.addColorStop(0, 'rgba(255,255,255,0.28)')
      gr.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = gr
      g.fillRect(x - s, y - s, s * 2, s * 2)
    }
  })
  return cloudTex
}

/** A boat-sized glow reflected as a long streak on wet ground. */
export function glowStreak(k: BuildKit, x: number, y: number, z: number, yaw: number, color: THREE.Color, len: number, width: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, len), new THREE.MeshBasicMaterial({ map: softDot(), color, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))
  m.rotation.set(-Math.PI / 2, 0, yaw)
  m.position.set(x, y, z)
  k.root.add(m)
  return m
}

/** The run of gap samples on a road nearest to a point: first and last gap index. */
export function findGap(c: Circuit, x: number, z: number): { i0: number; i1: number } {
  let best = -1, bd = 1e12
  for (let i = 0; i < c.count; i++) {
    if (!c.gap[i]) continue
    const p = c.samples[i]!, d = (p.x - x) ** 2 + (p.z - z) ** 2
    if (d < bd) { bd = d; best = i }
  }
  let i0 = best, i1 = best
  while (i0 > 0 && c.gap[i0 - 1]) i0--
  while (i1 < c.count - 1 && c.gap[i1 + 1]) i1++
  return { i0, i1 }
}

export interface Deck {
  pl: Platform
  mesh: THREE.Object3D
  /** Put the deck's centre here, facing `yaw`, its top from `y0` (back) to `y1` (front), moving at (vx, vz). */
  set(x: number, z: number, yaw: number, y0: number, y1: number, vx: number, vz: number): void
}

/** A moving deck you can drive on, with a body under it and yellow edges. */
export function movingDeck(k: BuildKit, width: number, length: number, body: number, edge = 0xe8b020, depth = 1.2): Deck {
  const pl: Platform = { x: 0, z: 0, hx: width / 2, hz: length / 2, cos: 1, sin: 0, y0: 0, y1: 0, vx: 0, vz: 0, live: true }
  k.world.platforms.push(pl)
  const m = new Mesher()
  m.box(width, depth, length, 0, -depth / 2, 0, body)
  for (const s of [-1, 1]) m.box(0.4, 0.25, length, s * (width / 2 - 0.2), 0.1, 0, edge)
  for (let z = -length / 2 + 3; z < length / 2 - 2; z += 6) for (const s of [-1, 1]) m.box(0.45, 0.04, 2.2, s * 0.8, 0.03, z, edge, -s * 0.7) // a chevron pointing the way you drive (front is +z)
  const mesh = new THREE.Mesh(m.build(), surface('paint', { rough: 0.5, metal: 0.3 }))
  mesh.castShadow = true
  mesh.frustumCulled = false
  const pivot = new THREE.Group()
  pivot.add(mesh)
  k.root.add(pivot)
  return {
    pl,
    mesh: pivot,
    set(x, z, yaw, y0, y1, vx, vz) {
      pl.x = x; pl.z = z
      pl.cos = Math.cos(yaw); pl.sin = Math.sin(yaw)
      pl.y0 = y0; pl.y1 = y1
      pl.vx = vx; pl.vz = vz
      pivot.position.set(x, (y0 + y1) / 2, z)
      pivot.rotation.set(0, yaw, 0)
      mesh.rotation.x = -Math.atan2(y1 - y0, length)
    },
  }
}

/**
 * Force zones laid along a stretch of road, one turned box every `step`
 * samples, covering the road and a little either side. Returns them with the
 * road's right and forward at each, so a track can set a sideways or along
 * push every frame.
 */
export function roadZones(k: BuildKit, c: Circuit, i0: number, i1: number, step = 12, air = false): { z: Zone; rx: number; rz: number; fx: number; fz: number }[] {
  const out: { z: Zone; rx: number; rz: number; fx: number; fz: number }[] = []
  for (let i = i0; i < i1; i += step) {
    const p = c.samples[i]!, t = c.tangents[i]!, r = c.rights[i]!
    const yaw = Math.atan2(t.x, t.z)
    const z: Zone = { x: p.x, z: p.z, r: 0, hx: c.widths[i]! / 2 + 3, hz: step * (c.length / c.count) * 0.55, cos: Math.cos(yaw), sin: Math.sin(yaw), y0: p.y - 3, y1: p.y + 14, air, on: false }
    k.world.zones.push(z)
    out.push({ z, rx: r.x, rz: r.z, fx: t.x, fz: t.z })
  }
  return out
}

/** Specks drifting with the zones' push, so a current or a gust can be seen. */
export function zoneFx(k: BuildKit, zones: Zone[], color: number, size = 0.5, per = 40): void {
  const n = zones.length * per
  const pos = new Float32Array(n * 3), seed = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) seed.set([Math.random() * 2 - 1, Math.random(), Math.random() * 2 - 1], i * 3)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const m = new THREE.Points(g, new THREE.PointsMaterial({ map: softDot(), color, size, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }))
  m.frustumCulled = false
  k.root.add(m)
  let t = 0
  k.onFrame((f) => {
    t += f.dt
    for (let zi = 0; zi < zones.length; zi++) {
      const z = zones[zi]!, hx = z.hx ?? z.r, hz = z.hz ?? z.r
      // a round zone has no turn of its own
      const cs = z.cos ?? 1, sn = z.sin ?? 0
      const vx = z.vx ?? 0, vz = z.vz ?? 0, live = z.on && (vx || vz || z.swirl || z.rise)
      for (let q = 0; q < per; q++) {
        const i = (zi * per + q) * 3
        if (!live) { pos[i + 1] = -1e5; continue }
        // drift along the push, wrapping inside the box
        const lvx = vx * cs - vz * sn, lvz = vx * sn + vz * cs
        const lx = ((seed[i]! * hx + lvx * t + 1e5 * hx) % (2 * hx)) - hx
        const lz = ((seed[i + 2]! * hz + lvz * t + 1e5 * hz) % (2 * hz)) - hz
        pos[i] = z.x + lx * cs + lz * sn
        pos[i + 2] = z.z - lx * sn + lz * cs
        pos[i + 1] = z.rise ? z.y0 + ((seed[i + 1]! + t * 0.25) % 1) * (z.y1 - z.y0) : z.y0 + 3.4 + seed[i + 1]! * 5
      }
    }
    g.attributes['position']!.needsUpdate = true
  })
}

/** Steel rails and sleepers along every locked (on-rails) stretch of a road. */
export function railTrack(k: BuildKit, c: Circuit, color = 0xb8bcc4): void {
  const m = new Mesher()
  for (let i = 0; i < c.count - 1; i += 1) {
    if (!c.lock[i] || !c.lock[i + 1]) continue
    const p = c.samples[i]!, q = c.samples[i + 1]!, r = c.rights[i]!
    for (const s of [-1.6, 1.6]) {
      const a = new THREE.Vector3(p.x + r.x * s, p.y + 0.22, p.z + r.z * s), b = new THREE.Vector3(q.x + r.x * s, q.y + 0.22, q.z + r.z * s)
      m.bar(a, b, 0.14, color, 5)
    }
    if (i % 2 === 0) m.box(4.6, 0.16, 0.5, p.x, p.y + 0.08, p.z, 0x3a2a1e, Math.atan2(-c.tangents[i]!.x, -c.tangents[i]!.z))
  }
  if (!m.empty) place(k, m, surface('metal', { metal: 0.85, rough: 0.3 }), false)
}

/** The track round each vertical loop on the main road: a hoop of road with rails. */
export function loopTracks(k: BuildKit, color = 0xd8dce4, edge = 0xe8b020): void {
  const c = k.circuit
  for (const L of c.loops) {
    const s = c.samples[L.i]!, t = c.tangents[L.i]!, r = c.rights[L.i]!
    const fx = t.x / Math.hypot(t.x, t.z), fz = t.z / Math.hypot(t.x, t.z)
    const m = new Mesher(), N = 64, w = Math.min(8, c.widths[L.i]! - 2)
    const at = (u: number, lat: number) => {
      const th = u * Math.PI * 2, side = -L.side / 2 + L.side * u
      return new THREE.Vector3(s.x + fx * L.r * Math.sin(th) + r.x * (side + lat), s.y + L.r * (1 - Math.cos(th)) - 0.15, s.z + fz * L.r * Math.sin(th) + r.z * (side + lat))
    }
    for (let q = 3; q < N - 3; q++) {
      const u0 = q / N, u1 = (q + 1) / N
      // the deck, as a strip of boxes laid round the hoop, outside the car's path
      const a = at(u0, 0), b = at(u1, 0), mid = a.clone().lerp(b, 0.5)
      const th = (u0 + u1) * Math.PI
      const g = new THREE.BoxGeometry(w, 0.5, a.distanceTo(b) + 0.2)
      const rot = new THREE.Matrix4().makeRotationY(Math.atan2(fx, fz)).multiply(new THREE.Matrix4().makeRotationX(-th))
      const out = new THREE.Vector3(0, -0.3, 0).applyMatrix4(rot)
      m.add(g, new THREE.Matrix4().compose(mid.clone().add(out), new THREE.Quaternion().setFromRotationMatrix(rot), new THREE.Vector3(1, 1, 1)), color)
      for (const sd of [-1, 1]) m.bar(at(u0, sd * w / 2), at(u1, sd * w / 2), 0.2, edge, 5)
    }
    // the supports
    // (their feet out past the edges of the whole road, not just the hoop's own lane)
    const foot = c.widths[L.i]! / 2 + Math.abs(L.side) / 2 + 3
    for (const sd of [-1, 1]) {
      // straight up beside the road, and across to the crown over the top of it
      const head = at(0.5, sd * foot)
      m.bar(new THREE.Vector3(head.x, k.world.terrainAt(s.x, s.z) - 2, head.z), head, 0.5, 0x6a7078, 8)
      m.bar(head, at(0.5, sd * (w / 2)), 0.4, 0x6a7078, 8)
    }
    // the hoop stands over the road on purpose: the road clean-up leaves it be
    place(k, m, surface('paint', { rough: 0.35, metal: 0.4 }), false).userData['keep'] = true
  }
}

/**
 * A wall panel you can ride: a tall glowing billboard along one edge of a
 * road from sample `i0` to `i1`, registered in the world so a car running
 * along that edge at speed goes up onto it (see Racer.catchWall). Rails go
 * on that edge so you lean on the panel rather than fall past it.
 */
export function wallPanel(k: BuildKit, c: Circuit, i0: number, i1: number, side: number, h: number, text: string, color: number): void {
  k.world.wallRides.push({ c, i0, i1, side, h })
  for (let i = i0 - 4; i <= i1 + 4; i++) { if (side > 0) c.railR[i] = true; else c.railL[i] = true }
  const col = new THREE.Color(color)
  const tex = canvasTexture(1024, 128, (g, w, hh) => {
    g.fillStyle = '#05060c'
    g.fillRect(0, 0, w, hh)
    g.strokeStyle = '#' + col.getHexString()
    g.lineWidth = 8
    g.strokeRect(6, 6, w - 12, hh - 12)
    g.fillStyle = '#' + col.getHexString()
    g.font = 'bold 84px sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    for (let q = 0; q < 3; q++) g.fillText(text, (w / 3) * (q + 0.5), hh / 2 + 4)
    // chevrons along the bottom: the way to ride it
    for (let x = 30; x < w; x += 60) { g.beginPath(); g.moveTo(x, hh - 22); g.lineTo(x + 18, hh - 14); g.lineTo(x, hh - 6); g.stroke() }
  })
  const H = h + 5
  const frame = new Mesher()
  const face = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.6, 1.6, 1.6), toneMapped: false, side: THREE.DoubleSide })
  for (let i = i0; i < i1; i += 4) {
    const j = Math.min(i1, i + 4), a = c.samples[i]!, b = c.samples[j]!, r = c.rights[i]!, t = c.tangents[i]!
    const off = c.widths[i]! / 2 + 0.7
    const mx = (a.x + b.x) / 2 + r.x * side * off, mz = (a.z + b.z) / 2 + r.z * side * off, my = (a.y + b.y) / 2
    const len = Math.hypot(b.x - a.x, b.z - a.z) + 0.1, yaw = Math.atan2(-t.x, -t.z)
    const u0 = (i - i0) / (i1 - i0), u1 = (j - i0) / (i1 - i0)
    const g = new THREE.PlaneGeometry(len, H)
    const uv = g.attributes['uv']!
    for (let q = 0; q < uv.count; q++) uv.setX(q, uv.getX(q) < 0.5 ? (side > 0 ? 1 - u0 : u0) : (side > 0 ? 1 - u1 : u1))
    const m = new THREE.Mesh(g, face)
    m.position.set(mx, my + H / 2 - 0.3, mz)
    m.rotation.y = yaw + Math.PI / 2
    k.root.add(m)
    frame.box(0.6, H + 0.6, len, mx + r.x * side * 0.4, my + H / 2 - 0.3, mz + r.z * side * 0.4, 0x1a1c24, yaw)
    if ((i - i0) % 12 === 0) frame.post(0.25, 0.3, H + 2, mx + r.x * side * 1.2, my - 6, mz + r.z * side * 1.2, 0x2a2c34, 6)
  }
  place(k, frame, surface('metal', { metal: 0.6, rough: 0.4 }))
}

/**
 * Lights that trace the road at night: a glowing strip along each edge of
 * every road, unbroken all the way round, and a small lamp on a post every
 * `spacing` metres just outside it with a pool of light on the tarmac.
 * You can always see where the road goes, even in the dark.
 */
export function edgeLights(k: BuildKit, color: THREE.Color, o: { spacing?: number; strip?: number; pool?: number } = {}): void {
  const spacing = Math.max(2, Math.round((o.spacing ?? 14) / 2)) // samples are ~2 m apart
  const stripW = o.strip ?? 0.32
  const pos: number[] = [], idx: number[] = []
  const lamps: THREE.Matrix4[] = [], posts: THREE.Matrix4[] = []
  const v = new THREE.Vector3(), q = new THREE.Vector3()
  const probe = { i: -1, lat: 0, y: 0 }
  // a point lying on some other road (where a fork leaves or a join comes in):
  // no strip or lamp there, or it would run across that road
  const onOther = (c: Circuit, x: number, y: number, z: number): boolean => k.circuit.all.some((o) => o !== c && o.roadAt(x, z, y + 1, probe) && probe.i >= 0 && Math.abs(probe.lat) < o.widths[probe.i]! / 2 + 0.5 && Math.abs(probe.y - y) < 1.5)
  for (const c of k.circuit.all) {
    const n = c.count, last = c.closed ? n : n - 1
    for (const sd of [-1, 1]) {
      const base = pos.length / 3
      const off: boolean[] = []
      for (let i = 0; i <= last; i++) {
        const j = i % n, half = c.widths[j]! / 2
        c.at(j, sd * (half - 0.35), 0.05, v)
        off.push(onOther(c, v.x, v.y, v.z))
        c.at(j, sd * (half - 0.35 - stripW), 0.05, q)
        pos.push(v.x, v.y, v.z, q.x, q.y, q.z)
      }
      for (let i = 0; i <= last; i++) {
        const j = i % n
        if (i < last && !c.gap[j] && !c.gap[(j + 1) % n] && !off[i] && !off[i + 1]) {
          const a = base + i * 2
          idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
        }
      }
      for (let i = 0; i < n; i += spacing) {
        if (c.gap[i] || c.tunnel[i] || c.roll[i] || c.pipe[i]) continue
        const half = c.widths[i]! / 2
        c.at(i, sd * (half + 0.9), 0, v)
        if (k.world.blocked(v.x, v.z, 0.4) || onOther(c, v.x, v.y, v.z)) continue
        posts.push(trs(v.x, v.y + 0.45, v.z, 0, new THREE.Vector3(0.12, 0.9, 0.12)))
        lamps.push(trs(v.x, v.y + 1.0, v.z, 0, 0.22))
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  const strip = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(1.6), toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }))
  strip.userData['keep'] = true
  k.root.add(strip)
  if (lamps.length) {
    k.d.instanced(new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshStandardMaterial({ color: 0x2a2c32, roughness: 0.6 }), posts, false)
    k.d.instanced(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(4), toneMapped: false }), lamps, false)
    // pools of light on the road under every other lamp
    const pool = o.pool ?? 0.22
    if (pool > 0) {
      const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: softDot(), color: color.clone().multiplyScalar(pool), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), Math.ceil(lamps.length / 2))
      let n = 0
      for (let a = 0; a < lamps.length; a += 2) {
        const e = lamps[a]!.elements
        m.setMatrixAt(n++, trs(e[12]!, e[13]! - 0.93, e[14]!, 0, new THREE.Vector3(9, 1, 9)))
      }
      m.count = n
      m.userData['keep'] = true
      k.root.add(m)
    }
  }
}

/**
 * Where a road on the ground breaks off over a jump: the tarmac ends in a
 * ragged edge of cracked slabs tipping into the gap, with rubble and loose
 * rock below, instead of a clean cut. On both sides of every gap.
 */
export function brokenLips(k: BuildKit, rock: number, tar = 0x2a2a2e): void {
  const { circuit: c, d } = k
  const slabs = new Mesher(), rubble = new Mesher()
  for (const cc of c.all) for (let i = 1; i < cc.count; i++) {
    if (cc.gap[i] === cc.gap[i - 1]) continue
    // the last solid sample before the gap, and which way the gap lies
    const j = cc.gap[i] ? i - 1 : i, dir = cc.gap[i] ? 1 : -1
    if (cc.raised[j]) continue
    const p = cc.samples[j]!, t = cc.tangents[j]!, r = cc.rights[j]!, half = cc.widths[j]! / 2
    const yaw = Math.atan2(-t.x, -t.z)
    for (let lat = -half + 0.6; lat < half; lat += 1.1 + d.rand() * 0.9) {
      // slabs of tarmac broken off the lip, tipped down into the gap
      const out = 0.4 + d.rand() * 1.2, w = 0.9 + d.rand() * 1.4, len = 0.8 + d.rand() * 1.6
      const tip = 0.25 + d.rand() * 0.6
      const x = p.x + t.x * dir * out + r.x * lat, z = p.z + t.z * dir * out + r.z * lat
      slabs.add(new THREE.BoxGeometry(w, 0.32, len), new THREE.Matrix4().compose(
        new THREE.Vector3(x, p.y - 0.25 - out * 0.35, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(tip * dir * (d.rand() > 0.2 ? -1 : 1), yaw + (d.rand() - 0.5) * 0.5, (d.rand() - 0.5) * 0.4, 'YXZ')),
        new THREE.Vector3(1, 1, 1)), tar)
      // rubble and rock fallen below
      const s = 0.5 + d.rand() * 1.2, drop = 1.5 + d.rand() * 3.5
      rubble.add(new THREE.DodecahedronGeometry(s, 0), trs(x + t.x * dir * (1 + d.rand() * 3), p.y - drop, z + t.z * dir * (1 + d.rand() * 3), d.rand() * 6, 1), rock)
    }
    // a few broken chunks of the road's bed hanging from the edge
    for (let q = 0; q < 4; q++) {
      const lat = (d.rand() - 0.5) * 2 * half, s = 0.8 + d.rand() * 0.8
      rubble.add(new THREE.DodecahedronGeometry(s, 0), trs(p.x + t.x * dir * 0.6 + r.x * lat, p.y - 0.9 - d.rand(), p.z + t.z * dir * 0.6 + r.z * lat, d.rand() * 6, new THREE.Vector3(1.3, 0.7, 1)), rock)
    }
  }
  if (!slabs.empty) place(k, slabs, surface('concrete', { rough: 0.95 }), false).userData['keep'] = true
  if (!rubble.empty) place(k, rubble, surface('rock'), false).userData['keep'] = true
}

/**
 * Dress a twisting stretch (a corkscrew) so it reads at speed: glowing rails
 * along both edges the whole way through, a lit centre line, and hoops round
 * the road's axis every few metres, turning with it like a cage.
 */
export function twistDress(k: BuildKit, color: THREE.Color): void {
  const c = k.circuit, n = c.count
  const rails = new Mesher(), hoops = new Mesher()
  const a = new THREE.Vector3(), b = new THREE.Vector3()
  for (let i = 0; i < n; i++) {
    // a little before and after the twist too, so the rails run in and out of it
    let near = false
    for (let q = -6; q <= 6 && !near; q++) near = c.roll[(i + q + n) % n] !== 0
    if (!near || c.gap[i]) continue
    const j = (i + 1) % n, half = c.widths[i]! / 2, halfJ = c.widths[j]! / 2
    for (const sd of [-1, 1]) {
      rails.bar(c.at(i, sd * (half - 0.2), 0.35, a), c.at(j, sd * (halfJ - 0.2), 0.35, b), 0.12, 0xffffff, 5)
    }
    rails.bar(c.at(i, 0, 0.03, a), c.at(j, 0, 0.03, b), 0.06, 0xffffff, 3)
    if (c.roll[i] !== 0 && i % 4 === 0) {
      // a hoop round the road: through both edges and over the top
      const R = half + 0.8, N = 20
      // (centred high enough that the hoop meets the deck at its edges, never cuts across it)
      const ctr = c.at(i, 0, R * 0.86, new THREE.Vector3())
      const up = c.at(i, 0, 1, new THREE.Vector3()).sub(c.at(i, 0, 0, new THREE.Vector3())).normalize()
      const side = c.at(i, 1, 0, new THREE.Vector3()).sub(c.at(i, 0, 0, new THREE.Vector3())).normalize()
      let prev: THREE.Vector3 | null = null
      for (let q = 0; q <= N; q++) {
        const th = (q / N) * Math.PI * 2
        const pt = ctr.clone().addScaledVector(side, Math.cos(th) * R).addScaledVector(up, Math.sin(th) * R * 0.85)
        if (prev) hoops.bar(prev, pt, 0.09, 0xffffff, 4)
        prev = pt
      }
    }
  }
  const mat = new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(2.2), toneMapped: false, vertexColors: true })
  if (!rails.empty) { const m = new THREE.Mesh(rails.build(), mat); m.userData['keep'] = true; k.root.add(m) }
  if (!hoops.empty) { const m = new THREE.Mesh(hoops.build(), mat); m.userData['keep'] = true; k.root.add(m) }
}

/**
 * Water lying on the road: a sheet laid along it (following its bends, slope
 * and bank), with soft ragged edges, not a round disc. From sample `i` for
 * `n` samples, centred `lat` metres off the middle, `half` metres each side.
 */
export function puddleMaterial(color: number, opacity: number): THREE.MeshStandardMaterial {
  const edge = canvasTexture(128, 128, (g, W, H) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H)
    // a ragged blob filling most of the sheet, soft all round
    for (let q = 0; q < 70; q++) {
      const x = W * (0.15 + Math.random() * 0.7), y = H * (0.1 + Math.random() * 0.8), r = 14 + Math.random() * 26
      const gr = g.createRadialGradient(x, y, 0, x, y, r)
      gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2)
    }
  })
  return new THREE.MeshStandardMaterial({ color, alphaMap: edge, transparent: true, opacity, roughness: 0.05, metalness: 0.15, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide })
}
export function roadWater(k: BuildKit, c: Circuit, i: number, n: number, lat: number, half: number, mat: THREE.Material): THREE.Mesh {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  const v = new THREE.Vector3()
  const i0 = Math.max(0, i - Math.floor(n / 2)), i1 = Math.min(c.count - 1, i0 + n)
  for (let j = i0; j <= i1; j++) {
    const h = Math.min(half, c.widths[j]! / 2 - 0.3)
    for (const s of [-1, 1]) {
      const l = THREE.MathUtils.clamp(lat + s * h, -c.widths[j]! / 2 + 0.2, c.widths[j]! / 2 - 0.2)
      c.at(j, l, 0.06, v)
      pos.push(v.x, v.y + c.lift(j, l), v.z)
      uv.push(s < 0 ? 0 : 1, (j - i0) / Math.max(1, i1 - i0))
    }
    if (j > i0) { const a = (j - i0 - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  const m = new THREE.Mesh(g, mat)
  m.renderOrder = 1
  // lies on the road on purpose: the road clean-up leaves it be
  m.userData['keep'] = true
  k.root.add(m)
  return m
}


/**
 * Rain, done properly. The streaks are lines along each drop's motion as the
 * camera sees it: they slant with the wind and stretch and tilt towards you
 * as you drive into them. Splashes pop on the road round you, and drops land
 * on the "lens" and run down the screen. The Points object handed back is
 * only the switch: tracks turn it on and off and set its opacity and size,
 * and the real rain follows.
 */
function rainUpgrade(k: BuildKit, m: THREE.Points, count0: number, fall: number, color: number, covered: (c: THREE.Vector3) => boolean): void {
  const pm = m.material as THREE.PointsMaterial
  const count = Math.round(count0 * 2.6)
  const seed = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) seed.set([Math.random() * 80 - 40, Math.random() * 36, Math.random() * 80 - 40], i * 3)
  const lp = new Float32Array(count * 6)
  const lg = new THREE.BufferGeometry()
  lg.setAttribute('position', new THREE.BufferAttribute(lp, 3))
  const lm = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false })
  const lines = new THREE.LineSegments(lg, lm)
  lines.frustumCulled = false
  k.root.add(lines)
  // the points themselves never draw: the lines are the rain
  ;(m.geometry.getAttribute('position') as THREE.BufferAttribute).array.fill(-1e5)
  // splashes on the road: small rings that spread and fade
  const ring = canvasTexture(64, 64, (g, W, H) => {
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 3
    g.beginPath(); g.ellipse(W / 2, H / 2, W * 0.4, H * 0.4, 0, 0, 6.3); g.stroke()
  })
  const SPL = 70
  const splash = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ring, color: 0xdfe8f0, transparent: true, opacity: 0.3, depthWrite: false }), SPL)
  splash.frustumCulled = false
  k.root.add(splash)
  const sAge = new Float32Array(SPL).fill(9), sPos = new Float32Array(SPL * 3)
  const dmy = new THREE.Object3D()
  const last = new THREE.Vector3(), vel = new THREE.Vector3()
  let have = false
  const main = k.circuit
  k.onFrame((f) => {
    const on = m.visible && !covered(f.camera.position)
    lines.visible = splash.visible = on
    // (no drops painted on the lens: they read as cartoon bubbles over the race)
    if (!on) { have = false; return }
    const c = f.camera.position
    if (have && f.dt > 0) vel.copy(c).sub(last).divideScalar(f.dt)
    last.copy(c); have = true
    const wind = k.world ? k.world.wind : { x: 0, z: 0 }
    // the streak as the camera sees it: fall, wind, minus your own motion
    const sx = (wind.x * 3 - vel.x) * 0.035, sy = -fall * 0.035 - vel.y * 0.02, sz = (wind.z * 3 - vel.z) * 0.035
    const full = Math.max(1e-3, Math.hypot(sx, sy, sz)), k2 = Math.min(3.2, full) / full
    // faint, thin streaks: rain is seen against the light, never as solid white lines
    lm.opacity = pm.opacity * 0.32
    for (let i = 0; i < count; i++) {
      const o = i * 3, q = i * 6
      const y = ((seed[o + 1]! - f.time * fall) % 36 + 36) % 36
      // drops wrap in a box round the camera, carried along by the wind
      const x = c.x + ((seed[o]! + wind.x * f.time * 0.5) % 80 + 120) % 80 - 40
      const z = c.z + ((seed[o + 2]! + wind.z * f.time * 0.5) % 80 + 120) % 80 - 40
      const yy = c.y - 8 + y
      lp[q] = x; lp[q + 1] = yy; lp[q + 2] = z
      lp[q + 3] = x - sx * k2; lp[q + 4] = yy - sy * k2; lp[q + 5] = z - sz * k2
    }
    lg.getAttribute('position').needsUpdate = true
    // splashes: a few new ones on the road round the camera every frame
    if (main) {
      const near = main.near(c.x, c.z)
      for (let n = 0; n < 4 && near && near.length; n++) {
        let slot = 0
        for (let q = 1; q < SPL; q++) if (sAge[q]! > sAge[slot]!) slot = q
        if (sAge[slot]! < 0.35) break
        const j = near[Math.floor(Math.random() * near.length)]!
        if (main.tunnel[j] || main.gap[j]) continue
        const lat = (Math.random() - 0.5) * main.widths[j]!
        const pt = main.samples[j]!, rt = main.rights[j]!
        sPos.set([pt.x + rt.x * lat + (Math.random() - 0.5) * 6, pt.y + 0.06, pt.z + rt.z * lat + (Math.random() - 0.5) * 6], slot * 3)
        sAge[slot] = 0
      }
    }
    for (let q = 0; q < SPL; q++) {
      sAge[q] = sAge[q]! + f.dt
      const a = sAge[q]!
      dmy.position.set(sPos[q * 3]!, sPos[q * 3 + 1]!, sPos[q * 3 + 2]!)
      dmy.scale.setScalar(a < 0.35 ? 0.15 + a * 1.9 : 0)
      dmy.updateMatrix()
      splash.setMatrixAt(q, dmy.matrix)
    }
    splash.instanceMatrix.needsUpdate = true
  })
}


/**
 * Falling petals: real little petal shapes (a rounded blade with a notched tip,
 * cupped a touch), each one tumbling and fluttering on its own as it drifts
 * down and across with the wind, in a box that follows the camera. Lit like
 * anything else, so they catch the sun and go dim in shade; drawn from both
 * sides. Returns a control: `amount` 0–1 how many are falling.
 */
export function petals(k: BuildKit, count: number, colors: number[]): { amount: number } {
  const shape = new THREE.Shape()
  shape.moveTo(0, -0.5)
  shape.bezierCurveTo(0.42, -0.35, 0.46, 0.25, 0.14, 0.5)
  shape.lineTo(0, 0.4)
  shape.lineTo(-0.14, 0.5)
  shape.bezierCurveTo(-0.46, 0.25, -0.42, -0.35, 0, -0.5)
  const geo = new THREE.ShapeGeometry(shape, 6)
  const pos = geo.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getX(i) * pos.getX(i) * 0.5) // cupped
  geo.computeVertexNormals()
  geo.scale(0.11, 0.13, 0.11)
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, side: THREE.DoubleSide, emissive: 0x401820, emissiveIntensity: 0.4 })
  const im = new THREE.InstancedMesh(geo, mat, count)
  im.frustumCulled = false
  const col = new THREE.Color()
  const seed = new Float32Array(count * 6)
  for (let i = 0; i < count; i++) {
    seed.set([Math.random() * 70 - 35, Math.random() * 30, Math.random() * 70 - 35, Math.random() * 6.28, 0.6 + Math.random() * 0.8, 0.8 + Math.random() * 0.5], i * 6)
    im.setColorAt(i, col.set(colors[i % colors.length]!).offsetHSL(0, 0, (Math.random() - 0.5) * 0.08))
  }
  k.root.add(im)
  const ctl = { amount: 1 }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3()
  k.onFrame((f) => {
    const c = f.camera.position, wind = k.world ? k.world.wind : { x: 0, z: 0 }, t = f.time
    const shown = Math.floor(count * Math.max(0, Math.min(1, ctl.amount)))
    for (let i = 0; i < count; i++) {
      const o = i * 6
      if (i >= shown) { m4.makeScale(0, 0, 0); im.setMatrixAt(i, m4); continue }
      const ph = seed[o + 3]!, sp = seed[o + 4]!, s = seed[o + 5]!
      const y = ((seed[o + 1]! - t * 1.3 * sp) % 30 + 30) % 30
      // drifting with the wind, and swaying side to side as petals do
      const x = ((seed[o]! + (wind.x * 2 + 0.6) * t * sp + Math.sin(t * 1.3 + ph) * 1.2) % 70 + 105) % 70 - 35
      const z = ((seed[o + 2]! + wind.z * 2 * t * sp + Math.cos(t * 1.1 + ph) * 1.2) % 70 + 105) % 70 - 35
      v.set(c.x + x, c.y - 8 + y, c.z + z)
      e.set(t * 2.1 * sp + ph, t * 1.4 + ph * 2, Math.sin(t * 3 + ph) * 1.2)
      q.setFromEuler(e)
      m4.compose(v, q, sc.setScalar(s))
      im.setMatrixAt(i, m4)
    }
    im.instanceMatrix.needsUpdate = true
  })
  return ctl
}
