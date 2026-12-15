export const crystal = `
// Sliced rounded glass volumes with a shared local frame.
float gap,n,phase,spin;
mat3 basis;
float boxSDF(vec3 p,vec3 b,float bevel){
  vec3 q=abs(p)-b+bevel;
  return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-bevel;
}
float indexAt(vec3 p){
  return clamp(floor(p.y/gap+n*.5),0.,n-1.)-(n-1.)*.5;
}
vec3 slab(vec3 p,float i){
  p.y-=gap*i;
  p.xz=turn(spin*i+phase)*p.xz;
  p.x+=.14*params.x*sin(i*1.25+phase);
  return p;
}
float scene(vec3 p){
  p=basis*p;
  float id=indexAt(p);
  vec3 v=slab(p,id);
  float size=.37+.1*phases.w+.048*cos(id+phase);
  float dist=boxSDF(v,vec3(size,gap*.395,size*.84),gap*(.12+.15*mat.x));
  if(phases.w<.23)dist=boxSDF(vec3(length(v.xz),v.y,0.),vec3(size,gap*.39,size),gap*.14);
  if(phases.w>.77)dist=boxSDF(v,vec3(size,gap*.39,size),gap*.31);
  if(phases.x<.25){
    float hole=phases.w<.23?length(v.xz)-size*.59:boxSDF(v,vec3(size*.57,1.,size*.47),gap*.13);
    float blend=max(gap*.12-abs(dist+hole),0.)/(gap*.12);
    dist=max(dist,-hole)+blend*blend*gap*.03;
  }
  // Limit steps near the next layer, even beyond the current slab.
  return min(dist,max(.012,max(abs(p.y)-gap*n*.5,gap*.59-abs(v.y))));
}
vec3 env(vec3 r,float id,float blur){
  float x=r.x*.68+r.z*.49+r.y*.87;
  float f=.5+.34*sin(6.*x+id*.64+1.3)+.14*cos(9.*r.z+phase);
  float strip=1.-smoothstep(.015,.05+blur*.27,abs(r.y+.51*r.x-.42));
  float strip2=exp(-abs(x+.55)*mix(48.,6.,blur));
  return ramp(f)*(.74+.2*r.y)+pal[4]*(strip*.74+strip2*.67);
}
vec3 paint(vec2 p){
  n=3.+floor(params.z*5.);
  gap=(.93+.19*phases.w)/n;
  phase=6.28*phases.x;spin=(params.y-.21)*1.24;
  float angle=(phases.y-.5)*1.78;
  float tilt=.3+.56*phases.z;
  mat2 rot=turn(angle);
  basis=mat3(1,0,0,0,cos(tilt),sin(tilt),0,-sin(tilt),cos(tilt))*mat3(rot[0],0.,rot[1],0.,0.,0.,1.);
  vec3 ro=vec3(0.,0.,3.);
  vec3 rd=normalize(vec3(p,-2.52));
  vec3 bg=mix(pal[0]*.73,pal[2],sat(.34+.5*dot(p,L.xy)))+.08*pal[3];
  bg*=1.-.42*exp(-8.*p.x*p.x-32.*(p.y+.5)*(p.y+.5));
  float t=2.;
  float bound=dot(rd,ro);
  float disc=bound*bound-8.;
  if(disc<0.)return bg;
  t=-bound-sqrt(disc);
  float farT=-bound+sqrt(disc);
  bool hit=false;
  for(int i=0;i<116;i++){
    vec3 x=ro+rd*t;
    float dist=scene(x);
    if(dist<.00018){hit=true;break;}
    t+=dist*.96;
    if(t>farT)break;
  }
  if(!hit)return bg;
  vec3 x=ro+rd*t;
  float id=indexAt(basis*x);
  vec2 e=vec2(.00036,0.);
  vec3 normal=normalize(vec3(scene(x+e.xyy)-scene(x-e.xyy),scene(x+e.yxy)-scene(x-e.yxy),scene(x+e.yyx)-scene(x-e.yyx)));
  vec3 R=reflect(rd,normal),T=refract(rd,normal,1./mat.w);
  float nv=sat(dot(-rd,normal));
  if(nv<.24)edgeRisk=true;
  float fres=pow(1.-nv,3.);
  float ao=sat(scene(x+normal*.055)/.055);
  float shadow=1.,march=.016;
  for(int j=0;j<12;j++){
    float d=scene(x+normal*.005+L*march);
    shadow=min(shadow,8.*d/march);
    march+=clamp(d,.012,.12);
  }
  float shade=(.73+.27*ao)*(.71+.29*sat(shadow));
  float thickness=gap*.74/max(.25,abs((basis*T).y));
  vec3 exitPoint=slab(basis*(x+T*thickness),id);
  vec3 refraction=env(normalize(T+exitPoint*1.5),id,mat.x);
  vec3 absorption=exp(-thickness*(1.-pal[2])*.95);
  refraction*=absorption;
  refraction=mix(refraction,bg,.22+.32*mat.x);
  vec3 gloss=env(R,id,mat.x);
  vec3 tint=ramp(.41+.21*dot(normal,L)+.23*id/n+.14*x.x);
  vec3 c=mix(tint,refraction,.78*mat.z)*shade;
  c=mix(c,gloss,.1+.44*mat.y+.4*fres);
  c+=light.z*(fres*.48+.07)*pal[4]+pow(sat(dot(R,L)),mix(90.,5.,mat.x))*pal[4]*light.x;
  c+=pal[4]*highlight(normal,-rd)*sat(shadow)*light.x*.58;
  return c;
}`
