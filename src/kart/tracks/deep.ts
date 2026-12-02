import * as THREE from 'three'
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
import { canvasTexture, fbm2, lumpy, ridged2, smooth, softDot, trs } from '../../game/biomes/kit'
import { GLSL_NOISE, windClock } from '../art/atmos'
import { Mesher, place, surface } from '../art/arch'
import type { BuildKit, TrackDef, TrackPoint } from '../types'
import type { Circuit } from '../Circuit'
import { arrows, drift, gantry, glow } from './parts'

const BASE = import.meta.env.BASE_URL
const fbx = new FBXLoader()

/** A sea creature's mesh, merged and re-centred, one unit long. */
async function creature(name: string): Promise<THREE.BufferGeometry | null> {
  try {
    const src = await fbx.loadAsync(`${BASE}models/fish/${name}.fbx`)
    // the models are skinned: take the mesh in its bind pose, not through the
    // bones (that collapsed every creature to a point)
    let mesh: THREE.Mesh | null = null
    src.traverse((o) => { if (!mesh && (o as THREE.Mesh).isMesh) mesh = o as THREE.Mesh })
    if (!mesh) return null
    const g = (mesh as THREE.Mesh).geometry.clone()
    for (const a of ['skinIndex', 'skinWeight']) g.deleteAttribute(a)
    g.computeBoundingBox()
    const box = g.boundingBox!, size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3())
    g.translate(-c.x, -c.y, -c.z)
    const s = 1 / Math.max(size.x, size.y, size.z)
    g.scale(s, s, s)
    // long axis to z, so the head leads
    if (size.y >= size.x && size.y >= size.z) g.rotateX(-Math.PI / 2)
    else if (size.x > size.z) g.rotateY(Math.PI / 2)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  } catch { return null }
}

/** Water colour above and around everything: bright overhead, black below. */
function waterDome(k: BuildKit): void {
  const m = new THREE.Mesh(new THREE.SphereGeometry(3200, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uT: windClock },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${GLSL_NOISE}
      varying vec3 vD; uniform float uT;
      void main(){
        float h = vD.y;
        vec3 deep = vec3(0.004, 0.03, 0.06), mid = vec3(0.012, 0.115, 0.23), top = vec3(0.3, 0.66, 0.72);
        vec3 c = mix(deep, mid, smoothstep(-0.5, 0.08, h));
        c = mix(c, top, smoothstep(0.08, 0.95, h));
        // the moving surface, seen from far below
        if (h > 0.2) {
          vec2 p = vD.xz / max(h, 0.06) * 3.0;
          float r = aNoise(p + uT * 0.08) * aNoise(p * 2.1 - uT * 0.11);
          c += vec3(0.5, 0.78, 0.8) * smoothstep(0.12, 0.34, r) * smoothstep(0.2, 0.75, h) * 0.8;
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  }))
  m.frustumCulled = false
  m.renderOrder = -10
  k.root.add(m)
  k.onFrame((f) => m.position.copy(f.camera.position))
}

/**
 * The halls: where tubes fork, join or meet the station, the road is an open
 * deck on steel legs, narrowing to each tube's mouth, which has a heavy steel
 * collar lit round its rim. Nothing hangs over it: a glass vault's ribs and
 * strip lights crossed the mouths and ran off into the open water.
 */
function halls(k: BuildKit, c: Circuit, strips: THREE.MeshBasicMaterial): void {
  const { root, world: w } = k
  const n = c.count
  const ribs = new Mesher(), legs = new Mesher()
  for (let q = 0; q < n; q += 20) {
    if (c.tube[q]) continue
    const p = c.samples[q]!, r = c.rights[q]!, half = c.widths[q]! / 2
    const yaw = Math.atan2(-c.tangents[q]!.x, -c.tangents[q]!.z), ground = w.terrainAt(p.x, p.z), h = p.y - ground
    if (h < 3) continue
    for (const sd of [-1, 1]) legs.bar(new THREE.Vector3(p.x + r.x * sd * half * 0.8, p.y - 1.4, p.z + r.z * sd * half * 0.8), new THREE.Vector3(p.x + r.x * sd * (half * 0.8 + h * 0.12), ground - 1, p.z + r.z * sd * (half * 0.8 + h * 0.12)), 0.7, 0x4a525c, 8)
    legs.box(c.widths[q]! + 2, 1.4, 3, p.x, p.y - 1.5, p.z, 0x444c56, yaw)
  }
  // collars where a tube leaves the hall
  for (let i = 0; i < n; i++) {
    const j = c.closed ? (i + 1) % n : i + 1
    if (j >= n || !!c.tube[i] === !!c.tube[j]) continue
    const t = c.tube[i] ? i : j, p = c.samples[t]!, R = c.tube[t]! + 0.3
    const yaw = Math.atan2(-c.tangents[t]!.x, -c.tangents[t]!.z)
    ribs.add(new THREE.TorusGeometry(R + 0.7, 0.8, 10, 48), trs(p.x, p.y + R - 0.3, p.z, yaw, 1), 0x2e363e)
    // lit on both faces
    for (const z of [0.85, -0.85]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R + 0.6, 0.22, 6, 48), strips)
      ring.position.set(p.x, p.y + R - 0.3, p.z)
      ring.rotation.y = yaw
      ring.translateZ(z)
      ring.userData['keep'] = true
      root.add(ring)
    }
  }
  if (!ribs.empty) place(k, ribs, surface('metal'), false).userData['keep'] = true
  if (!legs.empty) place(k, legs, surface('metal'))
}

/** A thick slab of a pressure gate: a slice of the tube's circle, `len` radians from +x round. */
function bulkhead(R: number, len: number): THREE.BufferGeometry {
  const s = new THREE.Shape()
  s.absarc(0, 0, R, 0, len, false)
  s.absarc(0, 0, 1.2, len, 0, true)
  s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 32 })
  g.translate(0, 0, -0.5)
  return g
}

/** A pressure gate: a bulkhead across part of a tube, at the sample nearest (x, z, y). Angles: 0 is the floor, + the right wall. */
interface GatePlan { x: number; y: number; z: number; a0: number; a1: number; turns?: boolean }

/**
 * The big tubes: 16 m of glass all the way round, and the whole inside is the
 * road. The floor is a darker glass laid in panels, glowing lane lines run
 * along it at six angles so the walls and ceiling read as road too, and steel
 * hoops ring it on legs down to the sea floor. Its lights fail on the last lap.
 *
 * Pressure gates (bulkheads across part of the circle) block the way round:
 * go round them up the wall or over the ceiling. From lap 2 they close
 * further; on the last lap the ones that `turns` lose their locks and roll
 * to and fro round the tube.
 */
