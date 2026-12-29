'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),{EventEmitter}=require('node:events');
const model=require('../desktop-app/update-model'),{DesktopUpdater,MANIFEST_URL}=require('../desktop-app/updater');
const bytes=Buffer.alloc(8192,7);bytes.write('MZ');const hash=crypto.createHash('sha256').update(bytes).digest('hex');
const manifest={schema:1,version:'1.4.3',platform:'win32',arch:'x64',url:'https://github.com/dark178098345-star/-telechat/releases/download/v1.4.3/ExstraChat-Setup-1.4.3.exe',sha256:hash,size:bytes.length,notes:['Test']};
assert(model.newer('1.10.0','1.9.9'));assert(!model.newer('1.4.3','1.4.3'));assert(!model.newer('1.4.2','1.4.3'));assert(!model.newer('garbage','1.4.3'));
for(const patch of [{sha256:''},{url:manifest.url+'?bad=1'},{url:'https://evil.test/setup.exe'},{version:'../evil'},{size:500*1024*1024},{size:NaN},{platform:'darwin'}])assert.throws(()=>model.manifest({...manifest,...patch}));
(async()=>{const root=await fs.mkdtemp(path.join(os.tmpdir(),'exstra-update-test-'));let count=0;
 try{
  async function fixture(options={}){
   const dir=path.join(root,String(++count));await fs.mkdir(dir);const states=[],spawns=[];let quits=0,fetches=0;
   const updater=new DesktopUpdater({app:{isPackaged:options.packaged!==false,getPath:()=>dir,getVersion:()=>options.current||'1.4.2'},net:{fetch:async(url,request)=>{fetches++;if(url.startsWith(MANIFEST_URL)){if(options.failManifest)throw Error('network');return new Response(JSON.stringify(options.manifest||manifest));}if(options.network)throw Error('offline');if(options.redirect&&url===manifest.url)return new Response(null,{status:302,headers:{location:options.redirect}});return new Response(options.bytes||bytes);}},quit:()=>quits++,helperTimeout:100,spawnProcess:(exe,args,settings)=>{const child=new EventEmitter();child.unref=()=>{};spawns.push({exe,args,settings});if(options.spawnFail)queueMicrotask(()=>child.emit('error',Error('blocked')));else if(!options.timeout){const job=JSON.parse(settings.env.EXSTRACHAT_UPDATE_JOB);fs.writeFile(path.join(job.job,'ready'),'ready').catch(()=>{});}return child;}});
   updater.retryDelays=[1,1];
   return {updater,states,spawns,dir,install:payload=>updater.install(payload||{version:'1.4.3'},s=>states.push(s)),quits:()=>quits,fetches:()=>fetches};
  }
  const good=await fixture();const result=await good.install({version:'1.4.3',url:'https://evil.test/ignored.exe',sha256:'untrusted'});assert(result.ok);assert.equal(good.quits(),1);assert.equal(good.spawns.length,1);assert.deepEqual(good.states.map(x=>x.state),['starting','downloading','verifying','ready']);const spawn=good.spawns[0],job=JSON.parse(spawn.settings.env.EXSTRACHAT_UPDATE_JOB);assert.equal(spawn.settings.windowsHide,true);assert(spawn.exe.endsWith('powershell.exe'));assert(!spawn.args.includes('-ExecutionPolicy'));assert(Buffer.from(spawn.args.at(-1),'base64').toString('utf16le').includes('Check-Installer'));assert.equal(await fs.readFile(path.join(job.job,'approved'),'utf8'),'yes');assert((await fs.readFile(job.installer)).equals(bytes));
  const duplicate=await good.install();assert(!duplicate.ok);assert.equal(good.spawns.length,1);
  for(const options of [{bytes:bytes.subarray(0,4096)},{bytes:Buffer.alloc(8192)},{manifest:{...manifest,sha256:'0'.repeat(64)}},{bytes:Buffer.concat([bytes,Buffer.from('overflow')])},{network:true},{failManifest:true},{spawnFail:true},{timeout:true},{manifest:{...manifest,url:'https://evil.test/setup.exe'}},{current:'1.4.3'},{current:'2.0.0'},{packaged:false},{redirect:'http://github.com/bad'},{redirect:'https://evil.test/file.exe'}]){
   const f=await fixture(options),r=await f.install();assert.equal(r.ok,false,JSON.stringify(options));assert.equal(f.quits(),0,'Any failed phase must leave application running');if(!options.spawnFail&&!options.timeout)assert.equal(f.spawns.length,0,'Invalid download must not run a helper');
  }
  const half=bytes.subarray(0,4096);
  const rest=()=>new Response(bytes.subarray(4096),{status:206,headers:{'Content-Range':'bytes 4096-8191/8192'}});
  const resumed=await fixture();
  const ranges=[];
  resumed.updater.fetch=async(url,{headers})=>{
   ranges.push(headers.Range);
   if(ranges.length===1)return new Response(new ReadableStream({start(c){c.enqueue(half);}}));
   if(ranges.length===2)return new Response(null,{status:503});
   return rest();
  };
  resumed.updater.idleTimeout=40;
  const complete=await resumed.updater.download(manifest,s=>resumed.states.push(s));
  assert.deepEqual(ranges,[undefined,'bytes=4096-','bytes=4096-']);
  assert.deepEqual(resumed.states.filter(s=>s.state==='retrying').map(s=>s.progress),[50,50]);
  assert((await fs.readFile(complete.installer)).equals(bytes));
  for(const mode of ['resume','ignore','bad-range','corrupt']){
   const first=await fixture();
   first.updater.retryDelays=[];
   first.updater.fetch=async()=>new Response(mode==='corrupt'?Buffer.alloc(4096):half);
   await assert.rejects(first.updater.download(manifest,()=>{}),/50%/);
   const next=new DesktopUpdater({app:first.updater.app,net:{fetch:async(url,{headers})=>{
    assert.equal(headers.Range,'bytes=4096-');
    if(mode==='ignore')return new Response(bytes);
    if(mode==='bad-range')return new Response(half,{status:206,headers:{'Content-Range':'bytes 0-4095/8192'}});
    return rest();
   }}});
   const finished=next.download(manifest,()=>{});
   if(mode==='bad-range'||mode==='corrupt')await assert.rejects(finished,/диапазон|Проверка файла/);
   else assert((await fs.readFile((await finished).installer)).equals(bytes));
   assert(!(await fs.readdir(next.directory)).some(x=>x.endsWith('.part')));
  }
  const wrongVersion=await fixture();assert.equal((await wrongVersion.install({version:'1.4.4'})).ok,false);assert.equal(wrongVersion.quits(),0);
  const cache=await fixture();await Promise.all([cache.updater.check(),cache.updater.check()]);assert.equal(cache.fetches(),1);await cache.updater.check();assert.equal(cache.fetches(),1);await cache.updater.check(true);assert.equal(cache.fetches(),2);
  const portable=await fixture();const old=process.env.PORTABLE_EXECUTABLE_DIR;process.env.PORTABLE_EXECUTABLE_DIR='portable';assert.equal((await portable.install()).ok,false);if(old===undefined)delete process.env.PORTABLE_EXECUTABLE_DIR;else process.env.PORTABLE_EXECUTABLE_DIR=old;
  for(const [reason,text]of [['application-open','не закрылся полностью'],['files-busy','Старая версия не удалялась'],['preflight-unavailable','до замены файлов']]){const f=await fixture();await fs.mkdir(path.join(f.dir,'updates'),{recursive:true});await fs.writeFile(path.join(f.dir,'updates/last-result.json'),JSON.stringify({ok:false,reason}));assert((await f.updater.check()).installationError.includes(text),'Specific installer failure reason: '+reason);}
  console.log('PASS desktop updater: strict manifest/semver, mandatory hash and size, ignored renderer URL, invalid/truncated/oversized/network/redirect failures, no quit before helper acknowledgement, retry guard, helper failure/timeout, packaged/portable guard and concurrent check deduplication');
 }finally{assert(path.resolve(root).startsWith(path.resolve(os.tmpdir())+path.sep+'exstra-update-test-'));await fs.rm(root,{recursive:true,force:true,maxRetries:6,retryDelay:100});}
})().catch(error=>{console.error(error);process.exitCode=1;});
