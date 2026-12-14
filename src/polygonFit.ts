import type { Point } from './outline'

// A connected footprint is inside if its centre is inside and no wall
// crosses its open interior. This also catches notches between the corners.
function contains(points: Point[], x: number, z: number, w: number, d: number,
  c: number, s: number, tolerance: number) {
  if (points.length < 3 || !(w > 0 && d > 0)) return false
  w -= Math.min(w * .01, tolerance)
  d -= Math.min(d * .01, tolerance)
  const last = points[points.length - 1]
  let ax = (last.x - x) * c - (last.z - z) * s
  let az = (last.x - x) * s + (last.z - z) * c
  let inside = false
  for (const p of points) {
    const bx = (p.x - x) * c - (p.z - z) * s
    const bz = (p.x - x) * s + (p.z - z) * c
    const dx = bx - ax, dz = bz - az
    if ((az > 0) !== (bz > 0) && ax - az * dx / dz > 0) inside = !inside
    // Separating axes of the segment and box: x, z, and the wall normal.
    if (Math.min(ax, bx) < w && Math.max(ax, bx) > -w &&
        Math.min(az, bz) < d && Math.max(az, bz) > -d &&
        Math.abs(ax * dz - az * dx) < w * Math.abs(dz) + d * Math.abs(dx)) return false
    ax = bx
    az = bz
  }
  return inside
}

export function fits(points: Point[], x: number, z: number, width: number, depth: number,
  angle: number, scale: number): boolean {
  return contains(points, x, z, width * scale / 2, depth * scale / 2,
    Math.cos(angle), Math.sin(angle), 1e-8)
}

type Segment = { x: number, z: number, dx: number, dz: number }

// Work in the object's axes with the requested centre at the origin.
// The boundary of possible centres consists of wall/corner contacts and
// contacts between a re-entrant room corner and a side of the footprint.
function nearest(points: Point[], winding: number, w: number, d: number) {
  const segments: Segment[] = []
  for (let i = 0; i < points.length; i++) {
    const p = points[i], q = points[(i + 1) % points.length]
    const dx = q.x - p.x, dz = q.z - p.z
    if (dx === 0 && dz === 0) continue
    // At right angles an entire side can touch, including when a wall
    // has been split into several collinear segments by the editor.
    const horizontal = Math.abs(dz) < Math.abs(dx) * 1e-12
    const vertical = Math.abs(dx) < Math.abs(dz) * 1e-12
    const ex = horizontal ? Math.sign(dx) * w : 0
    const ez = vertical ? Math.sign(dz) * d : 0
    const x = horizontal ? p.x : p.x - winding * Math.sign(dz) * w
    const z = vertical ? p.z : p.z + winding * Math.sign(dx) * d
    segments.push({ x: x - ex, z: z - ez, dx: dx + 2 * ex, dz: dz + 2 * ez })
    const prev = points[(i + points.length - 1) % points.length]
    if (winding * ((p.x - prev.x) * dz - (p.z - prev.z) * dx) < 0) {
      for (const side of [-1, 1]) {
        segments.push({ x: p.x + side * w, z: p.z - d, dx: 0, dz: 2 * d })
        segments.push({ x: p.x - w, z: p.z + side * d, dx: 2 * w, dz: 0 })
      }
    }
  }

  let best: Point | undefined
  let distance = Infinity
  function consider(x: number, z: number) {
    const r2 = x * x + z * z
    if (r2 < distance && contains(points, x, z, w, d, 1, 0, 1e-10)) {
      best = { x, z }
      distance = r2
    }
  }
  consider(0, 0)
  // The closest valid point of a contact segment is its projection,
  // an endpoint or an intersection where a second constraint takes over.
  for (let i = 0; i < segments.length; i++) {
    const { x, z, dx, dz } = segments[i]
    const t = -(x * dx + z * dz) / (dx * dx + dz * dz)
    if (t > 0 && t < 1) consider(x + t * dx, z + t * dz)
    consider(x, z)
    consider(x + dx, z + dz)
    for (let j = 0; j < i; j++) {
      const b = segments[j]
      const det = dx * b.dz - dz * b.dx
      if (!det) continue
      const u = ((b.x - x) * b.dz - (b.z - z) * b.dx) / det
      if (u < 0 || u > 1) continue
      const v = ((b.x - x) * dz - (b.z - z) * dx) / det
      if (v >= 0 && v <= 1) consider(x + u * dx, z + u * dz)
    }
  }
  return best
}

export function polygonFit(points: Point[], x: number, z: number, width: number, depth: number,
  angle: number, scale: number): { x: number, z: number, scale: number } {
  if (fits(points, x, z, width, depth, angle, scale)) return { x, z, scale }
  const c = Math.cos(angle), s = Math.sin(angle)
  const local = points.map(p => ({
    x: (p.x - x) * c - (p.z - z) * s,
    z: (p.x - x) * s + (p.z - z) * c,
  }))
  const winding = Math.sign(local.reduce((sum, p, i) => {
    const q = local[(i + 1) % local.length]
    return sum + p.x * q.z - p.z * q.x
  }, 0))
  const locate = (k: number) => nearest(local, winding, width * k / 2, depth * k / 2)
  let position = locate(scale)
  if (!position) {
    // Feasibility is monotonic even if the room has disconnected usable areas.
    let low = 0, high = scale
    for (let i = 0; i < 28; i++) {
      const mid = (low + high) / 2
      const candidate = locate(mid)
      if (candidate) {
        low = mid
        position = candidate
      } else high = mid
    }
    if (!position) return { x, z, scale: 0 }
    scale = low
  }
  return { x: x + c * position.x + s * position.z, z: z - s * position.x + c * position.z, scale }
}