function bigTubes(k: BuildKit, c: Circuit, plan: GatePlan[]): (lap: number, total: number, t: number) => void {
  const { root, world: w } = k
  const n = c.count, SEG = 40
  const glass = new THREE.MeshStandardMaterial({ color: 0x7fc8d8, roughness: 0.05, metalness: 0.15, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
  glass.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aTube;\nvarying vec2 vTube;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTube = aTube;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vTube;')
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        // x: 1 on the floor, -1 on the ceiling; y: metres along
        float floorK = smoothstep(0.3, 0.8, vTube.x);
        // no seam rings round the glass: rows of them read as ribs
        float seam = 0.0;
        // a fine grid of panels on the floor, so the glass reads as road
        float grid = smoothstep(0.9, 1.0, abs(fract(vTube.y / 2.0) - 0.5) * 2.0) * 0.5;
        float rim = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.02, 0.1, 0.13), floorK * 0.85);
        gl_FragColor.rgb += vec3(0.25, 0.75, 0.85) * (seam * (0.3 + floorK * 0.7) + grid * floorK * 0.25);
        gl_FragColor.a = 0.05 + rim * 0.34 + floorK * 0.72 + seam * 0.25;`)
  }
  glass.customProgramCacheKey = () => 'kart-bigtube2'
  const laneMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 2.4, 2.8), toneMapped: false, side: THREE.DoubleSide })
  const hoops = new Mesher(), legs = new Mesher()
  /** Would something this big here reach inside another road's tube, or stand on its deck? */
  const inOther = (x: number, y: number, z: number, rad: number): boolean => k.circuit.all.some((o) => o !== c && o.samples.some((s, j) => Math.hypot(s.x - x, s.y + (o.tube[j] || 4) - y, s.z - z) < rad + (o.tube[j] || o.widths[j]! / 2)))
  // runs of tube samples
  const isTube = (i: number) => (c.closed ? !!c.tube[(i + n) % n] : i >= 0 && i < n && !!c.tube[i])
  const runs: [number, number][] = []
  for (let i = 0; i < n; i++) {
    if (!c.tube[i] || isTube(i - 1)) continue
    let j = i
    while (isTube(j + 1) && j - i < n) j++
    runs.push([i, j])
  }
  let along = 0
  for (const [i0, i1] of runs) {
    const pos: number[] = [], nor: number[] = [], tub: number[] = [], idx: number[] = []
    const lane: number[] = [], lIdx: number[] = []
    let rows = 0
    const end = c.closed ? i1 + 1 : Math.min(n - 1, i1 + 1)
    for (let i = i0; i <= end; i += 2) {
      const q = Math.min(i, end) % n, p = c.samples[q]!, r = c.rights[q]!, R = (c.tube[q] || c.tube[(q - 1 + n) % n]!) + 0.3
      along += 4
      for (let s = 0; s <= SEG; s++) {
        const a = (s / SEG) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a)
        pos.push(p.x + r.x * sa * R, p.y + R - 0.3 - ca * R, p.z + r.z * sa * R)
        nor.push(-r.x * sa, ca, -r.z * sa)
        tub.push(ca, along)
      }
      // six glowing lane lines along the tube: floor, walls, ceiling
      for (let L = 0; L < 6; L++) {
        const a = (L / 6) * Math.PI * 2 + Math.PI / 6, Rl = R - 0.35
        for (const e of [-0.09, 0.09]) {
          const ae = a + e / Rl
          lane.push(p.x + r.x * Math.sin(ae) * Rl, p.y + R - 0.3 - Math.cos(ae) * Rl, p.z + r.z * Math.sin(ae) * Rl)
        }
      }
      if (rows > 0) {
        const b = (rows - 1) * (SEG + 1), e = rows * (SEG + 1)
        for (let s = 0; s < SEG; s++) idx.push(b + s, e + s, b + s + 1, b + s + 1, e + s, e + s + 1)
        for (let L = 0; L < 6; L++) {
          const lb = (rows - 1) * 12 + L * 2, le = rows * 12 + L * 2
          lIdx.push(lb, le, lb + 1, lb + 1, le, le + 1)
        }
      }
      rows++
      // a steel hoop every so often, legs down to the sea floor where it's high
      if ((i - i0) % 12 === 0 && i - i0 > 4 && end - i > 6 && !inOther(p.x, p.y + R, p.z, R + 0.6)) {
        const yaw = Math.atan2(-c.tangents[q]!.x, -c.tangents[q]!.z)
        // (no steel hoops round the tube: a row of them read as the same picture repeating)
        const ground = w.terrainAt(p.x, p.z)
        if (p.y - ground > 3 && (i - i0) % 36 === 0) {
          for (const sd of [-1, 1]) legs.bar(new THREE.Vector3(p.x + r.x * sd * R * 0.78, p.y + 0.5, p.z + r.z * sd * R * 0.7), new THREE.Vector3(p.x + r.x * sd * (R * 0.7 + 5), ground - 1, p.z + r.z * sd * (R * 0.7 + 5)), 0.7, 0x4a525c, 8)
          legs.box(R * 1.4, 1.2, 2.2, p.x, p.y - 1.4, p.z, 0x444c56, yaw)
        }
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
    g.setAttribute('aTube', new THREE.Float32BufferAttribute(tub, 2))
    g.setIndex(idx)
    const m = new THREE.Mesh(g, glass)
    m.frustumCulled = false
    m.renderOrder = 3
    m.userData['keep'] = true
    root.add(m)
    const lg = new THREE.BufferGeometry()
    lg.setAttribute('position', new THREE.Float32BufferAttribute(lane, 3))
    lg.setIndex(lIdx)
    const lm = new THREE.Mesh(lg, laneMat)
    lm.frustumCulled = false
    lm.userData['keep'] = true
    root.add(lm)
  }
  // boost rings: glowing hoops round the tube where its floor has a boost strip
  const boost = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.4, 0.3), toneMapped: false })
  for (let i = 1; i < n; i++) {
    if (!c.pad[i] || c.pad[i - 1] || !c.tube[i]) continue
    for (let q = 0; q < 3; q++) {
      const j = Math.min(n - 1, i + q * 3), p = c.samples[j]!, R = c.tube[j]! + 0.1, yaw = Math.atan2(-c.tangents[j]!.x, -c.tangents[j]!.z)
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.22, 6, 48), boost)
      ring.position.set(p.x, p.y + R - 0.2, p.z)
      ring.rotation.y = yaw
      ring.userData['keep'] = true
      root.add(ring)
    }
  }
  if (!hoops.empty) place(k, hoops, surface('metal'), false).userData['keep'] = true
  if (!legs.empty) place(k, legs, surface('metal'))

  // the pressure gates
  const gates: { g: { i0: number; i1: number; a0: number; a1: number; spin: number }; base: [number, number]; turns: boolean; grp: THREE.Group; mesh: THREE.Mesh; edge: THREE.Mesh; lamp: THREE.MeshBasicMaterial; R: number; len: number }[] = []
  const stripe = canvasTexture(128, 32, (g2, W, H) => {
    g2.fillStyle = '#1a1e24'; g2.fillRect(0, 0, W, H)
    g2.fillStyle = '#f2b21c'
    for (let x = -H; x < W; x += 24) { g2.beginPath(); g2.moveTo(x, H); g2.lineTo(x + 12, H); g2.lineTo(x + 12 + H, 0); g2.lineTo(x + H, 0); g2.fill() }
  })
  stripe.wrapS = stripe.wrapT = THREE.RepeatWrapping
  stripe.repeat.set(0.16, 0.6)
  for (const pl of plan) {
    const at = c.track(pl.x, pl.z, 0, n, pl.y)
    if (!c.tube[at]) continue
    const gi = { i0: at - 3, i1: at + 3, a0: pl.a0, a1: pl.a1, spin: 0 }
    gi.i0 = at - 2
    gi.i1 = at + 1
    c.tubeGates.push(gi)
    const p = c.samples[at]!, R = c.tube[at]!, yaw = Math.atan2(-c.tangents[at]!.x, -c.tangents[at]!.z)
    const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.6, 0.2), toneMapped: false })
    const mesh = new THREE.Mesh(bulkhead(R + 0.2, pl.a1 - pl.a0), new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide }))
    const edge = new THREE.Mesh(new THREE.TorusGeometry(R - 0.4, 0.25, 6, 32, pl.a1 - pl.a0), lampMat)
    const grp = new THREE.Group(), spinner = new THREE.Group()
    spinner.add(mesh, edge)
    grp.add(spinner)
    grp.position.set(p.x, p.y + R - 0.3, p.z)
    grp.rotation.set(0, yaw, 0)
    // ring angles start on +x and run counter-clockwise; the tube's 0 is straight down
    mesh.rotation.z = -Math.PI / 2 + pl.a0
    edge.rotation.z = -Math.PI / 2 + pl.a0
    for (const o of [grp, spinner, mesh, edge]) o.userData['keep'] = true
    root.add(grp)
    gates.push({ g: gi, base: [pl.a0, pl.a1], turns: !!pl.turns, grp: spinner, mesh, edge, lamp: lampMat, R: R + 0.2, len: pl.a1 - pl.a0 })
  }
  return (lap, total, t) => {
    const last2 = total > 1 && lap >= total
    // from lap 2 the gates close a little further round the circle
    const grow = lap >= 2 ? 0.25 : 0
    for (const gt of gates) {
      const mid = (gt.base[0] + gt.base[1]) / 2, half = (gt.base[1] - gt.base[0]) / 2 + grow
      gt.g.a0 = Math.max(-Math.PI + 0.02, mid - half)
      gt.g.a1 = Math.min(Math.PI - 0.02, mid + half)
      const len = gt.g.a1 - gt.g.a0
      if (Math.abs(gt.len - len) > 0.01) {
        gt.len = len
        gt.mesh.geometry.dispose()
        gt.mesh.geometry = bulkhead(gt.R, len)
        gt.edge.geometry.dispose()
        gt.edge.geometry = new THREE.TorusGeometry(gt.R - 0.6, 0.25, 6, 32, len)
        gt.mesh.rotation.z = gt.edge.rotation.z = -Math.PI / 2 + gt.g.a0
      }
      // from lap 2 every gate rolls to and fro round the tube, each on its own beat;
      // on the last lap the galleon's lose their locks and swing much further
      const ph = gates.indexOf(gt) * 1.7
      gt.g.spin = lap >= 2 ? Math.sin(t * (last2 ? 0.75 : 0.5) + ph) * (gt.turns && last2 ? 1.6 : 0.9) : 0
      gt.grp.rotation.z = gt.g.spin
      gt.lamp.color.setRGB(Math.sin(t * 6) > 0 ? 4 : 1.2, 0.5, 0.15)
    }
    // the lane lights fail on the last lap: they flicker and dim
    const flick = last2 ? (Math.sin(t * 13) > 0.6 ? 0.25 : 0.7 + Math.sin(t * 3) * 0.2) : 1
    laneMat.color.setRGB(0.9 * flick, 2.4 * flick, 2.8 * flick)
  }
}

/** Corals in four forms, built from a few shapes and spread over the reefs. */
function reefs(k: BuildKit, spots: THREE.Vector3[]): void {
  const { d } = k
  const brain = lumpy(new THREE.IcosahedronGeometry(1, 3), 0.16, 3.4, 4)
  brain.scale(1, 0.62, 1)
  const fan = new THREE.BufferGeometry()
  {
    // a sea fan: a flat branching lattice from a canvas would need alpha, so real thin bars
    const m = new Mesher()
    const grow = (a: THREE.Vector3, dir: THREE.Vector3, len: number, depth: number): void => {
      const b = a.clone().addScaledVector(dir, len)
      m.bar(a, b, 0.05 * (depth + 1), 0xffffff, 4)
      if (depth <= 0) return
      for (const t of [-0.55, 0.5]) grow(b, new THREE.Vector3(dir.x + t, dir.y, 0).normalize(), len * 0.74, depth - 1)
    }
    grow(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0), 0.8, 5)
    fan.copy(m.build())
  }
  const tubes = new Mesher()
  for (let q = 0; q < 7; q++) {
    const a = q * 0.9, r = q ? 0.5 : 0, h = 1.2 + (q % 3) * 0.6
    tubes.add(new THREE.CylinderGeometry(0.26, 0.2, h, 8, 1, true), trs(Math.cos(a) * r, h / 2, Math.sin(a) * r), 0xffffff)
  }
  const staghorn = new Mesher()
  const branch = (a: THREE.Vector3, dir: THREE.Vector3, len: number, depth: number): void => {
    const b = a.clone().addScaledVector(dir, len)
    staghorn.bar(a, b, 0.09 + depth * 0.03, 0xffffff, 5)
    if (depth <= 0) return
    for (let q = 0; q < 2; q++) branch(b, dir.clone().add(new THREE.Vector3((q - 0.5) * 1.1, 0.25, q ? 0.5 : -0.5)).normalize(), len * 0.76, depth - 1)
  }
  for (let q = 0; q < 4; q++) branch(new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.cos(q * 1.57), 1.1, Math.sin(q * 1.57)).normalize(), 0.7, 3)
  const palette = [0xff6a5a, 0xff9a3c, 0xf25ca8, 0xc65cf0, 0x4fd0c0, 0xf0d060, 0xe84a6a]
  const kinds: THREE.BufferGeometry[] = [brain, fan, tubes.build(), staghorn.build()]
  const per: { m: THREE.Matrix4[]; c: THREE.Color[] }[] = kinds.map(() => ({ m: [], c: [] }))
  for (const s of spots) {
    const q = Math.floor(d.rand() * 4), sc = q === 0 ? 1.6 + d.rand() * 3 : 1.8 + d.rand() * 3
    per[q]!.m.push(trs(s.x, s.y + (q === 0 ? sc * 0.2 : -0.1), s.z, d.rand() * 6, sc))
    per[q]!.c.push(new THREE.Color(palette[Math.floor(d.rand() * palette.length)]!).multiplyScalar(0.85 + d.rand() * 0.5))
  }
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.68, emissive: 0x222226, side: THREE.DoubleSide })
  kinds.forEach((g, q) => { if (per[q]!.m.length) d.instanced(g, mat, per[q]!.m, false, per[q]!.c) })
}

/** Forests of kelp: tall ribbons that lean and sway with the current. */
function kelp(k: BuildKit, spots: THREE.Vector3[]): void {
  const { d } = k
  const N = 14, pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = []
  for (let c = 0; c < 2; c++) {
    const base = pos.length / 3, a = c * 1.57, dx = Math.cos(a), dz = Math.sin(a)
    for (let i = 0; i <= N; i++) {
      const y = i / N, wide = 0.55 * (1 - y * 0.55) * (0.72 + Math.sin(y * 19) * 0.28)
      pos.push(-dx * wide, y, -dz * wide, dx * wide, y, dz * wide)
      nor.push(dz, 0.3, -dx, dz, 0.3, -dx)
      uv.push(0, y, 1, y)
      if (i < N) { const o = base + i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  const mat = new THREE.MeshStandardMaterial({ color: 0x8a9a3a, roughness: 0.6, side: THREE.DoubleSide, emissive: 0x141a06 })
  mat.onBeforeCompile = (s) => {
    s.uniforms['uT'] = windClock
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          float ph = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.11;
          float y = position.y;
          float s = sin(uT * 0.8 + ph + y * 3.2) * 0.09 + sin(uT * 1.7 + ph * 1.7 + y * 6.0) * 0.03;
          transformed.x += s * y * 3.0 / max(length(vec3(instanceMatrix[0])), 1.0) * 8.0;
          transformed.z += cos(uT * 0.6 + ph + y * 2.3) * 0.07 * y * 24.0 / max(length(vec3(instanceMatrix[0])), 1.0);
        }`)
  }
  mat.customProgramCacheKey = () => 'kart-kelp'
  const mats: THREE.Matrix4[] = [], cols: THREE.Color[] = []
  for (const s of spots) {
    for (let q = 0; q < 4; q++) {
      const tall = 14 + d.rand() * 30
      mats.push(trs(s.x + (d.rand() - 0.5) * 8, s.y - 0.4, s.z + (d.rand() - 0.5) * 8, d.rand() * 6, new THREE.Vector3(2.1, tall, 2.1)))
      cols.push(new THREE.Color().setHSL(0.17 + d.rand() * 0.08, 0.6, 0.32 + d.rand() * 0.16))
    }
  }
  d.instanced(g, mat, mats, false, cols)
}

