// Real-time rail, weather and lens programs for Winter Pass.
export const worldVert = `@group(0) @binding(0) var<uniform> U: array<vec4f,240>;
struct World {
 @builtin(position) pos: vec4f,
 @location(0) world: vec3f,
 @location(1) uv: vec2f,
 @location(2) tint: vec3f,
 @location(3) @interpolate(flat) surface: i32
}
@vertex fn main(@builtin(instance_index) drawId:u32,@location(0) p:vec4f,@location(1) t:vec2f,@location(2) col:vec4f) -> World {
 let instance=i32(drawId);
 var id: i32 = i32(floor(p.w*65535.+.5))*3+8;
 var a: vec4f = U[id];
 var b: vec4f = U[id+1];
 var c: vec4f = U[id+2];
 var m: i32 = i32(a.w);
 var w: vec3f = p.xyz*b.xyz+a.xyz;
 if(U[7].w>.5){
   if(id==131){
     let side:f32=w.x-.001175*pow(max(-w.z-42.,0.),2.)+.00036*pow(max(w.z-19.,0.),2.);
     let channel:f32=1.-smoothstep(.1,.4,abs(side+1.06));
     let bed:f32=1.-smoothstep(.92,1.53,abs(side+1.84));
     w.y=mix(w.y,min(w.y,w.y*.19-.04-.043*channel),bed);
   }
   if(id==125 && w.x<.001175*pow(max(-w.z-42.,0.),2.)-.00036*pow(max(w.z-19.,0.),2.)){
     w.y-=3.;
   }
   if(instance==1){
      let bend:f32=.001175*pow(max(-w.z-42.,0.),2.)-.00036*pow(max(w.z-19.,0.),2.);
      w.x=2.*(bend-1.84)-w.x;
   }else if(instance>=2 && m>=12){
      let group:vec4f=U[164+instance*2];
      let turn:vec4f=U[165+instance*2];
      let pz:f32=w.y*turn.z+w.z*turn.y;
      w=group.xyz+vec3f(w.x*group.w-pz*turn.x,w.y*turn.y-w.z*turn.z,w.x*turn.x+pz*group.w);
      m+=i32(floor(t.x*65535.+.5));
   }else if(id==119 && w.x<1.1){
      w.x=1.1+(w.x-1.1)*1.83;
   }
 }
 if(m==3 || m==4 || m==5) {
   w=U[4].xyz*w.x+vec3f(0.,w.y,0.)+vec3f(-U[4].z,0.,U[4].x)*w.z+vec3f(U[0].x,0.,U[0].z);
 }
 var v: vec3f = w-U[0].xyz;
 var pos: vec4f = vec4f(dot(U[1].xyz,v)*U[1].w,dot(U[2].xyz,v)*U[2].w,.06,dot(U[3].xyz,v));
 return World(pos,w,t*c.zw+c.xy,col.rgb,m);
}
`;

