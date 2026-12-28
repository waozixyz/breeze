export default `
varying vec2 v;
uniform float aspect,t,portrait,lightPos;
uniform int mode;
uniform vec3 drops[6];
float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float mist(vec2 p){float f=0.;float a=.52;for(int i=0;i<6;i++){f+=a*noise(p);p=mat2(1.72,1.13,-1.13,1.72)*p+14.;a*=.5;}return f;}
float ridge(float x){return mist(vec2(x,12.3))+.037*noise(vec2(x*121.,3.));}
void main(){
 float grain=(hash(gl_FragCoord.xy)-.5)*.034;
 vec2 scale=vec2(aspect,1.);
 vec2 center=mix(vec2(.746,.55),vec2(.5,.31),portrait);
 vec2 p=(v-center)*scale;
 if(mode==1){
  float a=mist(3.*p+vec2(.016*t,0.));
  vec3 c=mix(vec3(.008,.078,.096),vec3(.29,.52,.39),a*.68+.55-.85*length(p));
  c+=vec3(.68,.4,.14)*exp(-4.*length(p-vec2(.08,.12)));
  for(int i=1;i<=3;i++){
   vec2 g=p*float(4+i*3)+vec2(float(i)*3.,-t*.04);
   float h=hash(floor(g));float d=length(fract(g)-.5-.35*sin(vec2(47.,77.)*h+.24*t));
   c+=vec3(1.,.84,.48)*smoothstep(.65,1.,h)*(.5*exp(-d*65.)+.085*exp(-d*8.));
  }
  gl_FragColor=vec4(c+grain,1.);return;
 }
 bool lake=mode==0;
 float horizon=mix(.47,.25,portrait);
 float depth=horizon-v.y;
 float day=lake?1.:smoothstep(.08,.76,lightPos);
 vec2 sun=lake?vec2(center.x,horizon+.15-.053*portrait):vec2(mix(.51,.91,lightPos)-.18*portrait,horizon+.12+.24*lightPos-.08*portrait);
 vec2 q=v;
 float wave=0.;float rings=0.;
 if(lake && depth>0.){
  vec2 grid=vec2(p.x,depth*15.)*33./(.65+depth*2.5);
  wave=noise(grid+vec2(0,t*.46))-.5+.48*(noise(grid*2.6-t*.32)-.5)+.22*(noise(grid*6.3+t*.53)-.5);
  for(int i=0;i<6;i++){
   float age=t-drops[i].z;
   float r=length((v-drops[i].xy)*vec2(aspect,2.45));
   float delta=r-.21*age;
   rings+=cos(158.*delta)*exp(-190.*delta*delta-1.25*age);
  }
  wave+=1.25*rings;
  q.y=horizon+depth+wave*(.017+depth*.32);
  q.x+=wave*(.01+.11*depth)/aspect;
 }
 vec2 s=(q-sun)*scale;float d=length(s);
 float y=max(0.,q.y-horizon);
 vec3 base=mix(vec3(.68,.46,.58),lake?vec3(1.,.84,.62):vec3(1.,.65,.39),day);
 vec3 top=mix(vec3(.045,.075,.21),lake?vec3(.11,.44,.54):vec3(.28,.24,.48),day);
 vec3 sky=mix(base,top,smoothstep(.01,.58,y));
 float cloud=mist(vec2(p.x*2.-t*.009,q.y*9.)+mist(q*3.));
 sky+=smoothstep(.45,.8,cloud)*vec3(.34,.25,.19)*(.4+day*.6);
 sky+=vec3(1.,.69,.33)*(.29*exp(-7.*d)+.35*exp(-25.*d));
 float radius=(lake?.057:.098)*(1.-.37*portrait);
 sky=mix(sky,vec3(1.,.985,.84),1.-smoothstep(radius,radius+.002,d));
 vec2 stars=q*scale*125.;sky+=(1.-day)*smoothstep(.96,1.,hash(floor(stars)))*exp(-length(fract(stars)-.5)*10.);
 vec3 col=sky;
 for(int i=0;i<6;i++){
  float j=float(i);float x=p.x+11.*j+(lake?0.:(lightPos-.6)*.042*j);
  float h=ridge(x*(lake?2.2:1.55));
  float edge=abs(p.x+.08*sin(j*4.));
  float line=lake?horizon+(.22*h-.062+.15*edge)*(1.-.14*j)-.011*j:
   horizon+.25-.098*j+.55*(h-.52)+.16*edge-.13*portrait;
  if(lake)line=max(horizon,line);
  float dist=line-q.y;
  vec3 rock=mix(base,lake?vec3(.018,.19,.23):vec3(.055,.07,.18),.26+.139*j);
  rock+=vec3(.21,.12,.06)*exp(-4.*d);
  if(!lake){
   float crag=mist(vec2(x*22.+dist*14.,q.y*4.));
   rock+=(crag-.5)*.19+smoothstep(.64,.78,crag)*exp(-max(0.,dist)*12.)*vec3(.36,.23,.15);
   rock+=vec3(.3,.21,.23)*smoothstep(.04,.3,dist+cloud*.09);
  }
  col=mix(col,rock,smoothstep(-.001,.001,dist));
 }
 if(lake && depth>0.){
  float shine=exp(-abs(s.x)*11.);
  col=mix(col,vec3(.015,.26,.32),smoothstep(0.,.61,depth)*.89+.12);
  col+=wave*.085+max(rings,0.)*.36+vec3(1.,.82,.46)*shine*(.22+1.7*smoothstep(.21,.39,wave));
 }
 gl_FragColor=vec4(col+grain,1.);
}`;
