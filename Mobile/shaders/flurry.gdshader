shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, fog_disabled;
uniform float clock;
uniform float intensity=1.;
uniform float heading;
uniform float sweep;
varying float opacity;
varying float concentration;
void vertex(){
 vec3 seed=INSTANCE_CUSTOM.xyz;
 float phase=seed.x*517.;
 float size=INSTANCE_CUSTOM.w;
 vec3 field=vec3(29.,23.,32.);
 vec3 drift=vec3(1.33+.5*sin(phase),-1.47-1.71*size,-.73);
 vec3 origin=seed*field+drift*clock+vec3(sin(clock*2.1+phase),sin(clock+phase),cos(clock*1.95+phase))*.246;
 vec3 rel=mod(origin-CAMERA_POSITION_WORLD+field*.5,field)-field*.5;
 vec3 v=(VIEW_MATRIX*vec4(rel+CAMERA_POSITION_WORLD,1.)).xyz;
 float d=length(rel);
 float near_fade=smoothstep(.13,.65,d);
 float wind=smoothstep(0.,.8,size);
 vec3 dv=mat3(VIEW_MATRIX)*(drift+vec3(-sin(heading),0.,cos(heading))*8.05);
 vec2 flow=dv.xy+dv.z*v.xy/max(-v.z,.25);
 flow.x+=sweep*v.z*.34;
 vec2 along=normalize(flow+vec2(.0001));
 float r=.002+pow(size,2.)*.019+.0018*min(d,5.);
 vec2 quad=UV-.5;
 v.xy+=r*quad*(1.77+1.55*(1.-near_fade))+along*dot(quad,along)*min(.097,length(flow)*.012);
 float peak=1.-smoothstep(5.,14.,d);
 float flake_height=(CAMERA_POSITION_WORLD+rel).y;
 opacity=(.23+.49*wind)*peak*near_fade*smoothstep(.01,.61,flake_height)*intensity;
 opacity*=.82+.18*sin(phase+clock*4.);
 concentration=1.-smoothstep(.2,2.2,d);
 POSITION=PROJECTION_MATRIX*vec4(v,1.);
}
void fragment(){
 float a=length(UV-.5);
 float snow=1.-smoothstep(.008,.49,a);
 ALBEDO=vec3(.895,.93,.958);
 ALPHA=opacity*snow*(1.-concentration*.52);
}
