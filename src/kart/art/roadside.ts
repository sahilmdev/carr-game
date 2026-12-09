import * as THREE from 'three'
import { trs } from '../../game/biomes/kit'
import { props, BANNED_PROPS, type PropName } from '../../game/biomes/Props'
import type { Biome, BuildKit } from '../types'
import { forest, type Species } from './foliage'

/**
 * The roadside: a shared layer of scenery laid along every outdoor track
 * after the track has built its own landmarks, so no stretch of road runs
 * through empty ground. Everything comes from the track's biome, so a volcano
 * gets black rock and burnt snags, a desert dry scrub and quiver trees, a
 * town bins and hydrants.
 *
 * Three bands either side of the road:
 *  - near (just off the verge): things you pass close to: shrubs, flowers,
 *    stones, stumps, kerbside furniture;
 *  - mid: rocks and boulders, single trees, things that frame the road;
 *  - far: trees in clumps and big rocks that fill the view to the horizon.
 *
 * Props are given a size in metres (their longest side), measured from the
 * model itself, because scanned props come at their real size and some are
 * tiny. Amounts are per kilometre of road (both sides together), scaled by
 * the track's `roadside.density`. A track can turn the layer off or fence it
 * in (`TrackDef.roadside`).
 */
type Band = 'near' | 'mid' | 'far'

interface Item {
  /** A scanned prop, or a tree species. */
  prop?: PropName
  tree?: Species
  band: Band
  perKm: number
  /** Props: longest side in metres. Trees: scale against the species. */
  size: [number, number]
  /** Solid radius as a share of the size, 0 for nothing solid. */
  solid?: number
  /** Sink this share of its height into the ground (rocks). */
  sink?: number
  /** Leaf tints for trees. */
  tints?: number[]
  /** Clumped: this many in a little group round each spot. */
  clump?: number
  /** Keep the colour as it is (no rock tint). */
  own?: boolean
}

const BANDS: Record<Band, { min: number; max: number; clear: number; rise: number; slope: number }> = {
  near: { min: 2.5, max: 12, clear: 2.4, rise: 4, slope: 1.3 },
  mid: { min: 10, max: 45, clear: 7, rise: 12, slope: 1.8 },
  far: { min: 40, max: 160, clear: 26, rise: 30, slope: 2.6 },
}

const lush: Item[] = [
  { prop: 'shrub_02', band: 'near', perKm: 90, size: [1.4, 2.6] },
  { prop: 'shrub_04', band: 'near', perKm: 60, size: [1.2, 2.2] },
  { prop: 'bk:celandine_01', band: 'near', perKm: 120, size: [0.5, 0.9], clump: 4 },
  { prop: 'rock_07', band: 'near', perKm: 30, size: [0.9, 2], solid: 0.35, sink: 0.25 },
  { prop: 'tree_stump_01', band: 'near', perKm: 14, size: [0.9, 1.4], solid: 0.35 },
  { prop: 'boulder_01', band: 'mid', perKm: 18, size: [2.6, 5], solid: 0.4, sink: 0.3 },
  { prop: 'rock_moss_set_01', band: 'mid', perKm: 18, size: [2, 3.6], solid: 0.4 },
  { tree: 'oak', band: 'mid', perKm: 32, size: [0.7, 1.1], tints: [0xc8d8a8, 0xb8cc98] },
  { tree: 'pine', band: 'far', perKm: 60, size: [0.8, 1.3], tints: [0xc8d8b8, 0xb8cca8], clump: 4 },
  { tree: 'oak', band: 'far', perKm: 28, size: [0.9, 1.4], tints: [0xc0d4a0], clump: 3 },
]

