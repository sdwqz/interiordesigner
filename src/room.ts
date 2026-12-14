import * as THREE from 'three'

function texture(width: number, height: number, paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d')!)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return map
}

// Each board has its own grain, end joints and a narrow bevel. The stepped
// pairs of boards line up after the entire pattern is rotated by 45 degrees.
export function parquet(c: CanvasRenderingContext2D, edgeShade = true) {
  let seed = 12
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const w = 44, l = w * 5
  function board(x: number, y: number, angle: number) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.beginPath()
    c.rect(0, 0, l, w)
    c.clip()
    c.fillStyle = `hsl(${30 + rand() * 5}, 54%, ${68 + rand() * 10}%)`
    c.fillRect(0, 0, l, w)
    const bend = rand() * 13 - 6, knot = rand() * l
    for (let i = 0; i < 80; i++) {
      const start = rand() * (w + 10) - 5
      c.beginPath()
      c.moveTo(-2, start)
      c.bezierCurveTo(knot, start + bend, knot, start - bend * rand(), l + 2, start + rand() * 4 - 2)
      c.lineWidth = rand() * 1.8
      c.strokeStyle = rand() > .5 ? '#ffebc51c' : '#80421811'
      c.stroke()
    }
    c.lineWidth = 2
    c.strokeStyle = '#79471c62'
    c.strokeRect(0, 0, l, w)
    c.fillStyle = '#fff7de55'
    c.fillRect(1, 1, l - 2, 1)
    c.restore()
  }
  c.fillStyle = '#dbb68c'
  c.fillRect(0, 0, c.canvas.width, c.canvas.height)
  c.save()
  c.translate(c.canvas.width / 2, c.canvas.height / 2)
  c.rotate(-Math.PI / 4)
  for (let i = -4; i <= 4; i++) {
    for (let j = -19; j <= 19; j++) {
      const x = i * l + j * w, y = i * l - j * w
      if (Math.abs(x + l / 2) > 1260 || Math.abs(y + l / 2) > 1260) continue
      board(x, y, 0)
      board(x + l, y + w, Math.PI / 2)
    }
  }
  c.restore()
  if (!edgeShade) return
  for (const horizontal of [true, false]) {
    const shade = c.createLinearGradient(0, 0, horizontal ? 90 : 0, horizontal ? 0 : 90)
    shade.addColorStop(0, '#48240765')
    shade.addColorStop(.24, '#48240729')
    shade.addColorStop(1, '#48240700')
    c.fillStyle = shade
    c.fillRect(0, 0, c.canvas.width, c.canvas.height)
  }
}

export function sky(c: CanvasRenderingContext2D) {
  const gradient = c.createLinearGradient(0, 0, 0, 384)
  gradient.addColorStop(0, '#9fd1f3')
  gradient.addColorStop(.7, '#ecfaff')
  gradient.addColorStop(1, '#fff3de')
  c.fillStyle = gradient
  c.fillRect(0, 0, 512, 384)
  c.fillStyle = '#ffffffbe'
  for (const [x, y, scale] of [[74, 140, .9], [360, 92, .8], [480, 210, 1.2], [215, 240, .54]]) {
    c.save()
    c.translate(x, y)
    c.scale(scale, scale)
    c.fill(new Path2D('M-100 0 Q-95 -20 -64 -19 Q-51 -53 -21 -33 C-10 -90 62 -74 66 -21 Q90 -24 108 0 Z'))
    c.restore()
  }
  c.fillStyle = '#d7e8e9'
  c.fill(new Path2D('M0 235 Q80 270 150 310 Q240 355 360 295 Q425 253 512 280 V384 H0 Z'))
  c.fillStyle = '#bedcd8'
  c.fill(new Path2D('M0 310 Q35 282 100 295 Q280 361 512 335 V384 H0 Z'))
}

