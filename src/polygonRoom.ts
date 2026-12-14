import * as T from 'three'
import type { Opening, Point } from './outline'
import { art, parquet, sky } from './room'

// Keep the expensive drawings between edits. Each room owns its own disposable
// textures, while the original canvas pixels survive a geometry rebuild.
function drawing(width: number, height: number, paint: (c: CanvasRenderingContext2D) => void) {
  let canvas: HTMLCanvasElement
  return () => {
    if (!canvas) {
      canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      paint(canvas.getContext('2d')!)
    }
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    return map
  }
}

const boards = drawing(1536, 1203, c => parquet(c, false))
const clouds = drawing(512, 384, sky)
const poster = drawing(384, 512, c => art(c, false))
const thickness = .14

function mesh(group: T.Group, material: T.Material, geometry: T.BufferGeometry, cast = true) {
  const item = new T.Mesh(geometry, material)
  item.castShadow = cast
  item.receiveShadow = true
  group.add(item)
  return item
}

function box(group: T.Group, material: T.Material, x: number, y: number, z: number,
  width: number, height: number, depth: number) {
  const item = mesh(group, material, new T.BoxGeometry(width, height, depth))
  item.position.set(x, y, z)
  return item
}

// Coordinates in the horizontal plane map to (x, -z) before extrusion along Y.
function solid(group: T.Group, material: T.Material, shape: T.Shape, y: number, height: number) {
  const geometry = new T.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false })
  const item = mesh(group, material, geometry)
  item.rotation.x = -Math.PI / 2
  item.position.y = y
  return item
}

function matte(color: string) {
  return new T.MeshStandardMaterial({ color, roughness: .84 })
}

