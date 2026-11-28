(() => {
 'use strict';
 const link=document.getElementById('windows-download'),meta=document.getElementById('release-meta');
 const base='https://github.com/dark178098345-star/-telechat/releases/download/';
 const releasesApi='https://api.github.com/repos/dark178098345-star/-telechat/releases';
 const count=document.getElementById('download-count');
 const counterCache='exstrachat.windows-installer-count.v240';
 function showCount(total){
   count.textContent=new Intl.NumberFormat('ru-RU').format(total);
   const form=new Intl.PluralRules('ru-RU').select(total);
   count.nextElementSibling.firstChild.nodeValue=(form==='one'?'скачивание':form==='few'?'скачивания':'скачиваний')+' установщиков Windows ';
 }
 async function updateCount(){
   try{
     const cached=JSON.parse(localStorage.getItem(counterCache));
     if(Number.isSafeInteger(cached?.total)&&cached.total>=0){
       showCount(cached.total);
       if(Date.now()-cached.at>=0&&Date.now()-cached.at<30*60*1000)return;
     }
   }catch(_){}
   const ids=new Set();let total=0;
   try{
     for(let page=1;;page++){
       const response=await fetch(releasesApi+'?per_page=100&page='+page,{credentials:'omit'});
       if(!response.ok)return;
       const releases=await response.json();if(!Array.isArray(releases))return;
       for(const release of releases)for(const asset of release.assets||[]){
         if(!/^(?:ExstraChat-Setup-|tele\.chat[.-]Setup[.-])\d+\.\d+\.\d+\.exe$/i.test(asset.name)||
            !Number.isSafeInteger(asset.id)||ids.has(asset.id)||
            !Number.isSafeInteger(asset.download_count)||asset.download_count<0)continue;
         ids.add(asset.id);total+=asset.download_count;
       }
       if(releases.length<100)break;
     }
     showCount(total);
     try{localStorage.setItem(counterCache,JSON.stringify({at:Date.now(),total}));}catch(_){}
   }catch(_){/* Keep the last known total if GitHub is unavailable. */}
 }
 void updateCount();
 // If the manifest is unavailable, keep the ordinary link to the verified release repository.
 fetch('../desktop-update.json',{cache:'no-store'}).then(response=>{
   if(!response.ok)throw Error('Missing release');
   return response.json();
 }).then(release=>{
   if(release?.schema!==1||release.platform!=='win32'||release.arch!=='x64'||
      typeof release.version!=='string'||!/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(release.version)||
      !Number.isSafeInteger(release.size)||release.size<=0)return;
   const installer=base+'v'+release.version+'/ExstraChat-Setup-'+release.version+'.exe';
   if(release.url!==installer)return;
   link.href=installer;
   meta.textContent='Windows x64 · '+release.version+' · '+Math.round(release.size/1000000)+' МБ · .exe';
 }).catch(()=>{});
})();
