'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const {spawn}=require('node:child_process');
const model=require('./update-model');
const MANIFEST_URL='https://dark178098345-star.github.io/-telechat/desktop-update.json';
const DOWNLOAD_HOSTS=new Set(['github.com','release-assets.githubusercontent.com','objects.githubusercontent.com']);
function safeDownloadURL(url){try{const parsed=new URL(url);return parsed.protocol==='https:'&&DOWNLOAD_HOSTS.has(parsed.hostname)&&!parsed.username&&!parsed.password;}catch{return false;}}
function httpFailure(status){
 const error=Error('Сервер загрузки вернул ошибку '+status+'. Попробуй ещё раз.');
 error.retryable=status===408||status===429||status>=500;
 return error;
}
function resolveDownloadURL(net,url,signal){
 return new Promise((resolve,reject)=>{
  if(!safeDownloadURL(url))return reject(Error('Недопустимый сервер загрузки.'));
  let current=url,redirects=0,settled=false;
  const request=net.request({url,method:'HEAD',redirect:'manual',credentials:'omit',useSessionCookies:false,cache:'no-store'});
  const finish=(error,value)=>{if(settled)return;settled=true;signal?.removeEventListener('abort',abort);if(error)reject(error);else resolve(value);};
  const abort=()=>{finish(new DOMException('Aborted','AbortError'));request.abort();};
  request.on('error',error=>finish(error));request.on('abort',()=>finish(new DOMException('Aborted','AbortError')));request.on('login',(_info,callback)=>callback());
  request.on('redirect',(_status,_method,next)=>{if(++redirects>5||!safeDownloadURL(next)){finish(Error('Недопустимый переход при загрузке обновления.'));request.abort();return;}current=next;request.followRedirect();});
  request.on('response',response=>{finish(response.statusCode>=200&&response.statusCode<300?null:httpFailure(response.statusCode),current);request.abort();});
  if(signal?.aborted)return abort();signal?.addEventListener('abort',abort,{once:true});request.end();
 });
}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function friendly(error){if(error.code==='ENOSPC')return 'Недостаточно места на диске. Освободи место и повтори.';if(['EACCES','EPERM'].includes(error.code))return 'Нет доступа к папке обновлений. Приложение оставлено открытым.';return /^[А-ЯЁ]/.test(error.message||'')?error.message:'Не удалось получить обновление. Проверь соединение и попробуй ещё раз.';}
class DesktopUpdater{
 constructor({app,net,quit,spawnProcess=spawn,helperTimeout=20000}){this.app=app;this.net=net;this.fetch=net.fetch.bind(net);this.quit=quit;this.spawn=spawnProcess;this.helperTimeout=helperTimeout;this.busy=false;this.cached=null;this.checkedAt=0;this.checking=null;this.result=null;}
 get directory(){return path.join(this.app.getPath('userData'),'updates');}
 async check(force=false){
  if(!this.checking&&(force||!this.cached||Date.now()-this.checkedAt>5*60*1000)){
   this.checking=(async()=>{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);try{
    const response=await this.fetch(MANIFEST_URL+'?check='+Date.now(),{cache:'no-store',redirect:'error',credentials:'omit',signal:controller.signal});
    if(!response.ok||!response.body)throw Error('Не удалось проверить обновления. Проверь соединение.');
    const reader=response.body.getReader(),chunks=[];let length=0;
    try{while(true){const {value,done}=await reader.read();if(done)break;length+=value.length;if(length>32768)throw Error('Слишком большой ответ сервера обновлений.');chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}
    this.cached=model.manifest(JSON.parse(Buffer.concat(chunks).toString('utf8')));this.checkedAt=Date.now();
   }catch(error){if(error.name==='AbortError')throw Error('Сервер обновлений не ответил вовремя. Попробуй ещё раз.');throw error;}finally{clearTimeout(timer);}})().finally(()=>{this.checking=null;});
  }
  if(this.checking)await this.checking;
  if(this.result===null){try{const file=path.join(this.directory,'last-result.json'),stat=await fs.stat(file);if(stat.size<16384){const result=JSON.parse((await fs.readFile(file,'utf8')).replace(/^\uFEFF/,''));const reasons={'application-open':'ExstraChat не закрылся полностью. Закрой приложение и окно сайтов, затем повтори обновление.','files-busy':'Файлы ExstraChat заняты или Windows не разрешает их заменить. Старая версия не удалялась. Полностью закрой приложение и попробуй ещё раз.','preflight-unavailable':'Windows не дала проверить папку приложения. Установка остановлена до замены файлов.'};this.result=result.ok===false?(reasons[result.reason]||'Предыдущая установка не завершилась. Приложение не удаляло твои данные. Попробуй обновить ещё раз.') :'';}else this.result='';}catch{this.result='';}}
  return {ok:true,current:this.app.getVersion(),available:model.newer(this.cached.version,this.app.getVersion()),update:{...this.cached,notes:[...this.cached.notes]},installationError:this.result||''};
 }
 async response(url,signal,offset=0){
  const headers=offset?{Range:'bytes='+offset+'-'}:{};
  const fetchFile=async(target,redirect)=>{
   const response=await this.fetch(target,{cache:'no-store',redirect,credentials:'omit',signal,headers});
   if(response.status===200||response.status===206||[301,302,303,307,308].includes(response.status))return response;
   response.body?.cancel().catch(()=>{});
   throw httpFailure(response.status);
  };
  if(typeof this.net.request==='function'){
   // Electron fetch cannot expose manual redirects as a normal 302 response.
   // Resolve the chain with HEAD first, then stream the final URL without redirects.
   const finalURL=await resolveDownloadURL(this.net,url,signal);
   return fetchFile(finalURL,'error');
  }
  for(let redirects=0;redirects<6;redirects++){
   const parsed=new URL(url);if(parsed.protocol!=='https:'||!DOWNLOAD_HOSTS.has(parsed.hostname)||parsed.username||parsed.password)throw Error('Недопустимый сервер загрузки.');
   const response=await fetchFile(url,'manual');
   if([301,302,303,307,308].includes(response.status)){const location=response.headers.get('location');await response.body?.cancel();if(!location)throw Error('Некорректный переход при загрузке.');url=new URL(location,url).href;continue;}
   return response;
  }throw Error('Слишком много переходов при загрузке.');
 }
 async download(update,report){
  await fs.mkdir(this.directory,{recursive:true});
  // The single-instance lock and install() serialize access. Never mix releases.
  const part=path.join(this.directory,update.sha256+'.part');
  let file,received=0,retries=0,job;
  const waits=this.retryDelays??[1500,3000,6000,12000];
  const progress=()=>Math.min(98,Math.floor(received/update.size*100));
  try{
   const prior=await fs.lstat(part).catch(error=>{if(error.code!=='ENOENT')throw error;});
   if(prior&&(!prior.isFile()||prior.nlink!==1))throw Error('Небезопасный файл в папке обновлений.');
   file=await fs.open(part,prior?'r+':'wx+');
   received=(await file.stat()).size;
   if(received>update.size){await file.truncate(0);received=0;}
   while(received<update.size){
    const controller=new AbortController();
    let reader;
    // Only time out a stalled network operation, never a slow but active download.
    const network=async operation=>{
     let timer;
     const timeout=new Promise((_,reject)=>{
      timer=setTimeout(()=>{reject(Error('timeout'));controller.abort();},this.idleTimeout??45000);
     });
     try{return await Promise.race([operation(),timeout]);}
     catch(error){
      if(error.retryable===undefined&&!/^[А-ЯЁ]/.test(error.message||''))error.retryable=true;
      throw error;
     }finally{clearTimeout(timer);}
    };
    try{
     const response=await network(()=>this.response(update.url,controller.signal,received));
     if(!response.body)throw Error('Сервер не вернул файл обновления.');
     reader=response.body.getReader();
     if(response.status===206){
      const range=response.headers.get('content-range');
      if(range!=='bytes '+received+'-'+(update.size-1)+'/'+update.size)
       throw Error('Сервер вернул неверный диапазон обновления. Повтори загрузку.');
     }else if(response.status===200){
      // A server ignoring Range sent a fresh file, not bytes to append.
      if(received){await file.truncate(0);received=0;}
     }else throw httpFailure(response.status);
     let sampleAt=Date.now(),sampleBytes=received,last=0,speed=0;
     while(true){
      const {value,done}=await network(()=>reader.read());
      if(done)break;
      if(!value.byteLength)continue;
      if(received+value.byteLength>update.size)throw Error('Размер обновления не совпадает с ожидаемым.');
      let written=0;
      while(written<value.byteLength){
       const {bytesWritten}=await file.write(value,written,value.byteLength-written,received);
       if(!bytesWritten)throw Error('Не удалось записать файл обновления.');
       written+=bytesWritten;received+=bytesWritten;
      }
      const now=Date.now();
      if(now-sampleAt>=800){
       const rate=(received-sampleBytes)*1000/(now-sampleAt);
       speed=speed?speed*.65+rate*.35:rate;
       sampleAt=now;sampleBytes=received;
      }
      if(now-last>=250){
       last=now;report({state:'downloading',progress:progress(),received,total:update.size,
        speed:Math.round(speed),remaining:speed?Math.ceil((update.size-received)/speed):null});
      }
     }
     if(received!==update.size)throw Object.assign(Error('Incomplete transfer'),{retryable:true});
    }catch(error){
     if(!error.retryable)throw error;
     if(received===update.size)break;
     if(retries>=waits.length){
      throw Object.assign(Error(received?'Нет связи. Нажми «Повторить», чтобы продолжить с '+progress()+'%.':'Нет связи с сервером загрузки. Попробуй ещё раз.'),{keepPartial:true});
     }
     const wait=waits[retries++];
     report({state:'retrying',progress:progress(),received,total:update.size,attempt:retries,limit:waits.length,wait});
     controller.abort();
     await delay(wait);
    }finally{
     controller.abort();
     reader?.cancel().catch(()=>{});
    }
   }
   await file.sync();
   report({state:'verifying',progress:99});
   // Verify the entire on-disk file, including any bytes from a previous session.
   const hash=crypto.createHash('sha256');
   let size=0;
   for await(const chunk of file.createReadStream({start:0,autoClose:false})){
    size+=chunk.length;hash.update(chunk);
   }
   if(size!==update.size||hash.digest('hex')!==update.sha256)throw Error('Проверка файла не пройдена. Установка не запускалась.');
   const magic=Buffer.alloc(2);await file.read(magic,0,2,0);
   if(magic.toString()!=='MZ')throw Error('Получен неверный установщик.');
   await file.close();file=null;
   job=await fs.mkdtemp(path.join(this.directory,'job-'));
   const installer=path.join(job,'ExstraChat-Setup-'+update.version+'.exe');
   await fs.rename(part,installer);
   return {job,installer};
  }catch(error){
   if(file){
    await file.close().catch(()=>{});
    if(!error.keepPartial)await fs.unlink(part).catch(()=>{});
   }
   if(job)await fs.rmdir(job).catch(()=>{});
   throw error;
  }
 }
 async launch(update,{job,installer},report=()=>{}){
  const script=await fs.readFile(path.join(__dirname,'update-helper.ps1'),'utf8'),encoded=Buffer.from(script,'utf16le').toString('base64');
  const config={installer,exe:process.execPath,parent:process.pid,sha256:update.sha256,size:update.size,version:update.version,job,result:path.join(this.directory,'last-result.json')};
  const executable=path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
  const child=this.spawn(executable,['-NoProfile','-NonInteractive','-EncodedCommand',encoded],{detached:true,windowsHide:true,stdio:'ignore',env:{...process.env,EXSTRACHAT_UPDATE_JOB:JSON.stringify(config)}});
  let failure,approved=false;child.once('error',()=>failure=Error('Не удалось запустить помощник установки. Приложение оставлено открытым.'));child.once('exit',code=>{failure=Error('Помощник обновления завершился до начала установки.');if(approved&&code!==0){this.busy=false;report({state:'error',error:'Установка не началась: приложение не закрылось или помощник был остановлен. Можно повторить.'});}});
  const deadline=Date.now()+this.helperTimeout;while(Date.now()<deadline){if(failure)throw failure;try{await fs.access(path.join(job,'ready'));await fs.writeFile(path.join(job,'approved'),'yes',{flag:'wx'});approved=true;child.unref();return;}catch(error){if(error.code!=='ENOENT')throw error;}await delay(60);}
  throw Error('Не удалось подготовить установку. Приложение оставлено открытым.');
 }
 async install(payload,report=()=>{}){
  if(!this.app.isPackaged)return {ok:false,error:'Установка доступна в установленном Windows-приложении.'};
  if(process.env.PORTABLE_EXECUTABLE_DIR)return {ok:false,error:'Для portable-версии установи обычную версию один раз. После этого обновления будут внутри приложения.'};
  if(this.busy)return {ok:false,error:'Обновление уже загружается.'};this.busy=true;let downloaded;
  try{report({state:'starting',progress:0});const info=await this.check(true),update=info.update;if(!info.available)throw Error('Уже установлена последняя версия.');if(payload?.version&&payload.version!==update.version)throw Error('Вышла другая версия. Проверь обновления ещё раз.');
   downloaded=await this.download(update,report);await this.launch(update,downloaded,report);report({state:'ready',progress:100});this.quit();return {ok:true};
  }catch(error){this.busy=false;if(downloaded){try{await fs.access(path.join(downloaded.job,'approved'));}catch{await fs.rm(downloaded.job,{recursive:true,force:true}).catch(()=>{});}}const message=friendly(error);report({state:'error',error:message});return {ok:false,error:message};}
 }
}
module.exports={DesktopUpdater,MANIFEST_URL,resolveDownloadURL};
