// Decode the placement table from Blender. Rows are seed offset, root, height and trunk radius.
export function generator(mt){
  let i=624;
  return function next(){
    if(i===624){
      for(let j=0;j<624;j++){
        const q=(mt[j]&0x80000000)|(mt[(j+1)%624]&0x7fffffff);
        mt[j]=mt[(j+397)%624]^(q>>>1)^((q&1)?0x9908b0df:0);
      }
      i=0;
    }
    let v=mt[i++];
    v^=v>>>11;v^=(v<<7)&0x9d2c5680;v^=(v<<15)&0xefc60000;
    return (v^(v>>>18))>>>0;
  }
}
export function forest(raw,vertex,index,starts,mesh,bounds){
  const words=new Uint32Array(raw.buffer,raw.byteOffset,raw.length/4);
  const values=new Float32Array(raw.buffer,raw.byteOffset,raw.length/4);
  const rand=generator(words.slice(0,624));
  let offset=0;
  function U(a,b){offset+=2;return a+(b-a)*((rand()>>>5)*67108864+(rand()>>>6))/9007199254740992;}
  function count(n){let value;do{value=rand()>>>(n===8?28:29);offset++;}while(value>=n);return value;}
  const {cos,sin,sqrt,min,max,round,PI}=Math;
  const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
  const unit=a=>{const q=1/sqrt(a[0]*a[0]+a[1]*a[1]+a[2]*a[2]);return [a[0]*q,a[1]*q,a[2]*q];};
  const up=[0,0,1];
  const rgb=new Uint8ClampedArray(vertex.buffer);
  const vpos=starts.slice(),ipos=mesh.map(x=>x[0]);
  const clamp=x=>min(65535,max(0,round(x)));
  function point(id,p,c,t,u=0,v=0){
    const i=vpos[id]++*8,b=id*12;
    vertex[i]=clamp((p[0]-bounds[b])*65535/bounds[b+4]);
    vertex[i+1]=clamp((p[2]-bounds[b+1])*65535/bounds[b+5]);
    vertex[i+2]=clamp((-p[1]-bounds[b+2])*65535/bounds[b+6]);
    vertex[i+3]=id;
    if(bounds[b+10]){
      vertex[i+4]=clamp((u-bounds[b+8])*65535/bounds[b+10]);
      vertex[i+5]=clamp((v-bounds[b+9])*65535/bounds[b+11]);
    }
    const j=i*2+12;
    rgb[j]=c[0]*t;rgb[j+1]=c[1]*t;rgb[j+2]=c[2]*t;rgb[j+3]=255;
  }
  function quad(id,a,b,c,d){
    let j=ipos[id];
    index[j++]=a;index[j++]=b;index[j++]=c;index[j++]=a;index[j++]=c;index[j++]=d;
    ipos[id]=j;
  }
  let wood,leaf;
  function tube(a,b,r,t,c,n=3){
    const d=unit(add(b,a,-1)),right=unit([-d[2],0,d[0]]);
    const side=[d[1]*right[2],d[2]*right[0]-d[0]*right[2],-d[1]*right[0]];
    const start=vpos[wood];
    for(let j=0;j<n;j++){
      const w=j*2*PI/n,C=cos(w),S=sin(w);
      const off=[C*right[0]+S*side[0],S*side[1],C*right[2]+S*side[2]];
      const light=.86-.31*off[0]+.15*off[2];
      point(wood,add(a,off,r),c,light);
      point(wood,add(b,off,t),c,light);
      const p=start+2*j,q=start+2*((j+1)%n);
      quad(wood,p,q,q+1,p+1);
    }
  }
  function hardwood(base,h,w){
    const lean=[U(-.09,.09),U(-.085,.085),1],hue=U(36,68),col=[hue-6,hue-4,hue];
    function branch(a,d,l,r,depth){
      const steps=depth?4:3;
      for(let j=0;j<steps;j++){
        d=unit(add(d,[U(-.25,.25),U(-.25,.25),U(-.04,.135)]));
        const b=add(a,d,l/steps);
        tube(a,b,r*(1-j*.2),r*(.92-j*.2),col);
        if(depth&&(j===1||j===2||(j===0&&U(0,1)<.39))){
          const t=U(0,6.283);
          const sub=unit(add(d,[.82*cos(t),.82*sin(t),U(-.33,.39)]));
          branch(a,sub,l*U(.38,.66),r*U(.39,.65),depth-1);
        }
        a=b;
      }
    }
    let a=base,t=U(0,6);
    for(let j=0;j<14;j++){
      t+=U(1.6,3.6);
      const b=add(add(base,lean,h*(j+1)/14),[U(-.063,.063),U(-.06,.06),0]);
      tube(a,b,w*(1-j/14)**1.32,w*(1-(j+1)/14)**1.32+.004,col,6);
      if(j>2&&U(0,1)<.82){
        const d=unit([cos(t),sin(t),U(.7,1.95)]);
        branch(a,d,h*min(U(.135,.32),1.06-j/14),w*(1-j/14)*.56,j<12?2:1);
      }
      a=b;
    }
  }
  function pine(base,h){
    const w=h*U(.008,.014),stem=[U(-.033,.033),U(-.03,.03),1];
    tube(base,add(base,stem,h),w,.005,[45,41,38],6);
    const layers=U(12,20)|0,start=U(.04,.31),spread=U(.132,.227);
    let t=U(0,6);
    const colour=[237,249,255];
    for(let j=0;j<layers;j++){
      const f=start+(1-start)*(j/layers)**.84;
      const width=h*(.02+spread*(1-f)**.78)*U(.85,1.13);
      const branches=6+count(5);
      for(let k=0;k<branches;k++){
        t+=2.39+U(-.28,.28);
        const d=[cos(t),sin(t),U(-.29,.085)+.15*f],a=add(base,stem,(f+U(-.024,.025))*h),l=width*U(.58,1.16);
        if(!(j%2))tube(a,add(a,d,l),.014,.003,[56,51,47]);
        const tex=count(5),light=U(.93,1.15)*(.91+.09*f);
        for(let cross=1;cross>=-1;cross-=2){
          const bend=unit([-sin(t)*cross*.76,cos(t)*cross*.76,.68]),len=l*U(.46,.6);
          for(let step=0;step<3;step++){
            const u=step*.5,pt=add(add(a,d,l*u),up,l*(.37*(u-.43)**2-.065));
            const val=light*(.74+.32*u),i=vpos[leaf];
            point(leaf,add(pt,bend,-len*.52),colour,val,u,(tex+.998)/5);
            point(leaf,add(pt,bend,len*.48),colour,val,u,(tex+.002)/5);
            if(step)quad(leaf,i-2,i-1,i+1,i);
          }
        }
      }
    }
  }
  function brush([x,y,z]){
    const stems=3+count(8);
    for(let k=0;k<stems;k++){
      const a=[x+U(-.3,.3),y+U(-.39,.39),z],d=[U(-.53,.36),U(-.47,.48),U(.18,.71)];
      tube(a,add(a,d),.016,.005,[50,44,42]);
      for(let t=0;t<7;t++){
        const p=add(a,d,U(.19,1));
        const q=add(p,add([U(-.25,.2),U(-.22,.21),U(.02,.19)],d,.15));
        tube(p,q,.013,.002,[42,45,46]);
        if(!(t%2))tube(add(p,up,.012),add(q,up,.013),.013,.01,[135,149,163]);
      }
    }
  }
  for(let j=625;j<words.length;j+=6){
    const x=words[j],kind=(x>>>22)&3,section=x>>>24,position=x&4194303;
    while(offset<position){offset++;rand();}
    if(offset!==position)throw Error('Bad tree seed');
    const root=[values[j+1],values[j+2],values[j+3]],h=values[j+4];
    wood=section===8?28:4+section;leaf=19+section;
    if(kind===3){wood=12+section-(section>3);brush(root);continue;}
    if(section!==8)tube(add(root,up,-3.7),add(root,up,.09),.197,.116,[44,42,39],6);
    if(kind===1)hardwood(root,h,values[j+5]);else pine(root,h);
  }
  for(let i=4;i<=28;i++)
    if(vpos[i]!==starts[i+1]||ipos[i]!==mesh[i][0]+mesh[i][1])throw Error('Bad forest topology');
}
