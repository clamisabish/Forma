export const aurora = `
vec3 paint(vec2 p){
  float a=phases.x*6.28,b=phases.y*6.28;
  vec2 z=turn((phases.w-.5)*1.5)*p;
  float haze=fbm(z*2.6+phases.z*17.);
  z+=.26*params.y*cos(3.8*z.yx+vec2(a,b)+haze);
  float xx=z.x+.15*sin(z.y*4.+b);
  float y=z.y+(.06+params.y*.12)*sin(4.*xx+a)+.11*cos(2.*z.y+xx*2.+b);
  float d=y+.16*sin(2.*xx-b);
  float field=.42+.23*sin(3.*xx+a+sin(3.*y))-.36*y+.21*(haze-.5);
  vec3 c=ramp(field);
  float n=2.+floor(4.*params.z);
  for(int i=0;i<6;i++){
    if(float(i)>=n)break;
    float k=float(i)/n;
    float h=d+.26-.57*k+.082*cos(5.*xx+k*5.+a)+.05*sin(y*4.+k*6.+b);
    float f=.025+.145*params.x+.035*cos(2.*xx+k*3.);
    float g=exp(-abs(h)/(max(.02,f)*(h>0.?2.1:.65)));
    float s=.5+.5*cos(k*5.+xx*3.+a);
    float beam=.87+.23*fbm(vec2(34.*xx+9.*y,y*2.)+k);
    vec3 tint=ramp(.42+.52*s);
    c=mix(c,tint,g*(.55+.36*s)*beam)+pal[4]*g*g*.072*light.z;
  }
  vec2 blob=p-(phases.xy-.5)*1.3;
  return c*(.54+.55*haze)+pal[3]*.25*exp(-6.*dot(blob,blob));
}`