export const worldFrag = `diagnostic(off, derivative_uniformity);
@group(0) @binding(0) var<uniform> U: array<vec4f,240>;
struct World {
 @builtin(position) pos: vec4f,
 @location(0) world: vec3f,
 @location(1) uv: vec2f,
 @location(2) tint: vec3f,
 @location(3) @interpolate(flat) surface: i32
}
@group(0) @binding(1) var grain:texture_2d<f32>;
@group(0) @binding(2) var front:texture_2d<f32>;
@group(0) @binding(3) var rear:texture_2d<f32>;
@group(0) @binding(4) var leaves:texture_2d<f32>;
@group(0) @binding(5) var repeatS:sampler;
@group(0) @binding(6) var clampS:sampler;
fn cloud(d: vec3f) -> vec3f {
 return mix(vec3f(.407,.44,.47),vec3f(.799,.834,.879),pow(smoothstep(-.045,.695,d.y+.007),.73));
}
@fragment fn main(f:World)->@location(0) vec4f {
 let world=f.world;
 let uv0=f.uv;
 let tint=f.tint;
 let surface=f.surface;
 var dx: vec2f = dpdx(uv0);
 var dy: vec2f = dpdy(uv0);

 var to: vec3f = world-U[0].xyz;
 var r: f32 = length(to);
 var ray: vec3f = normalize(to);
 var trans: f32 = exp(-.027*r-.00068*r*r-.005*max(world.y-5.,0.));
 var albedo: vec3f = tint;
 var s: f32 = -world.z;
 if(surface==1 || surface==2){
   var n: vec3f = textureSample(grain,repeatS,uv0*.08).rgb-vec3f(.5);
   var p: vec3f = textureSample(grain,repeatS,uv0*.243).rgb-vec3f(.5);
   if(surface==1){
     var w: f32 = n.r*.27+n.g*.168+p.r*.24+p.g*.19+p.b*.11;
     var rail_side: f32 =  min(abs(uv0.x-2.28),abs(uv0.x-3.84));
     var patchiness: f32 =  (.56+.44*smoothstep(-21.,-8.,s))*(1.-smoothstep(43.,53.,s));
     w*= .88+.50*patchiness;
     w-=.081*patchiness*(1.-smoothstep(.04,.37,rail_side));
     if(uv0.x>5.32){w*=.49;}
     var h: f32 = world.y+w*.52;
     h+=.012*(1.-smoothstep(1.18,1.58,uv0.x))*(1.-patchiness);
     if (uv0.x>5.6){h+=.8;}
     var floe: f32 = smoothstep(-.121,-.078,h);
     var k: f32 = 1.+.04*n.g+.037*p.r+.04*p.g+.014*n.b;
     k*=mix(.65,1.,smoothstep(-.115,-.046,h));
     var ice: vec3f = vec3f(.102,.116,.135)+vec3f(.09*(n.b+p.b+p.g));
     albedo=mix(ice,tint*k,floe);
     if(uv0.x>4.53){
       var path: f32 = smoothstep(5.64,9.4,uv0.x)*(1.-smoothstep(10.,12.,uv0.x));
       var debris: f32 = smoothstep(.08,.26,p.r+.75*n.r+.54*p.g+.22*p.b);
       albedo*=1.-debris*(path*.44+.06);
       albedo=mix(albedo,vec3f(.412,.446,.49),smoothstep(8.6,14.,uv0.x)*.29);
       albedo+=vec3f(smoothstep(7.,14.,uv0.x)*(.105*n.g+.09*p.r+.056*p.g));
     }
   }else{
     albedo+=vec3f(.16*n.g+.11*n.r+.18*n.b+.09*p.g);
     albedo*=.87;
   }
 }else if(surface==3 || surface==4){
    var texA: vec4f = textureSampleGrad(front,clampS,uv0,dx,dy);
    var texB: vec4f = textureSampleGrad(rear,clampS,uv0,dx,dy);
    var tex: vec4f = texA;
    if(surface==4){tex=texB;}
    if(tex.a<.48){discard;}
    albedo=tex.rgb;
    var location: f32 = -U[0].z;
    var shade: f32 = smoothstep(-47.,-41.,location)*(1.-smoothstep(-36.8,-30.5,location));
    albedo*=1.-shade*.73;
    if(surface==3){
      var st: vec2f = uv0*vec2f(200.,1032.)-vec2f(40.,56.);
      var uv: vec2f = (st-vec2f(85.-(location+8.)*10.,302.))/vec2f(5.5,10.);
      albedo+=vec3f(.015,.43,.3)*exp(-dot(uv,uv)*.49)*smoothstep(-13.,-9.,location)*(1.-smoothstep(-6.,-3.,location));
    }
    trans=1.;
 }else if(surface==5){
    var g: f32 = s+36.;
    var a: f32 = min(g*g,(s+43.)*(s+43.));
    albedo*=.21+.79*smoothstep(0.,9.,a);
 }else if(surface==6){
    var n: vec3f = textureSample(grain,repeatS,vec2f(world.x+world.z*.73,world.y+world.z*.31)*.164).rgb-vec3f(.5);
    albedo+=vec3f(.065*n.r+.068*n.g+.044*n.b);
 }else if(surface==7){
    trans=sqrt(trans);
 }else if(surface==8){
    var tex: vec4f = textureSampleGrad(leaves,clampS,uv0,dx,dy);
    if(tex.a<.435){discard;}
    albedo=tex.rgb*tint;
 }else if(surface==9){
    var bark: vec3f = textureSample(grain,repeatS,vec2f(world.x+world.z,world.y)*.5).rgb-vec3f(.5);
    albedo+=vec3f(.156*bark.g+.062*bark.r);
 }else if(surface==10){
    var n: vec3f = textureSample(grain,repeatS,vec2f(world.z+world.x*.6,world.y*1.8)*.115).rgb-vec3f(.5);
    albedo+=vec3f(.183*n.r+.166*n.g+.065*n.b);
    trans*=.78;
 }
 if(U[7].w>.5){
   let centre:f32=.001175*pow(max(s-42.,0.),2.)-.00036*pow(max(-s-19.,0.),2.)-1.84;
   let lateral:f32=abs(world.x-centre);
   let ahead:f32=s-U[0].w;
   let runs:f32=smoothstep(-63.,-60.,ahead)*(1.-smoothstep(5.1,6.65,ahead));
   if(surface>=12){
     let patina:vec3f=textureSampleLevel(grain,repeatS,vec2f(world.x+.53*ahead,world.y+.29*ahead)*.48,1.).rgb-vec3f(.5);
     let raw:vec3f=cross(dpdx(world),dpdy(world));
     let norm:vec3f=normalize(raw+vec3f(.0000000001));
     let shine:vec3f=reflect(ray,norm);
     let edge:f32=pow(1.-clamp(abs(dot(ray,norm)),0.,1.),3.);
     let gleam:f32=pow(max(0.,dot(shine,vec3f(.34,.914,.218))),10.);
     trans=exp(-.011*r-.000475*r*r);
     if(surface==13){
       albedo+=vec3f(.765,.89,1.)*(.016+.128*gleam+.072*edge);
     }else if(surface==14){
       let sky:f32=smoothstep(-.45,.56,shine.y+.42*patina.r);
       albedo=mix(albedo,vec3f(.69,.75,.815),.038+.25*sky+.2*edge);
     }else if(surface==16){
       albedo*=1.17;trans=sqrt(trans);
     }
     albedo+=vec3f(.034*patina.r+.033*patina.g+.018*patina.b);
   }else{
     if(surface==11){
       let grit:vec3f=textureSampleLevel(grain,repeatS,vec2f(world.x,world.z)*.191,1.).rgb-vec3f(.5);
       albedo+=vec3f(.058*grit.r+.043*grit.g+.016*grit.b);
     }
     if(world.y<.58){
       let penumbra:f32=1.-smoothstep(.78,2.62,lateral);
       let core:f32=1.-smoothstep(.93,1.45,lateral);
       albedo*=1.-runs*(.39*penumbra+.34*core);
     }
     if((surface==8 || surface==9 || surface==10) && r<4.25){discard;}
     if((surface==0 || surface==7) && world.y>.4 && r<2.){discard;}
   }
 }
 if(surface!=3 && surface!=4 && surface!=5){
    var dark: f32 = smoothstep(-46.1,-41.7,s)*(1.-smoothstep(-37.4,-33.7,s))*(1.-smoothstep(2.4,5.4,world.y));
    albedo*=1.-.66*dark;
    trans=mix(trans,sqrt(trans),dark);
 }
 var fog: vec3f = cloud(ray);
 if((surface==9 || surface==8) && r>5.){
    trans*=1.-.21*smoothstep(6.,29.,r);
 }
 if(surface==1 && world.y>7.) {
    albedo*=.77;
    trans*=.84;
 }
 if(surface==9 && s>55. && world.y<1.9){albedo*=.75;}
 if(surface==6 && s>20. && world.y>4.1){trans*=1.17;}
 if(surface==0 && world.y<.3 && world.x>1.97){albedo*=.81;}
 if(surface==0 && world.y>3.65 && s<.5 && s>-.5){trans*=.90;}
 if(surface==6 && s< -29.){
   trans*=1.-.62*smoothstep(3.,12.,r);
   albedo+=vec3f(.025,.035,.044)*smoothstep(2.,8.,r);
 }
 var ground: f32 = smoothstep(1.4,16.,world.y);
 fog=mix(vec3f(.401,.438,.471),fog,ground);
 return vec4f(mix(fog,albedo,trans),1.);
}
`;

