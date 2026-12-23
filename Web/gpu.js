import * as S from './wgsl.js';
import {flakeCount} from './track.js';

export async function makeGPU(device,format,data,levels,w,h){
  const B=GPUBufferUsage,T=GPUTextureUsage;
  device.pushErrorScope('validation');
  const buffer=(array,usage)=>{
    const b=device.createBuffer({size:array.byteLength,usage,mappedAtCreation:true});
    new Uint8Array(b.getMappedRange()).set(new Uint8Array(array.buffer,array.byteOffset,array.byteLength));
    b.unmap();
    return b;
  };
  const vb=buffer(data.vertex,B.VERTEX), ib=buffer(data.index,B.INDEX);
  const seeds=buffer(data.snow,B.VERTEX), state=buffer(data.uniforms,B.UNIFORM|B.COPY_DST);
  const uniform={buffer:state};
  const texture=pyramid=>{
    const {width,height}=pyramid[0];
    const atlas=device.createTexture({size:[width,height],format:'rgba8unorm',mipLevelCount:pyramid.length,
      usage:T.TEXTURE_BINDING|T.COPY_DST});
    pyramid.forEach(({width:mw,height:mh,pixels},mipLevel)=>{
      device.queue.writeTexture({texture:atlas,mipLevel},pixels,{bytesPerRow:mw*4},[mw,mh]);
    });
    return atlas.createView();
  };
  const filter={minFilter:'linear',magFilter:'linear',mipmapFilter:'linear'};
  const repeater=device.createSampler({...filter,addressModeU:'repeat',addressModeV:'repeat'});
  const limiter=device.createSampler(filter);
  const atlases=levels.map(texture);
  const shader=code=>device.createShaderModule({code});
  const pipeline=(vertex,fragment,buffers=[],target={},options={})=>device.createRenderPipelineAsync({
    layout:'auto', vertex:{module:shader(vertex),entryPoint:'main',buffers},
    fragment:{module:shader(fragment),entryPoint:'main',targets:[{format:'rgba8unorm',...target}]},
    ...options
  });
  const geomLayout=[{arrayStride:16,attributes:[
    {shaderLocation:0,offset:0,format:'unorm16x4'},
    {shaderLocation:1,offset:8,format:'unorm16x2'},
    {shaderLocation:2,offset:12,format:'unorm8x4'}
  ]}];
  const [terrain,shutter,snow,glass]=await Promise.all([
    pipeline(S.worldVert,S.worldFrag,geomLayout,{},{
      depthStencil:{format:'depth24plus',depthWriteEnabled:true,depthCompare:'greater'}
    }),
    pipeline(S.screenVert,S.expose),
    pipeline(S.snowVert,S.snowFrag,[{arrayStride:16,stepMode:'instance',
      attributes:[{shaderLocation:0,format:'float32x4',offset:0}]}],{
      blend:{color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},
        alpha:{srcFactor:'one',dstFactor:'one-minus-src-alpha'}}
    },{primitive:{topology:'triangle-strip'}}),
    pipeline(S.screenVert,S.lens,[],{format})
  ]);
  const group=(pipeline,bindings)=>device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
    entries:bindings.map((resource,binding)=>({resource,binding}))});
  const sceneGroup=group(terrain,[uniform,...atlases,repeater,limiter]);
  let colour,depth,exposed,shutterGroup,snowGroup,lensGroup;
  function resize(width,height){
    for(const map of [colour,depth,exposed])map?.destroy();
    const target=type=>device.createTexture({size:[width,height],format:type,
      usage:T.RENDER_ATTACHMENT|T.TEXTURE_BINDING});
    colour=target('rgba8unorm'); depth=target('depth24plus'); exposed=target('rgba8unorm');
    const depthView=depth.createView();
    shutterGroup=group(shutter,[uniform,depthView,colour.createView(),limiter]);
    snowGroup=group(snow,[uniform,depthView]);
    lensGroup=group(glass,[uniform,exposed.createView(),limiter]);
  }
  resize(w,h);
  const error=await device.popErrorScope();
  if(error)throw Error(error.message);
  let trainVB,trainIB;
  function attach(train){
    trainVB=buffer(train.vertex,B.VERTEX);
    trainIB=buffer(train.index,B.INDEX);
  }
  function render(output,pose){
    device.queue.writeBuffer(state,0,pose.uniforms.buffer,0,pose.train?pose.uniforms.byteLength:128);
    const encoder=device.createCommandEncoder();
    function begin(view,depthStencilAttachment){
      return encoder.beginRenderPass({colorAttachments:[{
        view,clearValue:[.4,.44,.47,1],loadOp:'clear',storeOp:'store'
      }],depthStencilAttachment});
    }
    const scene=begin(colour.createView(),{view:depth.createView(),depthLoadOp:'clear',
      depthClearValue:0,depthStoreOp:'store'});
    scene.setPipeline(terrain);
    scene.setBindGroup(0,sceneGroup);
    scene.setVertexBuffer(0,vb);
    scene.setIndexBuffer(ib,'uint32');
    let stock=false;
    for(const [first,count,instance=0] of pose.visible){
      if(instance>=2&&!stock){
        stock=true;scene.setVertexBuffer(0,trainVB);scene.setIndexBuffer(trainIB,'uint32');
      }
      scene.drawIndexed(count,1,first,0,instance);
    }
    scene.end();
    const optics=begin(exposed.createView());
    optics.setPipeline(shutter); optics.setBindGroup(0,shutterGroup); optics.draw(3);
    optics.setPipeline(snow); optics.setBindGroup(0,snowGroup); optics.setVertexBuffer(0,seeds);
    optics.draw(4,flakeCount);
    optics.end();
    const lens=begin(output);
    lens.setPipeline(glass); lens.setBindGroup(0,lensGroup); lens.draw(3);
    lens.end();
    device.queue.submit([encoder.finish()]);
  }
  return {render,resize,attach};
}
