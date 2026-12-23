shader_type spatial;
render_mode unshaded,cull_disabled,depth_draw_never,fog_disabled;
uniform float clock;
uniform sampler2D grain: repeat_enable,filter_linear;
varying vec3 batch;
void vertex(){
 float age=fract(INSTANCE_CUSTOM.x+clock*.46);
 float wind=INSTANCE_CUSTOM.y;
 float size=.35+age*(1.96+wind*2.35);
 vec3 shift=vec3(age*(.98+1.65*wind)+.12*sin(14.*age),.05+3.65*pow(age,.72)+age*INSTANCE_CUSTOM.z,17.2*age);
 vec4 p=MODELVIEW_MATRIX*vec4(shift,1.);
 p.xy+=(UV-.5)*size;
 POSITION=PROJECTION_MATRIX*p;
 batch=vec3(age,wind,INSTANCE_CUSTOM.z);
}
void fragment(){
 float f=texture(grain,UV*.16+batch.yz).r;
 float fall=1.-smoothstep(.05,.48,length(UV-.5)+.18*(.48-f));
 ALBEDO=mix(vec3(.35,.355,.369),vec3(.804,.812,.828),smoothstep(.0,.38,batch.x));
 ALPHA=fall*pow(1.-batch.x,1.47)*(.11+.22*f);
}
