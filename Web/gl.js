// The fallback shares the packed scene, camera uniforms and multi-pass shaders.
import * as S from './glsl.js';
import {flakeCount} from './track.js';

export function makeGL(gl,data,levels,w,h){
  const shader=(type,source)=>{
    const s=gl.createShader(type);
    gl.shaderSource(s,source);
    gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    return s;
  };
  function program(v,f,names){
    const p=gl.createProgram();
    gl.attachShader(p,shader(gl.VERTEX_SHADER,v));
    gl.attachShader(p,shader(gl.FRAGMENT_SHADER,f));
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    gl.uniformBlockBinding(p,gl.getUniformBlockIndex(p,'State'),0);
    names.forEach((name,i)=>gl.uniform1i(gl.getUniformLocation(p,name),i));
    return p;
  }
  const world=program(S.worldVert,S.worldFrag,['grain','front','rear','leaves']);
  const shutter=program(S.screenVert,S.expose,['depthMap','frame']);
  const particles=program(S.snowVert,S.snowFrag,['depthMap']);
  const lens=program(S.screenVert,S.lens,['frame']);
  const buffer=(type,array,use=gl.STATIC_DRAW)=>{
    const b=gl.createBuffer();
    gl.bindBuffer(type,b);gl.bufferData(type,array,use);return b;
  };
  const ubo=buffer(gl.UNIFORM_BUFFER,data.uniforms,gl.DYNAMIC_DRAW);
  gl.bindBufferBase(gl.UNIFORM_BUFFER,0,ubo);
  const bindVAO=()=>{const vao=gl.createVertexArray();gl.bindVertexArray(vao);return vao;};
  function geometry(data){
  const terrain=bindVAO();
  buffer(gl.ARRAY_BUFFER,data.vertex); buffer(gl.ELEMENT_ARRAY_BUFFER,data.index);
  for(const [i,n,type,offset] of [[0,4,gl.UNSIGNED_SHORT,0],[1,2,gl.UNSIGNED_SHORT,8],[2,4,gl.UNSIGNED_BYTE,12]]){
    gl.vertexAttribPointer(i,n,type,true,16,offset);gl.enableVertexAttribArray(i);
  }
  return terrain;
  }
  const terrain=geometry(data),instanceID=gl.getUniformLocation(world,'instance');
  let stockVAO;
  function attach(train){stockVAO=geometry(train);gl.bindVertexArray(null);}
  const snow=bindVAO();
  buffer(gl.ARRAY_BUFFER,data.snow);
  gl.vertexAttribPointer(0,4,gl.FLOAT,false,16,0);gl.vertexAttribDivisor(0,1);gl.enableVertexAttribArray(0);
  gl.bindVertexArray(null);
  const two=gl.TEXTURE_2D;
  function tex(levels,filter=gl.LINEAR,edge=gl.CLAMP_TO_EDGE){
    const t=gl.createTexture();
    gl.bindTexture(two,t);
    gl.texParameteri(two,gl.TEXTURE_WRAP_S,edge);gl.texParameteri(two,gl.TEXTURE_WRAP_T,edge);
    gl.texParameteri(two,gl.TEXTURE_MIN_FILTER,levels?gl.LINEAR_MIPMAP_LINEAR:filter);
    gl.texParameteri(two,gl.TEXTURE_MAG_FILTER,filter);
    if(levels)levels.forEach(({width,height,pixels},level)=>{
      gl.texImage2D(two,level,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    });
    return t;
  }
  const textures=levels.map((m,i)=>tex(m,gl.LINEAR,i===0?gl.REPEAT:gl.CLAMP_TO_EDGE));
  const raw=tex(),exposed=tex(),depth=tex(null,gl.NEAREST);
  const stage=gl.createFramebuffer(),glass=gl.createFramebuffer();
  function resize(width,height){
    gl.viewport(0,0,width,height);
    for(const t of [raw,exposed]){
      gl.bindTexture(two,t);
      gl.texImage2D(two,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    }
    gl.bindTexture(two,depth);
    gl.texImage2D(two,0,gl.DEPTH_COMPONENT24,width,height,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
    for(const [target,colour] of [[stage,raw],[glass,exposed]]){
      gl.bindFramebuffer(gl.FRAMEBUFFER,target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,two,colour,0);
      if(target===stage)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,two,depth,0);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer unavailable');
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
  resize(w,h);
  const bind=(unit,t)=>{gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(two,t);};
  gl.clearDepth(0);gl.depthFunc(gl.GREATER);gl.clearColor(.4,.44,.47,1);
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  function render(_,pose){
    gl.bindBuffer(gl.UNIFORM_BUFFER,ubo);gl.bufferSubData(gl.UNIFORM_BUFFER,0,pose.uniforms,0,pose.train?pose.uniforms.length:32);
    gl.bindFramebuffer(gl.FRAMEBUFFER,stage);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(world);gl.enable(gl.DEPTH_TEST);
    textures.forEach((tex,i)=>bind(i,tex));
    gl.bindVertexArray(terrain);
    let stock=false;
    for(const [first,count,instance=0] of pose.visible){
      if(instance>=2&&!stock){stock=true;gl.bindVertexArray(stockVAO);}
      gl.uniform1i(instanceID,instance);
      gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,first*4);
    }
    gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,glass);gl.useProgram(shutter);
    bind(0,depth);bind(1,raw);gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.BLEND);gl.useProgram(particles);
    gl.bindVertexArray(snow);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,flakeCount);
    gl.disable(gl.BLEND);gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(lens);
    bind(0,exposed);gl.drawArrays(gl.TRIANGLES,0,3);
  }
  return {render,resize,attach};
}
