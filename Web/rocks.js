// The gradient lattice and placement tables come from the same Blender model as the trees.
export function rocks([seeds,table,field],vertex,index,starts,mesh,bounds,rand,U){
  const offsets=new Uint32Array(seeds.buffer,seeds.byteOffset,seeds.byteLength/4);
  const p=new Float32Array(table.buffer,table.byteOffset,table.byteLength/4);
  const gradient=new Int8Array(field.buffer,field.byteOffset+512,768);
  const {floor,sin,cos,max,min,round,PI,sqrt}=Math;
  const fade=x=>x*x*x*(x*(x*6-15)+10);
  const lerp=(a,b,t)=>a+(b-a)*t;
  function noise(x,y,z){
    const i=floor(x),j=floor(y),k=floor(z);
    x-=i;y-=j;z-=k;
    function dot(a,b,c){
      const h=3*((field[256+((field[(i+a)&255]+j+b)&255)]+k+c)&255);
      return gradient[h]*(x-a)+gradient[h+1]*(y-b)+gradient[h+2]*(z-c);
    }
    const u=fade(x),v=fade(y);
    return lerp(lerp(lerp(dot(0,0,0),dot(1,0,0),u),lerp(dot(0,1,0),dot(1,1,0),u),v),
                lerp(lerp(dot(0,0,1),dot(1,0,1),u),lerp(dot(0,1,1),dot(1,1,1),u),v),fade(z));
  }
  const rgb=new Uint8ClampedArray(vertex.buffer);
  const xyz=new Float32Array(65*53*3);
  let cursor=starts[3],tri=mesh[3][0],at=0;
  const put=(x,k)=>min(65535,max(0,round((x-bounds[36+k])*65535/bounds[40+k])));
  for(let r=0;r<offsets.length;r++){
    while(at<offsets[r]){rand();at++;}
    const [x,s,z,rx,ry,h,bands,steps]=p.subarray(r*8,r*8+8);
    for(let j=0;j<=bands;j++){
      const t=j/bands;
      for(let i=0;i<steps;i++){
        const a=i*2*PI/steps,dx=cos(a),dy=sin(a),q=(j*steps+i)*3;
        const n=noise(dx*3+s,dy*2+x,t*4);
        const fold=.135*noise(dx*5+s,dy*5+x,t*4.5)+.05*noise(dx*19,dy*16,s+t*21);
        const radius=(1+n*.27+fold)*(.98-t**3*.95);
        xyz[q]=x+rx*(dx*radius+.19*t);
        xyz[q+1]=s+ry*(dy*radius+.13*t);
        xyz[q+2]=z+h*(t+.049*n+.016*fold);
      }
    }
    for(let j=0;j<=bands;j++){
      for(let i=0;i<steps;i++){
        const q=3*(j*steps+i),px=xyz[q],py=xyz[q+1],pz=xyz[q+2];
        const shift=i===steps-1?1-steps:1;
        let up=1;
        if(j<bands){
          const b=q+3*shift,c=q+3*steps;
          const x1=xyz[b]-px,y1=xyz[b+1]-py,z1=xyz[b+2]-pz;
          const x2=xyz[c]-px,y2=xyz[c+1]-py,z2=xyz[c+2]-pz;
          const nx=y1*z2-z1*y2,ny=z1*x2-x1*z2,nz=x1*y2-y1*x2;
          up=nz/sqrt(nx*nx+ny*ny+nz*nz);
        }
        const t=min(1,max(0,(U(-.15,.15)+up-.44)/.38));
        const brightness=42+22*noise(py,px,pz)+U(-12,13)+t*t*(3-2*t)*90;
        at+=4;
        const v=cursor*8;
        vertex[v]=put(px,0);vertex[v+1]=put(pz,1);vertex[v+2]=put(-py,2);vertex[v+3]=3;
        rgb[v*2+12]=brightness-6;rgb[v*2+13]=brightness;rgb[v*2+14]=brightness+11;rgb[v*2+15]=255;
        if(j){
          const b=cursor+shift;
          index[tri++]=cursor-steps;index[tri++]=b-steps;index[tri++]=b;
          index[tri++]=cursor-steps;index[tri++]=b;index[tri++]=cursor;
        }
        cursor++;
      }
    }
  }
  if(cursor!==starts[4]||tri!==mesh[4][0])throw Error('Bad mountain topology');
}
