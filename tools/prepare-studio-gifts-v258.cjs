'use strict';
// Asset build only; none of these packages run in the app.
// NODE_PATH must include @gltf-transform/{core,extensions,functions}@4.2.1,
// meshoptimizer@0.24.0 and sharp. Pass the GLB, transparent renders, and output dirs.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {NodeIO}=require('@gltf-transform/core'),{ALL_EXTENSIONS}=require('@gltf-transform/extensions');
const {dedup,prune,flatten,join,weld,simplify,quantize,resample}=require('@gltf-transform/functions');
const {MeshoptSimplifier}=require('meshoptimizer'),sharp=require('sharp');
const [input,renders,out]=process.argv.slice(2);
const ids=['void_guitar','orbit_crown','nova_heart','quiet_cassette','smoky_quartz','dusk_moth','chrome_rose'];
const counts=doc=>({
 calls:doc.getRoot().listNodes().reduce((n,o)=>n+(o.getMesh()?.listPrimitives().length||0),0),
 tris:doc.getRoot().listMeshes().flatMap(o=>o.listPrimitives()).reduce((n,o)=>n+(o.getIndices()||o.getAttribute('POSITION')).getCount()/3,0)
});
(async()=>{
 assert(input&&renders&&out,'Usage: prepare-studio-gifts <GLB dir> <transparent PNG dir> <output dir>');
 const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
 await MeshoptSimplifier.ready;
 fs.mkdirSync(out,{recursive:true});
 for(const [i,id] of ids.entries()){
  const from=fs.readdirSync(input).find(f=>f.startsWith('0'+(i+1)+'-')&&f.endsWith('.glb'));
  const doc=await io.read(path.join(input,from));
  const source=counts(doc),clips=doc.getRoot().listAnimations().length;
  for(const mesh of doc.getRoot().listMeshes())for(const p of mesh.listPrimitives()){
   p.setAttribute('TEXCOORD_0',null);p.setAttribute('TEXCOORD_1',null);
  }
  await doc.transform(dedup(),flatten(),join({keepNamed:false}),weld(),simplify({simplifier:MeshoptSimplifier,ratio:.39,error:.004}),
   quantize({quantizePosition:14,quantizeNormal:10}),resample(),prune());
  assert.equal(doc.getRoot().listAnimations().length,clips,id+' retained animations');
  assert.equal(doc.getRoot().listTextures().length,0);
  const data=await io.writeBinary(doc),after=counts(doc);
  assert(data.length<=850000&&after.calls<=36&&after.tris<56000,JSON.stringify({id,bytes:data.length,...after}));
  fs.writeFileSync(path.join(out,id+'.glb'),data);
  const thumbnail=await sharp(path.join(renders,from.replace(/\.glb$/,'.png'))).resize(192,192).webp({quality:84,alphaQuality:90}).toBuffer();
  assert(thumbnail.length<32000,id+' thumbnail is bounded');
  fs.writeFileSync(path.join(out,id+'.webp'),thumbnail);
  console.log(JSON.stringify({id,orig:source,web:after,bytes:data.length,thumb:thumbnail.length,clips}));
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