export function art(c: CanvasRenderingContext2D, small: boolean) {
  const fill = (path: string, color: string) => {
    c.fillStyle = color
    c.fill(new Path2D(path))
  }
  c.fillStyle = '#fff5e3'
  c.fillRect(0, 0, 384, 512)
  if (small) {
    c.fillStyle = '#e8a241'
    c.beginPath()
    c.arc(276, 96, 59, 0, 2 * Math.PI)
    c.fill()
    c.strokeStyle = '#c9562c'
    c.lineWidth = 18
    for (let i = 0; i < 5; i++) {
      const r = 310 - i * 31
      c.stroke(new Path2D(`M${35 + i * 31} -5 v135 a${r} ${r} 0 0 0 ${r} ${r} H385`))
    }
    fill('M0 295 Q65 472 317 512 H0Z', '#454c35')
    return
  }
  c.fillStyle = '#e95422'
  c.beginPath()
  c.arc(139, 158, 109, 0, Math.PI * 2)
  c.fill()
  fill('M0 262 C152 156 187 376 384 215 V512 H0Z', '#f4b599')
  fill('M0 444 C170 398 218 287 384 363 V512 H0Z', '#ba522a')
  c.strokeStyle = '#20291f'
  c.lineWidth = 9
  c.stroke(new Path2D('M124 528 Q200 243 298 136'))
  for (const [x, y, angle, scale] of [[149, 439, -1.02, 1.1], [172, 373, .98, 1.5], [196, 313, -.58, 1.1], [220, 265, .97, 1.12], [246, 212, -.3, .92], [275, 168, 1.24, .81], [287, 154, .36, 1]]) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.scale(scale, scale)
    fill('M0 0 Q-47 -50 0 -115 Q48 -51 0 0Z', '#20291f')
    c.restore()
  }
}

