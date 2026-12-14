import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Triple = [number, number, number]
const walnut = 0x7d4227, oak = 0xc98a50, dark = 0x4b2b20, cream = 0xffedcd
const covers = [0xe95835, 0x344953, 0xe7bd66, 0xffebce, 0x68846a, 0xc64928, 0x96718d]
const halfPi = Math.PI / 2

// Bake the little parts into vertex colors so even the bookcase is one draw call.
export function furniture(kind: string): THREE.Group {
  const parts: THREE.BufferGeometry[] = []
  function add(shape: THREE.BufferGeometry, color: number, at: Triple, rotation: Triple = [0, 0, 0]) {
    const geo = shape.index ? shape.toNonIndexed() : shape
    geo.deleteAttribute('uv')
    geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation, 'YXZ')))
    geo.translate(...at)
    const count = geo.attributes.position.count
    const rgb = new THREE.Color(color)
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) rgb.toArray(colors, i * 3)
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    parts.push(geo)
  }
  function box(color: number, size: Triple, at: Triple, radius = 0, rotation?: Triple) {
    const shape = radius
      ? new RoundedBoxGeometry(...size, radius > 0.06 ? 2 : 1, radius)
      : new THREE.BoxGeometry(...size)
    add(shape, color, at, rotation)
  }
  function oval(color: number, size: Triple, at: Triple, rotation?: Triple) {
    add(new THREE.SphereGeometry(1, 16, 12).scale(...size), color, at, rotation)
  }
  function drum(color: number, r: number, h: number, at: Triple, bottom = r, rotation?: Triple) {
    add(new THREE.CylinderGeometry(r, bottom, h, r > 0.05 ? 32 : 12), color, at, rotation)
  }
  function tube(color: number, radius: number, points: Triple[], closed = false) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), closed, 'catmullrom', 0.15)
    add(new THREE.TubeGeometry(curve, points.length * 3, radius, 6, closed), color, [0, 0, 0])
  }
  function legs(x: number, z: number, h: number, r: number, color = walnut) {
    for (const i of [-1, 1]) for (const j of [-1, 1])
      drum(color, r, h, [x * i, h / 2, z * j], r * 0.68, [-0.12 * j, 0, 0.12 * i])
  }
  function books(x: number, y: number, z: number, angle = 0) {
    for (let i = 0; i < 2; i++) {
      const rot: Triple = [0, angle + i * 0.15, 0]
      box(i ? 0xf3bd54 : 0x35444a, [0.26, 0.046, 0.19], [x, y + 0.023, z], 0.005, rot)
      box(cream, [0.256, 0.028, 0.192], [x, y + 0.023, z], 0, rot)
      y += 0.046
    }
  }
  function vase(x: number, y: number, z: number, color: number) {
    oval(color, [0.085, 0.09, 0.085], [x, y + 0.08, z])
    drum(color, 0.036, 0.09, [x, y + 0.16, z], 0.045)
    drum(dark, 0.025, 0.003, [x, y + 0.205, z])
  }
  function coffee(x: number, y: number, z: number) {
    drum(cream, 0.055, 0.089, [x, y + 0.045, z], 0.043)
    drum(dark, 0.045, 0.002, [x, y + 0.09, z])
    add(new THREE.TorusGeometry(0.026, 0.008, 6, 14), cream, [x + 0.055, y + 0.05, z])
  }
  function uprightBooks(x: number, y: number, z: number, n: number, start: number) {
    for (let i = start; i < start + n; i++) {
      const w = 0.038 + (i % 3) * 0.011
      const h = 0.19 + ((i * 13) % 5) * 0.022
      box(covers[i % covers.length], [w, h, 0.21], [x + w / 2, y + h / 2, z])
      if (i % 3 !== 0) box(cream, [w * 0.85, 0.016, 0.002], [x + w / 2, y + h * 0.8, z + 0.105])
      x += w + 0.003
    }
  }
  function welt(x: number, y: number, z: number, w: number, d: number, color: number) {
    const r = 0.07
    tube(color, 0.005, [
      [x - w + r, y, z - d], [x, y, z - d], [x + w - r, y, z - d],
      [x + w, y, z - d + r], [x + w, y, z], [x + w, y, z + d - r],
      [x + w - r, y, z + d], [x, y, z + d], [x - w + r, y, z + d],
      [x - w, y, z + d - r], [x - w, y, z], [x - w, y, z - d + r],
    ], true)
  }

  if (kind === 'sofa') {
    legs(1.13, 0.33, 0.14, 0.062, dark)
    box(0xb6431f, [2.55, 0.22, 0.94], [0, 0.215, -0.01], 0.08)
    box(0xcf4f24, [2.53, 0.53, 0.24], [0, 0.51, -0.38], 0.1)
    for (const x of [-0.71, 0, 0.71]) {
      box(0xf87235, [0.709, 0.23, 0.8], [x, 0.397, 0.099], 0.083)
      welt(x, 0.394, 0.096, 0.352, 0.399, 0xff9556)
      box(0xf2652c, [0.71, 0.58, 0.31], [x, 0.62, -0.294], 0.115, [-0.16, 0, 0])
    }
    for (const i of [-1, 1]) {
      box(0xe85a26, [0.27, 0.53, 0.97], [i * 1.19, 0.405, -0.01], 0.116)
    }
    box(cream, [0.46, 0.46, 0.18], [-0.845, 0.72, 0.005], 0.09, [-0.32, 0.45, -0.16])
    box(0xffda93, [0.39, 0.4, 0.18], [-0.65, 0.676, 0.115], 0.09, [-0.45, 0.35, 0.19])
    box(0xfff0d7, [0.46, 0.46, 0.2], [0.844, 0.715, 0.03], 0.1, [-0.27, -0.52, 0.23])
    oval(0xffb71f, [0.204, 0.194, 0.105], [0.71, 0.681, 0.173], [-0.3, -0.39, 0])
    oval(0xcf7616, [0.025, 0.025, 0.015], [0.67, 0.713, 0.261])
  }

  if (kind === 'chair') {
    legs(0.32, 0.307, 0.245, 0.047)
    box(walnut, [0.82, 0.095, 0.76], [0, 0.238, 0], 0.046)
    box(0x788332, [0.8, 0.62, 0.29], [0, 0.547, -0.27], 0.14, [-0.25, 0, 0])
    box(0x9ca74e, [0.71, 0.22, 0.716], [0, 0.383, 0.109], 0.099)
    welt(0, 0.383, 0.108, 0.353, 0.356, 0xbec276)
    for (const i of [-1, 1]) {
      box(0x8c973f, [0.183, 0.394, 0.793], [i * 0.381, 0.449, 0.014], 0.09, [0.12, 0, -0.04 * i])
    }
    box(0xfbe9c1, [0.446, 0.244, 0.164], [0, 0.586, -0.027], 0.078, [-0.39, 0, 0])
  }

  if (kind === 'table') {
    for (const [x, z] of [[-0.31, 0.061], [0.254, -0.091], [0.146, 0.146]]) {
      drum(walnut, 0.082, 0.325, [x, 0.163, z], 0.101)
    }
    // A broad elliptical top with bullnose edges.
    const profile = [[0, 0.32], [0.57, 0.32], [0.6, 0.327], [0.61, 0.35],
      [0.61, 0.37], [0.598, 0.386], [0.58, 0.39], [0, 0.39]]
    add(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 48)
      .scale(1, 1, 0.57), 0x995632, [0, 0, 0])
    books(-0.219, 0.391, 0.015, 0.28)
    vase(0.122, 0.391, -0.089, cream)
    coffee(0.275, 0.391, 0.094)
  }

  if (kind === 'console') {
    legs(0.78, 0.159, 0.172, 0.044)
    box(walnut, [1.84, 0.425, 0.42], [0, 0.377, -0.038], 0.015)
    for (const y of [0.173, 0.595]) box(oak, [1.85, 0.04, 0.5], [0, y, 0], 0.011)
    for (const i of [-1, 1]) {
      box(0xaa693b, [0.612, 0.377, 0.045], [i * 0.61, 0.384, 0.197], 0.008)
      for (let n = 0; n < 15; n++)
        box(oak, [0.026, 0.372, 0.035], [i * (0.328 + n * 0.04), 0.384, 0.228], 0.005)
    }
    box(0x42281b, [0.604, 0.382, 0.012], [0, 0.384, 0.173])
    for (let i = 0; i < 19; i++) {
      const c = i % 4 === 0 ? covers[i % covers.length] : 0x292527
      box(c, [0.019, 0.303, 0.059], [-0.279 + 0.023 * i, 0.346, 0.207])
    }
    box(0xe88d4b, [0.046, 0.306, 0.059], [0.201, 0.351, 0.208], 0, [0, 0, -0.27])
    box(0x3c2b26, [0.468, 0.071, 0.37], [-0.427, 0.651, 0], 0.023)
    drum(0x202026, 0.16, 0.024, [-0.468, 0.697, 0])
    drum(0xe58a34, 0.048, 0.002, [-0.468, 0.71, 0])
    drum(cream, 0.005, 0.012, [-0.468, 0.714, 0])
    drum(0x292527, 0.026, 0.061, [-0.273, 0.715, -0.103])
    tube(0xf4dfa9, 0.008, [[-0.273, 0.747, -0.103], [-0.322, 0.741, 0.069], [-0.381, 0.728, 0.102]])
    books(0.538, 0.615, 0.008, -0.11)
    vase(0.264, 0.615, 0.008, 0xd4e1b5)
  }

  if (kind === 'shelf') {
    legs(0.44, 0.135, 0.134, 0.037)
    box(0x865035, [1.08, 1.82, 0.025], [0, 1.035, -0.186])
    for (const i of [-1, 1]) box(oak, [0.043, 1.82, 0.39], [0.526 * i, 1.035, 0], 0.008)
    for (let i = 0; i <= 5; i++) box(oak, [1.1, 0.04, 0.4], [0, 0.14 + 0.358 * i, 0], 0.007)
    for (const i of [-1, 1]) {
      box(0xda985b, [0.494, 0.31, 0.342], [i * 0.251, 0.319, 0.021], 0.011)
      drum(dark, 0.021, 0.012, [i * 0.078, 0.378, 0.194], 0.021, [halfPi, 0, 0])
    }
    uprightBooks(-0.485, 0.518, 0.054, 11, 1)
    books(0.296, 0.518, 0.024)
    books(0.296, 0.61, 0.019, 0.09)
    uprightBooks(0.005, 0.876, 0.045, 9, 4)
    vase(-0.285, 0.876, 0.038, 0xc6ce94)
    uprightBooks(-0.489, 1.234, 0.039, 9, 2)
    uprightBooks(0.165, 1.234, 0.056, 6, 5)
    books(-0.243, 1.592, 0.049, 0.19)
    add(new THREE.TorusGeometry(0.105, 0.039, 10, 28), cream, [0.153, 1.729, 0.018])
    vase(0.355, 1.592, 0.059, 0xe1673a)
  }

  if (kind === 'pouf') {
    drum(walnut, 0.24, 0.06, [0, 0.03, 0])
    drum(0xd38c19, 0.302, 0.32, [0, 0.21, 0])
    for (let i = 0; i < 32; i++) {
      const a = i * Math.PI / 16
      drum(0xedac32, 0.032, 0.303, [0.288 * Math.cos(a), 0.22, 0.288 * Math.sin(a)])
    }
    oval(0xf5b638, [0.318, 0.07, 0.318], [0, 0.365, 0])
    add(new THREE.TorusGeometry(0.311, 0.009, 6, 48), 0xfac955, [0, 0.374, 0], [halfPi, 0, 0])
  }

  if (kind === 'bed') {
    legs(0.723, 0.856, 0.21, 0.055)
    box(oak, [1.7, 0.209, 2.1], [0, 0.247, 0], 0.043)
    box(oak, [1.7, 0.85, 0.123], [0, 0.56, -0.986], 0.06)
    box(cream, [1.56, 0.235, 1.918], [0, 0.46, 0.051], 0.063)
    for (const i of [-1, 1]) {
      box(0xfdf4e0, [0.727, 0.225, 0.43], [i * 0.377, 0.669, -0.681], 0.11, [0.225, 0, 0])
      box(0x87a79c, [0.466, 0.306, 0.18], [i * 0.36, 0.694, -0.48], 0.078, [-0.4, 0.05 * i, 0])
    }
    box(0xfff6df, [1.622, 0.18, 1.388], [0, 0.59, 0.331], 0.089)
    box(0xfce6ba, [1.629, 0.095, 0.277], [0, 0.68, -0.242], 0.046)
    box(0x548278, [1.658, 0.172, 0.476], [0, 0.644, 0.763], 0.065)
    for (const z of [0.603, 0.639, 0.883, 0.919])
      box(cream, [1.552, 0.004, 0.014], [0, 0.73, z])
  }

  if (kind === 'desk') {
    legs(0.58, 0.227, 0.721, 0.039)
    box(oak, [1.4, 0.059, 0.65], [0, 0.732, 0], 0.019)
    box(walnut, [1.168, 0.115, 0.45], [0, 0.654, 0.021], 0.016)
    for (const i of [-1, 1]) {
      box(0xbd804a, [0.572, 0.112, 0.045], [i * 0.291, 0.654, 0.261], 0.008)
      box(dark, [0.14, 0.013, 0.036], [i * 0.291, 0.663, 0.296], 0.006)
    }
    box(0xa6a7a5, [0.44, 0.02, 0.29], [0, 0.772, 0.066], 0.009)
    box(0x373738, [0.397, 0.004, 0.145], [0, 0.783, 0.025])
    box(0x39383a, [0.437, 0.284, 0.017], [0, 0.915, -0.11], 0.008, [-0.22, 0, 0])
    box(0x79a9b5, [0.413, 0.253, 0.005], [0, 0.917, -0.1], 0, [-0.22, 0, 0])
    books(-0.465, 0.762, -0.063, 0.15)
    coffee(0.431, 0.762, 0.097)
  }
  if (kind === 'dining') {
    const profile = [[0, 0], [0.326, 0], [0.33, 0.016], [0.298, 0.04], [0.169, 0.075],
      [0.101, 0.13], [0.078, 0.216], [0.065, 0.53], [0.075, 0.614], [0.127, 0.665],
      [0.213, 0.694], [0.224, 0.717], [0, 0.717]]
    add(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 40), cream, [0, 0, 0])
    drum(walnut, 0.567, 0.025, [0, 0.724, 0], 0.53)
    drum(oak, 0.575, 0.034, [0, 0.751, 0])
    drum(0x578688, 0.162, 0.075, [0, 0.806, 0], 0.086)
    drum(0x395b5e, 0.147, 0.003, [0, 0.844, 0])
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3
      oval(i % 2 ? 0xf7b916 : 0xfc7622, [0.048, 0.05, 0.048], [0.094 * Math.cos(a), 0.866, 0.094 * Math.sin(a)])
    }
    oval(0xff9431, [0.056, 0.055, 0.056], [0, 0.898, 0])
    oval(0x658130, [0.05, 0.009, 0.024], [0.034, 0.959, 0], [0.05, -0.46, 0.37])
  }

  if (kind === 'bent') {
    legs(0.157, 0.151, 0.441, 0.021)
    add(new THREE.TorusGeometry(0.235, 0.013, 8, 36), walnut, [0, 0.206, 0], [halfPi, 0, 0])
    drum(walnut, 0.239, 0.044, [0, 0.445, 0.016])
    drum(0xdeb171, 0.207, 0.012, [0, 0.468, 0.016])
    add(new THREE.TorusGeometry(0.192, 0.005, 6, 32), 0xad7147, [0, 0.473, 0.016], [halfPi, 0, 0])
    // Two steam-bent loops, with the top sweeping back from the seat.
    for (const outer of [true, false]) {
      const r = outer ? 0.231 : 0.132
      const points: Triple[] = [[-r * 0.79, 0.426, outer ? -0.127 : -0.174]]
      for (let i = 0; i <= 16; i++) {
        const a = i * Math.PI / 16
        points.push([-r * Math.cos(a), 0.677 + r * Math.sin(a), -0.189 - 0.059 * Math.sin(a)])
      }
      points.push([r * 0.79, 0.426, outer ? -0.127 : -0.174])
      tube(walnut, outer ? 0.021 : 0.014, points)
    }
  }

  if (kind === 'wardrobe') {
    box(0x89532f, [1.525, 0.132, 0.545], [0, 0.066, -0.015], 0.009)
    box(oak, [1.65, 2.046, 0.556], [0, 1.127, -0.037], 0.025)
    box(0x7d492b, [1.613, 1.992, 0.021], [0, 1.125, 0.242])
    for (const x of [-0.54, 0, 0.54]) {
      box(0xe4ac70, [0.532, 1.978, 0.041], [x, 1.125, 0.261], 0.009)
      box(0xb97b44, [0.419, 1.598, 0.008], [x, 1.013, 0.282])
      drum(0xb97b44, 0.21, 0.008, [x, 1.812, 0.282], 0.21, [halfPi, 0, 0])
      for (let i = -4; i <= 4; i++) {
        const h = 1.582 + Math.sqrt(0.21 ** 2 - (0.045 * i) ** 2)
        box(0xcf9259, [0.032, h, 0.009], [x + 0.045 * i, 0.223 + h / 2, 0.287], 0.003)
      }
      box(dark, [0.024, 0.273, 0.022], [x + (x < 0 ? 0.187 : -0.187), 1.038, 0.302], 0.01)
    }
  }

  if (kind === 'nightstand') {
    legs(0.184, 0.134, 0.163, 0.032)
    box(walnut, [0.53, 0.38, 0.427], [0, 0.324, -0.011], 0.049)
    for (const y of [0.244, 0.409]) {
      box(0xf6d8a6, [0.483, 0.158, 0.036], [0, y, 0.189], 0.017)
      drum(dark, 0.022, 0.021, [0, y, 0.214], 0.022, [halfPi, 0, 0])
    }
    books(-0.066, 0.515, 0.046, -0.17)
    vase(0.127, 0.515, -0.075, 0x94afa6)
  }

  if (kind === 'loveseat') {
    legs(0.707, 0.331, 0.18, 0.036, 0xb37830)
    box(0x1f455b, [1.753, 0.177, 0.842], [0, 0.222, 0], 0.082)
    box(0x2a647c, [1.798, 0.56, 0.222], [0, 0.546, -0.348], 0.11)
    for (let i = -4; i <= 4; i++) {
      const y = 0.607 - 0.005 * i * i
      box(0x337894, [0.197, 0.67, 0.232], [i * 0.2, y, -0.278], 0.098, [-0.11, 0, 0])
    }
    box(0x43879f, [1.395, 0.198, 0.667], [0, 0.385, 0.117], 0.093)
    welt(0, 0.39, 0.117, 0.696, 0.331, 0x68a6b5)
    for (const i of [-1, 1]) {
      box(0x316f89, [0.209, 0.458, 0.8], [0.794 * i, 0.438, 0.045], 0.104)
      box(i > 0 ? 0xf1ad64 : 0xf6dfbd, [0.378, 0.368, 0.18], [0.5 * i, 0.632, 0.04], 0.089,
        [-0.296, -0.366 * i, 0.214 * i])
    }
  }

  if (kind === 'bench') {
    for (const i of [-1, 1]) {
      for (const z of [-0.154, 0.154])
        box(0x332925, [0.046, 0.394, 0.046], [i * 0.52, 0.197, z], 0.005, [0, 0, 0.169 * i])
      box(0x332925, [0.112, 0.059, 0.389], [i * 0.494, 0.375, 0], 0.007)
    }
    box(walnut, [1.044, 0.057, 0.063], [0, 0.367, 0], 0.006)
    for (let n = -3; n <= 3; n++)
      box(oak, [1.42, 0.044, 0.055], [0, 0.426, 0.067 * n], 0.008)
    box(0x9ea473, [0.549, 0.097, 0.429], [-0.351, 0.49, 0], 0.048)
    welt(-0.351, 0.49, 0, 0.272, 0.211, 0xccce98)
  }

  if (kind === 'tv') {
    legs(0.719, 0.16, 0.17, 0.036, dark)
    box(walnut, [1.65, 0.311, 0.46], [0, 0.302, 0], 0.033)
    box(0x302728, [1.55, 0.242, 0.032], [0, 0.302, 0.213], 0.015)
    for (const i of [-1, 1]) {
      for (let n = 0; n < 16; n++)
        box(0xcc9356, [0.021, 0.206, 0.009], [i * (0.303 + n * 0.03), 0.302, 0.225], 0.004)
      drum(0xd8a453, 0.025, 0.009, [0.218 * i, 0.302, 0.225], 0.025, [halfPi, 0, 0])
      for (const j of [-1, 1])
        tube(0x252327, 0.014, [[0.432 * i, 0.573, -0.008], [0.488 * i, 0.471, 0.128 * j]])
    }
    box(0x191920, [1.293, 0.745, 0.056], [0, 0.926, -0.012], 0.022)
    box(0x303443, [1.254, 0.701, 0.009], [0, 0.93, 0.016], 0.004)
    box(0xedb34a, [0.031, 0.006, 0.007], [0, 0.566, 0.016])
    for (const x of [-0.349, -0.242])
      box(0x3e4355, [x < -0.3 ? 0.098 : 0.022, 0.801, 0.003], [x, 0.93, 0.021], 0, [0, 0, -0.67])
  }

  if (kind === 'vanity') {
    legs(0.455, 0.145, 0.68, 0.037)
    box(oak, [1.1, 0.162, 0.48], [0, 0.695, 0], 0.032)
    for (const i of [-1, 1]) {
      box(cream, [0.507, 0.115, 0.035], [i * 0.259, 0.694, 0.221], 0.015)
      box(0xad7738, [0.096, 0.015, 0.012], [i * 0.259, 0.696, 0.234], 0.005)
      drum(0xb77b34, 0.012, 0.231, [i * 0.136, 0.885, -0.158])
    }
    drum(walnut, 0.365, 0.037, [0, 1.207, -0.157], 0.365, [halfPi, 0, 0])
    drum(0xc3dad8, 0.344, 0.007, [0, 1.207, -0.138], 0.344, [halfPi, 0, 0])
    add(new THREE.TorusGeometry(0.354, 0.013, 8, 48), 0xe9b66f, [0, 1.207, -0.137])
    for (const x of [-0.172, -0.119])
      box(0xeef3e8, [0.018, 0.216, 0.003], [x, 1.294, -0.134], 0, [0, 0, -0.57])
    vase(-0.401, 0.776, 0.024, 0xdf805d)
    drum(0x956445, 0.122, 0.022, [0.342, 0.788, 0.023])
    for (const [x, h, c] of [[0.296, 0.085, 0xf0ad92], [0.389, 0.125, 0xb1cebf]]) {
      drum(c, 0.041, h, [x, 0.799 + h / 2, 0.024])
      drum(0xd89e55, 0.023, 0.036, [x, 0.817 + h, 0.024])
    }
  }

  const group = new THREE.Group()
  if (parts.length) {
    const shape = mergeGeometries(parts)
    // Trim the splayed feet flat where they meet the floor.
    const vertices = shape.attributes.position
    for (let i = 0; i < vertices.count; i++) {
      if (vertices.getY(i) < 0.001) vertices.setY(i, 0)
    }
    const mesh = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }))
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
  }
  return group
}
