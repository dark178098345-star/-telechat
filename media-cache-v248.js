/* Media on this device. No URLs, credentials, or storage capabilities on disk. */
(()=>{
 'use strict';
 const budget=96*1048576, limit=240, retention=14*86400000, maxItem=20*1048576;
 const validOwner=owner=>typeof owner==='string'&&owner.length>0&&owner.length<=128;
 let opening=null;
 function open(){
  if(!window.indexedDB)return Promise.resolve(null);
  if(opening)return opening;
  opening=new Promise(resolve=>{
   let request;
   try{request=indexedDB.open('exstrachat-media-cache-v248',1);}catch(_){resolve(null);return;}
   request.onupgradeneeded=()=>{const db=request.result;db.createObjectStore('files');db.createObjectStore('meta');};
   request.onblocked=request.onerror=()=>resolve(null);
   request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();opening=null;};resolve(db);};
  });
  return opening;
 }
 const photo=d=>d?.view==='image'&&/^image\/(jpeg|png|webp)$/.test(d.mime||'');
 const video=d=>/^(video\/(mp4|webm|ogg|quicktime))$/i.test(d?.mime||'')||
   (!d?.mime||d.mime==='application/octet-stream')&&/\.(mp4|webm|mov|ogv)$/i.test(d?.name||'');
 const supported=d=>d?.size>0&&d.size<=maxItem&&(photo(d)||video(d));
 function operation(db,stores,mode,act){
  return new Promise(resolve=>{
   let tx,result;
   try{tx=db.transaction(stores,mode);}catch(_){resolve(null);return;}
   tx.oncomplete=()=>resolve(result??null);tx.onabort=tx.onerror=()=>resolve(null);
   try{act(tx,value=>{result=value;});}catch(_){try{tx.abort();}catch{}resolve(null);}
  });
 }
 async function get(owner,d){
  if(!validOwner(owner)||!supported(d))return null;
  const db=await open();if(!db)return null;
  const key=[owner,d.id],entry=await operation(db,['files'],'readonly',(tx,done)=>{
   const read=tx.objectStore('files').get(key);read.onsuccess=()=>done(read.result);
  });
  if(!entry||Date.now()-entry.at>retention||entry.value?.mime!==d.mime||entry.value?.blob?.size!==d.size)return null;
  if(Date.now()-entry.used>60000)void operation(db,['meta'],'readwrite',tx=>{
   const store=tx.objectStore('meta'),existing=store.get(key);
   existing.onsuccess=()=>{if(existing.result&&Date.now()-existing.result.used>60000)store.put({...existing.result,used:Date.now()},key);};
  });
  return entry.value;
 }
 async function put(owner,d,value){
  if(!validOwner(owner)||!supported(d)||value?.blob?.size!==d.size||value?.mime!==d.mime)return false;
  const db=await open();if(!db)return false;
  return !!await operation(db,['meta','files'],'readwrite',(tx,done)=>{
   const meta=tx.objectStore('meta'),files=tx.objectStore('files'),all=meta.getAll();
   all.onsuccess=()=>{
    const key=[owner,d.id],at=Date.now();
    let bytes=d.size,count=1;
    for(const item of all.result.sort((a,b)=>b.used-a.used)){
     if(item.owner===owner&&item.id===d.id)continue;
     if(count>=limit||bytes+item.size>budget||at-item.at>retention){
      const old=[item.owner,item.id];meta.delete(old);files.delete(old);
     }else{bytes+=item.size;count++;}
    }
    files.put({value,at,used:at},key);meta.put({owner,id:d.id,size:d.size,at,used:at},key);done(true);
   };
  });
 }
 window.exstraMediaCacheV248=Object.freeze({available:async()=>!!await open(),get,put,supported,photo,video});
})();
