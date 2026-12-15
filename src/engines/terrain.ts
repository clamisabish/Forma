export const terrain = `
// Staggered height-field strips. Local slope controls the windward and lee faces.
float ridge(float x,float k){
  float a=phases.x*6.28,b=phases.y*6.28;
  float u=x+params.y*(k-.5)*1.6;
  float dune=.14*sin(u*(3.+phases.w*2.)+a+4.*k)+.061*cos(7.*u+b-k*5.);
  float mountain=fbm(vec2(u*3.,k*15.)+b)-.5;
  return .23-k*.73+(.44+params.x)*(dune+(.004+pow(params.z,2.)*.28)*mountain);
}
vec3 paint(vec2 p){
  vec3 c=mix(pal[3],pal[1],smoothstep(-.05,.77,p.y));
  c+=.17*pal[4]*exp(-6.*length(p-.44*L.xy));
  float n=5.+floor(phases.z*5.);
  for(int i=0;i<10;i++){
    if(float(i)>=n)break;
    float k=float(i)/(n-1.);
    float x=p.x*(1.5-k*.64);
    float h=ridge(x,k);
    float depth=h-p.y;
    float radius=.036+.11*max(0.,depth);
    float slope=(ridge(x+radius,k)-ridge(x-radius,k))/(2.*radius);
    float v=max(depth,0.);
    float wind=sin(x*5.+k*4.+phases.w*6.+depth*4.);
    vec3 normal=normalize(vec3(-slope*.56+wind*.85,.42+v*3.,.55-v*4.));
    float diffuse=dot(normal,L);
    float rim=exp(-22.*v);
    float pattern=.01*cos(v*320.+x*9.)*rim;
    float tone=.08+.41*(1.-k)+.25*diffuse+.24*rim+.095*wind+pattern;
    vec3 color=ramp(tone)+pal[4]*light.z*.08*rim;
    color=mix(color,pal[4],pow(1.-k,3.)*.46);
    c=mix(c,color,smoothstep(-.001,.001+.016*pow(1.-k,5.),depth));
  }
  return c;
}`
