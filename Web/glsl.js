// Real-time rail, weather and lens programs for Winter Pass.
export const worldVert = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
layout(std140) uniform State { vec4 U[240]; };
uniform int instance;
layout(location=0) in vec4 p;
layout(location=1) in vec2 t;
layout(location=2) in vec4 col;
out vec3 world;
out vec2 uv0;
out vec3 tint;
flat out int surface;
void main() {
 int id=int(floor(p.w*65535.+.5))*3+8;
 vec4 a=U[id];
 vec4 b=U[id+1];
 vec4 c=U[id+2];
 int m=int(a.w);
 vec3 w=p.xyz*b.xyz+a.xyz;
 if(U[7].w>.5){
   if(id==131){
     float side=w.x-.001175*pow(max(-w.z-42.,0.),2.)+.00036*pow(max(w.z-19.,0.),2.);
     float channel=1.-smoothstep(.1,.4,abs(side+1.06));
     float bed=1.-smoothstep(.92,1.53,abs(side+1.84));
     w.y=mix(w.y,min(w.y,w.y*.19-.04-.043*channel),bed);
   }
   if(id==125 && w.x<.001175*pow(max(-w.z-42.,0.),2.)-.00036*pow(max(w.z-19.,0.),2.)){
     w.y-=3.;
   }
   if(instance==1){
      float bend=.001175*pow(max(-w.z-42.,0.),2.)-.00036*pow(max(w.z-19.,0.),2.);
      w.x=2.*(bend-1.84)-w.x;
   }else if(instance>=2 && m>=12){
      vec4 group=U[164+instance*2];
      vec4 turn=U[165+instance*2];
      float pz=w.y*turn.z+w.z*turn.y;
      w=group.xyz+vec3(w.x*group.w-pz*turn.x,w.y*turn.y-w.z*turn.z,w.x*turn.x+pz*group.w);
      m+=int(floor(t.x*65535.+.5));
   }else if(id==119 && w.x<1.1){
      w.x=1.1+(w.x-1.1)*1.83;
   }
 }
 if(m==3 || m==4 || m==5) {
   w=U[4].xyz*w.x+vec3(0.,w.y,0.)+vec3(-U[4].z,0.,U[4].x)*w.z+vec3(U[0].x,0.,U[0].z);
 }
 vec3 v=w-U[0].xyz;
 vec4 pos=vec4(dot(U[1].xyz,v)*U[1].w,dot(U[2].xyz,v)*U[2].w,.06,dot(U[3].xyz,v));
 gl_Position=vec4(pos.xy,pos.z*2.-pos.w,pos.w);
 world=w;
 uv0=t*c.zw+c.xy;
 tint=col.rgb;
 surface=m;
}
`;

export const worldFrag = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
layout(std140) uniform State { vec4 U[240]; };
uniform sampler2D front;
uniform sampler2D rear;
uniform sampler2D leaves;
uniform sampler2D grain;
in vec3 world;
in vec2 uv0;
in vec3 tint;
flat in int surface;
layout(location=0) out vec4 pixel;
vec3 cloud(vec3 d) {
 return mix(vec3(.407,.44,.47),vec3(.799,.834,.879),pow(smoothstep(-.045,.695,d.y+.007),.73));
}
void main(){
 vec2 dx=dFdx(uv0);
 vec2 dy=dFdy(uv0);

 vec3 to=world-U[0].xyz;
 float r=length(to);
 vec3 ray=normalize(to);
 float trans=exp(-.027*r-.00068*r*r-.005*max(world.y-5.,0.));
 vec3 albedo=tint;
 float s=-world.z;
 if(surface==1 || surface==2){
   vec3 n=texture(grain,uv0*.08).rgb-.5;
   vec3 p=texture(grain,uv0*.243).rgb-.5;
   if(surface==1){
     float w=n.r*.27+n.g*.168+p.r*.24+p.g*.19+p.b*.11;
     float rail_side = min(abs(uv0.x-2.28),abs(uv0.x-3.84));
     float patchiness= (.56+.44*smoothstep(-21.,-8.,s))*(1.-smoothstep(43.,53.,s));
     w*= .88+.50*patchiness;
     w-=.081*patchiness*(1.-smoothstep(.04,.37,rail_side));
     if(uv0.x>5.32)w*=.49;
     float h=world.y+w*.52;
     h+=.012*(1.-smoothstep(1.18,1.58,uv0.x))*(1.-patchiness);
     if (uv0.x>5.6) h+=.8;
     float floe=smoothstep(-.121,-.078,h);
     float k=1.+.04*n.g+.037*p.r+.04*p.g+.014*n.b;
     k*=mix(.65,1.,smoothstep(-.115,-.046,h));
     vec3 ice=vec3(.102,.116,.135)+.09*(n.b+p.b+p.g);
     albedo=mix(ice,tint*k,floe);
     if(uv0.x>4.53){
       float path=smoothstep(5.64,9.4,uv0.x)*(1.-smoothstep(10.,12.,uv0.x));
       float debris=smoothstep(.08,.26,p.r+.75*n.r+.54*p.g+.22*p.b);
       albedo*=1.-debris*(path*.44+.06);
       albedo=mix(albedo,vec3(.412,.446,.49),smoothstep(8.6,14.,uv0.x)*.29);
       albedo+=smoothstep(7.,14.,uv0.x)*(.105*n.g+.09*p.r+.056*p.g);
     }
   }else{
     albedo+=.16*n.g+.11*n.r+.18*n.b+.09*p.g;
     albedo*=.87;
   }
 }else if(surface==3 || surface==4){
    vec4 texA=textureGrad(front,uv0,dx,dy);
    vec4 texB=textureGrad(rear,uv0,dx,dy);
    vec4 tex=texA;
    if(surface==4){tex=texB;}
    if(tex.a<.48){discard;}
    albedo=tex.rgb;
    float location=-U[0].z;
    float shade=smoothstep(-47.,-41.,location)*(1.-smoothstep(-36.8,-30.5,location));
    albedo*=1.-shade*.73;
    if(surface==3){
      vec2 st=uv0*vec2(200.,1032.)-vec2(40.,56.);
      vec2 uv=(st-vec2(85.-(location+8.)*10.,302.))/vec2(5.5,10.);
      albedo+=vec3(.015,.43,.3)*exp(-dot(uv,uv)*.49)*smoothstep(-13.,-9.,location)*(1.-smoothstep(-6.,-3.,location));
    }
    trans=1.;
 }else if(surface==5){
    float g=s+36.;
    float a=min(g*g,(s+43.)*(s+43.));
    albedo*=.21+.79*smoothstep(0.,9.,a);
 }else if(surface==6){
    vec3 n=texture(grain,vec2(world.x+world.z*.73,world.y+world.z*.31)*.164).rgb-.5;
    albedo+=.065*n.r+.068*n.g+.044*n.b;
 }else if(surface==7){
    trans=sqrt(trans);
 }else if(surface==8){
    vec4 tex=textureGrad(leaves,uv0,dx,dy);
    if(tex.a<.435){discard;}
    albedo=tex.rgb*tint;
 }else if(surface==9){
    vec3 bark=texture(grain,vec2(world.x+world.z,world.y)*.5).rgb-.5;
    albedo+=.156*bark.g+.062*bark.r;
 }else if(surface==10){
    vec3 n=texture(grain,vec2(world.z+world.x*.6,world.y*1.8)*.115).rgb-.5;
    albedo+=.183*n.r+.166*n.g+.065*n.b;
    trans*=.78;
 }
 if(U[7].w>.5){
   float centre=.001175*pow(max(s-42.,0.),2.)-.00036*pow(max(-s-19.,0.),2.)-1.84;
   float lateral=abs(world.x-centre);
   float ahead=s-U[0].w;
   float runs=smoothstep(-63.,-60.,ahead)*(1.-smoothstep(5.1,6.65,ahead));
   if(surface>=12){
     vec3 patina=textureLod(grain,vec2(world.x+.53*ahead,world.y+.29*ahead)*.48,1.).rgb-vec3(.5);
     vec3 raw=cross(dFdx(world),dFdy(world));
     vec3 norm=normalize(raw+vec3(.0000000001));
     vec3 shine=reflect(ray,norm);
     float edge=pow(1.-clamp(abs(dot(ray,norm)),0.,1.),3.);
     float gleam=pow(max(0.,dot(shine,vec3(.34,.914,.218))),10.);
     trans=exp(-.011*r-.000475*r*r);
     if(surface==13){
       albedo+=vec3(.765,.89,1.)*(.016+.128*gleam+.072*edge);
     }else if(surface==14){
       float sky=smoothstep(-.45,.56,shine.y+.42*patina.r);
       albedo=mix(albedo,vec3(.69,.75,.815),.038+.25*sky+.2*edge);
     }else if(surface==16){
       albedo*=1.17;trans=sqrt(trans);
     }
     albedo+=vec3(.034*patina.r+.033*patina.g+.018*patina.b);
   }else{
     if(surface==11){
       vec3 grit=textureLod(grain,vec2(world.x,world.z)*.191,1.).rgb-vec3(.5);
       albedo+=vec3(.058*grit.r+.043*grit.g+.016*grit.b);
     }
     if(world.y<.58){
       float penumbra=1.-smoothstep(.78,2.62,lateral);
       float core=1.-smoothstep(.93,1.45,lateral);
       albedo*=1.-runs*(.39*penumbra+.34*core);
     }
     if((surface==8 || surface==9 || surface==10) && r<4.25){discard;}
     if((surface==0 || surface==7) && world.y>.4 && r<2.){discard;}
   }
 }
 if(surface!=3 && surface!=4 && surface!=5){
    float dark=smoothstep(-46.1,-41.7,s)*(1.-smoothstep(-37.4,-33.7,s))*(1.-smoothstep(2.4,5.4,world.y));
    albedo*=1.-.66*dark;
    trans=mix(trans,sqrt(trans),dark);
 }
 vec3 fog=cloud(ray);
 if((surface==9 || surface==8) && r>5.){
    trans*=1.-.21*smoothstep(6.,29.,r);
 }
 if(surface==1 && world.y>7.) {
    albedo*=.77;
    trans*=.84;
 }
 if(surface==9 && s>55. && world.y<1.9)albedo*=.75;
 if(surface==6 && s>20. && world.y>4.1)trans*=1.17;
 if(surface==0 && world.y<.3 && world.x>1.97)albedo*=.81;
 if(surface==0 && world.y>3.65 && s<.5 && s>-.5)trans*=.90;
 if(surface==6 && s< -29.){
   trans*=1.-.62*smoothstep(3.,12.,r);
   albedo+=vec3(.025,.035,.044)*smoothstep(2.,8.,r);
 }
 float ground=smoothstep(1.4,16.,world.y);
 fog=mix(vec3(.401,.438,.471),fog,ground);
 pixel=vec4(mix(fog,albedo,trans),1.);
}
`;

