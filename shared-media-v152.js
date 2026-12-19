/* Read only the selected private conversation, in bounded history pages. */
(()=>{'use strict';
 const $=id=>document.getElementById(id),self=()=>typeof me!=='undefined'?me?.nick||'':'';
 let dialog,owner='',peer='',key='',tab='image',cursor=null,ended=false,busy=false,epoch=0,controller,opener,roomMode=false;
 const rows=new Map();
 const symbol=name=>window.telechatIconsV125?.html(name)||'';
 function links(text){const out=[];for(const match of String(text||'').matchAll(/https?:\/\/[^\s<>"']+/gi)){try{const u=new URL(match[0].replace(/[.,!?;:)\]}]+$/,''));if(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&!out.includes(u.href))out.push(u.href);}catch(_){}if(out.length>=20)break;}return out;}
 function classify(row){let media=null;try{media=unpackMedia(row.text);}catch(_){}if(media?.kind==='album'){const album=window.exstraPhotoAlbumV183?.parse(media.data);return album?{kind:'image',media,album}:null;}if(media?.kind==='image')return {kind:'image',media};if(media?.kind==='file'){try{const file=JSON.parse(media.data);return {kind:window.telechatAttachmentsV141?.isPhoto?.(file)?'image':/^audio\//.test(file.mime||'')?'audio':window.exstraAutoMediaV179?.isVideo?.(file)||/^video\//i.test(file.mime||'')?'video':'file',media,file};}catch(_){return null;}}if(media)return null;
  if(/^__telechat_/.test(row.text||''))return null;const urls=links(row.text);return urls.length?{kind:'link',urls}:null;
 }
 function clearGallery(){
  ++epoch;controller?.abort();controller=null;busy=false;rows.clear();
  const preview=$('shared-media-preview-v152');
  if(preview){preview.hidden=true;preview.replaceChildren();}
  $('shared-media-list-v152')?.replaceChildren();
  window.exstraAutoMediaV179?.scan();
 }
 function close(){clearGallery();dialog?.close();const focus=opener;opener=null;focus?.focus?.({preventScroll:true});}
 function render(){const list=$('shared-media-list-v152');list.replaceChildren();list.classList.toggle('sm-grid-v152',tab==='image');let count=0;
  for(const source of rows.values()){const original=classify(source);if(original?.kind!==tab)continue;const entries=original.album?original.album.map(file=>({...source,text:packMedia('file',JSON.stringify(file),original.media.caption)})):[source];for(const row of entries){const item=classify(row);count++;
   const date=new Date(Number(row.ts)).toLocaleDateString('ru-RU'),author=row.from_nick===owner?'Ты':'@'+(roomMode?row.from_nick:peer);
   if(tab==='image'){const auto=window.exstraAutoMediaV179,b=document.createElement(auto?'div':'button');if(!auto)b.type='button';b.className='sm-photo-v152';b.setAttribute('aria-label','Открыть фото · '+date);b.title=author+' · '+date;const open=src=>{const preview=$('shared-media-preview-v152');preview.replaceChildren();const image=document.createElement('img');image.src=src;image.alt=item.media.caption||'Фото';const back=document.createElement('button');back.type='button';back.textContent='Назад к фото';back.onclick=()=>{preview.hidden=true;preview.replaceChildren();};const save=document.createElement('button');save.type='button';save.textContent='Сохранить фото';save.onclick=()=>window.telechatAttachmentsV141?.saveMessage(row);preview.append(back,save,image);preview.hidden=false;};if(auto)auto.mountPhoto(b,{...item.media,caption:''},open);else{const img=document.createElement('img');img.src=item.media.data;img.alt=item.media.caption||'Фото';img.loading='lazy';img.decoding='async';b.append(img);b.onclick=()=>open(item.media.data);}list.append(b);}
   else if(['file','audio','video'].includes(tab)){if(tab==='video'){const card=document.createElement('div');if(window.exstraAutoMediaV179?.mountVideo(card,item.file)){list.append(card);continue;}}const b=document.createElement('button');b.type='button';b.className='sm-row-v152';b.innerHTML=symbol(tab==='audio'?'music':tab==='video'?'video':'file');const copy=document.createElement('span'),name=document.createElement('strong'),meta=document.createElement('small');name.textContent=item.file.name;meta.textContent=author+' · '+date+' · '+Math.max(1,Math.ceil(item.file.size/1024))+' КБ';copy.append(name,meta);b.append(copy);b.setAttribute('aria-label','Скачать '+item.file.name);b.onclick=()=>window.telechatAttachmentsV141?.saveMessage(row);list.append(b);}
   else for(const url of item.urls){const a=document.createElement('a');a.className='sm-row-v152';a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.innerHTML=symbol('link');const copy=document.createElement('span'),name=document.createElement('strong'),meta=document.createElement('small');name.textContent=url;meta.textContent=author+' · '+date;copy.append(name,meta);a.append(copy);list.append(a);}
  }}
  const empty=$('shared-media-empty-v152'),failed=!!$('shared-media-error-v152').textContent;
  const emptyKey=count||failed?'hidden':busy?'loading':ended?tab:'partial';
  if(empty.dataset.stateV218!==emptyKey){
   empty.dataset.stateV218=emptyKey;empty.hidden=emptyKey==='hidden';
   if(emptyKey===tab){
    const [kind,copy]={image:['media','Пока нет фотографий'],file:['files','Пока нет файлов'],link:['links','Пока нет ссылок'],video:['video','Пока нет видео'],audio:['music','Пока нет музыки']}[tab];
    empty.innerHTML=window.exstraEmptyV218?.art(kind)||'';empty.append(copy);
   }else empty.textContent=emptyKey==='loading'?'Загружаем историю…':emptyKey==='partial'?'В этой части переписки ничего нет. Можно загрузить более ранние сообщения.':'';
  }
  const more=$('shared-media-more-v152');more.hidden=ended;more.disabled=busy;more.textContent=busy?'Загружаем…':'Загрузить ещё';window.exstraAutoMediaV179?.scan();
 }
 async function load(){if(busy||ended||!dialog?.open||self()!==owner)return;busy=true;$('shared-media-error-v152').textContent='';render();const version=epoch,who=owner,request=new AbortController();controller=request;let timer;const deadline=new Promise((_,reject)=>timer=setTimeout(()=>{reject(Error('History timeout'));request.abort();},12000));
  try{let q=sb.from('messages').select('id,text,ts,from_nick').eq('chat_key',key).eq('deleted',false).order('ts',{ascending:false}).order('id',{ascending:false}).limit(40);
   if(cursor)q=q.or('ts.lt.'+cursor.ts+',and(ts.eq.'+cursor.ts+',id.lt.'+cursor.id+')');
   const result=await Promise.race([Promise.resolve(q.abortSignal?q.abortSignal(request.signal):q),deadline]);if(version!==epoch||self()!==who)return;if(result.error)throw result.error;
   const page=result.data||[];for(const row of page)if(classify(row))rows.set(String(row.id),row);ended=page.length<40;
   if(page.length){const last=page[page.length-1];if(!/^\d+$/.test(String(last.ts))||!/^[-0-9a-f]+$/i.test(String(last.id)))throw Error('Invalid history cursor');cursor={ts:last.ts,id:last.id};}
  }catch(_){if(version===epoch)$('shared-media-error-v152').textContent='Не удалось загрузить историю. Нажми «Загрузить ещё», чтобы повторить.';}
  finally{clearTimeout(timer);if(version===epoch){busy=false;if(self()!==who)close();else render();}}
 }
 function ensure(){if(dialog)return;dialog=document.createElement('dialog');dialog.id='shared-media-v152';dialog.className='tc-dialog-v152';dialog.setAttribute('aria-labelledby','shared-media-title-v152');dialog.innerHTML='<header><div><small>МАТЕРИАЛЫ ЧАТА</small><h2 id="shared-media-title-v152">Общие материалы</h2></div><button type="button" data-sm-close aria-label="Закрыть">×</button></header><div class="tc-tabs-v152" role="group" aria-label="Тип материалов"><button type="button" data-sm-tab="image">Фото</button><button type="button" data-sm-tab="file">Файлы</button><button type="button" data-sm-tab="link">Ссылки</button><button type="button" data-sm-tab="video">Видео</button><button type="button" data-sm-tab="audio">Музыка</button></div><section id="shared-media-preview-v152" hidden></section><div id="shared-media-list-v152"></div><p id="shared-media-empty-v152" class="tc-muted-v152"></p><p id="shared-media-error-v152" role="alert"></p><button type="button" id="shared-media-more-v152">Загрузить ещё</button>';document.body.append(dialog);dialog.querySelector('[data-sm-close]').onclick=close;dialog.addEventListener('cancel',e=>{e.preventDefault();close();});dialog.addEventListener('close',()=>{if(!dialog.open&&opener){opener=null;clearGallery();}});$('shared-media-more-v152').onclick=load;dialog.querySelectorAll('[data-sm-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.smTab;dialog.querySelectorAll('[data-sm-tab]').forEach(n=>n.setAttribute('aria-pressed',String(n===b)));$('shared-media-preview-v152').hidden=true;$('shared-media-preview-v152').replaceChildren();render();});}
 function begin(target,initial='image'){ensure();controller?.abort();++epoch;owner=self();peer=target.peer||'';roomMode=!!target.room;key=target.key;cursor=null;ended=false;busy=false;rows.clear();opener=document.activeElement;tab=['image','file','link','audio','video'].includes(initial)?initial:'image';dialog.querySelectorAll('[data-sm-tab]').forEach(n=>n.setAttribute('aria-pressed',String(n.dataset.smTab===tab)));$('shared-media-title-v152').textContent=target.title;$('shared-media-preview-v152').hidden=true;$('shared-media-preview-v152').replaceChildren();if(!dialog.open)dialog.showModal();load();}
 function open(nick){if(!self()||nick===self()||!/^[a-z0-9_]{1,64}$/i.test(nick))return;begin({peer:nick,key:chatKey(self(),nick),title:'Материалы с @'+nick});}
 async function openRoom(room,initial='image'){const actor=self();if(!actor||!room?.id||(typeof currentRoom==='undefined'||String(currentRoom?.id)!==String(room.id)))return;if(dialog?.open)close();const version=++epoch;try{const data=await window.exstraRoomsModelV177?.details(room);if(version!==epoch||actor!==self()||String(currentRoom?.id)!==String(room.id)||!data?.room)return;begin({room:true,key:'room_'+room.id,title:'Материалы · '+data.room.name},initial);}catch(_){if(actor===self())window.showToast?.('Не удалось открыть материалы. Проверь доступ к группе или каналу.');}}
 function mount(nick){const body=document.querySelector('#user-profile-modal .user-profile-body');if(!body)return;let b=$('shared-media-profile-v152');if(!b){b=document.createElement('button');b.type='button';b.id='shared-media-profile-v152';b.innerHTML=symbol('folder')+'<span>Фото, файлы и ссылки</span><span aria-hidden="true">›</span>';body.append(b);}b.hidden=!self()||nick===self();b.onclick=()=>open(nick);}
 const before=window.openUserProfile;
 if(typeof before==='function')window.openUserProfile=function(nick,...args){
  const pending=before.call(this,nick,...args);
  const target=String(nick||'').toLowerCase();
  if(typeof viewedProfileNickV5!=='undefined'&&target&&viewedProfileNickV5===target)mount(target);
  return pending;
 };
 window.telechatSharedMediaV152=Object.freeze({open,openRoom,close,mount,links,classify});
 window.addEventListener('telechat-account-ready-v175',()=>{if(owner&&owner!==self())close();});
})();
