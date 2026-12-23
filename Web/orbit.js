import {curve,clamp} from './track.js';

const {cos,sin,atan2,tan,hypot,PI}=Math;
const rad=PI/180,axis=s=>curve(s)-1.84;
const smooth=(a,b,t)=>{const q=clamp((t-a)/(b-a),0,1);return q*q*(3-2*q);};
export const home=()=>({angle:28,elevation:12,zoom:1});

// Vehicle prototypes use the same packed vertex format as the terrain. Each moving
// component is submitted as an instance, sharing its geometry across the consist.
export function stock(parts,uniforms){
  if(parts.length>10)throw Error('Too many train prototypes');
  const vertex=new Uint16Array(8*parts.reduce((n,p)=>n+p.v.length/7,0));
  const index=new Uint32Array(parts.reduce((n,p)=>n+p.f.length,0));
  const rgb=new Uint8ClampedArray(vertex.buffer),draw={};
  const bounds=[];
  let start=0,first=0;
  for(const {name,v,f} of parts){
    const id=bounds.length,ground=name==='Ground',k=32+12*(42+id);
    for(let j=0;j<3;j++){
      let lo=Infinity,hi=-Infinity;
      for(let i=j;i<v.length;i+=7){lo=Math.min(lo,v[i]);hi=Math.max(hi,v[i]);}
      uniforms[k+j]=lo/1000;
      uniforms[k+j+4]=(hi-lo)/1000;
      for(let i=j,p=start*8+j;i<v.length;i+=7,p+=8)
        vertex[p]=Math.round((v[i]-lo)*65535/Math.max(1,hi-lo));
    }
    uniforms[k+3]=ground?11:12;
    for(let i=0,p=start*8;i<v.length;i+=7,p+=8){
      vertex[p+3]=42+id;vertex[p+4]=v[i+6];
      rgb[p*2+12]=v[i+3];rgb[p*2+13]=v[i+4];rgb[p*2+14]=v[i+5];rgb[p*2+15]=255;
    }
    for(let i=0;i<f.length;i++)index[first+i]=f[i]+start;
    draw[name]=[first,f.length,id];
    bounds.push([start,start+v.length/7-1,ground?11:12]);
    first+=f.length;start+=v.length/7;
  }
  return {vertex,index,draw,bounds};
}
export function unpackTrain(data){
  const bytes=new Uint8Array(data);
  const length=new DataView(data).getUint32(0,true);
  const table=JSON.parse(new TextDecoder().decode(bytes.subarray(4,4+length)));
  let offset=4+length;
  const parts=table.map(([name,n,m])=>{
    const v=new Int32Array(n*7),f=new Uint32Array(m);
    for(let k=0;k<8;k++){
      let value=0;
      const count=k===7?m:n,wide=k<3||k===7;
      for(let i=0;i<count;i++){
        const j=offset+i;
        let d=bytes[j];
        if(wide)d|=bytes[j+count]<<8|bytes[j+2*count]<<16|bytes[j+3*count]<<24;
        value=wide?value+d:(value+d)&255;
        if(k===7)f[i]=value;else v[i*7+k]=value;
      }
      offset+=count*(wide?4:1);
    }
    return {name,v,f};
  });
  if(offset!==bytes.length)throw Error('Incomplete train');
  return parts;
}
export async function loadTrain(){
  const response=await fetch('train.bin');
  if(!response.ok)throw Error('Train unavailable');
  let data=await response.arrayBuffer();
  const signature=new Uint8Array(data,0,2);
  if(signature[0]===31&&signature[1]===139)
    data=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return unpackTrain(data);
}

function body(s,span){
  const front=axis(s+span),rear=axis(s-span),heading=atan2(front-rear,2*span);
  return {x:(front+rear)*.5,z:-s,c:cos(heading),d:sin(heading),heading};
}
function camera(w,h,s,engine,view){
  const angle=rad*view.angle,side=Math.abs(sin(angle)),aft=-cos(angle);
  const back=smooth(.74,.99,aft),broad=smooth(.55,.99,side),portrait=smooth(.98,.46,w/h);
  const lift=clamp(view.elevation+back*15+broad*6,-4,72)*rad;
  const distance=(13.1+1.4*portrait+2.5*broad)/Math.sqrt(view.zoom);
  const focus=1.3*smooth(-.2,1,cos(angle));
  const target=[engine.x+engine.d*focus,1.82,engine.z-engine.c*focus];
  // Keep the orbit inside the tree line. Over the carriage roofs and the
  // first stretch of the viaduct, smoothly move the camera up for clearance.
  const radius=Math.min(distance*cos(lift),7.48/Math.max(side,.01));
  const yaw=engine.heading+angle;
  const rear=Math.max(.0001,-cos(yaw));
  const span=Math.min(radius,(32.15-target[2])/rear);
  const x=target[0]+span*sin(yaw),z=target[2]-span*cos(yaw);
  const high=smooth(0,6,radius-span);
  const y=Math.max(1.25,1.82+distance*sin(lift),1.25+broad*2.1,1.25+back*4.6,1.25+high*9.8);
  const eye=[x,y,z];
  let delta=target.map((a,i)=>a-eye[i]);
  const dist=hypot(...delta),forward=delta.map(v=>v/dist);
  const right=[-cos(yaw),0,-sin(yaw)];
  const up=[-forward[1]*right[2],forward[0]*right[2]-forward[2]*right[0],forward[1]*right[0]];
  const horizontal=(42+32*broad+5*high)*rad,vertical=(41+7*broad)*rad;
  const zoom=Math.sqrt(view.zoom);
  const fy=Math.min(1/tan(vertical/2),w/h/tan(horizontal/2))*zoom;
  return {eye,right,up,forward,fy,fx:fy*h/w};
}

