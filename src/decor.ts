import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const tau = Math.PI * 2
const V = THREE.Vector3
const up = new V(0, 1, 0)
type Material = THREE.MeshStandardMaterial

function finish(color: string, roughness = 0.8, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness })
}

function luminous(color: string) {
  const m = finish(color)
  m.name = 'bulb'
  m.emissive.set('#ffba62')
  m.emissiveIntensity = 0.18
  return m
}

// Batch the many small stems, veins and turned wood details by finish.
class Model {
  private batches = new Map<Material, THREE.BufferGeometry[]>()

  add(m: Material, geometry: THREE.BufferGeometry) {
    if (!this.batches.has(m)) this.batches.set(m, [])
    this.batches.get(m)!.push(geometry)
  }

  build() {
    const root = new THREE.Group()
    for (const [material, parts] of this.batches) {
      const geometry = parts.length === 1 ? parts[0] :
        mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g))
      root.add(new THREE.Mesh(geometry, material))
    }
    return root
  }

  turn(m: Material, profile: [number, number][], sides = 32) {
    this.add(m, new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides))
  }

  rod(m: Material, a: THREE.Vector3, b: THREE.Vector3, bottom: number, top = bottom, sides = 8) {
    const axis = b.clone().sub(a)
    const g = new THREE.CylinderGeometry(top, bottom, axis.length(), sides)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, axis.normalize()))
    const c = a.clone().lerp(b, 0.5)
    this.add(m, g.translate(c.x, c.y, c.z))
  }

  disk(m: Material, radius: number, bottom: number, top: number, sides = 32) {
    this.rod(m, new V(0, bottom, 0), new V(0, top, 0), radius, radius, sides)
  }
}

// A radial pleat is modelled in the surface so the silhouette and shadows
// follow the folds even when seen from above.
function fluted(model: Model, m: Material, y: number, h: number, r0: number, r1: number, depth: number, count: number) {
  const g = new THREE.CylinderGeometry(r1, r0, h, count * 2, 1, true)
  const pos = g.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const delta = i % (count * 2 + 1) % 2 ? depth : 0
    const scale = 1 - delta / Math.hypot(pos.getX(i), pos.getZ(i))
    pos.setXYZ(i, pos.getX(i) * scale, pos.getY(i) + y + h / 2, pos.getZ(i) * scale)
  }
  const folds = g.toNonIndexed()
  folds.computeVertexNormals()
  m.side = THREE.DoubleSide
  model.add(m, folds)
}

function radial(angle: number, distance: number, height: number) {
  return new V(Math.cos(angle) * distance, height, Math.sin(angle) * distance)
}