export const screenVert = `@vertex fn main(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
 return vec4f(f32((i<<1u)&2u)*2.-1.,f32(i&2u)*2.-1.,0.,1.);
}
`;

export const expose = `@group(0) @binding(0) var<uniform> U: array<vec4f,240>;
@group(0) @binding(1) var depthMap:texture_depth_2d;
fn zOf(p:vec2f)->f32 {
 let c=vec2i(clamp(vec2f(p.x,1.-p.y)*U[7].xy,vec2f(0.),U[7].xy-vec2f(1.)));
 return .06/max(textureLoad(depthMap,c,0),.00001);
}
fn cloud(d: vec3f) -> vec3f {
 return mix(vec3f(.407,.44,.47),vec3f(.799,.834,.879),pow(smoothstep(-.045,.695,d.y+.007),.73));
}
@group(0) @binding(2) var frame:texture_2d<f32>;
@group(0) @binding(3) var filtered:sampler;
fn sampleRGB(t:vec2f)->vec3f { return textureSampleLevel(frame,filtered,vec2f(t.x,1.-t.y),0.).rgb; }
@fragment fn main(@builtin(position) pxy:vec4f)->@location(0) vec4f {
 let frag=vec2f(pxy.x,U[7].y-pxy.y);

 var uv: vec2f = frag/U[7].xy;
 var z: f32 = zOf(uv);
 var focal: vec2f = vec2f(U[1].w,U[2].w);
 var view: vec3f = vec3f((uv*2.-vec2f(1.))/focal,-1.)*z;
 var relative: vec3f = U[1].xyz*view.x+U[2].xyz*view.y-U[3].xyz*view.z;
 var world: vec3f = relative+U[0].xyz;
 var center: vec3f = sampleRGB(uv);
 if(z>1000.){ center=cloud(normalize(relative)); }
 var oncoach: f32 = 1.-smoothstep(-.19,-.04,dot(relative,U[4].xyz));
 if(U[7].w>.5){oncoach=0.;}
 var depth: f32 = length(view);
 var delta: vec3f = vec3f(-U[4].z,0.,U[4].x)*(1.-oncoach)*8.05;
 var vel: vec3f = vec3f(dot(delta,U[1].xyz),dot(delta,U[2].xyz),-dot(delta,U[3].xyz));
 var sweep: f32 = U[4].w;
 var range_to_signal: f32 = U[5].z;
 var range_to_hut: f32 = U[6].z;
 var duration: f32 = U[7].z;
 var motion: vec2f = (vel.xy+view.xy*vel.z/z)/z;
 motion.x-=sweep*.59*(1.+view.x*view.x/(z*z));
 motion.y-=sweep*.59*view.y*view.x/(z*z);
 var travel: vec2f = .5*motion*focal*duration;
 travel=travel/(1.+length(travel)*1.62);
 var offset: f32 = .001175*pow(max(-world.z-42.,0.),2.)-.00036*pow(max(world.z-19.,0.),2.);
 var rail: f32 = min(abs(world.x-offset-2.28),abs(world.x-offset-3.84));
 if(world.y<.117 && world.y>-.105 && rail<.088){travel*=.38;}
 if(world.y<1.2 && abs(world.x-offset)<1.66){travel*=1.48;}
 var amount: f32 = length(travel*U[7].xy);
 var outc: vec3f = center;
 if(amount>.52 && z<1000.){
   var acc: vec3f = vec3f(0.);
   var dither: f32 = fract(52.982*fract(.06711056*frag.x+.00583715*frag.y));
   for(var j: i32 = 0;j<9;j++){
     var p: vec2f = uv+travel*((f32(j)-4.+(dither-.5)*.88)/8.);
     acc+=sampleRGB(p);
   }
   outc=mix(center,acc/9.,smoothstep(.52,2.,amount));
 }
 if(oncoach<.5 && depth<24. && world.y<2.25){
   var ao: f32 = 0.;
   for(var j: i32 = 0;j<9;j++){
     var a: f32 = f32(j)*2.39996;
     var p: vec2f = uv+vec2f(cos(a),sin(a))*(.042+.126*f32(j)/9.)*.5*focal/z;
     var dz: f32 = z-zOf(p);
     ao+=smoothstep(.048,.21,dz)*(1.-smoothstep(.23,.65,dz));
   }
   outc*=1.-.045*max(ao-1.5,0.);
 }
 var aspect: vec2f = vec2f(U[7].xy.x/U[7].xy.y,1.);
 if(U[7].w>.5){
   for(var i:i32=0;i<3;i++){
     let light:vec4f=U[232+i];
     if(light.w>.0001 && zOf(light.xy)>light.z-.47){
       let d:f32=length((uv-light.xy)*aspect)*light.z/U[2].w;
       let halo:f32=.27*exp(-d*d/.017)+.187*exp(-d*5.8)+.051*exp(-d*2.4);
       outc+=vec3f(1.,.728,.388)*light.w*halo;
     }
   }
 }
 if(range_to_signal>.05){
   var radius: f32 = clamp(.065/range_to_signal,.0024,.45);
   var d: f32 = length((uv-U[5].xy)*aspect);
   var lamp_col: vec3f = vec3f(.015,1.,.647);
   var scatter: f32 = (.16*exp(-d*d/(radius*radius*1.13))+.447*exp(-d/radius*1.65)+.121*exp(-d/(.014+radius*1.95)));
   outc+=lamp_col*scatter+vec3f(.33,.16,.23)*exp(-2.7*d*d/(radius*radius));
 }
 if(U[7].w<.5 && range_to_hut>0.){
   var d: f32 = length((uv-U[6].xy)*aspect);
   var r: f32 = .051/max(range_to_hut,.1);
   outc+=vec3f(1.,.688,.353)*(.58*exp(-d/r)+.128*exp(-d/(.013+r)));
 }
 // Veiling light at the exit of the bridge.
 var lead: f32 = -U[0].xyz.z;
 var opening: f32 = smoothstep(-47.,-40.,lead)*(1.-smoothstep(-35.,-25.,lead));
 outc+=vec3f(.099,.111,.12)*opening*smoothstep(4.,24.,depth)*(vec3f(.4)+1.2*outc);
 return vec4f(outc,1.);
}
`;

