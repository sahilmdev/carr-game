import type * as THREE from 'three'

interface Road { samples: THREE.Vector3[]; loop: boolean }

/**
 * The round minimap: centred on your car and turning with it, so the way
 * you face is always up. It shows a few hundred metres around you, the road
 * ahead of you lit up, forks and rivals, and a north mark on the rim. It
 * zooms out a little as you go faster, so you see further ahead.
 */
export class RadarMap {
  private readonly ctx: CanvasRenderingContext2D
  private readonly roads: Road[]
  /** Which side roads are shut just now (not drawn). */
  closed: boolean[] = []
  private zoom = 0.62
  /** Pixels per metre at rest; it eases out at speed. */
  constructor(private readonly canvas: HTMLCanvasElement, main: THREE.Vector3[], branches: THREE.Vector3[][], private readonly accent = '#3fe0ff') {
    this.ctx = canvas.getContext('2d')!
    this.roads = [{ samples: main, loop: true }, ...branches.map((b) => ({ samples: b, loop: false }))]
  }

  /**
   * Draw for this frame. `ahead` is the stretch of road in front of you
   * (your own path, from where you are), drawn bright.
   */
  update(car: THREE.Vector3, heading: number, speed: number, ahead: THREE.Vector3[], others: THREE.Vector3[]): void {
    const { ctx, canvas } = this
    const W = canvas.width, H = canvas.height, R = Math.min(W, H) / 2 - 3
    const cx = W / 2, cy = H / 2 + R * 0.28 // you sit low, so more road ahead shows
    const want = 0.62 - Math.min(1, Math.abs(speed) / 60) * 0.2
    this.zoom += (want - this.zoom) * 0.05
    const k = this.zoom
    const sn = Math.sin(heading), cs = Math.cos(heading)
    // world (x, z) to screen: forward (-sin h, -cos h) points up
    const to = (x: number, z: number): [number, number] => {
      const dx = x - car.x, dz = z - car.z
      const right = dx * cs - dz * sn, fwd = -dx * sn - dz * cs
      return [cx + right * k, cy - fwd * k]
    }
    const reach = (R * 2.2) / k
    ctx.clearRect(0, 0, W, H)
    ctx.save()
    ctx.beginPath()
    ctx.arc(W / 2, H / 2, R, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(8,10,22,0.62)'
    ctx.fill()
    ctx.clip()
    const stroke = (pts: THREE.Vector3[], loop: boolean, width: number, color: string) => {
      ctx.beginPath()
      let pen = false
      const n = pts.length
      for (let i = 0; i <= (loop ? n : n - 1); i++) {
        const p = pts[i % n]!
        if (Math.abs(p.x - car.x) > reach || Math.abs(p.z - car.z) > reach) { pen = false; continue }
        const [x, y] = to(p.x, p.z)
        if (pen) ctx.lineTo(x, y)
        else { ctx.moveTo(x, y); pen = true }
      }
      ctx.lineWidth = width
      ctx.strokeStyle = color
      ctx.stroke()
    }
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    const open = this.roads.filter((_, q) => q === 0 || !this.closed[q - 1])
    for (const r of open) stroke(r.samples, r.loop, r.loop ? 13 : 9, 'rgba(255,255,255,0.55)')
    for (const r of open) stroke(r.samples, r.loop, r.loop ? 9 : 6, '#20253a')
    // the road ahead of you, bright
    ctx.shadowColor = this.accent
    ctx.shadowBlur = 8
    stroke(ahead, false, 5, this.accent)
    ctx.shadowBlur = 0
    // rivals
    ctx.fillStyle = '#ffd24a'
    for (const o of others) {
      if (Math.abs(o.x - car.x) > reach || Math.abs(o.z - car.z) > reach) continue
      const [x, y] = to(o.x, o.z)
      ctx.beginPath()
      ctx.arc(x, y, 4, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
    // the rim
    ctx.beginPath()
    ctx.arc(W / 2, H / 2, R, 0, Math.PI * 2)
    ctx.lineWidth = 2.5
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'
    ctx.stroke()
    // you: an arrow pointing up
    ctx.save()
    ctx.translate(cx, cy)
    ctx.beginPath()
    ctx.moveTo(0, -11)
    ctx.lineTo(8, 8)
    ctx.lineTo(0, 4)
    ctx.lineTo(-8, 8)
    ctx.closePath()
    ctx.fillStyle = '#ffffff'
    ctx.shadowColor = 'rgba(0,0,0,0.6)'
    ctx.shadowBlur = 4
    ctx.fill()
    ctx.restore()
    // north on the rim: world -z is north
    const [nx, ny] = to(car.x, car.z - 1e4)
    const a = Math.atan2(ny - cy, nx - cx)
    const px = W / 2 + Math.cos(a) * (R - 11), py = H / 2 + Math.sin(a) * (R - 11)
    ctx.font = 'bold 13px Rajdhani, Inter, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#ffffff'
    ctx.shadowColor = 'rgba(0,0,0,0.8)'
    ctx.shadowBlur = 3
    ctx.fillText('N', px, py)
    ctx.shadowBlur = 0
  }

  drawStatic(): void {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
  }
}
