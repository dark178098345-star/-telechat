'use strict';
const assert=require('node:assert/strict'),{readFileSync}=require('node:fs'),{join}=require('node:path');
const read=(...pieces)=>readFileSync(join(__dirname,'..',...pieces));
const ids=['void_guitar','orbit_crown','nova_heart','quiet_cassette','smoky_quartz','dusk_moth','chrome_rose'];
for(const id of ids){
 const glb=read('gift-studio-v258',id+'.glb'),webp=read('gift-studio-v258',id+'.webp');
 assert(glb.length<=850000&&webp.length<=32000,id+' asset size');
 assert.equal(glb.toString('ascii',0,4),'glTF');assert.equal(glb.readUInt32LE(8),glb.length);
 assert.equal(webp.toString('ascii',8,12),'WEBP');
 const json=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
 assert.equal(json.buffers.length,1);assert.equal(json.buffers[0].uri,undefined);
 assert(!json.images?.length&&!json.textures?.length);
 assert(id==='smoky_quartz'||json.animations?.length>0,id+' animation');
 let draws=0,triangles=0;
 for(const node of json.nodes){
  if(node.mesh===undefined)continue;
  for(const primitive of json.meshes[node.mesh].primitives){draws++;triangles+=(json.accessors[primitive.indices??primitive.attributes.POSITION].count)/3;}
 }
 assert(draws<=36&&triangles<=56000,id+' GPU budget');
}
const shell=read('sw.js').toString(),index=read('index.html').toString();
assert(shell.includes('./gift-studio-loader-v258.js?v=258')&&index.includes('./gift-studio-loader-v258.js?v=258'));
assert(!shell.includes('./gift-studio-v258/'),'model and thumbnail assets must not be preloaded by the app shell');
console.log('PASS seven standalone GLBs, light WebP posters, per-gift GPU budget and no model precache.');