export const snowVert = `@group(0) @binding(0) var<uniform> U: array<vec4f,240>;
struct Particle { @builtin(position) pos:vec4f, @location(0) data:vec4f }
@vertex fn main(@builtin(vertex_index) vertex:u32,@location(0) randoms:vec4f)->Particle {
 let i=i32(vertex);
 var seed: vec3f = randoms.xyz;
 var phase: f32 = seed.x*517.;
 var t: f32 = U[3].w;
 var size: f32 = randoms.w;
 var field: vec3f = vec3f(29.,23.,32.);
 var drift: vec3f = vec3f(1.33+.5*sin(phase),-1.47-1.71*size,-.73);
 var origin: vec3f = seed*field+drift*t+vec3f(sin(t*2.1+phase),sin(t+phase),cos(t*1.95+phase))*.246;
 var rel: vec3f = fract((origin-U[0].xyz)/field+vec3f(.5))*field-field*.5;
 var v: vec3f = vec3f(dot(rel,U[1].xyz),dot(rel,U[2].xyz),-dot(rel,U[3].xyz));
 var d: f32 = length(rel);
 var fade: f32 = smoothstep(.13,.65,d);
 var wind: f32 = smoothstep(0.,.8,size);
 var vel: vec3f = drift+vec3f(-U[4].z,0.,U[4].x)*8.05;
 var dv: vec3f = vec3f(dot(vel,U[1].xyz),dot(vel,U[2].xyz),-dot(vel,U[3].xyz));
 var flow: vec2f = dv.xy+dv.z*v.xy/max(-v.z,.25);
 flow.x+=U[4].w*v.z*.34;
 var along: vec2f = normalize(flow+vec2f(.0001));
 var r: f32 = .002+size*size*.019+.0018*min(d,5.);
 var q: vec2f = vec2f(f32(i&1),f32((i>>1u)&1))-vec2f(.5);
 var xy: vec2f = v.xy+r*q*(1.77+1.55*(1.-fade))+along*dot(q,along)*min(.097,length(flow)*.012);
 var peak: f32 = 1.-smoothstep(5.,14.,d);
 var alt: f32 = U[0].y+rel.y;
 var opacity: f32 = (.23+.49*wind)*peak*fade*smoothstep(.01,.61,alt)*1.37;
 opacity*=.82+.18*sin(phase+t*4.);
 opacity*=1.-.52*(1.-smoothstep(.2,2.2,d));
 var part: vec4f = vec4f(q,opacity,-v.z);
 var pos: vec4f = vec4f(xy*vec2f(U[1].w,U[2].w),.06,-v.z);
 if(opacity<.005){pos=vec4f(3.,3.,3.,1.);}
 if(U[7].w>.5 && randoms.w<.006){
   let age:f32=fract(.56*t+seed.x);
   let ramp:f32=smoothstep(0.,.075,age)*(1.-smoothstep(.44,1.,age));
   let axis:vec3f=vec3f(-U[4].z,0.,U[4].x);
   let trail:vec3f=axis*age*(5.+age*5.)+vec3f(age*(.85+sin(phase+age*8.)*1.21),.05+age*(3.4+seed.y),0.);
   let plume:vec3f=U[6].xyz+trail-U[0].xyz;
   let cloud:vec3f=vec3f(dot(plume,U[1].xyz),dot(plume,U[2].xyz),dot(plume,U[3].xyz));
   let span:f32=.28+age*(1.94+seed.z*1.84);
   let alpha:f32=.046*ramp*smoothstep(.3,2.,cloud.z);
   part=vec4f(q,-alpha,cloud.z);
   pos=vec4f((cloud.xy+span*q)*vec2f(U[1].w,U[2].w),.06,cloud.z);
 }
 return Particle(pos,part);
}
`;