/** A sunken city: broken columns, arches and a toppled gate, all in old stone. */
function sunkenCity(k: BuildKit, spots: THREE.Vector3[]): void {
  const { d, world: w } = k
  const m = new Mesher(), tone = [0x9a9a8a, 0x8a8e80, 0xa4a292]
  for (const s of spots) {
    const t = tone[Math.floor(d.rand() * 3)]!, a = d.rand() * 6.28
    const row = 3 + Math.floor(d.rand() * 4)
    for (let q = 0; q < row; q++) {
      const x = s.x + Math.cos(a) * q * 9, z = s.z + Math.sin(a) * q * 9, y = w.terrainAt(x, z)
      if (d.roadGap(x, z) < 12) continue
      const tall = d.rand() < 0.3 ? 3 + d.rand() * 3 : 11 + d.rand() * 5
      m.add(new THREE.CylinderGeometry(1, 1.15, tall, 14), trs(x, y + tall / 2 - 1, z, 0, 1, (d.rand() - 0.5) * 0.14, (d.rand() - 0.5) * 0.14), t)
      m.box(3.2, 1, 3.2, x, y, z, t)
      if (tall > 8) m.box(3.1, 0.9, 3.1, x, y + tall - 0.8, z, t)
      if (q && tall > 8 && d.rand() < 0.6) m.box(10, 1.3, 2.6, x - Math.cos(a) * 4.5, y + tall + 0.3, z - Math.sin(a) * 4.5, t, -a)
    }
  }
  place(k, m, surface('stone'), false)
}


