/* Reviewed local GLBs; no user-supplied URLs, textures or compression decoders. */
(()=>{
 'use strict';
 const engine=window.exstraGiftWebGLV257;
 if(!engine)return;
 const files=new Map([
  ['void_guitar',0xd8819f],['orbit_crown',0xf5c67f],['nova_heart',0xf676a5],
  ['quiet_cassette',0xd0d6dd],['smoky_quartz',0xbacbd8],['dusk_moth',0xd7cdea],['chrome_rose',0xf1eef4]
 ]);
 const directory=new URL('./gift-studio-v258/',document.currentScript.src);
 const dependency=['https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js',
  'sha384-fljlqkjWlmSFjkESkQvm77heIZpoWmXEOzlCA7kOpGUH+95Zk0yGfQieWM2q136E'];
 const MAX_BYTES=850000;
 let dependencyFlight;
 const has=id=>files.has(id);
 const path=(id,ext)=>new URL(id+'.'+ext,directory).href;
 function inspect(bytes){
  if(bytes.byteLength<28||bytes.byteLength>MAX_BYTES)throw Error('Unexpected gift payload');
  const header=new DataView(bytes);
  if(header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2||header.getUint32(8,true)!==bytes.byteLength||
    header.getUint32(16,true)!==0x4e4f534a||header.getUint32(12,true)>bytes.byteLength-20)throw Error('Unexpected gift format');
  const json=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,header.getUint32(12,true))));
  const allowed=new Set(['KHR_mesh_quantization','KHR_materials_clearcoat','KHR_materials_specular','KHR_materials_ior','KHR_materials_emissive_strength']);
  if(json.images?.length||json.textures?.length||json.buffers?.length!==1||json.buffers[0].uri!==undefined||
    json.extensionsUsed?.some(ext=>!allowed.has(ext)))throw Error('Unsupported gift resources');
 }
 async function read(url,signal){
  const response=await fetch(url,{signal,mode:'same-origin',credentials:'omit'});
  if(!response.ok||Number(response.headers.get('content-length'))>MAX_BYTES)throw Error('Gift model unavailable');
  const reader=response.body?.getReader();
  if(!reader){const bytes=await response.arrayBuffer();inspect(bytes);return bytes;}
  let length=0;const chunks=[];
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   length+=value.byteLength;
   if(length>MAX_BYTES){await reader.cancel();throw Error('Gift model exceeded size limit');}
   chunks.push(value);
  }
  const bytes=new Uint8Array(length);let offset=0;
  for(const part of chunks){bytes.set(part,offset);offset+=part.byteLength;}
  inspect(bytes.buffer);return bytes.buffer;
 }
 async function load(T,id,signal){
  if(!has(id)||signal.aborted)throw Error('Unavailable gift');
  if(!T.GLTFLoader)dependencyFlight??=engine.cdn(dependency,()=>typeof T.GLTFLoader==='function').catch(err=>{dependencyFlight=null;throw err;});
  const [bytes]=await Promise.all([read(path(id,'glb'),signal),dependencyFlight]);
  if(signal.aborted)throw Error('Gift closed');
  const loader=new T.GLTFLoader();
  const {scene,animations}=await new Promise((resolve,reject)=>loader.parse(bytes,'',resolve,reject));
  const bounds=new T.Box3().setFromObject(scene),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
  const scale=2.52/Math.max(size.x,size.y,size.z,1e-6);
  const root=new T.Group(),pivot=new T.Group();
  pivot.add(scene);pivot.position.copy(center.negate().multiplyScalar(scale));pivot.scale.setScalar(scale);
  root.add(pivot);root.rotation.set(.09,-.30,-.046);
  const mixer=animations.length?new T.AnimationMixer(scene):null;
  for(const clip of animations)mixer.clipAction(clip).play();
  function update(t,motion){
   if(mixer)mixer.setTime(motion?t:0);
   if(id==='smoky_quartz')root.rotation.y=-.30+(motion ? .17*Math.sin(t*1.05) : 0);
  }
  return {root,update,color:files.get(id),particle:id==='nova_heart'?'heart':'spark',
   cleanup:()=>{mixer?.stopAllAction();mixer?.uncacheRoot(scene);}};
 }
 window.exstraGiftStudioV258=Object.freeze({has,load,poster:id=>has(id)?path(id,'webp'):null});
})();
