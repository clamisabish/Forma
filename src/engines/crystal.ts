import type { forms } from '../crystalForms'

// Compile one distance field per family, keeping the inner ray loop branch-free.
// All distances are in the same world space as the camera and studio lights.
const shapes: Record<(typeof forms)[number], string> = {
  扭转光环: `
float scene(vec3 p){
  float a=atan(p.y,p.x);
  float lobes=2.+floor(params.z*3.+.5);
  float wave=sin(lobes*a+phase);
  float radius=.447+(.028+.041*phases.z)*wave;
  vec2 v=vec2(length(p.xy)-radius,p.z-.113*sin(2.*a+phase)-.042*wave);
  v=turn(a*lobes*.5+.85*sin(a*2.+phase)*params.y+phase+params.y*2.1)*v;
  vec2 b=vec2(.107+.117*params.x,.05+.04*phases.w);
  float edge=.025+.017*phases.z;
  vec2 q=abs(v)-b+edge;
  return (length(max(q,0.))+min(max(q.x,q.y),0.)-edge)*.62;
}`,
  六棱晶簇: `
float scene(vec3 p){
  float d=3.;
  for(int j=0;j<8;j++){
    if(j>=bodyCount)break;
    vec3 v=localPoint(p,j);
    float size=centres[j].w;
    v.xz=turn(phase+float(j)*1.73)*v.xz;
    vec2 q=vec2(sqrt(v.x*v.x+.0026*.0026),abs(v.z));
    float r=.27*size;
    float hex=crease(q.x,dot(q,vec2(.5,.8660254)),.0026);
    // Hexagonal shafts with six sloping facets at both ends.
    float cap=.8*hex+.6*abs(v.y)-.6*size;
    float cut=crease(hex-r,cap,.0028);
    d=min(d,crease(cut,abs(v.y)-size*.942,.0025)-.006);
  }
  return d;
}`,
  液态玻璃: `
float scene(vec3 p){
  float d=3.;
  float softness=.026+.29*params.x;
  for(int j=0;j<10;j++){
    if(j>=bodyCount)break;
    float b=length(p-centres[j].xyz)-centres[j].w;
    float k=max(softness-abs(d-b),0.)/softness;
    d=min(d,b)-.25*k*k*softness;
  }
  return d;
}`,
  棱镜扇: `
float scene(vec3 p){
  float d=3.;
  for(int j=0;j<10;j++){
    if(j>=bodyCount)break;
    vec3 v=localPoint(p,j);
    float width=.36/float(bodyCount);
    vec3 q=abs(v)-vec3(width,centres[j].w,.125)+.014;
    d=min(d,length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-.014);
  }
  return d;
}`,
  切面宝石: `
float scene(vec3 p){
  float d=3.;
  for(int j=0;j<6;j++){
    if(j>=bodyCount)break;
    vec3 v=localPoint(p,j);
    v.xz=turn(phase*.46+params.y*.96)*v.xz;
    float radius=centres[j].w;
    float width=clamp(radius*.009,.0017,.004);
    vec3 q=sqrt(v*v+width*width);
    float crown=(q.x+q.y+q.z)*.57735027-.705*radius;
    float cut=crease(q.x,crease(q.y,q.z,width),width)-(.97-.34*params.x)*radius;
    float bevel=crease(crease(q.x+q.y,q.y+q.z,width),q.z+q.x,width)*.707107-.768*radius;
    d=min(d,crease(crease(crown,cut,width),bevel,width)-.026*radius);
  }
  return d;
}`,
}
const globals = `
uniform vec4 centres[10],rotations[10];
uniform int bodyCount;
uniform float frameScale;
float phase;
// C1 intersection of two planes. Keep the flat part of each facet exact.
// A real, narrow bevel gives glancing rays a continuous change of normal.
float crease(float a,float b,float width){
  float w=max(0.,width-abs(a-b));
  return max(a,b)+.25*w*w/width;
}
vec3 localPoint(vec3 p,int i){
  vec4 frame=rotations[i];
  p-=centres[i].xyz;
  p.xy=mat2(frame.xy,-frame.y,frame.x)*p.xy;
  p.yz=mat2(frame.zw,-frame.w,frame.z)*p.yz;
  return p;
}
`