/*
 * Deep Blue: the whole race is inside the glass. The big tubes are the road:
 * 16 m across, and the floor, the walls and the ceiling are all drivable, so
 * every bend can be taken high on the outside wall or low on the inside, and
 * you can go right over the top. The tubes climb over the reef, plunge into
 * the trench and swoop back up, and where the ways fork they meet in tall
 * glass pressure halls.
 *
 * Leave the station's hangar, over the coral gardens and down past the
 * wrecks. At the galleon, go the long way round its hull, or take the narrow
 * tube straight through its broken ribs. Dive into the trench and climb out
 * past the wrecks on the trench floor, then home through the sunken city,
 * where pressure gates block part of the tube, or the low maintenance tube
 * under the kelp.
 *
 * Lap 2: the gates close further round and start rolling to and fro round
 * the tube. Last lap: emergency power, red light, and the galleon's gates
 * lose their locks and swing right round.
 */
/** A big tube: 16 m across, drive anywhere round the inside. */
const BIG = { raised: true, rail: '', w: 9, tube: 8, deck: 'glass' } as const
/** A narrow tube for the branches. */
const SLIM = { raised: true, rail: '', w: 8, tube: 6.5, deck: 'glass' } as const
/** A pressure hall: an ordinary deck under a tall glass vault, where the ways fork and join. */
const HALL = { raised: true, rail: 'LR', w: 18, deck: 'steel' } as const

