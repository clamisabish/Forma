export const flow = `
// Distort the coordinate chart before sampling nested wave fronts.
vec3 paint(vec2 p){
  float a=phases.x*6.28,b=phases.y*6.28;
  vec2 center=vec2(phases.z-.5,phases.w*.48-.24);
  vec2 d=p-center;
  float rot=params.y*2.75*exp(-dot(d,d)*3.)*(phases.x>.5?1.:-1.);
  vec2 z=turn(rot)*d+center;
  float x=z.x,y=z.y+.07*sin(4.*z.x+sin(4.*z.y+b)+a);
  vec3 c=sky(p);
  float n=3.+floor(params.z*7.);
  for(int i=0;i<10;i++){
    if(float(i)>=n)break;
    float k=float(i)/(n-1.);
    float h=.37-.83*k+(.085+.15*params.x)*sin(x*(2.+phases.z*2.)+a+k*3.3)
       +.082*cos(x*5.-2.4*k+b)+.17*x*cos(a+2.*k);
    float t=(h-y)*3.6;
    float mask=1.-smoothstep(-.004,.004,t);
    float v=max(t,0.);
    float crest=exp(-v*3.);
    float stripe=(.5+.5*cos(x*4.+v*3.5+b+k*3.));
    float soft=exp(-v*.95)*(.18+.65*stripe)+.12;
    float fine=sin(135.*v+12.*sin(v*3.))*exp(-v*4.)*.019*(1.-smoothstep(.01,.025,fwidth(v)));
    float tone=.04+.54*soft+.21*crest+.13*sin(v*1.7-3.*x+a)+fine;
    vec3 col=ramp(tone)*(.68+.34*stripe);
    col+=pal[4]*light.z*(.35*exp(-v*40.)+.14*pow(stripe,5.)*crest);
    c*=1.-.31*exp(-abs(t)*5.);
    c=mix(c,col,(1.-mask)*(.98-.24*mat.z));
  }
  return c;
}`
