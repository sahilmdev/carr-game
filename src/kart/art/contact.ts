import * as THREE from 'three'
import type { World } from '../World'

/**
 * Baked contact shade: a soft dark patch on the ground under every tree, rock
 * and bush, the shade real bounce light leaves where things meet the ground.
 * Screen-space ambient occlusion does this too but costs a laptop GPU half its
 * frame rate; this is one batched draw for the whole track, and it fades into
 * the haze with distance like everything else.
 */
let dotTex: THREE.Texture | null = null
function shadeDot(): THREE.Texture {
  if (dotTex) return dotTex
  const s = 128, cv = document.createElement('canvas')
  cv.width = cv.height = s
  const g = cv.getContext('2d')!
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.25, 'rgba(255,255,255,0.7)')
  grad.addColorStop(0.55, 'rgba(255,255,255,0.22)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, s, s)
  dotTex = new THREE.CanvasTexture(cv)
  return dotTex
}

const _m = new THREE.Matrix4(), _w = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3()
const _box = new THREE.Box3(), _n = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0)

function groundY(w: World, x: number, z: number): number {
  const { nx, nz, x0, z0, cell } = w.gridSize
  const fx = Math.max(0, Math.min(nx - 1.001, (x - x0) / cell)), fz = Math.max(0, Math.min(nz - 1.001, (z - z0) / cell))
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, H = w.heights
  const a = H[j * nx + i]!, b = H[j * nx + i + 1]!, c = H[(j + 1) * nx + i]!, d = H[(j + 1) * nx + i + 1]!
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v
}

export function contactShade(root: THREE.Group, w: World, strength = 0.42): THREE.InstancedMesh | null {
  root.updateMatrixWorld(true)
  // one patch per spot: a tree's trunk and leaves are separate batches at the same place
  const spots = new Map<string, { x: number; y: number; z: number; r: number }>()
  root.traverse((o) => {
    const m = o as THREE.InstancedMesh
    // (hidden ones too: far trees are batches the dresser shows and hides by distance)
    if (!m.isInstancedMesh || m.userData['noShade'] || m.name === 'contact-shade') return
    const minTall = m.castShadow ? 0.5 : 1.6 // grass and flowers don't cast: only real plants and rocks
    const g = m.geometry
    if (!g.boundingBox) g.computeBoundingBox()
    _box.copy(g.boundingBox!)
    const tall = _box.max.y - _box.min.y
    const foot = Math.max(-_box.min.x, _box.max.x, -_box.min.z, _box.max.z)
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, _m)
      _w.multiplyMatrices(m.matrixWorld, _m).decompose(_p, _q, _s)
      const sx = Math.max(_s.x, _s.z), sy = _s.y
      if (sx < 1e-3 || sy < 1e-3) continue // hidden by the road clean-up
      if (tall * sy < minTall) continue // pebbles and flowers
      // shade reaches a bit past the trunk but not the whole crown
      const r = Math.min(6, Math.max(0.6, foot * sx * 0.5, tall * sy * 0.08))
      const baseY = _p.y + _box.min.y * sy
      const key = `${Math.round(_p.x * 2)},${Math.round(_p.z * 2)}`
      const had = spots.get(key)
      if (!had || had.r < r) spots.set(key, { x: _p.x, y: baseY, z: _p.z, r })
    }
  })
  if (!spots.size) return null
  const mat = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: shadeDot(), transparent: true, opacity: strength, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })
  // fade into the haze like the ground under it, rather than staying a dark blot far off
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', '#include <fog_fragment>\n#ifdef USE_FOG\n gl_FragColor.a *= 1.0 - clamp(fogAmount, 0.0, 1.0);\n#endif')
  }
  mat.customProgramCacheKey = () => 'kart-contact-shade'
  const geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
  const im = new THREE.InstancedMesh(geo, mat, spots.size)
  let n = 0
  for (const sp of spots.values()) {
    const gy = groundY(w, sp.x, sp.z)
    let y = sp.y
    _q.identity()
    if (Math.abs(gy - sp.y) < 1.2) {
      // on open ground: lie along the slope
      const e = 1.5
      _n.set(groundY(w, sp.x - e, sp.z) - groundY(w, sp.x + e, sp.z), 2 * e, groundY(w, sp.x, sp.z - e) - groundY(w, sp.x, sp.z + e)).normalize()
      _q.setFromUnitVectors(_up, _n)
      y = Math.max(gy, sp.y)
    }
    _p.set(sp.x, y + 0.05, sp.z)
    _s.set(sp.r, 1, sp.r)
    im.setMatrixAt(n++, _m.compose(_p, _q, _s))
  }
  im.count = n
  im.instanceMatrix.needsUpdate = true
  im.computeBoundingSphere()
  im.renderOrder = 1
  im.castShadow = false
  im.receiveShadow = false
  im.name = 'contact-shade'
  // ground paint, not a prop: the road clean-up must leave it alone
  im.userData['keep'] = true
  root.add(im)
  return im
}