export const screenVert = `#version 300 es
void main(){
 gl_Position=vec4(float((gl_VertexID<<1)&2)*2.-1.,float(gl_VertexID&2)*2.-1.,0.,1.);
}
`;

export const expose = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
layout(std140) uniform State { vec4 U[240]; };
uniform sampler2D depthMap;
uniform sampler2D frame;
out vec4 pixel;
vec3 sampleRGB(vec2 t){ return textureLod(frame,t,0.).rgb; }
float zOf(vec2 p) {
 return .06/max(textureLod(depthMap,p,0.).r,.00001);
}
vec3 cloud(vec3 d) {
 return mix(vec3(.407,.44,.47),vec3(.799,.834,.879),pow(smoothstep(-.045,.695,d.y+.007),.73));
}
void main(){
 vec2 frag=gl_FragCoord.xy;
 vec2 uv=frag/U[7].xy;
 float z=zOf(uv);
 vec2 focal=vec2(U[1].w,U[2].w);
 vec3 view=vec3((uv*2.-vec2(1.))/focal,-1.)*z;
 vec3 relative=U[1].xyz*view.x+U[2].xyz*view.y-U[3].xyz*view.z;
 vec3 world=relative+U[0].xyz;
 vec3 center=sampleRGB(uv);
 if(z>1000.){ center=cloud(normalize(relative)); }
 float oncoach=1.-smoothstep(-.19,-.04,dot(relative,U[4].xyz));
 if(U[7].w>.5){oncoach=0.;}
 float depth=length(view);
 vec3 delta=vec3(-U[4].z,0.,U[4].x)*(1.-oncoach)*8.05;
 vec3 vel=vec3(dot(delta,U[1].xyz),dot(delta,U[2].xyz),-dot(delta,U[3].xyz));
 float sweep=U[4].w;
 float range_to_signal=U[5].z;
 float range_to_hut=U[6].z;
 float duration=U[7].z;
 vec2 motion=(vel.xy+view.xy*vel.z/z)/z;
 motion.x-=sweep*.59*(1.+view.x*view.x/(z*z));
 motion.y-=sweep*.59*view.y*view.x/(z*z);
 vec2 travel=.5*motion*focal*duration;
 travel=travel/(1.+length(travel)*1.62);
 float offset=.001175*pow(max(-world.z-42.,0.),2.)-.00036*pow(max(world.z-19.,0.),2.);
 float rail=min(abs(world.x-offset-2.28),abs(world.x-offset-3.84));
 if(world.y<.117 && world.y>-.105 && rail<.088) travel*=.38;
 if(world.y<1.2 && abs(world.x-offset)<1.66) travel*=1.48;
 float amount=length(travel*U[7].xy);
 vec3 outc=center;
 if(amount>.52 && z<1000.){
   vec3 acc=vec3(0.);
   float dither=fract(52.982*fract(.06711056*frag.x+.00583715*frag.y));
   for(int j=0;j<9;j++){
     vec2 p=uv+travel*((float(j)-4.+(dither-.5)*.88)/8.);
     acc+=sampleRGB(p);
   }
   outc=mix(center,acc/9.,smoothstep(.52,2.,amount));
 }
 if(oncoach<.5 && depth<24. && world.y<2.25){
   float ao=0.;
   for(int j=0;j<9;j++){
     float a=float(j)*2.39996;
     vec2 p=uv+vec2(cos(a),sin(a))*(.042+.126*float(j)/9.)*.5*focal/z;
     float dz=z-zOf(p);
     ao+=smoothstep(.048,.21,dz)*(1.-smoothstep(.23,.65,dz));
   }
   outc*=1.-.045*max(ao-1.5,0.);
 }
 vec2 aspect=vec2(U[7].xy.x/U[7].xy.y,1.);
 if(U[7].w>.5){
   for(int i=0;i<3;i++){
     vec4 light=U[232+i];
     if(light.w>.0001 && zOf(light.xy)>light.z-.47){
       float d=length((uv-light.xy)*aspect)*light.z/U[2].w;
       float halo=.27*exp(-d*d/.017)+.187*exp(-d*5.8)+.051*exp(-d*2.4);
       outc+=vec3(1.,.728,.388)*light.w*halo;
     }
   }
 }
 if(range_to_signal>.05){
   float radius=clamp(.065/range_to_signal,.0024,.45);
   float d=length((uv-U[5].xy)*aspect);
   vec3 lamp_col=vec3(.015,1.,.647);
   float scatter=(.16*exp(-d*d/(radius*radius*1.13))+.447*exp(-d/radius*1.65)+.121*exp(-d/(.014+radius*1.95)));
   outc+=lamp_col*scatter+vec3(.33,.16,.23)*exp(-2.7*d*d/(radius*radius));
 }
 if(U[7].w<.5 && range_to_hut>0.){
   float d=length((uv-U[6].xy)*aspect);
   float r=.051/max(range_to_hut,.1);
   outc+=vec3(1.,.688,.353)*(.58*exp(-d/r)+.128*exp(-d/(.013+r)));
 }
 // Veiling light at the exit of the bridge.
 float lead=-U[0].xyz.z;
 float opening=smoothstep(-47.,-40.,lead)*(1.-smoothstep(-35.,-25.,lead));
 outc+=vec3(.099,.111,.12)*opening*smoothstep(4.,24.,depth)*(vec3(.4)+1.2*outc);
 pixel=vec4(outc,1.);
}
`;

export const snowVert = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
layout(std140) uniform State { vec4 U[240]; };
layout(location=0) in vec4 randoms;
out vec4 drop;
void main(){
 int i=gl_VertexID;
 vec3 seed=randoms.xyz;
 float phase=seed.x*517.;
 float t=U[3].w;
 float size=randoms.w;
 vec3 field=vec3(29.,23.,32.);
 vec3 drift=vec3(1.33+.5*sin(phase),-1.47-1.71*size,-.73);
 vec3 origin=seed*field+drift*t+vec3(sin(t*2.1+phase),sin(t+phase),cos(t*1.95+phase))*.246;
 vec3 rel=fract((origin-U[0].xyz)/field+vec3(.5))*field-field*.5;
 vec3 v=vec3(dot(rel,U[1].xyz),dot(rel,U[2].xyz),-dot(rel,U[3].xyz));
 float d=length(rel);
 float fade=smoothstep(.13,.65,d);
 float wind=smoothstep(0.,.8,size);
 vec3 vel=drift+vec3(-U[4].z,0.,U[4].x)*8.05;
 vec3 dv=vec3(dot(vel,U[1].xyz),dot(vel,U[2].xyz),-dot(vel,U[3].xyz));
 vec2 flow=dv.xy+dv.z*v.xy/max(-v.z,.25);
 flow.x+=U[4].w*v.z*.34;
 vec2 along=normalize(flow+vec2(.0001));
 float r=.002+size*size*.019+.0018*min(d,5.);
 vec2 q=vec2(float(i&1),float((i>>1)&1))-vec2(.5);
 vec2 xy=v.xy+r*q*(1.77+1.55*(1.-fade))+along*dot(q,along)*min(.097,length(flow)*.012);
 float peak=1.-smoothstep(5.,14.,d);
 float alt=U[0].y+rel.y;
 float opacity=(.23+.49*wind)*peak*fade*smoothstep(.01,.61,alt)*1.37;
 opacity*=.82+.18*sin(phase+t*4.);
 opacity*=1.-.52*(1.-smoothstep(.2,2.2,d));
 vec4 part=vec4(q,opacity,-v.z);
 vec4 pos=vec4(xy*vec2(U[1].w,U[2].w),.06,-v.z);
 if(opacity<.005){pos=vec4(3.,3.,3.,1.);}
 if(U[7].w>.5 && randoms.w<.006){
   float age=fract(.56*t+seed.x);
   float ramp=smoothstep(0.,.075,age)*(1.-smoothstep(.44,1.,age));
   vec3 axis=vec3(-U[4].z,0.,U[4].x);
   vec3 trail=axis*age*(5.+age*5.)+vec3(age*(.85+sin(phase+age*8.)*1.21),.05+age*(3.4+seed.y),0.);
   vec3 plume=U[6].xyz+trail-U[0].xyz;
   vec3 cloud=vec3(dot(plume,U[1].xyz),dot(plume,U[2].xyz),dot(plume,U[3].xyz));
   float span=.28+age*(1.94+seed.z*1.84);
   float alpha=.046*ramp*smoothstep(.3,2.,cloud.z);
   part=vec4(q,-alpha,cloud.z);
   pos=vec4((cloud.xy+span*q)*vec2(U[1].w,U[2].w),.06,cloud.z);
 }
 gl_Position=pos;
 drop=part;
}
`;