// The blade arches along a quadratic midrib. Varying the pitch and folding
// the margins gives each leaf a distinct face and silhouette.
function blade(model: Model, m: Material, base: THREE.Vector3, angle: number, reach: number,
  rise: number, bow: number, width: number, vein?: Material) {
  const rows = vein ? 12 : 7
  const pos: number[] = [], idx: number[] = [], uv: number[] = []
  let prev = base
  for (let i = 0; i <= rows; i++) {
    const t = i / rows
    const mid = base.clone().add(radial(angle, reach * t, rise * t + 4 * bow * t * (1 - t)))
    const pitch = Math.atan2(rise + 4 * bow * (1 - 2 * t), reach)
    const normal = radial(angle, -Math.sin(pitch), Math.cos(pitch))
    const w = width * Math.pow(Math.sin(Math.PI * t), 0.65) * (1.1 - t * 0.25)
    for (let j = -2; j <= 2; j++) {
      const side = j / 2
      const fold = side * side * 0.37 + side * (0.32 * Math.sin(angle * 2) + 0.22 * Math.sin(6 * t))
      const point = mid.clone().add(radial(angle + Math.PI / 2, side * w, 0))
        .addScaledVector(normal, w * fold)
      pos.push(point.x, point.y, point.z)
      uv.push((side + 1) / 2, t)
      if (i && j > -2) {
        const k = i * 5 + j + 2
        idx.push(k - 6, k - 5, k, k - 6, k, k - 1)
      }
    }
    if (vein && i % 2 === 0 && i > 0) {
      model.rod(vein, prev, mid, 0.0045 * (1.2 - t), 0.003 * (1.1 - t), 4)
      prev = mid
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  m.side = THREE.DoubleSide
  model.add(m, g)
}

function planter(model: Model, kind: string) {
  const tall = kind === 'plant'
  const small = kind === 'stool'
  const y = small ? 0.448 : 0.012
  const h = tall ? 0.43 : small ? 0.155 : 0.29
  const r = tall ? 0.235 : small ? 0.106 : 0.17
  const pot = finish(tall ? '#ebd9b8' : small ? '#deb054' : '#be6040')
  model.disk(pot, 0.74 * r, y - 0.012, y + 0.018)
  model.turn(pot, [[0, y], [0.76 * r, y], [0.81 * r, y + 0.01], [0.98 * r, y + h * 0.9],
    [r, y + h - 0.006], [r * 0.98, y + h], [r * 0.90, y + h], [r * 0.88, y + h - 0.03]])
  if (tall) fluted(model, pot, y + 0.014, h - 0.028, r * 0.85, r * 1.035, 0.009, 56)
  else model.turn(pot, [[r * 0.94, y + h * 0.82], [r * 1.045, y + h * 0.82],
    [r * 1.045, y + h - 0.005], [r * 0.96, y + h - 0.005]])
  model.disk(finish('#4c3522'), r * 0.93, y + h - 0.022, y + h - 0.016)
  const soil = y + h - 0.016
  const leaves = (tall ? ['#31583a', '#537b39', '#608b3e', '#406936'] :
    ['#45682d', '#2f5836', '#668839', '#829840']).map(c => finish(c, 0.56))
  const stem = finish('#647735')
  if (tall) {
    const vein = finish('#a2ae61')
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4 + 0.5
      const f = i / 12
      const root = radial(a, 0.05, soil - 0.01)
      const base = radial(a, 0.09 + f * 0.135, soil + 0.77 - 0.56 * f + 0.055 * Math.sin(i * 4))
      model.rod(stem, root, base, 0.011, 0.006)
      blade(model, leaves[i % 4], base, a, 0.14 + 0.22 * f, 0.66 - 0.8 * f,
        0.045 + 0.083 * f, 0.092 + 0.024 * Math.cos(i * 3.2), vein)
    }
  } else if (small) {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4
      const end = radial(a, 0.124, soil + 0.045)
      model.rod(stem, new V(0, soil, 0), end, 0.003)
      blade(model, leaves[i % 4], radial(a, 0.032, soil + 0.012), a, 0.12, 0.06, 0.078, 0.05)
      const count = 2 + i % 5
      const bottom = radial(a, 0.145, end.y - count * 0.046)
      model.rod(stem, end, bottom, 0.002)
      for (let j = 0; j < count; j++) {
        blade(model, leaves[(i + j) % 4], end.clone().lerp(bottom, j / count),
          a + (j % 2 ? -1 : 1), 0.079, -0.07, 0.022, 0.037)
      }
    }
  } else {
    const bark = finish('#765337')
    for (let i = 0; i < 4; i++) {
      const a = i * 2.4
      const base = radial(a, 0.032, soil - 0.012)
      const tip = radial(a, i === 0 ? 0.04 : 0.19, soil + 0.59 - i * 0.09)
      model.rod(bark, base, tip, 0.012, 0.004)
      for (let j = 0; j < 8; j++) {
        const f = j / 7
        blade(model, leaves[(i + j) % 4], base.clone().lerp(tip, 0.25 + 0.75 * f),
          a + j * 2.4, 0.24 - 0.086 * f, 0.18 * f - 0.067, 0.062, 0.073)
      }
    }
  }
}

function rugTexture(round: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = round ? 768 : 534
  const c = canvas.getContext('2d')!
  c.fillStyle = round ? '#d5a467' : '#f8e9d2'
  c.fillRect(0, 0, canvas.width, canvas.height)
  if (round) {
    for (let r = 6; r < 384; r += 8) {
      c.beginPath()
      c.arc(384, 384, r, 0, tau)
      c.strokeStyle = r > 352 || (r >= 300 && r <= 324) ? '#93562e' : '#af733f'
      c.lineWidth = 6
      c.stroke()
      c.setLineDash([2, 4])
      c.strokeStyle = '#eabc80'
      c.lineWidth = 5
      c.stroke()
      c.setLineDash([])
    }
  } else {
    // Two bands of offset arches, with the negative space left open for furniture.
    c.fillStyle = '#e9c494'
    c.beginPath()
    c.arc(632, 88, 52, 0, tau)
    c.fill()
    c.strokeStyle = '#be8054'
    c.lineWidth = 9
    c.lineCap = 'round'
    for (let j = 0; j < 5; j++) {
      const offset = j * 23
      c.beginPath()
      c.moveTo(-20, 367 - offset)
      c.lineTo(115, 367 - offset)
      c.arc(115, 167, 200 - offset, Math.PI / 2, 0, true)
      c.lineTo(315 - offset, -15)
      c.stroke()
      c.beginPath()
      c.moveTo(348 + offset, 556)
      c.lineTo(348 + offset, 437)
      c.arc(549, 437, 201 - offset, Math.PI, Math.PI * 1.5)
      c.lineTo(785, 236 + offset)
      c.stroke()
    }
    c.fillStyle = '#d9996a'
    c.beginPath()
    c.arc(119, 510, 86, Math.PI, tau)
    c.fill()
    c.strokeStyle = '#e1c4a4'
    c.lineWidth = 4
    c.beginPath()
    c.roundRect(8, 8, 752, 518, 18)
    c.stroke()
  }
  const image = c.getImageData(0, 0, canvas.width, canvas.height)
  const pixels = image.data
  let seed = 120
  for (let p = 0; p < pixels.length; p += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const weave = ((p / 4) % 3 === 0 ? -8 : 2) + (Math.floor(p / 3072) % 4 === 0 ? -10 : 3)
    const grain = weave + (seed >>> 27) - 16
    for (let i = 0; i < 3; i++) pixels[p + i] += grain
  }
  c.putImageData(image, 0, 0)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function carpet(model: Model, round: boolean) {
  const w = round ? 1.1 : 1.475, d = round ? 1.1 : 1.025
  const r = round ? 1.1 : 0.095
  const shape = new THREE.Shape()
  if (round) shape.absarc(0, 0, r, 0, tau)
  else {
    shape.moveTo(w, d - r)
    shape.absarc(w - r, d - r, r, 0, tau / 4)
    shape.absarc(-w + r, d - r, r, tau / 4, tau / 2)
    shape.absarc(-w + r, -d + r, r, tau / 2, tau * 0.75)
    shape.absarc(w - r, -d + r, r, tau * 0.75, tau)
    shape.closePath()
  }
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.009, bevelEnabled: false, curveSegments: round ? 32 : 4,
  })
  const uv = g.getAttribute('uv'), pos = g.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, 0.5 + pos.getX(i) / (2 * w), 0.5 + pos.getY(i) / (2 * d))
  }
  const material = finish('#ffffff', 1)
  material.map = rugTexture(round)
  model.add(material, g.rotateX(-Math.PI / 2).translate(0, 0.002, 0))
}