export function orbit(scene,train,w,h,t,view){
  const u=scene.uniforms;
  const s=(t-(292.15-103)/30)*8.05,head=s+20;
  const loco=body(head,4.1);
  const {eye,right,up,forward,fx,fy}=camera(w,h,head,loco,view);
  u.set([...eye,head,...right,fx,...up,fy,...forward,t,loco.c,0,loco.d,0,
    0,0,-1,0,loco.x+4*loco.d,3.92,loco.z-4*loco.c,0,w,h,.0015,1]);

  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const fromFront=smooth(.13,.93,(eye[0]-loco.x)*loco.d-(eye[2]-loco.z)*loco.c-5.26);
  for(const [i,x,y] of [[0,0,3.305],[1,.953,1.826],[2,-.953,1.826]]){
    const lamp=[loco.x+loco.c*x+loco.d*5.26-eye[0],y-eye[1],loco.z+loco.d*x-loco.c*5.26-eye[2]];
    const depth=dot(lamp,forward),px=.5+.5*fx*dot(lamp,right)/depth,py=.5+.5*fy*dot(lamp,up)/depth;
    const gain=depth>0&&px>0&&px<1&&py>0&&py<1?fromFront*(i?.42:1):0;
    u.set([px,py,depth,gain],928+4*i);
  }
  const visible=[],mirrors=[];
  const planes=[forward,forward.map(c=>-c)];
  for(const [vector,scale] of [[right,fx],[up,fy]])
    for(const sign of [-1,1])planes.push(forward.map((c,j)=>c+sign*scale*vector[j]));
  for(let id=3;id<42;id++){
    const o=32+id*12,x=u[o],z=u[o+2],dx=u[o+4],dz=u[o+6];
    const mirror=id<=28;
    const inside=(low,high)=>planes.every(([a,b,c],j)=>
      a*((a>0?high:low)-eye[0])+b*(u[o+1]+(b>0?u[o+5]:0)-eye[1])+
      c*(z+(c>0?dz:0)-eye[2])+(j===1?87:0)>-.005);
    if(inside(id===37?x*1.9:x,x+dx))visible.push(scene.mesh[id]);
    if(mirror&&inside(2*Math.min(axis(-z),axis(-z-dz),-1.84)-x-dx,
                      2*Math.max(axis(-z),axis(-z-dz))-x))
      mirrors.push([...scene.mesh[id],1,id]);
  }
  visible.push(...mirrors);
  let instance=2;
  function part(name,vehicle,offset=0,height=0,spin=0){
    const draw=train.draw[name];
    if(!draw)return;
    if(instance>33)throw Error('Too many train components');
    const [first,amount,id]=draw,{x,z,c,d}=vehicle;
    u.set([x+d*offset,height,z-c*offset,c,d,cos(spin),sin(spin),0],(164+instance*2)*4);
    visible.push([first,amount,instance++,id]);
  }
  const angle=8.05*t/.76,wheel=-8.05*t/.435;
  part('Ground',{x:0,z:0,c:1,d:0});
  part('Loco',loco);
  for(const off of [-1.47,.20,1.87])part('Driver',loco,off,.854,-angle);
  for(const off of [4.10,-4.05])part('Axle',loco,off,.529,wheel);
  part('LinkR',loco,.28*sin(angle),.28*cos(angle));
  part('LinkL',loco,.28*cos(angle),-.28*sin(angle));
  for(const [side,phi] of [['GearR',angle],['GearL',angle+PI/2]]){
    const lift=.28*cos(phi);
    part(side,loco,.2+.28*sin(phi),.854+lift,Math.asin((.03-lift)/2.18));
  }
  for(const off of [7,-7,-21,-35]){
    const coach=body(s+off,4.85);
    part('Coach',coach);
    for(const axle of [5.79,3.91,-3.91,-5.79])part('Axle',coach,axle,.529,wheel);
    if(off===-35)part('Tail',coach);
  }
  return {uniforms:u,visible,train};
}