const POINTS: TrackPoint[] = [
  // 0: the station hangar
  [0, 22, 0, { ...HALL, pad: 0 }],
  // 1: straight out of the hangar, then the first tube in a long left sweep
  // over the coral gardens and up over the reef
  [-24, 22, -62, HALL],
  [-26, 23, -126, BIG],
  [26, 27, -190, BIG],
  [112, 33, -196, { ...BIG, items: true }],
  [210, 40, -128, { ...BIG, pad: 0 }],
  [310, 38, -44, BIG],
  [392, 24, -18, BIG],
  // down off the reef in a long left-hander, and back up to the wreck hall
  [446, 10, -50, BIG],
  [456, 2, -126, { ...BIG, pad: 0 }],
  [502, 16, -204, BIG],
  [544, 28, -278, BIG],
  // 9: hall A: the wreck tube leaves
  [562, 30, -322, { ...HALL, items: true }],
  // 10: the long way round the galleon (its gates roll on the last lap)
  [556, 30, -372, BIG],
  [522, 27, -496, BIG],
  [446, 24, -574, BIG],
  [360, 20, -614, BIG],
  [262, 17, -612, BIG],
  // 15: hall B: the wreck tube rejoins
  [222, 16, -604, { ...HALL, pad: 0 }],
  // 16: the plunge into the trench and the climb back out
  [180, 14, -594, BIG],
  [56, -8, -540, BIG],
  [-82, -32, -440, { ...BIG, items: true }],
  [-210, -48, -350, { ...BIG, pad: 0 }],
  [-282, -42, -222, BIG],
  [-362, -20, -112, BIG],
  [-396, 0, -12, BIG],
  [-378, 10, 82, BIG],
  // 24: hall C: the maintenance tube leaves
  [-352, 10, 124, { ...HALL, items: true }],
  // 25: the sunken city: up and down over the ruins, gates across the tube
  [-312, 12, 170, BIG],
  [-250, 22, 238, BIG],
  [-170, 4, 362, { ...BIG, pad: 0 }],
  [-30, 16, 450, { ...BIG, items: true }],
  [112, 26, 322, BIG],
  [58, 24, 150, BIG],
  // 31: hall D: the maintenance tube rejoins, and on into the hangar
  [30, 22, 72, HALL],
]