function lamp(model: Model, kind: string) {
  const brass = finish('#bc8648', 0.36, 0.46)
  const shade = luminous('#ffedc5')
  if (kind === 'pendant') {
    const wire = finish('#45352a')
    model.disk(wire, 0.071, 3.06, 3.1)
    model.disk(wire, 0.005, 2.29, 3.07, 8)
    model.disk(brass, 0.035, 2.25, 2.39)
    const shell = luminous('#fff3dc')
    shell.roughness = 0.48
    shell.side = THREE.DoubleSide
    for (let i = 0; i < 3; i++) {
      const r = 0.36 - i * 0.081, y = 2.21 - i * 0.066
      model.turn(shell, [[r, y], [r, y + 0.014], [r * 0.91, y + 0.047],
        [r * 0.69, y + 0.081], [r * 0.3, y + 0.098], [0, y + 0.098]], 48)
    }
    model.turn(shade, [[0, 2.048], [0.095, 2.056], [0.16, 2.079], [0.16, 2.1]])
  } else if (kind === 'floorlamp') {
    model.turn(brass, [[0, 0], [0.182, 0], [0.19, 0.012], [0.19, 0.028],
      [0.165, 0.039], [0.043, 0.052], [0.028, 0.066], [0.017, 0.095], [0.017, 1.5]])
    model.disk(brass, 0.028, 1.34, 1.46)
    fluted(model, shade, 1.31, 0.335, 0.29, 0.15, 0.013, 54)
    model.disk(shade, 0.139, 1.625, 1.628)
    model.disk(shade, 0.264, 1.324, 1.327)
    model.disk(brass, 0.014, 1.626, 1.657)
    model.rod(brass, new V(0.091, 1.33, 0), new V(0.091, 1.195, 0), 0.002)
    model.add(brass, new THREE.SphereGeometry(0.013, 10, 6).translate(0.091, 1.195, 0))
  } else {
    const wood = finish('#9c5935')
    model.turn(wood, [[0, 0], [0.172, 0], [0.183, 0.012], [0.18, 0.039], [0.116, 0.155],
      [0.085, 0.35], [0.09, 0.442], [0.233, 0.445], [0.25, 0.46], [0.25, 0.483], [0.24, 0.49], [0, 0.49]])
    const enamel = finish('#eb5520', 0.22, 0.1)
    model.turn(enamel, [[0, 0.49], [0.091, 0.49], [0.099, 0.502], [0.099, 0.516],
      [0.082, 0.532], [0.064, 0.548], [0.054, 0.684], [0, 0.69]])
    model.disk(shade, 0.175, 0.671, 0.692)
    model.turn(enamel, [[0, 0.685], [0.188, 0.685], [0.19, 0.693], [0.189, 0.731],
      [0.18, 0.758], [0.163, 0.789], [0.132, 0.817], [0.09, 0.837], [0.042, 0.846], [0, 0.848]])
  }
}

export function decor(kind: string): THREE.Group {
  const model = new Model()
  if (kind === 'stool') {
    const oak = finish('#a7693e')
    for (let i = 0; i < 3; i++) {
      const a = i * tau / 3
      model.rod(oak, radial(a, 0.191, 0.003), radial(a, 0.135, 0.403), 0.018, 0.027, 12)
      model.rod(oak, radial(a, 0.166, 0.183), radial(a + tau / 3, 0.166, 0.183), 0.011)
    }
    model.turn(oak, [[0, 0.39], [0.2, 0.39], [0.217, 0.398], [0.22, 0.43],
      [0.21, 0.436], [0, 0.436]])
  }
  if (['plant', 'ficus', 'stool'].includes(kind)) planter(model, kind)
  if (['floorlamp', 'pendant', 'mushroom'].includes(kind)) lamp(model, kind)
  if (kind === 'rug' || kind === 'roundrug') carpet(model, kind === 'roundrug')
  return model.build()
}
