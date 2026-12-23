import {generator} from './grove.js';
// Match the three periodic noise fields used for frost, snow and grit in the original material.
export function frost(){
  const mt=new Uint32Array(624);
  mt[0]=12177;
  for(let i=1;i<624;i++)mt[i]=(Math.imul(1812433253,mt[i-1]^(mt[i-1]>>>30))+i)>>>0;
  const next=generator(mt),F=Math.fround,N=1024,field=new Float32Array(N*N),grid=new Float32Array(N*N),pixels=new Uint8Array(N*N*4);
  const weights=new Float32Array(N);
  for(let channel=0;channel<3;channel++){
    field.fill(0);
    const first=[16,64,1024][channel];
    for(let m=first;m<=N;m*=2){
      let i=0;
      while(i<m*m){
        const a=F(F(next()/2147483648)-1),b=F(F(next()/2147483648)-1);
        const r=F(F(a*a)+F(b*b));
        if(r>1||!r)continue;
        const scale=Math.sqrt(-2*Math.log(r)/r);
        grid[i++]=b*scale;grid[i++]=a*scale;
      }
      const gain=(first/m)**.72;
      if(m===N){
        for(let j=0;j<N*N;j++)field[j]+=gain*grid[j];
        continue;
      }
      const step=m/N;
      for(let x=0;x<N;x++){
        const t=x*step-(x*step|0);
        weights[x]=t*t*(3-2*t);
      }
      for(let y=0;y<N;y++){
        const row=(y*step|0)*m,below=(row+m)%(m*m),a=weights[y];
        for(let x=0;x<N;x++){
          const left=x*step|0,right=(left+1)&(m-1),s=weights[x];
          field[y*N+x]+=gain*((1-a)*((1-s)*grid[row+left]+s*grid[row+right])+a*((1-s)*grid[below+left]+s*grid[below+right]));
        }
      }
    }
    for(let k=0;k<N*N;k++){
      pixels[4*k+channel]=Math.min(255,Math.max(0,128+46*field[k]));
      pixels[4*k+3]=255;
    }
  }
  return pixels;
}