export const deep: TrackDef = {
  id: 'deep',
  biome: 'underwater',
  roadside: { skip: true },
  name: 'Deep Blue',
  // the rivals were far too quick here: the tunnel's tight first bends suit the AI's lines
  rivalPace: 0.95,
  // no swinging barriers on the side tubes
  booms: false,
  news: ['THE GATES ARE CLOSING', 'EMERGENCY POWER'],
  ambience: 'underwater',
  width: 17,
  bank: 1.4,
  accent: 0x2fd6d0,
  far: 0x143a48,
  farY: -80,
  deck: 'steel',
  rails: 'steel',
  piers: 'none',
  road: { lines: 'plain', grime: 0x1a2a34, edgeLine: 0x2fd6d0, hideInTube: true },
  terrain: { layers: ['coast_sand_01', 'coral_gravel', 'rock_pitted_mossy', 'volcanic_rock_tiles'], tile: [18, 12, 22, 26], tints: [0xc8d8cc, 0xd0dcc8, 0xa8c4b8, 0x88a8a8] },
  look: {
    tod: 'midday', generatedSky: true, noSky: true, fog: [0.012, 0.115, 0.23], fogDensity: 0.0034, fogBase: 40, fogFall: 0.0012, sunGlow: 0,
    exposure: 1, sun: 0.9, hemi: 0.75, env: 0.16, bloom: 0.22, caustics: 0.34, headlights: 0, grade: [1.2, 1.12, 0, 0.002, 0.008, 0.94, 1.03, 1.06, 0.5],
  },
  points: POINTS,
  // underwater, everything is lighter
  gravity: 14,
  // the halls are tall, but not that tall
  airCeiling: 9,
  branches: [
    {
      // straight through the galleon's broken ribs: shorter, and narrow
      name: 'Wreck tube', from: 12, to: 18, odds: 0.45,
      points: [
        [526, 28, -396, SLIM],
        [450, 22, -478, SLIM],
        [340, 18, -562, SLIM],
        [262, 16, -590, SLIM],
      ],
    },
    {
      // the maintenance tube: low under the kelp, narrow, dipping to the sand
      name: 'Maintenance tube', from: 27, to: 34, odds: 0.4,
      points: [
        [-302, 9, 148, SLIM],
        [-240, 0, 160, SLIM],
        [-170, -8, 174, SLIM],
        [-92, -6, 190, SLIM],
        [-6, 8, 150, SLIM],
        [12, 16, 112, SLIM],
      ],
    },
  ],
  ground(x, z) {
    const dunes = fbm2(x * 0.006, z * 0.006) * 34 - 56
    const ridge = ridged2(x * 0.0034 + 3, z * 0.0034, 5)
    const reef = smooth(0.54, 0.86, ridge) * 44
    const trench = 60 * smooth(260, 80, Math.hypot(x + 220, z + 260))
    return dunes + reef - trench + fbm2(x * 0.04, z * 0.04) * 3
  },
  splat(x, z, h, slope, _r, mix, tint) {
    const rock = smooth(0.42, 0.9, slope), reef = smooth(0.46, 0.6, fbm2(x * 0.01, z * 0.01))
    mix[0] = (1 - rock) * (1 - reef)
    mix[1] = (1 - rock) * reef
    mix[2] = rock
    mix[3] = smooth(-60, -90, h)
    tint.setRGB(1, 1, 1)
  },
  surfaceAt: () => 'sand',
  async build(k) {
    const { circuit: c, world: w, d, root } = k
    waterDome(k)
    const strips = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 2.6, 2.8), toneMapped: false, side: THREE.DoubleSide })
    for (const path of c.all) halls(k, path, strips)
    // the pressure gates: the galleon's roll on the last lap, the city's stay put
    const tubes = [
      bigTubes(k, c, [
        { x: 540, y: 28, z: -440, a0: -0.9, a1: 0.9, turns: true },
        { x: 404, y: 22, z: -596, a0: 0.4, a1: 3.0, turns: true },
        { x: -246, y: -45, z: -288, a0: -3.0, a1: -0.5 },
        { x: -284, y: 17, z: 200, a0: -1.2, a1: 1.2 },
        { x: -200, y: 13, z: 287, a0: -3.1, a1: -0.35 },
        { x: -100, y: 10, z: 410, a0: 0.35, a1: 3.1 },
        { x: 86, y: 25, z: 236, a0: -1.2, a1: 1.2 },
      ]),
      ...c.branches.map((b) => bigTubes(k, b, [])),
    ]
    const big = (lap: number, total: number, t: number) => { for (const f of tubes) f(lap, total, t) }
    k.onFrame((f) => big(f.lap, f.totalLaps, f.time))
    station(k)
    // (no wreck ribs over the shortcut tube: it read as a rib cage. Plain, smooth tubes only)
    void wreckRibs
    gantry(k, 'Deep Blue', '#2fd6d0')
    arrows(k, 0x2fd6d0)

    const around = (n: number, min: number, max: number, test?: (x: number, z: number, y: number) => boolean): THREE.Vector3[] => {
      const out: THREE.Vector3[] = []
      for (let q = 0; q < n * 8 && out.length < n; q++) {
        const i = Math.floor(d.rand() * c.count), p = c.samples[i]!, r = c.rights[i]!
        const lat = (d.rand() < 0.5 ? -1 : 1) * (min + d.rand() * (max - min))
        const x = p.x + r.x * lat, z = p.z + r.z * lat
        // well clear of every tube and hall, so nothing grows up through the glass
        if (d.roadGap(x, z) < 16) continue
        const y = w.terrainAt(x, z)
        if (y > p.y - 12 && Math.abs(lat) < 22) continue // never up through the tube
        if (test && !test(x, z, y)) continue
        out.push(new THREE.Vector3(x, y, z))
      }
      return out
    }

    // big rocks need room for their own size too
    const rocks = (n: number, min: number, max: number, lo: number, span: number): THREE.Matrix4[] => around(n, min, max).map((s) => ({ s, k: lo + d.rand() * span })).filter((o) => d.roadGap(o.s.x, o.s.z) > 16 + o.k * 1.5).map((o) => trs(o.s.x, o.s.y - 1, o.s.z, d.rand() * 6, o.k))
    reefs(k, around(900, 10, 120))
    kelp(k, around(150, 12, 170))
    sunkenCity(k, around(13, 30, 150))
    d.prop('rock_07', rocks(70, 16, 170, 4, 8), 0, undefined, 320)
    d.prop('boulder_01', rocks(34, 20, 180, 5, 8), 0, undefined, 320)
    d.prop('rock_moss_set_02', rocks(34, 14, 130, 3, 4), 0, undefined, 320)

    // wrecks on the sea floor, treasure spilled round them
    const wreck = (fr: number, lat: number, tilt: number, sc: number, big = false): THREE.Vector3 => {
      const i = Math.floor(c.count * fr), p = c.samples[i]!, r = c.rights[i]!
      const x = p.x + r.x * lat, z = p.z + r.z * lat, y = w.terrainAt(x, z)
      // the big galleon went down whole, sails and all
      d.prop(big ? 'bk:dutch_ship_large_01' : 'dutch_ship_medium', [trs(x, y + (big ? -1 : 2), z, fr * 9, sc, tilt, tilt * 0.6)], 0, undefined, 420)
      return new THREE.Vector3(x, y, z)
    }
    const hulls = [wreck(0.12, 58, 0.34, 2), wreck(0.28, 120, -0.3, 1.25, true), wreck(0.86, 52, 0.28, 1.7)]
    for (const h of hulls) {
      d.prop('treasure_chest', [trs(h.x + 14, h.y + 0.2, h.z + 6, 1, 3), trs(h.x - 12, h.y + 0.2, h.z - 8, 2.3, 2.4)])
      d.prop('cannon_01', [trs(h.x + 9, h.y + 0.4, h.z - 12, 0.6, 3), trs(h.x - 16, h.y + 0.4, h.z + 7, 2, 3)])
      d.prop('wooden_barrels_01', [trs(h.x + 20, h.y, h.z - 4, 0.9, 2.2)])
    }
    const stat = (name: Parameters<typeof d.prop>[0], fr: number, lat: number, sc: number): void => {
      const i = Math.floor(c.count * fr), p = c.samples[i]!, r = c.rights[i]!
      const x = p.x + r.x * lat, z = p.z + r.z * lat
      d.prop(name, [trs(x, w.terrainAt(x, z) + 1, z, fr * 6, sc)])
    }
    stat('bronze_whale_statue', 0.3, 34, 22)
    stat('bronze_shark_statue', 0.52, -30, 26)
    stat('bronze_ray_statue', 0.72, 30, 24)

    // research base: pressure domes on legs, joined by pipes, lit from inside
    const dome = new Mesher(), lit: THREE.Matrix4[] = []
    const domes: THREE.Vector3[] = []
    for (const [fr, lat, R] of [[0.08, -62, 22], [0.1, -100, 15], [0.24, 70, 19], [0.93, -66, 24], [0.96, -104, 16]] as const) {
      const i = Math.floor(c.count * fr), p = c.samples[i]!, r = c.rights[i]!
      const x = p.x + r.x * lat, z = p.z + r.z * lat, y = w.terrainAt(x, z) + 3
      dome.add(new THREE.SphereGeometry(R, 24, 12, 0, 6.3, 0, Math.PI / 2), trs(x, y + 4, z), 0x8fa4ac)
      dome.post(R * 1.05, R * 1.08, 4.4, x, y - 0.4, z, 0x4a525c, 28)
      for (let q = 0; q < 8; q++) {
        const a = q * 0.785
        dome.box(0.5, R * 0.55, 0.5, x + Math.cos(a) * R * 0.86, y + 4 + R * 0.22, z + Math.sin(a) * R * 0.86, 0x2a3036, -a)
        lit.push(trs(x + Math.cos(a) * R * 1.02, y + 2, z + Math.sin(a) * R * 1.02, -a, new THREE.Vector3(2.8, 1, 0.2)))
      }
      domes.push(new THREE.Vector3(x, y + 2, z))
    }
    for (let q = 1; q < domes.length; q++) if (domes[q]!.distanceTo(domes[q - 1]!) < 80) dome.bar(domes[q - 1]!, domes[q]!, 1.8, 0x4a525c, 10)
    place(k, dome, surface('metal', { rough: 0.3 }), false)
    const windows = glow(1.4, 2.6, 2.4)
    d.instanced(new THREE.BoxGeometry(1, 1, 1), windows, lit, false)

    // shafts of sunlight slanting down through the water
    const shaftTex = (() => {
      const cv = document.createElement('canvas')
      cv.width = 64; cv.height = 256
      const g = cv.getContext('2d')!
      const gr = g.createLinearGradient(0, 0, 0, 256)
      gr.addColorStop(0, 'rgba(255,255,255,0.8)')
      gr.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = gr
      g.fillRect(0, 0, 64, 256)
      const img = g.getImageData(0, 0, 64, 256)
      for (let y = 0; y < 256; y++) for (let x = 0; x < 64; x++) { const e = Math.sin((x / 63) * Math.PI); img.data[(y * 64 + x) * 4 + 3]! *= e ** 1.5 }
      g.putImageData(img, 0, 0)
      return new THREE.CanvasTexture(cv)
    })()
    const shaftMat = new THREE.MeshBasicMaterial({ map: shaftTex, color: 0x6fc8d0, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })
    const shaftGeo = new THREE.PlaneGeometry(1, 1)
    shaftGeo.translate(0, -0.5, 0)
    const shafts: THREE.Mesh[] = []
    for (const s of around(46, 8, 170)) {
      const m = new THREE.Mesh(shaftGeo, shaftMat)
      m.position.set(s.x, 150, s.z)
      m.scale.set(16 + d.rand() * 34, 170 + d.rand() * 60, 1)
      m.rotation.set(0, d.rand() * 3.14, 0.16)
      root.add(m)
      shafts.push(m)
    }

    // jellyfish: pulsing bells, lit from within
    const JN = 90
    const bell = new THREE.SphereGeometry(1, 14, 8, 0, 6.3, 0, 1.7)
    bell.scale(1, 0.72, 1)
    const jmat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
    const jelly = new THREE.InstancedMesh(bell, jmat, JN)
    jelly.frustumCulled = false
    const jspots = around(JN, 7, 90).map((s) => ({ p: s.clone().setY(Math.max(s.y + 8, -34) + d.rand() * 34), ph: d.rand() * 6.28, s: 0.9 + d.rand() * 1.8 }))
    jspots.forEach((j, q) => jelly.setColorAt(q, new THREE.Color([0xff6ae0, 0x6ae0ff, 0xc08aff, 0x7affd0][q % 4]!).multiplyScalar(1.5)))
    root.add(jelly)
    const halo = softDot()
    const glowDots = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: 0x000000 }))
    void glowDots

    // fish: great schools turning together, and big animals on long patrols
    const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v3 = new THREE.Vector3(), sc3 = new THREE.Vector3(), fw = new THREE.Vector3(), upV = new THREE.Vector3(0, 1, 0)
    const schools: { im: THREE.InstancedMesh; c: THREE.Vector3; r: number; v: number; o: Float32Array; ph: number; n: number; size: number }[] = []
    const animals: { m: THREE.Mesh; c: THREE.Vector3; r: number; v: number; ph: number; y: number }[] = []
    /** A height for a circling swimmer where its whole round stays outside every tube (nearest the one asked for). */
    const clearY = (cx: number, cz: number, rr: number, y: number, room: number): number => {
      const free = (h: number) => {
        for (let q = 0; q < 48; q++) {
          const x = cx + Math.sin(q * 0.1309) * rr, z = cz + Math.cos(q * 0.1309) * rr
          for (const o of c.all) for (let j = 0; j < o.count; j += 3) {
            const s = o.samples[j]!, R = o.tube[j] || 8
            if ((s.x - x) ** 2 + (s.y + R - h) ** 2 + (s.z - z) ** 2 < (R + room) ** 2) return false
          }
        }
        return true
      }
      for (let e = 0; e < 14; e++) for (const g of [1, -1]) if (free(y + g * e * 8)) return y + g * e * 8
      return y + 120
    }
    const fishMat = (color: number, swim: 'fish' | 'manta' | 'whale' = 'fish', rate = 6) => seaMaterial(color, swim, rate)
    const job = (async () => {
      const [f1, f2, f3, shark, manta, whale] = await Promise.all(['Fish1', 'Fish2', 'Fish3', 'Shark', 'Manta_ray', 'Whale'].map(creature))
      const school = (g: THREE.BufferGeometry | null | undefined, color: number, n: number, fr: number, lat: number, y: number, size: number): void => {
        if (!g) return
        const i = Math.floor(c.count * fr), p = c.samples[i]!, r = c.rights[i]!
        const im = new THREE.InstancedMesh(g, fishMat(color), n)
        im.frustumCulled = false
        const o = new Float32Array(n * 3)
        for (let q = 0; q < n; q++) o.set([(d.rand() - 0.5) * 26, (d.rand() - 0.5) * 12, (d.rand() - 0.5) * 26], q * 3)
        root.add(im)
        const sr = 26 + d.rand() * 30, sx = p.x + r.x * lat, sz = p.z + r.z * lat
        schools.push({ im, c: new THREE.Vector3(sx, clearY(sx, sz, sr, y, 17), sz), r: sr, v: 0.28 + d.rand() * 0.22, o, ph: d.rand() * 6.28, n, size })
      }
      school(f1, 0xf0c040, 70, 0.06, 26, 18, 1.1)
      school(f2, 0x8fd0ff, 90, 0.2, -24, 24, 0.9)
      school(f3, 0xff7a4a, 60, 0.36, 30, 34, 1.3)
      school(f1, 0xe0e4e8, 110, 0.5, -26, 4, 1)
      school(f2, 0xf0a0d0, 70, 0.64, 24, -14, 0.9)
      school(f3, 0x60f0c0, 80, 0.8, -22, 2, 1.1)
      school(f1, 0xf8f0a0, 90, 0.92, 28, 20, 1)
      const big = (g: THREE.BufferGeometry | null | undefined, color: number, len: number, fr: number, lat: number, y: number, r: number, v: number): void => {
        if (!g) return
        const i = Math.floor(c.count * fr), p = c.samples[i]!, rt = c.rights[i]!
        const m = new THREE.Mesh(g, fishMat(color, len > 40 ? 'whale' : g === manta ? 'manta' : 'fish', len > 40 ? 1.2 : 3.5))
        m.scale.setScalar(len)
        root.add(m)
        const ax = p.x + rt.x * lat, az = p.z + rt.z * lat
        animals.push({ m, c: new THREE.Vector3(ax, y, az), r, v, ph: d.rand() * 6.28, y: clearY(ax, az, r, y, len * 0.55 + 4) })
      }
      big(shark, 0x6a7a88, 9, 0.12, 40, 16, 70, 0.28)
      big(shark, 0x5a6a78, 8, 0.56, -36, 2, 60, 0.32)
      big(shark, 0x6a7a88, 10, 0.78, 30, 10, 80, 0.26)
      big(manta, 0x3a4a58, 13, 0.3, -46, 44, 60, 0.16)
      big(manta, 0x2e3e4c, 11, 0.7, 40, 18, 50, 0.2)
      big(whale, 0x4a5a6c, 54, 0.42, 20, 62, 150, 0.06)
    })()
    d.wait(job)

    drift(k, 340, 0xc8f0f0, 0.14, 0.6)

    const col = new THREE.Color()
    k.onFrame((f) => {
      const t = f.time
      jspots.forEach((j, q) => {
        const pulse = 1 + Math.sin(t * 2 + j.ph) * 0.14
        v3.copy(j.p)
        v3.y += Math.sin(t * 0.3 + j.ph) * 3
        m4.compose(v3, q4.identity(), sc3.set(j.s * pulse, j.s / pulse, j.s * pulse))
        jelly.setMatrixAt(q, m4)
      })
      jelly.instanceMatrix.needsUpdate = true
      for (const s of schools) {
        const near = s.c.distanceToSquared(f.camera.position) < 300 * 300
        s.im.visible = near
        if (!near) continue
        const a = t * s.v + s.ph
        fw.set(Math.cos(a), 0, -Math.sin(a))
        const yaw = Math.atan2(fw.x, fw.z) + Math.PI / 2 - Math.PI / 2
        for (let q = 0; q < s.n; q++) {
          const o = q * 3, w2 = t * 2 + q
          v3.set(s.c.x + Math.sin(a) * s.r + s.o[o]! + Math.sin(w2 * 0.31) * 1.6, s.c.y + s.o[o + 1]! + Math.sin(w2 * 0.23) * 0.9, s.c.z + Math.cos(a) * s.r + s.o[o + 2]! + Math.cos(w2 * 0.27) * 1.6)
          q4.setFromAxisAngle(upV, yaw + Math.sin(w2 * 3) * 0.16)
          m4.compose(v3, q4, sc3.setScalar(s.size * (0.8 + (q % 5) * 0.09)))
          s.im.setMatrixAt(q, m4)
        }
        s.im.instanceMatrix.needsUpdate = true
      }
      for (const a of animals) {
        const u = t * a.v + a.ph
        a.m.position.set(a.c.x + Math.sin(u) * a.r, a.y + Math.sin(u * 2.3) * 3, a.c.z + Math.cos(u) * a.r)
        a.m.rotation.set(0, u + Math.PI / 2 + Math.sin(t * 2.2 + a.ph) * 0.07, 0)
      }
      // the power goes as the race goes on: blue, then amber, then red
      const fail = (f.lap - 1) / Math.max(1, f.totalLaps - 1)
      col.setRGB(1.2 + fail * 2, 2.6 - fail * 2.1, 2.8 - fail * 2.5)
      const flicker = fail > 0.9 ? (Math.sin(t * 9) > -0.2 ? 1 : 0.35) : 1
      strips.color.copy(col).multiplyScalar(flicker)
    })
  },
}

