export const vertex = `
varying vec3 P,N;
varying vec2 st;
void main(){
  P=(modelMatrix*vec4(position,1.)).xyz;
  N=mat3(modelMatrix)*normal;
  st=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
export const common = `
uniform vec3 pal[5],L;
uniform vec4 mat,light;
uniform float warmth,grain,glow,layer,kind;
uniform vec2 res,offset;
varying vec3 P,N;
varying vec2 st;
float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
vec2 pixel(){return gl_FragCoord.xy+offset;}
vec2 screen(){return (pixel()-.5*res)/res.y;}
vec3 ramp(float x){
  float f=clamp(x,0.,.99999)*4.;
  int k=int(f);
  return mix(pal[k],pal[k+1],fract(f));
}
vec3 finish(vec3 c){
  c=max(c,0.);
  vec3 d=max(c-.82,0.);
  c=min(c,vec3(.82))+d/(1.+d*4.6);
  c*=vec3(1.+warmth*.11,1.,1.-warmth*.13);
  float noise=(hash(pixel())+hash(pixel()+39.)-1.)*(.007+.047*grain);
  return c+noise;
}
// GGX distribution and Schlick masking for a finite-sized studio light.
float highlight(vec3 normal,vec3 eye){
  float nl=sat(dot(normal,L)),nv=sat(dot(normal,eye));
  float nh=sat(dot(normal,normalize(eye+L)));
  float vh=sat(dot(eye,normalize(eye+L)));
  float rough=.24+.73*mat.x,alpha2=pow(rough,4.);
  float den=nh*nh*(alpha2-1.)+1.;
  float D=alpha2/(3.14159*den*den);
  float k=(rough+1.)*(rough+1.)*.125;
  float G=nl/(nl*(1.-k)+k)/(nv*(1.-k)+k);
  float f0=mix(pow((mat.w-1.)/(mat.w+1.),2.),.72,mat.y);
  float F=f0+(1.-f0)*pow(1.-vh,5.);
  return min(.82,.25*D*G*F);
}
vec3 sky(vec2 p){
  float a=exp(-1.7*dot(p-.32*L.xy,p-.32*L.xy));
  return mix(pal[0]*.65,pal[1],a*.48)+pal[2]*.045*a;
}
`
export const background =
  common +
  `
void main(){gl_FragColor=vec4(finish(sky(screen())),1.);}`
export const surface =
  common +
  `
uniform float bloomKind;
uniform sampler2D depthMap;
uniform mat4 shadowVP;
float visibility(vec3 n){
  vec3 z=(shadowVP*vec4(P+n*.012,1.)).xyz*.5+.5;
  float occ=0.;
  if(bloomKind>=0.){
    float valid=1.-smoothstep(.46,.5,max(abs(z.x-.5),abs(z.y-.5)));
    float theta=hash(pixel())*6.28;
    vec2 dir=vec2(cos(theta),sin(theta));
    for(int i=0;i<28;i++){
      dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
      float delta=z.z-textureLod(depthMap,z.xy+dir*.00143*sqrt(float(i)),0.).r;
      occ+=smoothstep(.0008,.013,delta);
    }
    occ*=valid/28.;
  }else{
  for(int i=0;i<14;i++){
    float a=float(i)*2.4+hash(pixel())*6.28;
    vec2 d=vec2(cos(a),sin(a))*.003*sqrt(float(i));
    float delta=z.z-textureLod(depthMap,z.xy+d,0.).r;
    occ+=smoothstep(.001,.014,delta);
  }
  occ/=14.;
  }
  return 1.-occ;
}

