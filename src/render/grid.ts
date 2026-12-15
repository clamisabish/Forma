import { BufferGeometry, BufferAttribute } from 'three'
export function grid(nx: number, ny: number, point: (u: number, v: number) => number[], loop = false) {
  const n = (nx + 1) * (ny + 1),
    pos = new Float32Array(n * 3),
    uv = new Float32Array(n * 2),
    ix = new Uint32Array(nx * ny * 6)
  let k = 0
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const a = j * (nx + 1) + i,
        b = a + nx + 1
      pos.set(point(i / nx, j / ny), a * 3)
      uv.set([i / nx, j / ny], a * 2)
      if (i < nx && j < ny) {
        ix.set([a, a + 1, b, b, a + 1, b + 1], k)
        k += 6
      }
    }
  const g = new BufferGeometry()
  g.setIndex(new BufferAttribute(ix, 1))
  g.setAttribute('position', new BufferAttribute(pos, 3))
  g.setAttribute('uv', new BufferAttribute(uv, 2))
  g.computeVertexNormals()
  if (loop) {
    const ns = g.attributes.normal.array
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i < 3; i++) {
        const a = j * (nx + 1) * 3 + i,
          b = a + nx * 3
        ns[a] = ns[b] = (ns[a] + ns[b]) / 2
      }
  }
  return g
}
