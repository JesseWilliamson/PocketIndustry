shader_type spatial;
render_mode unshaded, cull_disabled, fog_disabled;
#include "storm.gdshaderinc"
uniform sampler2D grain : repeat_enable,filter_linear_mipmap;
uniform float head;
uniform bool ground;
varying vec3 world;
void vertex(){world=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;}
void fragment(){
 vec3 v=world-CAMERA_POSITION_WORLD;
 float r=length(v), s=-world.z;
 vec3 ray=normalize(v);
 vec3 c=COLOR.rgb;
 float trans=extinction(r,world.y);
 float ahead=s-head;
 if(ground){
   vec3 noise=texture(grain,world.xz*.191).rgb-.5;
   c+=.058*noise.r+.043*noise.g+.016*noise.b;
   float x=.001175*pow(max(s-42.,0.),2.)-.00036*pow(max(-s-19.,0.),2.)-1.84;
   float along=smoothstep(-63.,-60.5,ahead)*(1.-smoothstep(5.1,6.75,ahead));
   c*=1.-along*.71*(1.-smoothstep(.87,2.18,abs(world.x-x)));
 }else{
   vec3 noise=texture(grain,(world.xy+vec2(.53,.29)*ahead)*.48).rgb-.5;
   vec3 n=normalize(cross(dFdx(world),dFdy(world)));
   vec3 shine=reflect(ray,n);
   float edge=pow(1.-clamp(abs(dot(ray,n)),0.,1.),3.);
   float gleam=pow(max(0.,dot(shine,vec3(.34,.914,.218))),10.);
   trans=exp(-.011*r-.000475*r*r);
   if(UV.x>.5 && UV.x<1.5)c+=vec3(.765,.89,1.)*(.016+.128*gleam+.072*edge);
   if(UV.x>1.5 && UV.x<2.5)c=mix(c,vec3(.69,.75,.815),.038+.25*smoothstep(-.45,.56,shine.y+.42*noise.r)+.2*edge);
   if(UV.x>3.5){c*=1.19;trans=sqrt(trans);}
   c+=.034*noise.r+.033*noise.g+.018*noise.b;
 }
 c*=1.-.60*smoothstep(-46.1,-41.7,s)*(1.-smoothstep(-37.4,-33.7,s));
 ALBEDO=mix(mix(vec3(.401,.438,.471),cloud(ray),smoothstep(1.4,16.,world.y)),c,trans);
}
