// Data is in scene metres. Pose samples are the pan, depression and tilt at 30 Hz.
export const lengthSeconds=14.4, flakeCount=13400;
export const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const {sin,cos,atan,hypot}=Math, rad=Math.PI/180;

import {forest,generator} from './grove.js';
import {rocks} from './rocks.js';
export function unpack(manifest,raw){
  const {n,m,bounds,mesh,camera,starts,blocks}=manifest;
  if(raw.byteLength!==blocks[6]||bounds.length!==504)throw Error('Incomplete geometry');
  const vertex=new Uint16Array(n*8),index=new Uint32Array(m);
  const count=n-starts[29]+starts[3],tri=m-mesh[29][0]+mesh[3][0];
  let start=blocks[4];
  for(let a=0;a<8;a++){
    let sum=0;
    for(let i=0;i<count;i++){
      sum+=raw[start+i]|(raw[start+count+i]<<8);
      const j=i<starts[3]?i:i+starts[29]-starts[3];
      vertex[8*j+a]=sum;
    }
    start+=count*2;
  }
  let sum=0;
  for(let i=0;i<tri;i++){
    sum+=raw[start+i]|(raw[start+i+tri]<<8)|(raw[start+i+tri*2]<<16)|(raw[start+i+tri*3]<<24);
    index[i<mesh[3][0]?i:i+mesh[29][0]-mesh[3][0]]=sum;
  }
  const colour=new Uint8ClampedArray(vertex.buffer);
  for(const j of [29,41]){
    for(let i=starts[j]*16+13;i<starts[j+1]*16;i+=16){
      colour[i-1]=colour[i]-10;
      colour[i+1]=colour[i]+(j===29?14:13);
    }
  }
  const sub=i=>raw.subarray(blocks[i],blocks[i+1]);
  forest(sub(0),vertex,index,starts,mesh,bounds);
  const rand=generator(new Uint32Array(raw.buffer,raw.byteOffset,624).slice());
  const U=(a,b)=>a+(b-a)*((rand()>>>5)*67108864+(rand()>>>6))/9007199254740992;
  rocks([sub(1),sub(2),sub(3)],vertex,index,starts,mesh,bounds,rand,U);
  let seed=197235;
  const snow=new Float32Array(4*flakeCount);
  for(let i=0;i<snow.length;i++){
    seed=Math.imul(seed,1664525)+1013904223|0;
    snow[i]=(seed>>>0)/4294967296;
  }
  const uniforms=new Float32Array(240*4);
  uniforms.set(bounds,32);
  return {uniforms,mesh,vertex,index,snow,camera};
}

export const curve=s=>.001175*Math.max(0,s-42)**2-.00036*Math.min(0,s+19)**2;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

export function frame(scene,w,h,t,yaw=0,pitch=0,exposure=.012){
  const {uniforms:u,camera:keys}=scene;
  const phase=clamp(t*30,0,keys.length-1.001), i=Math.floor(phase);
  const [pan,down,tilt]=keys[i].map((v,j)=>v+(phase-i)*(keys[i+1][j]-v));
  const s=(t-(292.15-103)/30)*8.05;
  const heading=atan((curve(s+.1)-curve(s-.1))*5);
  const tall=clamp((h/w-1.78)/.38,0,1);
  const wide=clamp((w/h-.58)/1.,0,1);
  const fy=1/Math.tan(rad*(45+2*tall-12*wide)), fx=fy*h/w;
  const half=atan(1/fx)/rad;
  const edge=Math.max(0,half-29.37);
  const view=clamp(pan+yaw+edge*Math.cos(rad*pan),11.1+edge,168.-edge);
  const y=rad*(-view+1.22*tall*cos(rad*view)+.041*sin(19.1*t))-heading;
  const x=rad*(-down+pitch+.057*sin(21.3*t)), z=rad*(-tilt+.043*sin(14.9*t));
  const cy=cos(y),sy=sin(y),cx=cos(x),sx=sin(x),cz=cos(z),sz=sin(z);
  const right=[cy*cz+sy*sx*sz,cx*sz,-sy*cz+cy*sx*sz];
  const up=[-cy*sz+sy*sx*cz,cx*cz,sy*sz+cy*sx*cz];
  const forward=[-sy*cx,sx,-cy*cx];

  const eye=[curve(s),2.69+.005*sin(35*t)+.003*sin(15.7*t),-s];
  u.set([...eye,1,...right,fx,...up,fy,...forward,t,cos(heading),0,sin(heading),
    rad*(keys[i+1][0]-keys[i][0])*30]);
  for(const [k,point,radius] of [[20,[.6,4.28,.232],65],[24,[9.39,3.31,-28.06],50]]){
    const delta=point.map((q,j)=>q-eye[j]);
    const depth=dot(delta,forward), range=hypot(...delta);
    if(depth>.04&&eye[2]>point[2]&&range<radius){
      u.set([.5+.5*fx*dot(delta,right)/depth,.5+.5*fy*dot(delta,up)/depth,range,0],k);
    }else u.set([0,0,-1,0],k);
  }
  u.set([w,h,exposure,0],28);

  // Reject assemblies whose whole bounds lie outside the moving frustum.
  const planes=[forward,forward.map(c=>-c)];
  for (const [v,f] of [[right,fx],[up,fy]]){
    for (const sign of [-1,1]) planes.push(forward.map((c,j)=>c+sign*f*v[j]));
  }
  const visible=scene.mesh.filter((_,id)=>{
    const o=32+id*12;
    if(u[o+3]>=3&&u[o+3]<=5)return true;
    return planes.every(([a,b,c],j)=>
      a*(u[o]-eye[0]+(a>0?u[o+4]:0))+
      b*(u[o+1]-eye[1]+(b>0?u[o+5]:0))+
      c*(u[o+2]-eye[2]+(c>0?u[o+6]:0))+(j===1?130:0)>-.005);
  });
  return {uniforms:u,visible,pan};
}