void main(){
  vec3 V=normalize(cameraPosition-P);
  vec3 n=normalize(N);
  n=faceforward(n,-V,n);
  float nv=sat(dot(n,V)),nl=dot(n,L);
  float v=st.y;
  float edge=pow(v,72.);
  float fres=pow(1.-nv,3.);
  float h=dot(normalize(L+V),n);
  float spec=pow(sat(h),mix(112.,9.,mat.x));
  vec3 R=reflect(-V,n);
  float sheen=pow(1.-abs(dot(R,normalize(vec3(.2,.84,.49)))),mix(14.,3.,mat.x));
  float vis=visibility(n);
  if(bloomKind>=0.){
    bool belt=bloomKind==5.||bloomKind==1.;
    if(bloomKind==3.)vis=.4+.6*vis;
    if(belt)vis=.18+.82*vis;
    float lip=belt?abs(2.*v-1.):v;
    float depth=belt?.935-.21*abs(2.*v-1.):smoothstep(.07,1.,v);
    if(bloomKind==4.){
      vec2 uv=st*2.-1.;
      lip=sqrt(max(.0,dot(uv,uv)-uv.x*uv.x*uv.y*uv.y));
      depth=.28+.72*smoothstep(.08,1.,v);
    }
    if(bloomKind==3.)depth=sqrt(v);
    float rim=pow(lip,belt?42.:75.);
    float soft=pow(lip,belt?2.:3.);
    float key=.5+.5*nl;
    float facing=pow(1.-nv,2.25);
    float occlusion=(.55+.45*depth)*(.68+.32*vis);
    float distanceLight=.085*P.y-.087*P.x+.065*sin(P.x*2.4+P.y*.88+layer*3.);
    float dye=.03+.28*depth+.225*soft+.195*key+.09*vis+.1*facing+distanceLight+.05*layer;
    if(bloomKind==5.)dye+=.048;
    if(bloomKind==3.)dye+=.088*(1.-v*v);
    vec3 base=ramp(dye-.211+.038*soft);
    vec3 c=base*(.29+.55*light.y+.74*light.x*key*(.25+.75*vis))*occlusion;
    vec3 accent=mix(pal[3],pal[4],.28+.72*soft);
    float silk=pow(sat(1.-abs(dot(R,normalize(vec3(.45,.78,.42))))),mix(9.,2.8,mat.x));
    float shine=(.13*spec+.34*highlight(n,V))*vis;
    float specular=shine+.082*silk*(1.-.6*mat.y)+.04*sheen;
    c+=mix(base,pal[4],.6)*specular*(.28+light.x)*occlusion;
    float f0=pow((mat.w-1.)/(mat.w+1.),2.);
    float strip=pow(sat(1.-abs(R.y-.25)),mix(22.,3.,mat.x));
    vec3 env=ramp(.4+.26*sin(R.y*4.+R.x*1.8)+.21*R.z)+strip*pal[4]*.63;
    vec3 T=refract(-V,n,1./mat.w);
    vec3 through=mix(ramp(.42+.32*sin(T.y*5.+T.x*2.+P.y*2.)),sky(T.xy+screen()*.45),mat.x*.74);
    vec3 reflection=env*(.42+.58*vis)*(.38+light.x)*occlusion;
    c=mix(c,reflection,mat.y*.64);
    c=mix(c,through*occlusion+reflection*(f0+facing),mat.z*.58);
    c+=light.z*accent*(.34*facing+.27*rim+.075*soft)*(.45+.55*vis);
    if(kind==7.)c+=.087*vec3(cos(nv*9.),cos(nv*9.+2.),cos(nv*9.+4.))*(1.-nv);
    float fiber=kind==4.?1750.:940.;
    c+=sin(v*fiber+2.*sin(P.y*18.))*(kind==4.?.027:.006)*(1.-smoothstep(1.,3.,fwidth(v)*fiber));
    gl_FragColor=vec4(finish(c),1.);
    return;
  }
  float silk=sin(v*840.+2.*sin(P.y*22.))*.006*(1.-smoothstep(.001,.004,fwidth(v)));
  float t=-.17+.56*pow(v,4.)+.24*nl+.13*nv+.15*P.y-.21*P.x+.102*sin(P.x*3.+layer*4.)+silk+.11*vis;
  float ao=smoothstep(.02,.95,v);
  vec3 c=ramp(t+fres*.19+edge*.18);
  c*=vec3(.11+.55*light.y+.26*ao+.47*light.x*(nl+.6)*vis);
  c+=pal[4]*((.2*spec+.32*highlight(n,V))*vis+.11*sheen)*(light.x+.4)*ao;
  c+=mix(pal[3],pal[4],v)*light.z*(.37*fres+.4*edge);
  // Studio strips, Fresnel and roughness-dependent environment response.
  float f0=pow((mat.w-1.)/(mat.w+1.),2.);
  float strip=pow(sat(1.-abs(R.y-.25)),mix(40.,3.,mat.x));
  vec3 env=ramp(.35+.33*sin(R.y*6.+R.x*2.)+.23*R.z)+strip*pal[4];
  vec3 T=refract(-V,n,1./mat.w);
  vec3 through=mix(ramp(.45+.38*sin(T.y*6.+T.x*2.+P.y*2.)),sky(T.xy+screen()*.45),mat.x);
  vec3 reflection=env*(.32+.75*vis)*(.55+light.x);
  c=mix(c,reflection,mat.y*.81);
  c=mix(c,through*(.5+.5*ao)+reflection*(f0+fres),mat.z*.72);
  if(kind==4.)c+=sin(st.y*2200.)*.035*(1.-smoothstep(.0004,.002,fwidth(st.y)));
  if(kind==7.)c+=.17*vec3(cos(nv*10.),cos(nv*10.+2.),cos(nv*10.+4.))*(1.-nv);
  c+=pal[4]*(.06+.32*mat.z+.15*mat.y+.25*f0)*strip*(1.-mat.x);
  gl_FragColor=vec4(finish(c),1.);
}`