export const snowFrag = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
layout(std140) uniform State { vec4 U[240]; };
uniform sampler2D depthMap;
in vec4 drop;
out vec4 pixel;
float zOf(vec2 p) {
 return .06/max(textureLod(depthMap,p,0.).r,.00001);
}
void main(){
 if(zOf(gl_FragCoord.xy/U[7].xy)<drop.w){discard;}
 if(drop.z<0.){pixel=vec4(.818,.844,.874,-drop.z*(1.-smoothstep(.03,.51,length(drop.xy))));return;}
 pixel=vec4(.895,.93,.958,drop.z*(1.-smoothstep(.008,.49,length(drop.xy))));
}
`;

export const lens = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
layout(std140) uniform State { vec4 U[240]; };
uniform sampler2D frame;
out vec4 pixel;
vec4 screen(vec2 t){return textureLod(frame,vec2(t.x,1.-t.y),0.);}
float glow(vec2 d){return exp(-dot(d,d));}
vec4 bead(vec2 dist, float k){
 float g=glow(dist*.865)*k;
 return vec4(dist*g*.014,g*(.57+.57*smoothstep(.41,.86,length(dist))),g*(.13*dist.x+.1*dist.y)-glow((dist+vec2(.53,.21))*1.25)*k*.105);
}
void main(){
 vec2 uv=vec2(gl_FragCoord.x,U[7].y-gl_FragCoord.y)/U[7].xy;

 
 vec2 px=vec2(1./512.,1./910.);
 vec4 shift=vec4(0.);
 float t=U[3].w;
 float run=smoothstep(9.7,11.1,t);
 vec2 d=(uv-vec2(.818+.014*run,.151+.102*run))*vec2(16.3,26.);
 shift+=bead(d*(vec2(1.33)+.09*sin(d.yx*6.)),smoothstep(6.33,7.42,t));
 shift+=bead((uv-vec2(.833,.199))*vec2(107.,16.),run*.41);
 shift+=bead((uv-vec2(.087,.037))*vec2(41.,73.),.31*smoothstep(2.,5.,t));
 shift+=bead((uv-vec2(.051,.617))*vec2(30.,51.),smoothstep(5.6,6.45,t));
 shift+=bead((uv-vec2(.124,.474))*vec2(25.,45.),smoothstep(12.23,12.67,t));
 shift+=bead((uv-vec2(.917,.574+.009*sin(t*2.)))*vec2(23.,39.),smoothstep(10.,11.4,t));
 shift+=bead((uv-vec2(.495,.94))*vec2(26.,42.),smoothstep(10.15,11.67,t));
 shift+=bead((uv-vec2(.368,.789+.213*smoothstep(7.96,8.78,t)))*vec2(19.,33.),smoothstep(7.2,7.76,t));
 for(int i=0;i<11;i++){
   vec2 p=fract(sin(vec2(float(i)*28.89+14.,float(i)*56.92+3.))*vec2(327.03,84.2));
   shift+=bead((uv-p)*vec2(66.,115.),.29*smoothstep(3.8,7.7,t));
 }
 if(U[7].w>.5){shift*=.045;px*=.59;}
 vec2 focal=uv+shift.xy*.76;
 float s=.655+shift.z*5.2*.76;
 vec3 c=screen(focal).rgb*.36;
 vec2 b=px*s;
 c+=.16*screen(focal+b*vec2(.79,.43)).rgb;
 c+=.16*screen(focal-b*vec2(.79,.43)).rgb;
 c+=.16*screen(focal+b*vec2(-.43,.79)).rgb;
 c+=.16*screen(focal-b*vec2(-.43,.79)).rgb;
 c=mix(c,vec3(.59,.63,.677),shift.z*.325*.76)+vec3(shift.w*.76*.60);
 vec2 ctr=(uv-vec2(.5));
 c*=1.-.106*dot(ctr,ctr);
 c+=vec3(.008*(fract(52.982*fract(.06711*(uv*U[7].xy).x+.00583*(uv*U[7].xy).y+floor(t*30.)*.321))-.5));
 
 pixel=vec4(c,1.);
}
`;