const KITS: Partial<Record<Biome, Item[]>> = {
  temperate: lush,
  fantasy: lush,
  coastal: [
    ...lush.filter((x) => x.tree !== 'oak' || x.band !== 'far'),
    { prop: 'bk:sand_rocks_small_01', band: 'near', perKm: 30, size: [0.8, 1.6], solid: 0.3 },
  ],
  tropical: [
    { prop: 'fern_02', band: 'near', perKm: 140, size: [1.1, 2.2], clump: 2 },
    { prop: 'calathea_orbifolia_01', band: 'near', perKm: 70, size: [0.9, 1.6], clump: 2 },
    { prop: 'shrub_01', band: 'near', perKm: 50, size: [1.4, 2.6] },
    { prop: 'rock_moss_set_02', band: 'mid', perKm: 18, size: [2, 3.6], solid: 0.4 },
    { prop: 'pachira_aquatica_01', band: 'mid', perKm: 20, size: [3, 6], solid: 0.08 },
    { tree: 'rainforest', band: 'far', perKm: 32, size: [0.6, 0.9], clump: 3 },
  ],
  haunted: [
    { prop: 'dead_tree_trunk', band: 'near', perKm: 16, size: [2.2, 4], solid: 0.2 },
    { prop: 'tree_stump_01', band: 'near', perKm: 30, size: [0.9, 1.5], solid: 0.35 },
    { prop: 'root_cluster_01', band: 'near', perKm: 16, size: [1.6, 3], solid: 0.3 },
    { prop: 'rock_moss_set_01', band: 'near', perKm: 30, size: [1.2, 2.4], solid: 0.4 },
    { prop: 'shrub_02', band: 'near', perKm: 50, size: [1.2, 2.2] },
    { prop: 'dead_tree_trunk_02', band: 'mid', perKm: 18, size: [3, 6], solid: 0.2 },
    { tree: 'spooky', band: 'mid', perKm: 28, size: [0.8, 1.3] },
    { tree: 'spooky', band: 'far', perKm: 40, size: [1, 1.5], clump: 3 },
  ],
  snow: [
    { prop: 'rock_09', band: 'near', perKm: 36, size: [1, 2.4], solid: 0.35, sink: 0.25 },
    { prop: 'boulder_01', band: 'mid', perKm: 20, size: [3, 6], solid: 0.4, sink: 0.35 },
    { tree: 'snowpine', band: 'mid', perKm: 40, size: [0.6, 1], tints: [0xffffff], clump: 2 },
    { tree: 'snowpine', band: 'far', perKm: 80, size: [0.8, 1.3], tints: [0xffffff, 0xeef2f6], clump: 5 },
  ],
  arid: [
    { prop: 'wild_rooibos_bush', band: 'near', perKm: 120, size: [1, 2] },
    { prop: 'cheiridopsis_succulent', band: 'near', perKm: 60, size: [0.5, 0.9], clump: 3, own: true },
    { prop: 'othonna_cerarioides', band: 'near', perKm: 30, size: [0.6, 1.1], own: true },
    { prop: 'namaqualand_boulder_02', band: 'near', perKm: 24, size: [1, 2.2], solid: 0.35, sink: 0.25 },
    { prop: 'old_tyre', band: 'near', perKm: 5, size: [0.75, 0.85], own: true },
    { prop: 'barrel_03', band: 'near', perKm: 5, size: [0.9, 1], solid: 0.4, own: true },
    { prop: 'quiver_tree_01', band: 'mid', perKm: 18, size: [3.5, 6.5], solid: 0.08, own: true },
    { prop: 'dead_quiver_trunk', band: 'mid', perKm: 10, size: [2.5, 4.5], solid: 0.1, own: true },
    { prop: 'namaqualand_boulders_01', band: 'mid', perKm: 18, size: [3, 6], solid: 0.35 },
    { prop: 'namaqualand_boulder_05', band: 'far', perKm: 24, size: [6, 12], sink: 0.3 },
    { tree: 'dead', band: 'far', perKm: 16, size: [0.8, 1.2] },
  ],
  volcanic: [
    { prop: 'moon_rock_01', band: 'near', perKm: 50, size: [1, 2.4], solid: 0.35, sink: 0.2 },
    { prop: 'moon_rock_04', band: 'near', perKm: 40, size: [0.8, 2], solid: 0.35, sink: 0.2 },
    { prop: 'dead_tree_trunk', band: 'near', perKm: 12, size: [2, 3.6], solid: 0.2, own: true },
    { prop: 'moon_rock_06', band: 'mid', perKm: 26, size: [3, 6], solid: 0.4, sink: 0.25 },
    { prop: 'rock_09', band: 'mid', perKm: 20, size: [2.5, 5], solid: 0.4, sink: 0.25 },
    { tree: 'dead', band: 'mid', perKm: 18, size: [0.8, 1.2], tints: [0x4a4440] },
    { prop: 'moon_rock_07', band: 'far', perKm: 28, size: [7, 14], sink: 0.3 },
  ],
  space: [
    { prop: 'moon_rock_01', band: 'near', perKm: 60, size: [1, 2.4], solid: 0.35, sink: 0.2 },
    { prop: 'moon_rock_05', band: 'near', perKm: 40, size: [0.8, 2], solid: 0.35, sink: 0.2 },
    { prop: 'moon_rock_03', band: 'mid', perKm: 30, size: [3, 6], solid: 0.4, sink: 0.25 },
    { prop: 'boulder_01', band: 'mid', perKm: 14, size: [3, 6], solid: 0.4, sink: 0.3 },
    { prop: 'moon_rock_07', band: 'far', perKm: 30, size: [7, 15], sink: 0.3 },
  ],
  urban: [
    { prop: 'bk:street_lamp_01', band: 'near', perKm: 40, size: [5.5, 5.5], solid: 0.05, own: true },
    { prop: 'metal_trash_can', band: 'near', perKm: 30, size: [1, 1.1], solid: 0.4, own: true },
    { prop: 'fire_hydrant', band: 'near', perKm: 24, size: [0.8, 0.9], solid: 0.4, own: true },
    { prop: 'utility_box_01', band: 'near', perKm: 18, size: [1.3, 1.5], solid: 0.4, own: true },
    { prop: 'utility_box_02', band: 'near', perKm: 12, size: [1.3, 1.5], solid: 0.4, own: true },
    { prop: 'shrub_04', band: 'near', perKm: 24, size: [1, 1.6] },
  ],
}

