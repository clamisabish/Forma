export const field = `
vec3 paint(vec2 p){
  vec3 c=sky(p)*.59;
  float a=phases.x*6.28,b=phases.y*6.28;
  vec2 z=p;
  vec2 d=z-vec2(.38*cos(b),.14*sin(a));
  z+=turn(3.7*params.y*exp(-3.*dot(d,d)))*d-d;
  float count=10.+params.z*30.;
  float bundles=2.+floor(phases.z*3.);
  for(int i=0;i<4;i++){
    if(float(i)>=bundles)break;
    float k=float(i)/bundles;
    float x=z.x;
    float yy=z.y+(.12+.23*params.x)*sin(3.6*x+1.8*k+a)+.12*cos(x*6.-k*3.3+b)+.4*(k-.38);
    float width=.135+.49*pow(.5+.5*sin(x*3.+k*5.+b),1.35);
    float t=yy/width+.5;
    float coord=t*count;
    float aa=max(fwidth(coord),count/(width*res.y));
    float phase=coord*6.283185;
    float line=.265-.4*cos(phase)*exp(-6.*aa*aa)+.175*cos(2.*phase)*exp(-24.*aa*aa)-.04*cos(3.*phase)*exp(-54.*aa*aa);
    float envelope=smoothstep(-.02,.12,t)*(1.-smoothstep(.84,1.02,t));
    float q=.5+.5*cos(4.*x+3.*t+a+k*5.);
    vec3 col=ramp(.28+.46*q+.21*t);
    float dust=pow(.5+.5*sin(x*38.+floor(coord)*41.57),22.);
    float particles=phases.w>.62?.62+.86*dust:1.;
    c=c*(1.-envelope*.4)+envelope*(col*(line*particles*1.38+.1)+pal[4]*dust*line*.52*light.z);
  }
  if(phases.z>.88){
    float iso=fbm(z*2.+a)*count;
    c+=pal[2]*.13*(1.-smoothstep(.0,.018+fwidth(iso),abs(fract(iso)-.5)));
  }
  return c;
}`
