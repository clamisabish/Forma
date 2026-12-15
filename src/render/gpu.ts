import {
  DepthTexture,
  WebGLRenderTarget,
  OrthographicCamera,
  MeshDepthMaterial,
  Matrix4,
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  PlaneGeometry,
  Vector2,
  Vector3,
  ShaderMaterial,
  Mesh,
  DoubleSide,
} from 'three'
import { arrangement, resolveForm } from '../crystalForms'
import { fields, glassShaders } from '../engines'
import { bloom } from '../engines/bloom'
import { bloomForms, resolveBloom } from '../bloomForms'
import type { Art } from '../model'
import { vertex, surface, background } from './shaders'
import { names } from '../materials'
import { stream } from '../random'

export const quad = 'void main(){gl_Position=vec4(position.xy,0.,1.);}'
export function createGPU() {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', {
    antialias: true,
    preserveDrawingBuffer: true,
    alpha: false,
  })
  if (!context) throw Error('WebGL 2 unavailable')
  const renderer = new WebGLRenderer({
    canvas,
    context,
    antialias: true,
    preserveDrawingBuffer: true,
    alpha: false,
  })
  const plane = new PlaneGeometry(2, 2)
  const post = new Scene()
  const buffer = new WebGLRenderTarget(1, 1, { samples: 4 })
  const bloomPass = new ShaderMaterial({
    vertexShader: quad,
    depthTest: false,
    depthWrite: false,
    uniforms: { tex: { value: buffer.texture }, scale: { value: new Vector2() }, amount: { value: 0 } },
    fragmentShader: `
      uniform sampler2D tex;
      uniform vec2 scale;
      uniform float amount;
      void main(){
        vec2 uv=gl_FragCoord.xy/vec2(textureSize(tex,0));
        vec3 src=texture2D(tex,uv).rgb;
        vec3 halo=vec3(0.);
        for(int i=1;i<=16;i++){
          float r=float(i)/16.,theta=float(i)*2.4;
          vec3 s=texture2D(tex,uv+vec2(cos(theta),sin(theta))*r*r*scale).rgb;
          halo+=max(s-.58,0.);
        }
        gl_FragColor=vec4(src+amount*.065*halo*(1.-src),1.);
      }`,
  })
  const pass = new Mesh(plane, bloomPass)
  pass.frustumCulled = false
  post.add(pass)
  const shadowBuffers = new Map<number, WebGLRenderTarget>()
  // Keep only the current preview geometry. Independent exports can outlive it.
  let cached: ReturnType<typeof bloom> = [],
    cachedKey = ''
  function prepare(a: Art, w: number, h: number, q: number) {
    const { shape: s, mat: m, light: l } = a,
      r = stream(s.id + 'view')
    const scene = new Scene()
    const bloomForm = a.engine === 'Bloom' ? resolveBloom(s) : null
    const portraitTurn = bloomForms.some((f) => f === bloomForm) && h > w * 1.18
    const dist = r.range(5.6, 9),
      height =
        (3.18 - s.zoom * 0.021) *
        Math.max(1, portraitTurn ? (0.88 * h) / w : Math.pow((1.58 * h) / w, 0.72))
    const camera = new PerspectiveCamera((360 / Math.PI) * Math.atan(height / 2 / dist), w / h, 0.1, 60)
    camera.position.z = dist
    const dir = (l.angle * Math.PI) / 180
    const size = q < 40 ? 512 : q < 90 ? 1024 : 2048
    const shadow =
      shadowBuffers.get(size) ??
      new WebGLRenderTarget(size, size, { depthTexture: new DepthTexture(size, size) })
    shadowBuffers.set(size, shadow)
    const lightCam = new OrthographicCamera(-2.7, 2.7, 2.7, -2.7, 0.1, 12)
    const rs = stream(s.id)
    const form = a.engine === 'Crystal' ? resolveForm(s) : null
    const u = {
      bloomKind: { value: bloomForms.findIndex((f) => f === bloomForm) },
      ...(form ? arrangement(s, form) : {}),
      params: { value: [s.bend / 100, s.twist / 100, s.detail / 100, s.zoom / 100] },
      phases: { value: [rs.unit(), rs.unit(), rs.unit(), rs.unit()] },
      view: { value: [s.x / 100 - 0.5, 0.5 - s.y / 100, (s.angle * Math.PI) / 180, dist] },
      quality: { value: q },
      depthMap: { value: shadow.depthTexture },
      shadowVP: { value: new Matrix4() },
      kind: { value: names.indexOf(m.name) },
      res: { value: new Vector2(w, h) },
      offset: { value: new Vector2() },
      pal: {
        value: a.color.colors.map(
          (c) => new Vector3(...[1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255))
        ),
      },
      mat: { value: [m.rough / 100, m.metal / 100, m.trans / 100, m.ior / 100] },
      grain: { value: m.grain / 100 },
      glow: { value: l.glow / 100 },
      warmth: { value: (l.warm - 50) / 50 },
      L: { value: new Vector3(Math.cos(dir), Math.sin(dir), 0.56).normalize() },
      light: { value: [l.power / 100, l.fill / 100, l.rim / 100, 0] },
    }
    const bg = new Mesh(
      plane,
      new ShaderMaterial({
        uniforms: u,
        vertexShader: quad,
        fragmentShader: form ? glassShaders[form] : (fields[a.engine] ?? background),
        depthTest: false,
        depthWrite: false,
      })
    )
    bg.frustumCulled = false
    bg.renderOrder = -5
    scene.add(bg)
    const reuse = a.engine === 'Bloom' && q >= 40 && q < 110
    const key = [q, s.id, s.bend, s.twist, s.detail, bloomForm].join('|')
    if (reuse && key !== cachedKey) {
      cached.forEach((g) => g.dispose())
      cached = bloom(a, q)
      cachedKey = key
    }
    const geos = reuse ? cached : a.engine === 'Bloom' ? bloom(a, q) : []
    const meshes = geos.map((g, i) => {
      const mesh = new Mesh(
        g,
        new ShaderMaterial({
          vertexShader: vertex,
          fragmentShader: surface,
          side: DoubleSide,
          uniforms: { ...u, layer: { value: geos.length === 1 ? 0.5 : i / (geos.length - 1) } },
        })
      )
      mesh.rotation.z = (s.angle * Math.PI) / 180 + (portraitTurn ? Math.PI / 2 : 0)
      mesh.position.set((s.x - 46) * 0.023, (50 - s.y) * 0.02, 0)
      scene.add(mesh)
      return mesh
    })
    lightCam.position.copy(u.L.value).multiplyScalar(6)
    lightCam.lookAt(0, 0, 0)
    const depth = new MeshDepthMaterial({ side: DoubleSide })
    if (geos.length) {
      scene.overrideMaterial = depth
      bg.visible = false
      renderer.setRenderTarget(shadow)
      renderer.render(scene, lightCam)
      renderer.setRenderTarget(null)
      u.shadowVP.value.multiplyMatrices(lightCam.projectionMatrix, lightCam.matrixWorldInverse)
      scene.overrideMaterial = null
      bg.visible = true
    }
    return {
      tile(x = 0, y = 0, tw = w, th = h) {
        u.offset.value.set(x, h - y - th)
        camera.setViewOffset(w, h, x, y, tw, th)
        if (renderer.domElement.width !== tw || renderer.domElement.height !== th)
          renderer.setSize(tw, th, false)
        if (renderer.getContext().isContextLost()) throw Error('显卡上下文丢失，请刷新页面')
        if (q >= 40 && l.glow) {
          buffer.setSize(tw, th)
          renderer.setRenderTarget(buffer)
          renderer.render(scene, camera)
          renderer.setRenderTarget(null)
          bloomPass.uniforms.scale.value.set((0.016 * h) / tw, (0.016 * h) / th)
          bloomPass.uniforms.amount.value = l.glow / 100
          renderer.render(post, camera)
        } else renderer.render(scene, camera)
        return renderer.domElement
      },
      dispose() {
        depth.dispose()
        for (const m of meshes) {
          if (!reuse) m.geometry.dispose()
          m.material.dispose()
        }
        bg.material.dispose()
      },
    }
  }
  return {
    prepare,
    dispose() {
      cached.forEach((g) => g.dispose())
      plane.dispose()
      buffer.dispose()
      bloomPass.dispose()
      shadowBuffers.forEach((b) => b.dispose())
      renderer.dispose()
    },
  }
}