/** Rock tints by biome, so scanned grey rock takes the colour of the land. */
const ROCK_TINT: Partial<Record<Biome, number>> = {
  arid: 0xf0c8a0,
  volcanic: 0x5a504c,
  space: 0xff9e7a,
}

export interface RoadsideOpts {
  /** Turn the roadside layer off (a track that dresses itself fully). */
  skip?: boolean
  /** Scale every amount (default 1). */
  density?: number
  /** Tint for rocks instead of the biome's. */
  rockTint?: number
  /** Extra test for where anything may stand. */
  test?: (x: number, z: number, y: number) => boolean
  /** Only these bands. */
  bands?: Band[]
}

/** A prop's size at scale 1: longest side, height, and how far its foot sits from its origin (m). */
const sizes = new Map<PropName, Promise<{ long: number; h: number; base: number } | null>>()
function measure(name: PropName): Promise<{ long: number; h: number; base: number } | null> {
  let p = sizes.get(name)
  if (!p) {
    p = props.load(name).then((parts) => {
      if (!parts?.length) return null
      const box = new THREE.Box3()
      for (const m of parts) { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld)) }
      const s = box.getSize(new THREE.Vector3())
      return { long: Math.max(s.x, s.y, s.z, 0.01), h: Math.max(s.y, 0.01), base: box.min.y }
    })
    sizes.set(name, p)
  }
  return p
}

