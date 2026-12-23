shader_type spatial;
render_mode unshaded, cull_disabled, fog_disabled;
#include "storm.gdshaderinc"
uniform sampler2D grain: repeat_enable,filter_linear_mipmap;
uniform sampler2D paint: source_color, repeat_disable,filter_linear_mipmap;
uniform int surface=0;
uniform bool outside=false;
uniform bool old_rail=false;
uniform bool mirror_bank=false;
uniform bool viaduct=false;
uniform float head;
varying vec3 world;
varying vec3 tint;
void vertex(){
 float route=-VERTEX.z;
 float bend=.001175*pow(max(route-42.,0.),2.)-.00036*pow(max(-route-19.,0.),2.);
 if(mirror_bank)VERTEX.x=2.*(bend-1.84)-VERTEX.x;
 if(viaduct && VERTEX.x<1.1)VERTEX.x=1.1+(VERTEX.x-1.1)*1.83;
 if(outside && surface==1){
   float channel=1.-smoothstep(.1,.4,abs(VERTEX.x-bend+1.06));
   float bed=1.-smoothstep(.92,1.53,abs(VERTEX.x-bend+1.84));
   VERTEX.y=mix(VERTEX.y,min(VERTEX.y,VERTEX.y*.19-.04-.043*channel),bed);
 }
 world=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 tint=COLOR.rgb;
}
void fragment(){
 vec3 to=world-CAMERA_POSITION_WORLD;
 float r=length(to);
 vec3 ray=normalize(to);
 float trans=extinction(r,world.y);
 vec3 albedo=tint;
 float s=-world.z;
 if(surface==1 || surface==2){
   vec3 n=texture(grain,UV*.08).rgb-.5;
   vec3 p=texture(grain,UV*.243).rgb-.5;
   if(surface==1){
     float w=n.r*.27+n.g*.168+p.r*.24+p.g*.19+p.b*.11;
     float rail_side = min(abs(UV.x-2.28),abs(UV.x-3.84));
     float patchiness= (.56+.44*smoothstep(-21.,-8.,s))*(1.-smoothstep(43.,53.,s));
     w*= .88+.50*patchiness;
     w-=.081*patchiness*(1.-smoothstep(.04,.37,rail_side));
     if(UV.x>5.32)w*=.49;
     float h=world.y+w*.52;
     h+=.012*(1.-smoothstep(1.18,1.58,UV.x))*(1.-patchiness);
     if (UV.x>5.6) h+=.8;
     float floe=smoothstep(-.121,-.078,h);
     float k=1.+.04*n.g+.037*p.r+.04*p.g+.014*n.b;
     k*=mix(.65,1.,smoothstep(-.115,-.046,h));
     vec3 ice=vec3(.102,.116,.135)+.09*(n.b+p.b+p.g);
     albedo=mix(ice,tint*k,floe);
     if(UV.x>4.53){
       float path=smoothstep(5.64,9.4,UV.x)*(1.-smoothstep(10.,12.,UV.x));
       float debris=smoothstep(.08,.26,p.r+.75*n.r+.54*p.g+.22*p.b);
       albedo*=1.-debris*(path*.44+.06);
       albedo=mix(albedo,vec3(.412,.446,.49),smoothstep(8.6,14.,UV.x)*.29);
       albedo+=smoothstep(7.,14.,UV.x)*(.105*n.g+.09*p.r+.056*p.g);
     }
   }else{
     albedo+=.16*n.g+.11*n.r+.18*n.b+.09*p.g;
     albedo*=.87;
   }
 }else if(surface==3 || surface==4){
    vec4 tex=texture(paint,UV);
    if(tex.a<.48){discard;}
    albedo=tex.rgb;
    float location=-MODEL_MATRIX[3].z;
    float shade=smoothstep(-47.,-41.,location)*(1.-smoothstep(-36.8,-30.5,location));
    albedo*=1.-shade*.73;
    if(surface==3){
      vec2 st=UV*vec2(200.,1032.)-vec2(40.,56.);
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
    vec4 tex=texture(paint,UV);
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
 if(surface!=3 && surface!=4 && surface!=5){
    float dark=smoothstep(-46.1,-41.7,s)*(1.-smoothstep(-37.4,-33.7,s))*(1.-smoothstep(2.4,5.4,world.y));
    albedo*=1.-.66*dark;
    trans=mix(trans,sqrt(trans),dark);
 }
 if(outside){
   float x=.001175*pow(max(s-42.,0.),2.)-.00036*pow(max(-s-19.,0.),2.);
   if(old_rail && world.x<x) discard;
   float along=smoothstep(-63.,-60.5,s-head)*(1.-smoothstep(5.1,6.75,s-head));
   if(world.y<.48)albedo*=1.-along*.71*(1.-smoothstep(.87,2.18,abs(world.x-x+1.84)));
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
 ALBEDO=mix(fog,albedo,trans);
}