/** The station hangar the race starts in: a glass dome over the start, lit ribs and a gantry. */
function station(k: BuildKit): void {
  const { circuit: c, root, world: w } = k
  const p = c.samples[0]!, t = c.tangents[0]!
  const m = new Mesher()
  for (let q = 0; q < 10; q++) {
    const a = (q / 10) * Math.PI
    // an arch whose foot would stand on the road is left out
    if ([-1, 1].some((sd) => k.d.roadGap(p.x + Math.cos(a) * 46 * sd, p.z - Math.sin(a) * 46 * sd) < 4)) continue
    m.add(new THREE.TorusGeometry(46, 0.5, 6, 30, Math.PI), trs(p.x, p.y - 2, p.z, a), 0x3a4048)
  }
  m.post(48, 50, 3, p.x, p.y - 5, p.z, 0x444c56, 36)
  place(k, m, surface('metal'), false)
  const dome = new THREE.Mesh(new THREE.SphereGeometry(46, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8fd0e0, roughness: 0.05, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }))
  dome.position.set(p.x, p.y - 2, p.z)
  root.add(dome)
  const lamps = new Mesher()
  for (let q = 0; q < 16; q++) {
    const a = (q / 16) * Math.PI * 2
    if (k.d.roadGap(p.x + Math.cos(a) * 44, p.z + Math.sin(a) * 44) < 6) continue
    lamps.box(0.4, 0.4, 3, p.x + Math.cos(a) * 44, p.y + 6, p.z + Math.sin(a) * 44, 0xffffff, -a)
  }
  root.add(new THREE.Mesh(lamps.build(), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 2.6, 2.8), toneMapped: false })))
  void t; void w
}

