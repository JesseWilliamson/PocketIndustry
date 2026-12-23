shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_never, depth_test_disabled, fog_disabled;
uniform sampler2D frame : hint_screen_texture, repeat_disable, filter_linear;
uniform sampler2D zmap : hint_depth_texture, repeat_disable, filter_nearest;
uniform bool outside;
uniform float speed = 8.05;
uniform float sweep = 0.;
uniform float duration = .014;
uniform vec2 lamp;
uniform vec2 porch;
uniform float range_to_signal;
uniform float range_to_hut;
uniform float heading;
void vertex(){
 POSITION=vec4(VERTEX.xy,1.,1.);
}
float z_of(vec2 p,mat4 inv){
 float z=texture(zmap,p).r*2.-1.;
 return 1./max(inv[2].w*z+inv[3].w,.0001);
}
void fragment(){
 vec2 uv=SCREEN_UV;
 vec2 inv_size=1./VIEWPORT_SIZE;
 vec3 center=texture(frame,uv).rgb;
 float z=z_of(uv,INV_PROJECTION_MATRIX);
 vec3 view=vec3((uv*2.-1.)*vec2(INV_PROJECTION_MATRIX[0].x,INV_PROJECTION_MATRIX[1].y),-1.)*z;
 vec3 relative=mat3(INV_VIEW_MATRIX)*view;
 vec3 world=relative+CAMERA_POSITION_WORLD;
 vec3 sideways=vec3(cos(heading),0.,-sin(heading));
 float oncoach=1.-smoothstep(-.19,-.04,dot(relative,sideways));
 float depth=length(view);
 vec3 vel=mat3(VIEW_MATRIX)*vec3(-sin(heading),0.,cos(heading))*(1.-oncoach)*speed;
 vec2 motion=(vel.xy+view.xy*vel.z/z)/z;
 motion.x-=sweep*.59*(1.+view.x*view.x/(z*z));
 motion.y-=sweep*.59*view.y*view.x/(z*z);
 vec2 travel=.5*motion*vec2(PROJECTION_MATRIX[0].x,PROJECTION_MATRIX[1].y)*duration;
 travel=travel/(1.+length(travel)*1.62);
 float offset=.001175*pow(max(-world.z-42.,0.),2.)-.00036*pow(max(world.z-19.,0.),2.);
 float rail=min(abs(world.x-offset-2.28),abs(world.x-offset-3.84));
 if(world.y<.117 && world.y>-.105 && rail<.088) travel*=.38;
 if(world.y<1.2 && abs(world.x-offset)<1.66) travel*=1.48;
 float amount=length(travel*VIEWPORT_SIZE);
 vec3 outc=center;
 if(amount>.52){
   vec3 acc=vec3(0.);
   float dither=fract(52.982*fract(.06711056*FRAGCOORD.x+.00583715*FRAGCOORD.y));
   for(int j=0;j<9;j++){
     vec2 p=uv+travel*((float(j)-4.+(dither-.5)*.88)/8.);
     acc+=texture(frame,p).rgb;
   }
   outc=mix(center,acc/9.,smoothstep(.52,2.,amount));
 }
 if(oncoach<.5 && depth<24. && world.y<2.25){
   float ao=0.;
   for(int j=0;j<9;j++){
     float a=float(j)*2.39996;
     vec2 p=uv+vec2(cos(a),sin(a))*(.042+.126*float(j)/9.)*.5*vec2(PROJECTION_MATRIX[0].x,PROJECTION_MATRIX[1].y)/z;
     float dz=z-z_of(p,INV_PROJECTION_MATRIX);
     ao+=smoothstep(.048,.21,dz)*(1.-smoothstep(.23,.65,dz));
   }
   outc*=1.-.045*max(ao-1.5,0.);
 }
 vec2 aspect=vec2(VIEWPORT_SIZE.x/VIEWPORT_SIZE.y,1.);
 if(range_to_signal>.05){
   float radius=clamp(.065/range_to_signal,.0024,.45);
   float d=length((uv-lamp)*aspect);
   vec3 lamp_col=vec3(.015,1.,.647);
   float scatter=(.16*exp(-d*d/(radius*radius*1.13))+.447*exp(-d/radius*1.65)+.121*exp(-d/(.014+radius*1.95)));
   outc+=lamp_col*scatter+vec3(.33,.16,.23)*exp(-2.7*d*d/(radius*radius));
 }
 if(range_to_hut>0.){
   float d=length((uv-porch)*aspect);
   float r=(outside?.24:.051)/max(range_to_hut,.1);
   outc+=vec3(1.,.688,.353)*(.58*exp(-d/r)+.128*exp(-d/(.013+r)))*(outside?1.-smoothstep(0.,.35,range_to_hut-depth):1.);
 }
 // Veiling light at the exit of the bridge.
 float lead=-CAMERA_POSITION_WORLD.z;
 float opening=smoothstep(-47.,-40.,lead)*(1.-smoothstep(-35.,-25.,lead));
 outc+=vec3(.099,.111,.12)*opening*smoothstep(4.,24.,depth)*(.4+1.2*outc);
 ALBEDO=outc;
 ALPHA=1.;
}
