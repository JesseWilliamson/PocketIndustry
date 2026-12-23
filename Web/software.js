import {curve} from './track.js';
// For browsers without any graphics context. Same track, models, textures and controls.
export function makeCPU(canvas,data,maps,w,h){
  const ctx=canvas.getContext('2d',{alpha:false});
  const u=data.uniforms, v=data.vertex, idx=data.index, n=v.length/8, snow=data.snow;
  const attrs=new Uint8Array(v.buffer);
  const xyz=new Float32Array(n*3), tex=new Float32Array(n*2);
  const x=new Float32Array(n),y=new Float32Array(n),depth=new Float32Array(n);
  for(let i=0;i<n;i++){
    const p=8*i,k=32+12*v[p+3];
    for(let j=0;j<3;j++)xyz[3*i+j]=u[k+j]+u[k+4+j]*v[p+j]/65535;
    for(let j=0;j<2;j++)tex[2*i+j]=u[k+8+j]+u[k+10+j]*v[p+4+j]/65535;
  }
  // Populate each visible draw from a contiguous range of mesh vertices.
  const bounds=data.mesh.map(([a,m],id)=>{
    let min=n,max=0;
    for(let j=a;j<a+m;j++){min=Math.min(min,idx[j]);max=Math.max(max,idx[j]);}
    return [min,max,u[35+id*12]];
  });
  const terrain={xyz,idx,attrs,bounds};
  let train;
  function attach(data){
    const raw=data.vertex,n=raw.length/8,xyz=new Float32Array(n*3);
    for(let i=0;i<n;i++){
      const p=8*i,k=32+12*raw[p+3];
      for(let j=0;j<3;j++)xyz[3*i+j]=u[k+j]+u[k+4+j]*raw[p+j]/65535;
    }
    train={xyz,idx:data.index,attrs:new Uint8Array(raw.buffer),bounds:data.bounds};
  }
  let screen,rgba,zBuffer,W,H;
  function resize(width,height){
    W=width;H=height;
    screen=ctx.createImageData(W,H);
    rgba=new Uint32Array(screen.data.buffer);
    zBuffer=new Float32Array(W*H);
  }
  resize(w,h);
  const fog=new Float32Array(8192);
  for(let i=0;i<fog.length;i++)fog[i]=Math.exp(-.027*(i/64)-.00068*(i/64)**2);
  const pack=(r,g,b)=>0xff000000|(b<<16)|(g<<8)|r;
  function render(_,pose){
    const [ox,oy,oz,,rx,ry,rz,F,ux,uy,uz,G,fx,fy,fz,t,c,,s]=u;
    const pow=Math.pow;
    zBuffer.fill(0);
    for(let j=0;j<H;j++){
      let v=(1-2*(j+.5)/H)/G;
      let a=Math.min(1,Math.max(0,((fy+v*uy)/Math.sqrt(1+v*v)+.052)/.74));
      a=pow(a*a*(3-2*a),.73);
      rgba.fill(pack(104+100*a,112+101*a,120+104*a),j*W,(j+1)*W);
    }
    for(const group of pose.visible){
      const [i0,amount,instance=0,id=data.mesh.indexOf(group)]=group;
      const {xyz,idx,attrs,bounds}=instance>=2?train:terrain;
      const [min,max,mat]=bounds[id],m=(164+instance*2)*4;
      const outside=u[31]>.5;
      const cutoff=outside&&mat>=8&&mat<=10?3.8:.06;
      const arch=outside&&id===37;
      const moving=mat===12;
      const clothing=mat===3||mat===4, coach=clothing||mat===5;
      const sample=clothing||mat===8, white=mat===1;
      const {width:tw,height:th,pixels:img}=maps[clothing?mat-2:mat===8?3:0][0];
      for(let j=min;j<=max;j++){
        let ax=xyz[j*3],ay=xyz[j*3+1],az=xyz[j*3+2];
        if(outside&&id===41){
          const side=ax-curve(-az);
          const channel=Math.min(1,Math.max(0,(.4-Math.abs(side+1.06))/.3));
          const bed=Math.min(1,Math.max(0,(1.53-Math.abs(side+1.84))/.61));
          ay+=bed*Math.min(0,-.81*ay-.04-.043*channel);
        }
        if(outside&&id===39&&ax<curve(-az)){depth[j]=0;continue;}
        if(moving){
          const rz=ay*u[m+6]+az*u[m+5];
          ay=u[m+1]+ay*u[m+5]-az*u[m+6];
          az=u[m+2]+ax*u[m+4]+rz*u[m+3];
          ax=u[m]+ax*u[m+3]-rz*u[m+4];
        }else if(instance===1)ax=2*(curve(-az)-1.84)-ax;
        else if(arch&&ax<1.1)ax=1.1+(ax-1.1)*1.83;
        const a=coach?ax*c-az*s:ax-ox,b=ay-oy,d=coach?ax*s+az*c:az-oz;
        const z=a*fx+b*fy+d*fz;
        if(z<cutoff||z>110){depth[j]=0;continue;}
        depth[j]=1/z;
        x[j]=(.5+.5*(a*rx+b*ry+d*rz)*F/z)*W;
        y[j]=(.5-.5*(a*ux+b*uy+d*uz)*G/z)*H;
      }
      for(let k=i0;k<i0+amount;k+=3){
        const a=idx[k],b=idx[k+1],d=idx[k+2];
        const z0=depth[a],z1=depth[b],z2=depth[d];
        if(!z0||!z1||!z2)continue;
        const x0=x[a],x1=x[b],x2=x[d],y0=y[a],y1=y[b],y2=y[d];
        const left=Math.max(0,Math.ceil(Math.min(x0,x1,x2))),right=Math.min(W-1,Math.max(x0,x1,x2)|0);
        if(left>right)continue;
        const top=Math.max(0,Math.ceil(Math.min(y0,y1,y2))),bottom=Math.min(H-1,Math.max(y0,y1,y2)|0);
        if(top>bottom)continue;
        const det=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);
        if(Math.abs(det)<.001)continue;
        const dx1=(y2-y0)/det,dx2=(y0-y1)/det,dy1=(x0-x2)/det,dy2=(x1-x0)/det;
        const C=a*16+12,B=b*16+12,D=d*16+12;
        for(let j=top;j<=bottom;j++){
          let f1=dx1*(left-x0)+dy1*(j-y0),f2=dx2*(left-x0)+dy2*(j-y0);
          for(let i=left;i<=right;i++,f1+=dx1,f2+=dx2){
            if(f1<-.00001||f2<-.00001||f1+f2>1.00001)continue;
            const l=j*W+i,q0=(1-f1-f2)*z0,q1=f1*z1,q2=f2*z2,inv=q0+q1+q2;
            if(inv<=zBuffer[l])continue;
            const dist=1/inv,p=q0*dist,q=q1*dist,r=q2*dist;
            let red=attrs[C]*p+attrs[B]*q+attrs[D]*r;
            let green=attrs[C+1]*p+attrs[B+1]*q+attrs[D+1]*r;
            let blue=attrs[C+2]*p+attrs[B+2]*q+attrs[D+2]*r;
            if(sample||white){
              const tx=tex[a*2]*p+tex[b*2]*q+tex[d*2]*r;
              const ty=tex[a*2+1]*p+tex[b*2+1]*q+tex[d*2+1]*r;
              if(sample){
                const pix=4*(Math.min(tw-1,tx*tw|0)+tw*Math.min(th-1,ty*th|0));
                if(img[pix+3]<115)continue;
                if(clothing){
                  let shade=oz>35&&oz<43?.37:1;
                  red=img[pix]*shade;green=img[pix+1]*shade;blue=img[pix+2]*shade;
                }else{red*=img[pix]/255;green*=img[pix+1]/255;blue*=img[pix+2]/255;}
              }else if(tx<5.6){
                const h0=xyz[a*3+1]*p+xyz[b*3+1]*q+xyz[d*3+1]*r;
                const pos=4*(((tx*.08*1024|0)&1023)+1024*((ty*.08*1024|0)&1023));
                const rail=Math.min(Math.abs(tx-2.28),Math.abs(tx-3.84));
                const noise=(img[pos]-128)*.0007+(img[pos+1]-128)*.00042;
                let shade=Math.max(.23,Math.min(1,(h0+noise+.122-.044*Math.max(0,1-rail/.33))/.115));
                if(ty<-35.8&&ty>-42.4)shade*=.34;
                red*=shade;green*=shade;blue*=shade;
              }
            }
            const alt=xyz[a*3+1]*p+xyz[b*3+1]*q+xyz[d*3+1]*r;
            if(outside&&!moving&&alt<.58&&(white||mat===11||mat===0)){
              const station=-xyz[a*3+2]*p-xyz[b*3+2]*q-xyz[d*3+2]*r;
              const ahead=station-u[3];
              if(ahead>-62&&ahead<6.5){
                const lateral=Math.abs(xyz[a*3]*p+xyz[b*3]*q+xyz[d*3]*r-curve(station)+1.84);
                const shade=.3+.7*Math.min(1,Math.max(0,(lateral-.83)/1.53));
                red*=shade;green*=shade;blue*=shade;
              }
            }
            const air=clothing?1:moving?Math.exp(-.011*dist-.000475*dist*dist):fog[Math.min(8191,dist*68|0)];
            const sky=Math.min(1,Math.max(0,(alt-1)/15))*Math.max(0,(.55-j/H)*1.8);
            let base=104+sky*105;
            if(mat===7){red*=1.12;green*=1.12;blue*=1.12;}
            zBuffer[l]=inv;
            rgba[l]=pack(Math.min(255,red*air+base*(1-air)),Math.min(255,green*air+(base+8)*(1-air)),Math.min(255,blue*air+(base+17)*(1-air)));
          }
        }
      }
    }
    ctx.putImageData(screen,0,0);
    if(u[22]>0){
      const xx=u[20]*W,yy=(1-u[21])*H,R=H*.23/u[22];
      const g=ctx.createRadialGradient(xx,yy,0,xx,yy,R);
      g.addColorStop(0,'#d7fffdec');g.addColorStop(.25,'#2fffc598');g.addColorStop(1,'#14ffb400');
      ctx.fillStyle=g;ctx.fillRect(xx-R,yy-R,2*R,2*R);
    }
    if(u[31]>.5)for(let p=928;p<=936;p+=4){
      const xx=u[p]*W,yy=(1-u[p+1])*H,z=u[p+2],gain=u[p+3];
      if(!gain||xx<0||xx>=W||yy<0||yy>=H||zBuffer[(yy|0)*W+(xx|0)]>1/(z-.49))continue;
      const R=H*.39*u[11]/z;
      const g=ctx.createRadialGradient(xx,yy,0,xx,yy,R);
      g.addColorStop(0,'rgba(255,227,156,'+.68*gain+')');
      g.addColorStop(.38,'rgba(255,183,97,'+.21*gain+')');
      g.addColorStop(1,'rgba(255,183,97,0)');
      ctx.fillStyle=g;ctx.fillRect(xx-R,yy-R,2*R,2*R);
    }
    ctx.fillStyle='#eff7ff95';
    for(let i=0;i<snow.length;i+=4){
      const a=((snow[i]*29+t*1.33-ox+304.5)%29)-14.5;
      const b=((snow[i+1]*23-t*(1.47+snow[i+3]*1.71)-oy+241.5)%23)-11.5;
      const d=((snow[i+2]*32-t*.73-oz+336)%32)-16;
      const z=a*fx+b*fy+d*fz;
      if(z<.25||z>11||b+oy<0)continue;
      const X=(.5+.5*(a*rx+b*ry+d*rz)*F/z)*W;
      const Y=(.5-.5*(a*ux+b*uy+d*uz)*G/z)*H;
      if(X<0||X>=W||Y<0||Y>=H||zBuffer[(Y|0)*W+(X|0)]>1/z)continue;
      const r=Math.max(.45,H*.012*snow[i+3]/z);
      ctx.fillRect(X,Y,r,r*1.35);
    }
  }
  return {render,resize,attach};
}
