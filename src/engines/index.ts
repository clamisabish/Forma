import { common } from '../render/shaders'
import type { Engine } from '../model'
import { flow } from './flow'
import { aurora } from './aurora'
import { terrain } from './terrain'
import { glass } from './crystal'
import { crystal as plates } from './legacyGlass'
import { forms, classic } from '../crystalForms'
import { field } from './field'
const domain =
  common +
  `
uniform vec4 params,phases,view;
uniform float quality;
#ifdef GLASS_AA
bool edgeRisk;
#endif
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
float noise2(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){
  float s=0.,amp=.52;
  for(int i=0;i<5;i++){
    s+=amp*noise2(p);
    p=mat2(1.58,1.28,-1.28,1.58)*p+31.4;
    amp*=.49;
  }
  return s;
}
`
const end = `
void main(){
  vec2 p=turn(-view.z)*(screen()-view.xy);
  p*=mix(1.55,.65,params.w)*max(1.,pow(1.45*res.y/res.x,.58));
  vec3 c;
  #ifdef GLASS_AA
  // The SDF silhouette is inside a fullscreen triangle. Hardware MSAA alone
  // cannot antialias it. Rotate subpixel positions with the camera, never tiles.
  mat2 footprint=turn(-view.z)*(mix(1.55,.65,params.w)*max(1.,pow(1.45*res.y/res.x,.58))/res.y);
  edgeRisk=false;
  vec3 sum=vec3(0.),lo=vec3(2.),hi=vec3(0.);
  bool interactive=quality<40.;
  int initial=interactive?1:4;
  int samples=initial;
  float weight=0.;
  // Rotated four-point pattern followed by a symmetric, low-discrepancy refinement.
  const vec2 taps[8]=vec2[8](vec2(.375,.125),vec2(-.125,.375),
    vec2(.03125,.21875),vec2(.21875,-.03125),vec2(.46875,-.28125),
    vec2(.28125,.46875),vec2(.15625,-.53125),vec2(.53125,.15625));
  for(int i=0;i<16;i++){
    if(i>=samples)break;
    int tap=interactive?max(i-1,0):i;
    vec2 sub=(interactive&&i==0)?vec2(0.):taps[tap/2]*((tap%2)==0?1.:-1.);
    vec3 value=min(paint(p+footprint*sub),vec3(1.25));
    lo=min(lo,value);
    hi=max(hi,value);
    float w=exp(-2.25*dot(sub,sub));
    sum+=value*w;
    weight+=w;
    if(i==initial-1){
      vec3 spread=hi-lo;
      if(edgeRisk||max(spread.r,max(spread.g,spread.b))>.055)
        samples=interactive?5:16;
    }
  }
  c=sum/weight;
  #else
  c=paint(p);
  #endif
  float key=.5+.5*sin(dot(p,L.xy)*4.+phases.y*6.);
  float shine=pow(key,1.+(1.-mat.x)*5.);
  c*=.56+.46*light.y+light.x*(.17+.32*key);
  c+=pal[4]*shine*(.035+mat.y*.074+mat.z*.058)*light.z;
  c=mix(c,sky(p*mat.w),.1*mat.z);
  gl_FragColor=vec4(finish(c),1.);
}`
export const glassShaders: Record<string, string> = Object.fromEntries([
  ...forms.map((f) => [f, '#define GLASS_AA\n' + domain + glass(f) + end]),
  [classic, '#define GLASS_AA\n' + domain + plates + end],
])
export const fields: Partial<Record<Engine, string>> = {
  Flow: domain + flow + end,
  Aurora: domain + aurora + end,

  Field: domain + field + end,
  Terrain: domain + terrain + end,
}