export function polygonRoom(points: Point[], openings: Opening[], height: number): T.Group {
  const root = new T.Group()
  const count = points.length
  const contour = points.map(p => new T.Vector2(p.x, p.z))
  const reversed = T.ShapeUtils.isClockWise(contour)
  const slab = new T.Shape(points.map(p => new T.Vector2(p.x, -p.z)))
  const cream = matte('#e5d3b9'), edge = matte('#bd8957')
  solid(root, cream, slab, -.20, .17)
  solid(root, edge, slab, -.03, .029)
  const map = boards()
  map.wrapS = map.wrapT = T.MirroredRepeatWrapping
  map.repeat.set(1 / 6, 1 / 4.7)
  map.offset.set(.5, .5)
  const oak = new T.MeshStandardMaterial({ map, roughness: .78 })
  oak.name = 'floor'
  mesh(root, oak, new T.ShapeGeometry(slab), false).rotation.x = -Math.PI / 2

  const wall = matte('#f4e8d6'), trim = matte('#fff9ec')
  wall.name = 'wall'
  const glass = new T.MeshBasicMaterial()
  glass.name = 'sky'
  const wood = matte('#b77943'), inset = matte('#d69e68'), frame = matte('#80512e')
  const brass = new T.MeshStandardMaterial({ color: '#e4ac59', metalness: .4, roughness: .35 })
  const ink = new T.MeshBasicMaterial({ color: '#514d56' })
  const pane = new T.MeshBasicMaterial({ color: '#aed7ed' })
  const swing = new T.MeshBasicMaterial({ color: '#ac6636' })

  const sides = contour.map((p, index) => {
    const q = contour[(index + 1) % count]
    const start = reversed ? q : p, end = reversed ? p : q
    const dir = end.clone().sub(start)
    const length = dir.length()
    dir.normalize()
    const normal = new T.Vector2(-dir.y, dir.x)
    const cuts = openings.filter(o => o.wall === index).map(o => ({
      ...o, offset: reversed ? length - o.offset : o.offset,
    })).sort((a, b) => a.offset - b.offset)
    const group = new T.Group(), plan = new T.Group(), model = new T.Group()
    group.position.set(start.x, 0, start.y)
    group.rotation.y = -Math.atan2(dir.y, dir.x)
    group.add(model, plan)
    root.add(group)
    return { length, normal, dir, cuts, model, plan }
  })
  if (reversed) sides.reverse()

  function windowFrame(group: T.Group, plan: T.Group, opening: Opening) {
    const { offset: x, width: w, sill: y, height: h } = opening
    glass.map ??= clouds()
    const view = mesh(group, glass, new T.PlaneGeometry(w, h), false)
    view.position.set(x, y + h / 2, -.137)
    for (const sign of [-1, 1]) {
      box(group, trim, x + sign * (w / 2 - .018), y + h / 2, -.044, .082, h + .04, .192)
      box(group, trim, x, y + h / 2 + sign * (h / 2 - .02), -.044, w, .08, .192)
      box(plan, ink, x, .031, -.07 + sign * .057, w, .024, .023)
    }
    const panes = Math.max(1, Math.round(w / .89))
    for (let k = 1; k < panes; k++) {
      box(group, trim, x - w / 2 + w * k / panes, y + h / 2, -.041, .045, h, .09)
    }
    if (h > 1.08) box(group, trim, x, y + h * .64, -.04, w, .05, .09)
    box(group, trim, x, y + .021, -.02, w + .1, .064, .24)
    box(plan, pane, x, .012, -.07, w, .022, .14)
  }

  function door(group: T.Group, plan: T.Group, opening: Opening) {
    const { offset: x, width: w, sill: y, height: h } = opening
    for (const sign of [-1, 1]) {
      box(group, trim, x + sign * w / 2, y + h / 2, -.038, .083, h, .204)
    }
    box(group, trim, x, y + h, -.038, w + .082, .086, .204)
    box(group, frame, x, y + .011, -.062, w - .07, .022, .158)
    box(group, wood, x, y + h / 2, -.055, w - .08, h - .036, .064)
    for (const fraction of [.244, .731]) {
      box(group, frame, x, y + h * fraction, -.019, w - .243, h * .39, .012)
      box(group, inset, x, y + h * fraction, -.009, w - .278, h * .39 - .036, .018)
    }
    const handle = x + w / 2 - .116
    const knob = mesh(group, brass, new T.CylinderGeometry(.047, .047, .084, 20))
    knob.position.set(handle, y + h * .485, .017)
    knob.rotation.x = Math.PI / 2
    box(group, brass, handle - .057, y + h * .485, .066, .15, .026, .035)
    box(plan, inset, x, .015, -.07, w, .026, .14)
    box(plan, swing, x - w / 2, .035, w / 2, .037, .025, w)
    const arc = mesh(plan, swing, new T.RingGeometry(w - .016, w, 36, 1, 0, Math.PI / 2), false)
    arc.rotation.x = Math.PI / 2
    arc.material.side = T.DoubleSide
    arc.position.set(x - w / 2, .036, 0)
  }

  // Adjacent walls share the outer corner. Cap unusually sharp miters to
  // avoid long spikes and keep concave corners clear of nearby openings.
  const joints = sides.map(({ normal, length, cuts }, i) => {
    const prev = sides[(i + count - 1) % count]
    const last = prev.cuts.at(-1), first = cuts[0]
    const a = last ? prev.length - last.offset - last.width / 2 : prev.length / 2
    const b = first ? first.offset - first.width / 2 : length / 2
    const delta = normal.clone().add(prev.normal)
    delta.multiplyScalar(-thickness / Math.max(.0001, 1 + normal.dot(prev.normal)))
    const limit = delta.dot(prev.dir) < 0 ? Math.hypot(thickness, Math.min(a, b) * .9) : .46
    return delta.clampLength(0, limit)
  })
  let picture: { group: T.Group, x: number, score: number } | undefined
  for (const [i, side] of sides.entries()) {
    const { model, plan, dir, normal, length, cuts } = side
    const start = joints[i], end = joints[(i + 1) % count]
    function strip(lo: number, hi: number) {
      const shape = new T.Shape()
      shape.moveTo(lo, 0)
      shape.lineTo(hi, 0)
      if (hi === length) shape.lineTo(hi + end.dot(dir), -end.dot(normal))
      else shape.lineTo(hi, thickness)
      if (lo === 0) shape.lineTo(start.dot(dir), -start.dot(normal))
      else shape.lineTo(lo, thickness)
      shape.closePath()
      return shape
    }
    solid(model, cream, strip(0, length), -.20, .20)
    function fullPanel(lo: number, hi: number) {
      if (hi - lo < .001) return
      const shape = strip(lo, hi)
      solid(model, wall, shape, 0, height)
      solid(plan, ink, shape, 0, .05)
      box(model, trim, (lo + hi) / 2, .063, .017, hi - lo, .126, .034)
      const score = hi - lo + normal.y + normal.x * .45
      if (hi - lo >= 1.65 && height > 2.2 && (!picture || score > picture.score)) {
        picture = { group: model, x: (lo + hi) / 2, score }
      }
    }
    let cursor = 0
    for (const cut of cuts) {
      const { offset: x, width: w, height: h, sill } = cut
      fullPanel(cursor, x - w / 2)
      cursor = x + w / 2
      if (sill > 0) {
        box(model, wall, x, sill / 2, -.07, w, sill, thickness)
        if (sill > .14) box(model, trim, x, .063, .017, w, .126, .034)
      }
      if (height > sill + h) box(model, wall, x, (height + sill + h) / 2, -.07, w, height - sill - h, thickness)
      if (cut.kind === 'window') windowFrame(model, plan, cut)
      else door(model, plan, cut)
    }
    fullPanel(cursor, length)
  }
  if (picture) {
    const { group, x } = picture
    const y = Math.min(1.95, height - .78)
    box(group, frame, x, y, .031, .97, 1.24, .062)
    box(group, trim, x, y, .066, .914, 1.184, .01)
    const print = new T.MeshStandardMaterial({ map: poster() })
    mesh(group, print, new T.PlaneGeometry(.81, 1.08), false).position.set(x, y, .073)
  }
  root.userData.faceCamera = (azimuth: number, plan: boolean) => {
    const x = Math.sin(azimuth), z = Math.cos(azimuth)
    for (const side of sides) {
      side.model.visible = !plan && side.normal.x * x + side.normal.y * z >= -.0001
      side.plan.visible = plan
    }
  }
  root.userData.faceCamera(.68, false)
  return root
}
