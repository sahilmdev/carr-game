import * as THREE from 'three'

export interface LightRig {
  hemi: THREE.HemisphereLight
  sun: THREE.DirectionalLight
  fill: THREE.DirectionalLight
  ambient: THREE.AmbientLight
  far?: FarShadow
}

/** Half-size (m) of the shadow box that follows the camera. Smaller = sharper. */
const SHADOW_RADIUS = 75
const SHADOW_DISTANCE = 400 // how far up the sun ray the light sits

/**
 * Daylight rig. The sky's image-based environment does most of the fill
 * lighting, so this is just one strong sun (which casts the shadows) plus a
 * faint hemisphere. `fill` and `ambient` are kept (at zero by day) so the
 * game can still lerp toward the cold space rig.
 */
export function setupLighting(scene: THREE.Scene, sunDir: THREE.Vector3, highQuality: boolean): LightRig {
  const hemi = new THREE.HemisphereLight(DAY_RIG.hemiSky, DAY_RIG.hemiGround, DAY_RIG.hemiIntensity)
  scene.add(hemi)

  const sun = new THREE.DirectionalLight(DAY_RIG.sunColor, DAY_RIG.sunIntensity)
  sun.position.copy(sunDir).multiplyScalar(SHADOW_DISTANCE)
  sun.castShadow = true
  const mapSize = highQuality ? 4096 : 2048
  sun.shadow.mapSize.set(mapSize, mapSize)
  sun.shadow.camera.near = 1
  sun.shadow.camera.far = SHADOW_DISTANCE * 2
  sun.shadow.camera.left = -SHADOW_RADIUS
  sun.shadow.camera.right = SHADOW_RADIUS
  sun.shadow.camera.top = SHADOW_RADIUS
  sun.shadow.camera.bottom = -SHADOW_RADIUS
  sun.shadow.bias = -0.0003
  sun.shadow.normalBias = 0.04
  sun.shadow.radius = 2
  scene.add(sun)
  scene.add(sun.target)

  const fill = new THREE.DirectionalLight(DAY_RIG.fillColor, DAY_RIG.fillIntensity)
  fill.position.set(-300, 140, 60)
  scene.add(fill)

  const ambient = new THREE.AmbientLight(DAY_RIG.ambientColor, DAY_RIG.ambientIntensity)
  scene.add(ambient)

  return { hemi, sun, fill, ambient }
}

/**
 * A second, wide and soft shadow from the same sun, so hills, cliffs and trees
 * far down the road still cast shadows (the sharp one only covers the ground
 * round the car). The sun's light is split between the two: close by both
 * shadows land and the shade is full; further off only the wide one does, so
 * distant shadows are a little lighter, which reads as haze. The game keeps
 * setting `sun.intensity` as the whole sun; `followShadow` does the split.
 */
export interface FarShadow { light: THREE.DirectionalLight; whole: number; set: number; share: number }
const FAR_RADIUS = 420

export function addFarShadow(scene: THREE.Scene, rig: LightRig, mapSize = 2048, share = 0.35): FarShadow {
  const light = new THREE.DirectionalLight(rig.sun.color, 0)
  light.castShadow = true
  light.shadow.mapSize.set(mapSize, mapSize)
  const c = light.shadow.camera
  c.near = 1; c.far = SHADOW_DISTANCE * 3
  c.left = c.bottom = -FAR_RADIUS; c.right = c.top = FAR_RADIUS
  light.shadow.bias = -0.0008
  light.shadow.normalBias = 0.6
  light.shadow.radius = 3
  scene.add(light, light.target)
  const far: FarShadow = { light, whole: rig.sun.intensity, set: -1, share }
  rig.far = far
  return far
}

/** Turn the wide shadow on or off (quality setting). */
export function setFarShadow(rig: LightRig, on: boolean): void {
  if (!rig.far) return
  rig.far.light.visible = on
  rig.far.set = -1 // re-split next frame
}

/** Change the shadow map resolution at runtime (quality setting). */
export function setShadowMapSize(rig: LightRig, size: number): void {
  const s = rig.sun.shadow
  if (s.mapSize.x === size) return
  s.mapSize.set(size, size)
  s.map?.dispose()
  s.map = null // re-allocated at the new size on the next frame
}

const _fwd = new THREE.Vector3()
const _right = new THREE.Vector3()
const _up = new THREE.Vector3()
const _snapped = new THREE.Vector3()
const WORLD_UP = new THREE.Vector3(0, 1, 0)

/**
 * Keep the (small, sharp) shadow box centred on `focus`. The centre is
 * snapped to whole shadow-map texels in light space so shadow edges don't
 * shimmer as the camera moves.
 */
export function followShadow(rig: LightRig, focus: THREE.Vector3, sunDir: THREE.Vector3): void {
  const sun = rig.sun
  const texel = (SHADOW_RADIUS * 2) / sun.shadow.mapSize.x
  _fwd.copy(sunDir).negate()
  _right.crossVectors(_fwd, WORLD_UP).normalize()
  _up.crossVectors(_right, _fwd)
  const r = Math.round(focus.dot(_right) / texel) * texel
  const u = Math.round(focus.dot(_up) / texel) * texel
  const f = focus.dot(_fwd)
  _snapped.copy(_right).multiplyScalar(r).addScaledVector(_up, u).addScaledVector(_fwd, f)
  sun.target.position.copy(_snapped)
  sun.target.updateMatrixWorld()
  sun.position.copy(_snapped).addScaledVector(sunDir, SHADOW_DISTANCE)
  const far = rig.far
  if (!far) return
  // the game set a new whole-sun strength since last frame: take it as the whole
  if (sun.intensity !== far.set) far.whole = sun.intensity
  const on = far.light.visible && far.whole > 0.05
  sun.intensity = far.whole * (on ? 1 - far.share : 1)
  far.set = sun.intensity
  far.light.intensity = on ? far.whole * far.share : 0
  far.light.color.copy(sun.color)
  far.light.castShadow = on
  if (!on) return
  const ft = (FAR_RADIUS * 2) / far.light.shadow.mapSize.x
  const fr = Math.round(focus.dot(_right) / ft) * ft, fu = Math.round(focus.dot(_up) / ft) * ft
  _snapped.copy(_right).multiplyScalar(fr).addScaledVector(_up, fu).addScaledVector(_fwd, f)
  far.light.target.position.copy(_snapped)
  far.light.target.updateMatrixWorld()
  far.light.position.copy(_snapped).addScaledVector(sunDir, SHADOW_DISTANCE * 1.5)
}

/** Daytime rig (the lerp "from" pose). Sun color is overwritten from the sky/HDRI. */
export const DAY_RIG = {
  hemiSky: new THREE.Color(0xc4d6f0),
  hemiGround: new THREE.Color(0x6e5f4a),
  hemiIntensity: 0.35,
  sunColor: new THREE.Color(0xffe0bd),
  sunIntensity: 3.4,
  fillColor: new THREE.Color(0x8899bb),
  fillIntensity: 0,
  ambientColor: new THREE.Color(0x404850),
  ambientIntensity: 0,
} as const

/** Cold space rig — blue-white key, dim fill, starlight ambience. */
export const SPACE_RIG = {
  hemiSky: new THREE.Color(0x9aabdd),
  hemiGround: new THREE.Color(0x1a1d30),
  hemiIntensity: 1.15,
  sunColor: new THREE.Color(0xcdd8ff),
  sunIntensity: 3.4,
  fillColor: new THREE.Color(0x5566aa),
  fillIntensity: 0.9,
  ambientColor: new THREE.Color(0x232a48),
  ambientIntensity: 0.9,
} as const