/** The galleon the wreck road runs through: curved ribs and broken planks either side of the tube. */
function wreckRibs(k: BuildKit, wreck: Circuit): void {
  const m = new Mesher()
  const a = Math.floor(wreck.count * 0.2), b = Math.floor(wreck.count * 0.85)
  for (let i = a; i < b; i += 4) {
    const p = wreck.samples[i]!, r = wreck.rights[i]!, R = wreck.tube[i] || 6.5
    const u = (i - a) / (b - a), beam = R + 3 + 5 * Math.sin(u * Math.PI)
    // not where the long way round runs close by
    if (k.circuit.samples.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < beam + 13 && Math.abs(s.y - p.y) < 34)) continue
    for (const s of [-1, 1]) {
      let prev: THREE.Vector3 | null = null
      for (let q = 0; q <= 6; q++) {
        const ang = -1.1 + (q / 6) * 2.3
        const pt = new THREE.Vector3(p.x + r.x * s * Math.cos(ang) * beam, p.y + R + Math.sin(ang) * beam, p.z + r.z * s * Math.cos(ang) * beam)
        if (prev) m.bar(prev, pt, 0.5, 0x3a2e22, 6)
        prev = pt
      }
      if ((i / 4) % 3 !== 0) m.box(0.4, 3, 4.2, p.x + r.x * s * beam, p.y - 4, p.z + r.z * s * beam, 0x4a3a2a, Math.atan2(-wreck.tangents[i]!.x, -wreck.tangents[i]!.z), s * 0.3)
    }
  }
  // the fallen mainmast across the top
  const p = wreck.samples[Math.floor(wreck.count / 2)]!, r = wreck.rights[Math.floor(wreck.count / 2)]!
  m.bar(new THREE.Vector3(p.x - r.x * 40, p.y + 26, p.z - r.z * 40), new THREE.Vector3(p.x + r.x * 30, p.y + 17, p.z + r.z * 30), 1.1, 0x2e241a, 10)
  place(k, m, surface('wood', { rough: 0.95 }), false)
}

/**
 * Sea-creature skin that swims: the body sways side to side in a wave that
 * grows towards the ends (a manta flaps its wings instead), each fish in a
 * school on its own beat. Dark on the back, pale underneath, with a faint
 * sheen of stripes, the way fish are coloured.
 */
function seaMaterial(color: number, swim: 'fish' | 'manta' | 'whale', rate: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.25 })
  const kind = swim === 'fish' ? 0 : swim === 'manta' ? 1 : 2
  m.onBeforeCompile = (sh) => {
    sh.uniforms['uT'] = windClock
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uT;\nvarying vec3 vSea;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSea = vec3(position.y, normal.y, position.z);
        float ph = uT * ${rate.toFixed(2)};
        #ifdef USE_INSTANCING
          ph += float(gl_InstanceID) * 1.7;
        #endif
        ${kind === 1
          ? 'transformed.y += sin(ph) * abs(position.x) * abs(position.x) * 0.9;'
          : `transformed.x += sin(ph + position.z * ${kind === 2 ? '3.0' : '7.0'}) * (0.015 + position.z * position.z * ${kind === 2 ? '0.12' : '0.3'});`}`)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSea;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float back = 1.0;
        diffuseColor.rgb = mix(diffuseColor.rgb * 1.55 + 0.08, diffuseColor.rgb * 0.55, smoothstep(-0.3, 0.6, vSea.y));
        diffuseColor.rgb *= 0.9 + 0.1 * sin(vSea.z * 60.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.95, 0.96), smoothstep(-0.2, -0.8, vSea.y) * 0.5 * back);`)
  }
  m.customProgramCacheKey = () => `sea-${kind}-${rate}`
  return m
}
