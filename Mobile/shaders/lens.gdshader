shader_type canvas_item;
render_mode unshaded;
uniform sampler2D scene: hint_screen_texture,repeat_disable,filter_linear;
uniform float clock;
uniform float wetness=1.;
float glow(vec2 d) {return exp(-dot(d,d));}
void bead(inout vec2 delta, inout vec2 haze, vec2 dist, float k){
 float g=glow(dist*.865)*k;
 delta+=dist*g*.014;
 haze+=vec2(g*(.57+.57*smoothstep(.41,.86,length(dist))), g*(.13*dist.x+.1*dist.y)-glow((dist+vec2(.53,.21))*1.25)*k*.105);
}
void fragment(){
 vec2 uv=SCREEN_UV;
 vec2 px=vec2(1./512.,1./910.);
 vec2 off=vec2(0.),haze=vec2(0.);
 float t=clock;
 float run=smoothstep(9.7,11.1,t);
 vec2 d=(uv-vec2(.818+.014*run,.151+.102*run))*vec2(16.3,26.);
 bead(off,haze,d*(1.33+.09*sin(d.yx*6.)),smoothstep(6.33,7.42,t));
 bead(off,haze,(uv-vec2(.833,.199))*vec2(107.,16.),run*.41);
 bead(off,haze,(uv-vec2(.087,.037))*vec2(41.,73.),.31*smoothstep(2.,5.,t));
 bead(off,haze,(uv-vec2(.051,.617))*vec2(30.,51.),smoothstep(5.6,6.45,t));
 bead(off,haze,(uv-vec2(.124,.474))*vec2(25.,45.),smoothstep(12.23,12.67,t));
 bead(off,haze,(uv-vec2(.917,.574+.009*sin(t*2.)))*vec2(23.,39.),smoothstep(10.,11.4,t));
 bead(off,haze,(uv-vec2(.495,.94))*vec2(26.,42.),smoothstep(10.15,11.67,t));
 bead(off,haze,(uv-vec2(.368,.789+.213*smoothstep(7.96,8.78,t)))*vec2(19.,33.),smoothstep(7.2,7.76,t));
 for(int i=0;i<11;i++){
   vec2 p=fract(sin(vec2(float(i)*28.89+14.,float(i)*56.92+3.))*vec2(327.03,84.2));
   bead(off,haze,(uv-p)*vec2(66.,115.),.29*smoothstep(3.8,7.7,t));
 }
 vec2 focal=uv+off*wetness;
 float s=.655+haze.x*5.2*wetness;
 vec3 c=texture(scene,focal).rgb*.36;
 vec2 b=px*s;
 c+=.16*texture(scene,focal+b*vec2(.79,.43)).rgb;
 c+=.16*texture(scene,focal-b*vec2(.79,.43)).rgb;
 c+=.16*texture(scene,focal+b*vec2(-.43,.79)).rgb;
 c+=.16*texture(scene,focal-b*vec2(-.43,.79)).rgb;
 c=mix(c,vec3(.59,.63,.677),haze.x*.325*wetness)+haze.y*wetness*.60;
 vec2 ctr=(uv-.5);
 c*=1.-.106*dot(ctr,ctr);
 c+=.008*(fract(52.982*fract(.06711*FRAGCOORD.x+.00583*FRAGCOORD.y+floor(t*30.)*.321))-.5);
 COLOR=vec4(c,1.);
}
