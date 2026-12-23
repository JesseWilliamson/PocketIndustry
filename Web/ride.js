import {clamp,frame,unpack,lengthSeconds} from './track.js';
const $=id=>document.getElementById(id);
const music=$('music'),cover=$('cover'),start=$('start'),main=document.querySelector('main');
const controls=$('controls'),seek=$('seek'),fs=$('fullscreen');
let canvas=$('view'),renderer,scene,output=()=>null,active=false,playing=false,failed=false;
let yaw=0,pitch=0,t=5.7,width,height,scale=1,dirty=true,muted=false,raf=0,last=0;
let pointer=null,scrubbing=false,resume=false,hideAfter=0,thumb=0;
const go=(button,label,id)=>{
  button.setAttribute('aria-label',label);button.title=label;
  button.querySelector('use').setAttribute('href','#'+id);
};
const launchLabel=label=>start.querySelector('span').textContent=label;
const fatal=message=>{
  failed=true;active=false;playing=false;music.pause();cancelAnimationFrame(raf);
  main.classList.remove('running');cover.hidden=false;cover.classList.add('error');
  $('status').textContent=message;launchLabel('Retry');start.disabled=false;controls.hidden=true;
};
async function fetched(file){
  const r=await fetch(file);
  if(!r.ok)throw Error('Asset missing '+file);
  return r;
}
async function geometry(){
  const [meta,res]=await Promise.all([fetched('pass.json').then(r=>r.json()),fetched('pass.bin')]);
  let packed=await res.arrayBuffer();
  const magic=new Uint8Array(packed,0,2);
  if(magic[0]===31&&magic[1]===139){
    const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
    packed=await new Response(stream).arrayBuffer();
  }
  return unpack(meta,new Uint8Array(packed));
}
// Generate the snow grain concurrently with asset loading and terrain assembly.
async function grain(){
  let pixels;
  try{
    pixels=await new Promise((resolve,reject)=>{
      const worker=new Worker(new URL('./grain.js',import.meta.url),{type:'module'});
      worker.onmessage=e=>{worker.terminate();resolve(e.data);};
      worker.onerror=e=>{worker.terminate();reject(e);};
    });
  }catch{
    pixels=(await import('./frost.js')).frost();
  }
  const image=document.createElement('canvas');
  image.width=image.height=1024;
  image.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer),1024,1024),0,0);
  return pyramid(image);
}
async function atlas(name){
  const img=new Image();
  img.src=name+'.webp'; await img.decode();
  return pyramid(img);
}
function pyramid(img){
  const scratch=document.createElement('canvas');
  const ctx=scratch.getContext('2d',{willReadFrequently:true});
  const levels=[];
  let width=img.width,height=img.height;
  while(true){
    scratch.width=width;scratch.height=height;
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(img,0,0,width,height);
    const pixels=new Uint8Array(ctx.getImageData(0,0,width,height).data.buffer);
    levels.push({width,height,pixels});
    if(width===1&&height===1)break;
    width=Math.max(1,width>>1);height=Math.max(1,height>>1);
  }
  scratch.width=1;scratch.height=1;
  return levels;
}
function size(){
  const w=Math.max(1,main.clientWidth),h=Math.max(1,main.clientHeight);
  const dpr=Math.min(window.devicePixelRatio||1.5,Math.sqrt((main.dataset.graphics==="CPU"?115200:1000000)/(w*h)))*scale;
  const W=Math.round(w*dpr),H=Math.round(h*dpr);
  if(W===width&&H===height)return;
  canvas.width=width=Math.max(2,W);canvas.height=height=Math.max(2,H);
  renderer?.resize(width,height);
  dirty=true;
}
async function engine(data,maps){
  if(navigator.gpu){
    let device;
    try{
      const [adapter,{makeGPU}]=await Promise.all([navigator.gpu.requestAdapter(),import('./gpu.js')]);
      if(!adapter)throw Error('No active GPU adapter');
      device=await adapter.requestDevice();
      const format=navigator.gpu.getPreferredCanvasFormat();
      const gpu=await makeGPU(device,format,data,maps,width,height);
      const context=canvas.getContext('webgpu');
      context.configure({device,format,alphaMode:'opaque'});
      output=()=>context.getCurrentTexture().createView();
      device.lost.then(e=>{if(e.reason!=='destroyed')fatal('Graphics were interrupted. Tap Retry to reconnect.');});
      device.onuncapturederror=e=>console.error(e.error);
      main.dataset.graphics='WebGPU';
      return gpu;
    }catch(error){
      console.warn('Switching to WebGL 2',error);
      device?.destroy();
      const fresh=canvas.cloneNode();canvas.replaceWith(fresh);canvas=fresh;
    }
  }
  const gl=canvas.getContext('webgl2',{antialias:false,depth:false,alpha:false,stencil:false});
  if(!gl){
    const {makeCPU}=await import('./software.js');
    main.dataset.graphics='CPU';
    size();
    return makeCPU(canvas,data,maps,width,height);
  }
  const {makeGL}=await import('./gl.js');
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fatal('Graphics were interrupted. Tap Retry to reconnect.');});
  main.dataset.graphics='WebGL 2';
  return makeGL(gl,data,maps,width,height);
}
function show(ms=3100){
  main.classList.remove('quiet');
  hideAfter=performance.now()+ms;
}
function quiet(){main.classList.add('quiet');$('hint').hidden=true;}
function progress(){
  if(!scrubbing)seek.valueAsNumber=Math.min(t,14.366);
  seek.style.setProperty('--amount',100*t/lengthSeconds+'%');
  seek.setAttribute('aria-valuetext',t.toFixed(1)+' seconds');
}
function sync(){
  try{ music.currentTime=t; }catch{}
}
function playSound(){
  if(!muted&&playing){
    sync();
    music.play().catch(err=>{
      if(err.name==='AbortError')return;
      muted=true;go($('mute'),'Enable sound','silent');
    });
  }
}
function roll(on){
  playing=on;last=performance.now();
  if(on)playSound();else music.pause();
  go($('toggle'),on?'Pause':'Play',on?'pause':'play');
  show();
  dirty=true;
}
function jump(seconds){
  yaw=0;pitch=0;
  t=seconds;sync();last=performance.now();
  dirty=true;show();progress();
}
function begin(){
  if(failed){location.reload();return;}
  if(start.disabled||active)return;
  active=true;main.classList.add('running');
  controls.hidden=false;
  fs.hidden=!(document.fullscreenEnabled&&main.requestFullscreen);
  jump(0);roll(true);show(3550);
  setTimeout(()=>{cover.hidden=true;},450);
}
function input(){
  const on=(id,fn)=>$(id).addEventListener('click',()=>{show();fn();});
  on('again',()=>{jump(0);roll(true);});
  on('toggle',()=>roll(!playing));
  on('bend',()=>jump(12.533));
  on('reset',()=>{yaw=0;pitch=0;dirty=true;});
  on('mute',()=>{
    muted=!muted;
    if(muted)music.pause();else playSound();
    go($('mute'),muted?'Enable sound':'Mute',muted?'silent':'sound');
  });
  on('fullscreen',async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await main.requestFullscreen();}
    catch{fs.hidden=true;}
  });
  seek.addEventListener('pointerdown',e=>{
    scrubbing=true;resume=playing;roll(false);seek.setPointerCapture(e.pointerId);
  });
  seek.addEventListener('input',()=>{
    t=seek.valueAsNumber;dirty=true;yaw=pitch=0;show();
    if(!scrubbing)sync();
    progress();
  });
  function stopScrub(){
    if(!scrubbing)return;
    scrubbing=false;sync();roll(resume);
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])seek.addEventListener(type,stopScrub);
  canvas.addEventListener('pointerdown',e=>{
    if(pointer||!active)return;
    canvas.setPointerCapture(e.pointerId);
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch,moved:false};
  });
  canvas.addEventListener('pointermove',e=>{
    if(!pointer||e.pointerId!==pointer.id)return;
    const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
    if(!pointer.moved&&Math.hypot(dx,dy)<5)return;
    pointer.moved=true;
    yaw=clamp(pointer.yaw-dx*78/main.clientWidth,-92,92);
    pitch=clamp(pointer.pitch+dy*106/main.clientHeight,-14,16);
    dirty=true;quiet();
  });
  canvas.addEventListener('pointerup',e=>{
    if(!pointer||e.pointerId!==pointer.id)return;
    if(!pointer.moved){
      if(main.classList.contains('quiet'))show();else quiet();
    }
    pointer=null;
  });
  canvas.addEventListener('lostpointercapture',e=>{if(pointer?.id===e.pointerId)pointer=null;});
  document.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey||e.repeat)return;
    if(!active){
      if(e.code==='Space'||e.code==='Enter'){e.preventDefault();begin();}
      return;
    }
    if(e.key==='Tab'){show();return;}
    if(e.key==='Enter'&&e.target.tagName==='BUTTON')return;
    const keys={Space:'toggle',KeyR:'again',KeyM:'mute',Home:'reset',End:'bend',KeyF:'fullscreen'};
    if(keys[e.code]){e.preventDefault();$(keys[e.code]).click();}
    if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
      e.preventDefault();jump(clamp(t+(e.code==='ArrowLeft'?-.5:.5),0,14.366));
    }
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&active){pointer=null;resume=false;roll(false);}
    last=performance.now();dirty=true;
  });
}
function animate(now){
  if(failed)return;
  raf=requestAnimationFrame(animate);
  const dt=last?(now-last)/1000:0;
  if(!active&&!dirty&&(main.dataset.graphics==='CPU'||now-thumb<90))return;
  if(active&&playing&&!dirty&&dt<.030)return;
  if(active&&playing){
    if(dt>.066&&dt<.65&&scale>.7)slow++;else slow=Math.max(0,slow-1);
    if(slow>9&&main.dataset.graphics!=='CPU'){slow=0;scale*=.83;size();}
    t+=Math.min(.35,Math.max(0,dt));
    if(t>=lengthSeconds){t%=lengthSeconds;yaw=pitch=0;sync();}
    if(!music.paused&&!music.seeking&&Math.abs(music.currentTime-t)>.25)sync();
    if(now>hideAfter&&!scrubbing&&!main.classList.contains('quiet'))quiet();
    progress();
  }else if(active&&!dirty)return;
  last=now;thumb=now;
  const pose=frame(scene,width,height,t,yaw,pitch,active?.012:0);
  if(!active)pose.uniforms[15]=5.7+.00011*now;
  renderer.render(output(),pose);
  dirty=false;
}
let slow=0;
start.addEventListener('click',begin);
async function setup(){
  size();
  const [models,...textures]=await Promise.all([geometry(),grain(),...['fore','aft','needles'].map(atlas)]);
  renderer=await engine(models,textures);
  scene={uniforms:models.uniforms,mesh:models.mesh,camera:models.camera};
  size();
  new ResizeObserver(size).observe(main);
  input(); animate(performance.now());
  start.disabled=false;launchLabel('Start ride');
}
setup().catch(error=>{
  console.error(error);
  fatal(error.message==='No hardware 3D'?'Open this page in Safari or a browser with WebGPU or WebGL 2.':'The railway couldn’t load. Check your connection and retry.');
});