export const snowFrag = `@group(0) @binding(0) var<uniform> U: array<vec4f,240>;
@group(0) @binding(1) var depthMap:texture_depth_2d;
fn zOf(p:vec2f)->f32 {
 let c=vec2i(clamp(vec2f(p.x,1.-p.y)*U[7].xy,vec2f(0.),U[7].xy-vec2f(1.)));
 return .06/max(textureLoad(depthMap,c,0),.00001);
}
@fragment fn main(@builtin(position) p:vec4f,@location(0) drop:vec4f)->@location(0) vec4f {
 if(zOf(vec2f(p.x,U[7].y-p.y)/U[7].xy)<drop.w){discard;}
 if(drop.z<0.){return vec4f(.818,.844,.874,-drop.z*(1.-smoothstep(.03,.51,length(drop.xy))));}
 return vec4f(.895,.93,.958,drop.z*(1.-smoothstep(.008,.49,length(drop.xy))));
}
`;

export const lens = `@group(0) @binding(0) var<uniform> U: array<vec4f,240>;
@group(0) @binding(1) var frame:texture_2d<f32>;
@group(0) @binding(2) var filtered:sampler;
fn screen(t:vec2f)->vec4f {return textureSampleLevel(frame,filtered,t,0.);}
fn glow(d:vec2f)->f32{return exp(-dot(d,d));}
fn bead(dist:vec2f,k:f32)->vec4f{
 var g: f32 = glow(dist*.865)*k;
 return vec4f(dist*g*.014,g*(.57+.57*smoothstep(.41,.86,length(dist))),g*(.13*dist.x+.1*dist.y)-glow((dist+vec2f(.53,.21))*1.25)*k*.105);
}
@fragment fn main(@builtin(position) pxy:vec4f)->@location(0) vec4f {
 let uv=pxy.xy/U[7].xy;

 
 var px: vec2f = vec2f(1./512.,1./910.);
 var shift: vec4f = vec4f(0.);
 var t: f32 = U[3].w;
 var run: f32 = smoothstep(9.7,11.1,t);
 var d: vec2f = (uv-vec2f(.818+.014*run,.151+.102*run))*vec2f(16.3,26.);
 shift+=bead(d*(vec2f(1.33)+.09*sin(d.yx*6.)),smoothstep(6.33,7.42,t));
 shift+=bead((uv-vec2f(.833,.199))*vec2f(107.,16.),run*.41);
 shift+=bead((uv-vec2f(.087,.037))*vec2f(41.,73.),.31*smoothstep(2.,5.,t));
 shift+=bead((uv-vec2f(.051,.617))*vec2f(30.,51.),smoothstep(5.6,6.45,t));
 shift+=bead((uv-vec2f(.124,.474))*vec2f(25.,45.),smoothstep(12.23,12.67,t));
 shift+=bead((uv-vec2f(.917,.574+.009*sin(t*2.)))*vec2f(23.,39.),smoothstep(10.,11.4,t));
 shift+=bead((uv-vec2f(.495,.94))*vec2f(26.,42.),smoothstep(10.15,11.67,t));
 shift+=bead((uv-vec2f(.368,.789+.213*smoothstep(7.96,8.78,t)))*vec2f(19.,33.),smoothstep(7.2,7.76,t));
 for(var i: i32 = 0;i<11;i++){
   var p: vec2f = fract(sin(vec2f(f32(i)*28.89+14.,f32(i)*56.92+3.))*vec2f(327.03,84.2));
   shift+=bead((uv-p)*vec2f(66.,115.),.29*smoothstep(3.8,7.7,t));
 }
 if(U[7].w>.5){shift*=.045;px*=.59;}
 var focal: vec2f = uv+shift.xy*.76;
 var s: f32 = .655+shift.z*5.2*.76;
 var c: vec3f = screen(focal).rgb*.36;
 var b: vec2f = px*s;
 c+=.16*screen(focal+b*vec2f(.79,.43)).rgb;
 c+=.16*screen(focal-b*vec2f(.79,.43)).rgb;
 c+=.16*screen(focal+b*vec2f(-.43,.79)).rgb;
 c+=.16*screen(focal-b*vec2f(-.43,.79)).rgb;
 c=mix(c,vec3f(.59,.63,.677),shift.z*.325*.76)+vec3f(shift.w*.76*.60);
 var ctr: vec2f = (uv-vec2f(.5));
 c*=1.-.106*dot(ctr,ctr);
 c+=vec3f(.008*(fract(52.982*fract(.06711*(uv*U[7].xy).x+.00583*(uv*U[7].xy).y+floor(t*30.)*.321))-.5));
 
 return vec4f(c,1.);
}
`;