/** Lay the roadside layer along every road of the track. */
export function roadside(k: BuildKit): number {
  const o: RoadsideOpts = k.track.roadside ?? {}
  const kit = KITS[k.track.biome]
  if (o.skip || !kit) return 0
  const { circuit, world: w, d } = k
  const roads = circuit.all
  const total = roads.reduce((s, c) => s + c.length, 0) / 1000
  const density = o.density ?? 1
  const tintHex = o.rockTint ?? ROCK_TINT[k.track.biome]
  const rockTint = tintHex !== undefined ? new THREE.Color(tintHex) : undefined
  let placed = 0

  const find = (n: number, band: Band, clump: number): THREE.Vector3[] => {
    const B = BANDS[band], out: THREE.Vector3[] = []
    for (let tries = 0; tries < n * 14 && out.length < n * clump; tries++) {
      // a road, weighted by length, and a sample on it
      let pick = d.rand() * total * 1000, c = roads[0]!
      for (const r of roads) { if (pick < r.length) { c = r; break } pick -= r.length }
      const i = Math.floor(d.rand() * c.count)
      // nothing over a tunnel, a tube or a gap: the ground there is a roof or open air
      if (c.gap[i] || c.tunnel[i] || c.tube[i]) continue
      const p = c.samples[i]!, r = c.rights[i]!, side = d.rand() < 0.5 ? -1 : 1
      const off = side * (c.widths[i]! / 2 + B.min + d.rand() * (B.max - B.min))
      const x0 = p.x + r.x * off, z0 = p.z + r.z * off
      for (let q = 0; q < clump; q++) {
        const a = d.rand() * 6.28, rr = q ? 1.5 + d.rand() * (band === 'far' ? 14 : 3) : 0
        const x = x0 + Math.cos(a) * rr, z = z0 + Math.sin(a) * rr
        const y = w.terrainAt(x, z)
        // (under water only where the track has water; some use the sea height just to catch falls)
        if ((k.track.water && y < w.sea + 0.6) || y > p.y + B.rise || (band === 'near' && y < p.y - B.rise)) continue
        if (Math.hypot(w.terrainAt(x + 2, z) - y, w.terrainAt(x, z + 2) - y) > B.slope) continue
        if (d.roadGap(x, z) < B.clear || w.blocked(x, z, band === 'near' ? 1 : 2.5)) continue
        if (o.test && !o.test(x, z, y)) continue
        // not on ground over any road's tunnel
        let roof = false
        for (const rd of roads) {
          for (const j of rd.near(x, z) ?? []) if (rd.tunnel[j] && Math.hypot(rd.samples[j]!.x - x, rd.samples[j]!.z - z) < 40) { roof = true; break }
          if (roof) break
        }
        if (roof) continue
        out.push(new THREE.Vector3(x, y, z))
      }
    }
    return out
  }

  const jobs: Promise<void>[] = []
  for (const it of kit) {
    if (o.bands && !o.bands.includes(it.band)) continue
    if (it.prop && BANNED_PROPS.has(it.prop)) continue
    const clump = it.clump ?? 1
    const n = Math.round((it.perKm * total * density) / clump)
    if (n < 1) continue
    const spots = find(n, it.band, clump)
    if (!spots.length) continue
    placed += spots.length
    if (it.tree) {
      forest(k, it.tree, spots, { scale: it.size, tints: it.tints, solid: it.band === 'far' ? 0 : undefined })
      continue
    }
    const name = it.prop!
    const sc = spots.map(() => it.size[0] + d.rand() * (it.size[1] - it.size[0]))
    const yaw = spots.map(() => d.rand() * 6.28)
    const tint = it.own ? undefined : /rock|boulder/.test(name) ? rockTint : undefined
    // solids now, at the intended size, so they're in place before the race starts
    if (it.solid) for (let q = 0; q < spots.length; q++) w.addPost(spots[q]!.x, spots[q]!.z, Math.max(0.25, it.solid * sc[q]!))
    jobs.push(measure(name).then((m) => {
      if (!m) return
      d.prop(name, spots.map((s, q) => {
        const f = sc[q]! / m.long
        // foot on the ground, then sunk in a little
        return trs(s.x, s.y - (m.base + (it.sink ?? 0) * m.h) * f, s.z, yaw[q]!, f)
      }), 0, tint, it.band === 'far' ? 800 : it.band === 'mid' ? 480 : 320)
    }))
  }
  d.wait(Promise.all(jobs))
  console.info(`[roadside] ${k.track.id}: ${placed} placed`)
  return placed
}
