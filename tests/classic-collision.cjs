// Detect proper crossings, including folds within one sheet. The shared seam
// and vertices incident to the same edge are contacts, not penetrations.
const assert = require('node:assert/strict')
const { Ray, Vector3 } = require('three')
const ray = new Ray(),
  hit = new Vector3()
function pierced(a, b, tri) {
  ray.origin.copy(a)
  ray.direction.subVectors(b, a)
  if (!ray.intersectTriangle(tri[0], tri[1], tri[2], false, hit)) return false
  const d = ray.origin.distanceToSquared(hit)
  return d > 1e-16 && d < ray.direction.lengthSq() * (1 - 1e-9)
}
function crosses(a, b) {
  for (let i = 0; i < 3; i++)
    if (pierced(a[i], a[(i + 1) % 3], b) || pierced(b[i], b[(i + 1) % 3], a)) return true
  return false
}
// Build a hierarchy over the indexed grid, splitting the larger parameter extent.
function tree(g) {
  const p = g.attributes.position,
    index = g.index
  const vertices = Array.from({ length: p.count }, (_, i) => new Vector3().fromBufferAttribute(p, i))
  function build(x, y, w, h) {
    if (w > 1 || h > 1) {
      const k = Math.floor(Math.max(w, h) / 2)
      const left = w >= h ? build(x, y, k, h) : build(x, y, w, k)
      const right = w >= h ? build(x + k, y, w - k, h) : build(x, y + k, w, h - k)
      return {
        left,
        right,
        size: w * h,
        x0: Math.min(left.x0, right.x0),
        x1: Math.max(left.x1, right.x1),
        y0: Math.min(left.y0, right.y0),
        y1: Math.max(left.y1, right.y1),
        z0: Math.min(left.z0, right.z0),
        z1: Math.max(left.z1, right.z1),
      }
    }
    const offset = 6 * (y * nx + x)
    const [a, b, c, d] = [0, 1, 2, 5].map((k) => vertices[index.getX(offset + k)])
    return {
      x,
      y,
      size: 1,
      faces: [
        [a, b, c],
        [c, b, d],
      ],
      x0: Math.min(a.x, b.x, c.x, d.x),
      x1: Math.max(a.x, b.x, c.x, d.x),
      y0: Math.min(a.y, b.y, c.y, d.y),
      y1: Math.max(a.y, b.y, c.y, d.y),
      z0: Math.min(a.z, b.z, c.z, d.z),
      z1: Math.max(a.z, b.z, c.z, d.z),
    }
  }
  const nx = 6 * quality
  // A periodic grid duplicates its first column at u=1 for texture coordinates.
  // Verify that it closes exactly before sharing the geometric vertex IDs.
  for (let row = 0; row < vertices.length; row += nx + 1) {
    assert.ok(vertices[row].equals(vertices[row + nx]), 'open angular seam')
    vertices[row + nx] = vertices[row]
  }
  return build(0, 0, nx, quality)
}
function intersects(a, b, self) {
  if (a === b)
    return (
      a.size > 1 &&
      (intersects(a.left, a.left, true) ||
        intersects(a.left, a.right, true) ||
        intersects(a.right, a.right, true))
    )
  if (a.x0 > b.x1 || b.x0 > a.x1 || a.y0 > b.y1 || b.y0 > a.y1 || a.z0 > b.z1 || b.z0 > a.z1)
    return false
  if (a.size > 1 && a.size >= b.size) return intersects(a.left, b, self) || intersects(a.right, b, self)
  if (b.size > 1) return intersects(a, b.left, self) || intersects(a, b.right, self)
  return a.faces.some((t) =>
    b.faces.some((u) => (!self || !t.some((v) => u.includes(v))) && crosses(t, u))
  )
}
const quality = Number(process.argv[2] || 26)
const count = Number(process.argv[3] || 36)
;(async () => {
  const server = await (
    await import('vite')
  ).createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' })
  try {
    const { bloom } = await server.ssrLoadModule('/src/engines/legacyBloom.ts')
    const { base } = await server.ssrLoadModule('/src/model.ts')
    const inputs = require('./classic-inputs.cjs')
    let collisions = [],
      pairs = 0
    for (let i = 0; i < count; i++) {
      const [seed, ...params] = inputs[i % inputs.length]
      const id = i < 2 * inputs.length ? seed : seed + '-' + i
      const [bend, twist, detail] =
        i < inputs.length
          ? params
          : i < 2 * inputs.length || i % 3 === 0
            ? [100, 100, 100]
            : [(i * 47) % 101, (i * 29) % 101, (i * 73) % 101]
      const gs = bloom({ ...base, shape: { ...base.shape, id, bend, twist, detail } }, quality)
      const trees = gs.map(tree)
      const clashes = []
      for (let a = 0; a < trees.length; a++) {
        for (let b = a; b < trees.length; b++) {
          pairs++
          if (intersects(trees[a], trees[b], a === b)) clashes.push([a, b])
        }
      }
      if (clashes.length)
        collisions.push({
          id,
          bend,
          twist,
          detail,
          pairs: clashes.map((pair) => pair.join('/')).join(' '),
        })
      gs.forEach((g) => g.dispose())
    }
    console.log({ quality, count, pairs, failed: collisions.length })
    if (collisions.length) console.log(collisions.slice(0, 12))
    assert.equal(collisions.length, 0)
  } finally {
    await server.close()
  }
})()