// The fabric opens out below the tightly gathered heading.
function drape(side: number) {
  const rows = 16, columns = 80
  const positions = [], indices = []
  for (let row = 0; row <= rows; row++) {
    for (let col = 0; col <= columns; col++) {
      const u = col / columns, v = row / rows
      const wave = u * Math.PI * 10 + Math.sin(v * 5 + u * 4) * .32
      const x = -2.77 + (.046 + .025 * v) * Math.sin(wave) + .022 * Math.cos(wave * 2)
      const y = 2.92 - 2.89 * v + .016 * Math.cos(wave) * v
      const z = -.35 + side * (1.66 - u * (.46 + .12 * v) + .1 * v + .062 * Math.sin(v * Math.PI))
      positions.push(x, y, z)
      if (row && col) {
        const n = row * (columns + 1) + col, p = n - columns - 1
        indices.push(p - 1, p, n, p - 1, n, n - 1)
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

// A fixed five-point outline keeps buffers and material maps alive while
// dragging the cut. For a square corner the two bevel vertices coincide.
function floorLayer(width: number, depth: number, height = 0) {
  const geometry = new THREE.BufferGeometry()
  const count = height ? 30 : 5
  const positions = new THREE.BufferAttribute(new Float32Array(count * 3), 3)
  const uv = new THREE.BufferAttribute(new Float32Array(count * 2), 2)
  const indices = [0, 1, 2, 0, 2, 3, 0, 3, 4]
  if (height) {
    indices.push(5, 7, 6, 5, 8, 7, 5, 9, 8)
    // Keep side normals independent from the top and the adjacent faces.
    for (let i = 10; i < count; i += 4) indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
  }
  geometry.setIndex(indices)
  geometry.setAttribute('position', positions)
  geometry.setAttribute('uv', uv)

  const update = (x: number, z: number) => {
    const right = width / 2, front = depth / 2, top = height / 2
    const outline = [[-right, -front], [-right, front], [right - x, front], [right, front - z], [right, -front]]
    for (let i = 0; i < 5; i++) {
      const [a, b] = outline[i]
      positions.setXYZ(i, a, top, b)
      uv.setXY(i, a / width + .5, .5 - b / depth)
      if (!height) continue
      positions.setXYZ(i + 5, a, -top, b)
      const [c, d] = outline[(i + 1) % 5]
      const side = 10 + i * 4
      positions.setXYZ(side, a, top, b)
      positions.setXYZ(side + 1, a, -top, b)
      positions.setXYZ(side + 2, c, top, d)
      positions.setXYZ(side + 3, c, -top, d)
    }
    positions.needsUpdate = uv.needsUpdate = true
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
    geometry.computeBoundingBox()
  }
  update(0, 0)
  return { geometry, update }
}

export function room(): THREE.Group {
  const root = new THREE.Group()
  const matte = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: .88 })
  const wall = matte('#f4e8d6')
  wall.name = 'wall'
  const trim = matte('#fff8e9'), brass = matte('#ab7c46'), wood = matte('#75492c')
  const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, cast = true) => {
    const object = new THREE.Mesh(geometry, material)
    object.position.set(x, y, z)
    object.castShadow = cast
    object.receiveShadow = true
    root.add(object)
    return object
  }
  const box = (material: THREE.Material, x: number, y: number, z: number, width: number, height: number, depth: number) =>
    mesh(new THREE.BoxGeometry(width, height, depth), material, x, y, z)

  const base = floorLayer(6.14, 4.84, .17)
  const boards = floorLayer(6, 4.7, .03)
  const surface = floorLayer(6, 4.7)
  mesh(base.geometry, matte('#e5d3b9'), -.07, -.115, -.07)
  mesh(boards.geometry, matte('#c99767'), 0, -.016, 0)
  const oak = new THREE.MeshStandardMaterial({ map: texture(1536, 1203, parquet), roughness: .78 })
  oak.name = 'floor'
  mesh(surface.geometry, oak, 0, 0, 0, false)
  root.userData.setCut = (x: number, z: number) => {
    const dx = THREE.MathUtils.clamp(x, 0, 6), dz = THREE.MathUtils.clamp(z, 0, 4.7)
    base.update(dx, dz)
    boards.update(dx, dz)
    surface.update(dx, dz)
  }
  box(wall, -.07, 1.535, -2.42, 6.14, 3.13, .14)
  box(wall, -3.07, 1.535, -2.065, .14, 3.13, .57)
  box(wall, -3.07, 1.535, 1.715, .14, 3.13, 1.27)
  box(wall, -3.07, .285, -.35, .14, .63, 2.86)
  box(wall, -3.07, 2.94, -.35, .14, .32, 2.86)
  box(trim, 0, .068, -2.33, 6, .136, .04)
  box(trim, -2.98, .068, .02, .04, .136, 4.66)

  const corner = new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    map: texture(128, 2, c => {
      const shade = c.createLinearGradient(0, 0, 128, 0)
      shade.addColorStop(0, '#39190536')
      shade.addColorStop(.38, '#39190512')
      shade.addColorStop(1, '#39190500')
      c.fillStyle = shade
      c.fillRect(0, 0, 128, 2)
    }),
  })
  mesh(new THREE.PlaneGeometry(.5, 3.1), corner, -2.75, 1.55, -2.349, false)
  mesh(new THREE.PlaneGeometry(.5, 3.1), corner, -2.999, 1.55, -2.1, false).rotation.y = -Math.PI / 2

  const glass = new THREE.MeshBasicMaterial({ map: texture(512, 384, sky) })
  glass.name = 'sky'
  mesh(new THREE.PlaneGeometry(2.87, 2.2), glass, -3.135, 1.69, -.35, false).rotation.y = Math.PI / 2
  for (const sign of [-1, 1]) {
    box(trim, -3.025, 1.69, -.35 + sign * 1.415, .20, 2.27, .105)
    box(trim, -3.025, 1.69 + sign * 1.08, -.35, .20, .09, 2.75)
    box(trim, -3.045, 1.69, -.35 + sign * .46, .10, 2.10, .052)
  }
  box(trim, -3.04, 1.99, -.35, .10, .054, 2.75)
  box(trim, -3.015, .60, -.35, .23, .07, 3.07)
  const rod = mesh(new THREE.CylinderGeometry(.018, .018, 3.68, 12), brass, -2.77, 2.947, -.35)
  rod.rotation.x = Math.PI / 2
  const fabric = matte('#fff4da')
  fabric.side = THREE.DoubleSide
  for (const sign of [-1, 1]) {
    mesh(new THREE.SphereGeometry(.041, 12, 8), brass, -2.77, 2.947, -.35 + sign * 1.84)
    mesh(drape(sign), fabric, 0, 0, 0)
    for (let i = 0; i < 5; i++) {
      mesh(new THREE.TorusGeometry(.045, .008, 5, 14), brass, -2.77, 2.947, -.35 + sign * (1.265 + .092 * i))
    }
  }

  // Sill ceramics and a stack of clothbound books.
  box(matte('#ab582e'), -2.97, .657, .415, .15, .044, .27)
  box(matte('#788058'), -2.974, .697, .435, .135, .036, .255).rotation.y = .12
  const vessel = (z: number, size: number, color: string) => {
    const profile = [[0, 0], [.072, 0], [.091, .04], [.096, .095], [.085, .135], [.044, .19], [.045, .245], [.033, .245], [.033, .19], [0, .17]]
    const points = profile.map(([x, y]) => new THREE.Vector2(x * size, y * size))
    mesh(new THREE.LatheGeometry(points, 24), matte(color), -2.99, .635, z)
  }
  vessel(-1.22, 1.03, '#b75a36')
  vessel(-1.00, .82, '#adb58b')

  function picture(x: number, y: number, width: number, height: number, small: boolean) {
    box(wood, x, y, -2.309, width, height, .082)
    box(trim, x, y, -2.266, width - .052, height - .052, .006)
    const print = new THREE.MeshStandardMaterial({ map: texture(384, 512, c => art(c, small)) })
    mesh(new THREE.PlaneGeometry(width - .145, height - .145), print, x, y, -2.261, false)
  }
  picture(-.4, 1.97, 1, 1.27, false)
  picture(.60, 1.98, .675, .86, true)
  return root
}