const optics = `
vec3 gradientAt(vec3 p){
  vec2 e=vec2(.0002,0.);
  vec3 g=vec3(scene(p+e.xyy)-scene(p-e.xyy),scene(p+e.yxy)-scene(p-e.yxy),scene(p+e.yyx)-scene(p-e.yyx));
  return g*inversesqrt(max(dot(g,g),1e-16));
}
float gauss(float x){return exp(-x*x);}
vec3 backdrop(vec2 p){
  float k=sat(.41+.25*p.x+.27*p.y);
  vec3 low=mix(pal[0]*.62,pal[1],k*k*.93);
  vec2 v=p-vec2(.18,-.09);
  float pool=exp(-1.64*dot(v,v));
  float haze=gauss((p.y+.23+.24*p.x)*2.85)*gauss((p.x-.44)*1.42);
  low+=pal[2]*(.18*pool+.21*haze)+pal[3]*.07*pool;
  float soft=gauss((p.x-.22)*1.2)*gauss((p.y-.32)*1.8);
  vec3 ivory=mix(pal[4],vec3(.94,.96,1.),.45);
  vec3 day=mix(pal[1],ivory,sat(.49+.36*p.y+.42*soft+.08*p.x));
  return mix(low,day,phases.y<.33?.94:0.);
}
// Two broad softboxes and a thin reflector. The colour bands are continuous
// in direction, so convex and concave regions sample different parts of the set.
vec3 studio(vec3 r,vec3 x,float blur){
  vec2 axis=normalize(L.xy);
  vec3 v=normalize(r+x*.68);
  float u=dot(v.xy,axis), k=dot(v.xy,vec2(-axis.y,axis.x));
  float h=k+.38*v.z-.18*u;
  float t=.42+.38*sin(4.45*h+phase*.58)+.14*cos(u*6.+v.z);
  vec3 c=ramp(mix(t,.57,.49*blur))*(.93+.16*u);
  float key=gauss((u-.51)/(.117+.38*blur));
  float edge=gauss((h-.22)/(.024+.24*blur));
  float bounce=gauss((k+.61)/(.064+.28*blur));
  c+=mix(pal[3],vec3(1.),.63)*light.x*(.85*key+1.03*edge)*(1.-.59*blur);
  c+=pal[3]*bounce*.62*light.y;
  c*=1.-.82*gauss((u+.37)/(.17+.19*blur))*(1.-blur);
  float streak=gauss((k-.47*u-.04)/(.027+.22*blur));
  c+=pal[4]*streak*.69*(1.-blur);
  return c;
}

// Find the back face from inside. The negative SDF measures free distance
// within the dielectric. One internal reflection is allowed before falling back.
vec3 throughGlass(vec3 p,vec3 n,vec3 rd,out float path){
  vec3 ray=refract(rd,n,1./mat.w);
  vec3 x=p-n*.0025;
  path=0.;
  vec3 exitRay=ray;
  float trapped=0.;
  for(int bounce=0;bounce<2;bounce++){
    bool hit=false;
    for(int j=0;j<32;j++){
      float d=-scene(x);
      if(d<.00008){hit=true;break;}
      path+=d;
      x+=ray*d;
    }
    if(!hit){exitRay=ray;break;}
    vec3 m=gradientAt(x);
    exitRay=refract(ray,-m,mat.w);
    if(dot(exitRay,exitRay)>.5)break;
    ray=reflect(ray,m);
    exitRay=ray;
    x-=m*.003;
    trapped+=.19;
  }
  float rough=mat.x;
  vec3 s=studio(exitRay,x,rough);
  float dispersion=.013*(1.-rough)*(mat.w-1.)*2.;
  vec3 shift=vec3(dispersion,-dispersion*.65,0.);
  s.r=studio(exitRay+shift,x,rough).r;
  s.b=studio(exitRay-shift,x,rough).b;
  vec3 beer=exp(-min(path,2.)*(1.-pal[2])*.86);
  return mix(s,backdrop(x.xy+.44*exitRay.xy),.1+.37*rough)*beer*(1.-trapped);
}

vec3 paint(vec2 p){
  p*=frameScale;
  phase=phases.x*6.283185;
  vec3 bg=backdrop(p);
  float yaw=(phases.w-.5)*.87,tilt=(phases.z-.5)*.84;
  mat2 r=turn((phases.y-.5)*1.38);
  mat3 basis=mat3(1.,0.,0.,0.,cos(tilt),sin(tilt),0.,-sin(tilt),cos(tilt))
             *mat3(cos(yaw),0.,sin(yaw),0.,1.,0.,-sin(yaw),0.,cos(yaw))
             *mat3(r[0],0.,r[1],0.,0.,0.,1.);
  float distanceToCamera=2.95+.18*view.w;
  vec3 ro=basis*vec3(0.,0.,distanceToCamera);
  vec3 rd=basis*normalize(vec3(p,-(.9+.05*phases.w)*distanceToCamera));
  float b=dot(ro,rd);
  float disc=b*b-dot(ro,ro)+1.35;
  if(disc<0.)return bg;
  float t=-b-sqrt(disc);
  float farT=-b+sqrt(disc);
  bool hit=false;
  float proximity=1.;
  for(int i=0;i<124;i++){
    vec3 x=ro+t*rd;
    float d=scene(x);
    proximity=min(proximity,d);
    if(d<.00008){hit=true;break;}
    t+=d;
    if(t>farT)break;
  }
  if(!hit){
    if(proximity<.003) edgeRisk=true;
    return bg+pal[3]*.026*exp(-13.*proximity);
  }
  vec3 x=ro+t*rd;
  vec3 n=gradientAt(x);
  vec3 normal=n*basis;
  vec3 eye=(-rd)*basis;
  float nv=sat(dot(normal,eye));
  if(nv<.24)edgeRisk=true;
  float nl=dot(normal,L);
  float fres=pow(1.-nv,3.4);
  vec3 R=reflect(-eye,normal);
  float ao=.62+.38*sat(scene(x+n*.075)/.059);
  float shade=1.,march=.012;
  for(int j=0;j<9;j++){
    float d=scene(x+n*.005+(basis*L)*march);
    shade=min(shade,10.*d/march);
    march+=clamp(d,.014,.113);
  }
  shade=sat(shade);
  float rough=mat.x;
  vec3 ref=studio(R,x*basis,rough);
  float path=0.;
  vec3 body=ramp(.39+.215*nl+.13*p.x+.135*p.y+.09*normal.y);
  body*=.42+.64*light.y+.63*light.x*shade*sat(nl);
  if(mat.z>.001){
    vec3 transmitted=throughGlass(x,n,rd,path);
    body=mix(body,transmitted,mat.z);
  }
  float reflection=.1+.71*mat.y+.54*fres+.22*mat.z;
  vec3 c=mix(body,ref,sat(reflection))*(.82+.18*shade)*ao;
  float rim=pow(1.-nv,5.)*.79+pow(1.-nv,2.)*.22;
  // Grazing highlights are driven by the key and a second softbox, including
  // a narrow strip across the front face of highly polished dielectrics.
  float strip=gauss((R.x+.39*R.y-.5)/(.027+.2*rough));
  float pin=gauss((R.x+.39*R.y-.442)/(.008+.08*rough));
  float side=gauss((R.y-.22*R.x+.74)/(.028+.16*rough));
  vec3 reflectedLight=mix(pal[4],vec3(1.),.64);
  c+=reflectedLight*(.34*strip+.16*pin+.33*side)*(1.-rough)*light.x;
  c+=mix(pal[3],vec3(1.),.54)*light.z*rim;
  c+=pal[3]*light.z*mat.z*.16*gauss((nv-.24)*5.);
  c+=light.x*shade*mix(pal[4],vec3(1.),.67)*highlight(normal,eye)*.83;
  if(kind==7.)c+=.127*cos(vec3(.4,2.5,4.5)+nv*7.+path*6.)*(1.-nv);
  if(kind==4.)c+=.018*sin(1700.*x.y);
  return c*1.12;
}`

export function glass(form: (typeof forms)[number]) {
  return globals + shapes[form] + optics
}
