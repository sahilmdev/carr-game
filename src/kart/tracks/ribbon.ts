import * as THREE from 'three'
import type { Circuit } from '../Circuit'
import type { BuildKit } from '../types'

/**
 * A strip laid along a road between two samples: the track's own road surface
 * where the engine's deck is hidden (`deck: 'mirror'`), or a sheet the road
 * runs over (paper, a ruler, a raft). `extra` widens it past the road edges,
 * `lift` raises it off the road line, and `per` is how many metres one copy of
 * the texture covers along the road. The texture's u runs across, v along.
 */
export function ribbon(k: BuildKit, road: Circuit, i0: number, i1: number, mat: THREE.Material, o: { extra?: number; lift?: number; per?: number; step?: number } = {}): THREE.Mesh {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  const per = o.per ?? 20, step = o.step ?? 1, extra = o.extra ?? 0, lift = o.lift ?? 0.04
  const ds = (road.length / road.count) * step
  let along = 0, row = 0
  const n = road.count
  for (let s = i0; s <= i1; s += step) {
    const i = road.closed ? ((s % n) + n) % n : Math.min(n - 1, s)
    const p = road.samples[i]!, r = road.rights[i]!, half = road.widths[i]! / 2 + extra, bank = road.banks[i] ?? 0
    for (const u of [-1, 1]) pos.push(p.x + r.x * half * u, p.y + lift + u * half * bank, p.z + r.z * half * u)
    uv.push(0, along / per, 1, along / per)
    along += ds
    if (s + step <= i1) { const q = row * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3) }
    row++
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  // (wound so the face looks up)
  const nrm = g.getAttribute('normal')
  if (nrm.count && nrm.getY(0) < 0) { const a = g.index!.array as Uint16Array | Uint32Array; for (let q = 0; q < a.length; q += 3) { const t = a[q + 1]!; a[q + 1] = a[q + 2]!; a[q + 2] = t } g.computeVertexNormals() }
  const m = new THREE.Mesh(g, mat)
  m.receiveShadow = true
  m.userData['keep'] = true
  k.root.add(m)
  return m
}

/** Sample index of a track point (by its position), on the main loop. */
export function sampleAt(c: Circuit, x: number, y: number, z: number): number {
  return c.track(x, z, 0, c.count, y)
}
