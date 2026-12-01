/* A public audio link lives with the existing profile data; media stays opt-in. */
(() => {
  'use strict';
  const PREFIX='__telechat_profile_v1__:';
  let saving=false, editing=false, playback=null;
  const players=new Map();
  let nextPlayerId=0;
  const meNow=()=>{try{return typeof me!=='undefined'?me:null;}catch(_){return null;}};
  const text=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
  function artwork(value){
    if(typeof value!=='string'||value.length>4096)return '';
    try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url.href:'';}catch(_){return '';}
  }
  function clean(value) {
    if(!value||typeof value.url!=='string'||value.url.length>4096)return null;
    try {
      const url=new URL(value.url);
      if(url.protocol!=='https:'||url.username||url.password)return null;
      const cloud=window.telechatSoundCloudV98?.isLink(url.href);
      if(/(^|\.)(youtube\.com|youtu\.be|spotify\.com|music\.apple\.com|music\.yandex\.(ru|com))$/i.test(url.hostname))return null;
      const artist=text(value.artist,120)||text(value.author_nick,120);
      const cover=artwork(value.cover_url)||artwork(value.artwork);
      return {url:cloud?window.telechatSoundCloudV98.normalize(url.href):url.href,
        title:text(value.title,160)||(cloud?'Трек SoundCloud':'Любимый трек'),
        duration:Number.isFinite(value.duration)&&value.duration>0?Math.min(value.duration,604800):0,
        ...(artist?{artist}:{}),...(cover?{cover_url:cover}:{})};
    }catch(_){return null;}
  }
  function rawData(raw) {
    if(typeof raw==='string'&&raw.startsWith(PREFIX)){
      try {const data=JSON.parse(raw.slice(PREFIX.length));if(data&&typeof data==='object'&&!Array.isArray(data))return data;}catch(_){}
    }
    return {status:typeof raw==='string'?raw:''};
  }
  const fromStatus=raw=>clean(rawData(raw).music);
  function encode(raw,music) {
    const data=rawData(raw);delete data.music;
    if(music)data.music=music;
    if(Object.keys(data).every(key=>key==='status'||key==='photo')&&!data.photo)return data.status||'';
    return PREFIX+JSON.stringify(data);
  }
  const unpack=window.unpackProfileData,pack=window.packProfileData;
  if(typeof unpack==='function')window.unpackProfileData=function(raw){return {...unpack.apply(this,arguments),music:fromStatus(raw)};};
  if(typeof pack==='function')window.packProfileData=function(){
    const encoded=pack.apply(this,arguments),music=fromStatus(meNow()?.status);
    return music?encode(encoded,music):encoded;
  };
  const saveProfileBefore=window.saveProfile;
  if(typeof saveProfileBefore==='function')window.saveProfile=async function(){
    if(saving){window.showToast?.('Подожди, трек ещё сохраняется в профиле.');return;}
    editing=true;
    try{return await saveProfileBefore.apply(this,arguments);}finally{editing=false;}
  };
  async function save(value) {
    if(saving||editing)throw new Error('Подожди, профиль ещё сохраняется.');
    const user=meNow(),nick=user?.nick;if(!nick)throw new Error('Сначала войди в аккаунт.');
    const initialStatus=user.status;
    const music=value===null?null:clean(value);
    if(value!==null&&!music)throw new Error('Для профиля нужна прямая HTTPS-ссылка на аудио.');
    saving=true;
    try {
      const latest=await sb.from('users').select('nick,status').eq('nick',nick).maybeSingle();
      if(latest.error)throw latest.error;
      if(!latest.data)throw new Error('Профиль не найден.');
      if(meNow()!==user)throw new Error('Аккаунт изменился. Повтори действие.');
      if(user.status!==initialStatus)throw new Error('Профиль успел измениться. Нажми ещё раз — сохраним свежую версию.');
      const before=latest.data.status,next=encode(before,music);let stored=next;
      if(next!==before){
        // Status may include a large avatar: never put it in a URL filter.
        const result=await sb.from('users').update({status:next}).eq('nick',nick).select('nick,status').maybeSingle();
        if(result.error)throw result.error;
        if(!result.data)throw new Error('Не удалось сохранить профиль. Повтори действие.');
        if(typeof result.data.status==='string')stored=result.data.status;
      }
      if(meNow()!==user)throw new Error('Аккаунт изменился. Повтори действие.');
      user.status=stored;
      if(window.telechatUserCacheV123)window.telechatUserCacheV123.merge({nick,status:stored},{notify:true});else if(typeof userCache!=='undefined')userCache[nick]={...(userCache[nick]||{}),...user,status:stored};
      for(const [node,row] of players){
        if(!node.isConnected)players.delete(node);
        else if(row.nick===nick)renderAfter(row.anchor,user,{editable:row.editable});
      }
      window.dispatchEvent(new CustomEvent('telechat-profile-music-updated-v97',{detail:{nick}}));
      return music;
    }finally{saving=false;}
  }
  const playIcon='<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M9 5.4a1 1 0 0 0-1.5.87v11.46a1 1 0 0 0 1.5.87l9.8-5.73a1 1 0 0 0 0-1.74Z"/></svg>';
  const pauseIcon='<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.3"/><rect x="14" y="5" width="4" height="14" rx="1.3"/></svg>';
  const coverIcon='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 17.5V6.2l10-2.4V15M9 9.5l10-2.4"/><ellipse cx="6.5" cy="17.6" rx="2.5" ry="1.8"/><ellipse cx="16.5" cy="15.2" rx="2.5" ry="1.8"/></svg>';
  const closeIcon='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="m7 7 10 10m0-10L7 17"/></svg>';
  const seconds=value=>Number.isFinite(value)&&value>0?value:0;
  const clock=value=>{const n=Math.floor(seconds(value));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');};
  function paintArtwork(row,url){
    if(row.art===url)return;
    row.art=url;
    const {cover,ambient}=row;
    row.node.removeAttribute('data-art-ready');ambient.hidden=true;
    cover.onload=cover.onerror=null;ambient.onerror=null;
    if(!url){cover.removeAttribute('src');ambient.removeAttribute('src');return;}
    cover.onload=()=>{
      if(row.art!==url)return;
      row.node.setAttribute('data-art-ready','');ambient.hidden=false;ambient.src=url;
    };
    cover.onerror=()=>{if(row.art===url){row.node.removeAttribute('data-art-ready');ambient.hidden=true;}};
    ambient.onerror=()=>{if(row.art===url)ambient.hidden=true;};
    cover.src=url;
  }
  function labelArtist(row, value){
    const name=row.music.artist||text(value,120);
    const caption=name||(row.cloud?'SoundCloud':'Исполнитель не указан');
    if(row.artist.textContent!==caption)row.artist.textContent=caption;
    if(row.cloud)row.artist.setAttribute('aria-label',name?'Открыть '+name+' на SoundCloud':'Открыть трек на SoundCloud');
  }
  function paintProgress(row,value,duration,preview=false){
    const t=Math.min(seconds(value),duration),ratio=duration?t/duration:0;
    const fill=(ratio*100).toFixed(2)+'%';
    if(row.seek.style.getPropertyValue('--pm-progress')!==fill)row.seek.style.setProperty('--pm-progress',fill);
    if(!preview&&Math.abs(Number(row.seek.value)-t)>=.05)row.seek.value=t;
    const label=duration?clock(t)+' из '+clock(duration):'Перемотка доступна после запуска трека';
    if(row.seek.getAttribute('aria-valuetext')!==label)row.seek.setAttribute('aria-valuetext',label);
  }
  function sync(row,info){
    const active=info?.track?.url===row.music.url;
    const playing=active&&!info.paused&&!info.error;
    const state=playing?'pause':'play';
    if(row.button.dataset.state!==state){
      row.button.dataset.state=state;row.button.innerHTML=playing?pauseIcon:playIcon;
      row.button.setAttribute('aria-label',playing?'Пауза':'Слушать трек профиля');
      row.node.toggleAttribute('data-playing',playing);
    }
    if(active){
      const link=row.music.cover_url||artwork(info.track.cover_url)||artwork(info.track.artwork);
      if(link)paintArtwork(row,link);
      if(!row.music.artist&&(info.track.artist||info.track.author_nick))labelArtist(row,info.track.artist||info.track.author_nick);
    }
    const duration=active?seconds(info.duration):0;
    const canSeek=duration>0&&!info.loading&&!info.error;
    if(row.seek.disabled===canSeek)row.seek.disabled=!canSeek;
    if(!active){row.pointer=null;row.seekUntil=0;}
    if(Number(row.seek.max)!==duration)row.seek.max=duration;
    if(row.pointer===null&&performance.now()>=row.seekUntil)paintProgress(row,active?seconds(info.time):0,duration);
    row.active=active;
  }
  function setExpanded(row,expanded,restoreFocus=false){
    row.node.toggleAttribute('data-expanded',expanded);
    if(restoreFocus||!expanded&&row.controls.contains(document.activeElement))row.disc.focus({preventScroll:true});
    row.controls.inert=!expanded;
    row.controls.setAttribute('aria-hidden',String(!expanded));
    row.disc.setAttribute('aria-expanded',String(expanded));
    row.disc.setAttribute('aria-label',expanded?'Свернуть плеер профиля':'Развернуть плеер профиля: '+row.music.title);
  }
  function renderAfter(anchor,user,options={}) {
    if(!anchor)return;
    let node=anchor.nextElementSibling?.classList.contains('profile-music-v97')?anchor.nextElementSibling:null;
    const music=fromStatus(user?.status);
    if(!music){if(node){players.delete(node);node.remove();}return;}
    const editable=options.editable===true&&meNow()?.nick===user.nick;
    const key=JSON.stringify([user.nick,music,editable]);
    if(node?.dataset.key===key&&players.has(node)){sync(players.get(node),playback);return;}
    if(!node){node=document.createElement('div');node.className='profile-music-v97';anchor.after(node);}
    node.dataset.key=key;node.dataset.nick=user.nick;node.dataset.url=music.url;
    node.removeAttribute('data-playing');node.removeAttribute('data-art-ready');node.removeAttribute('data-expanded');node.toggleAttribute('data-editing',editable);
    node.setAttribute('role','group');node.setAttribute('aria-label','Музыка профиля');
    node.innerHTML='<button type="button" class="profile-music-disc-v247" data-profile-music-motion><span class="profile-music-art-v246" aria-hidden="true">'+
      coverIcon+'<img alt="" width="28" height="28" loading="lazy" decoding="async" referrerpolicy="no-referrer"></span></button>'+
      '<div class="profile-music-ambient-v246" data-profile-music-motion aria-hidden="true"><img alt="" decoding="async" referrerpolicy="no-referrer" hidden></div>'+
      '<div class="profile-music-controls-v247" data-profile-music-motion inert aria-hidden="true"><div class="profile-music-copy-v97"><strong></strong></div>'+
      '<button type="button" class="profile-music-play-v97"></button>'+
      '<input class="profile-music-seek-v246" type="range" min="0" max="0" step="0.1" value="0" aria-label="Позиция в треке профиля" disabled></div>';
    const cloud=!!window.telechatSoundCloudV98?.isLink(music.url);
    const copy=node.querySelector('.profile-music-copy-v97'), title=copy.querySelector('strong');
    title.textContent=music.title;title.title=music.title;
    const artist=document.createElement(cloud?'a':'span');artist.className='profile-music-artist-v246';copy.append(artist);
    if(cloud){
      artist.href=music.url;artist.target='_blank';artist.rel='noopener noreferrer';artist.title='Открыть на SoundCloud';
    }
    const button=node.querySelector('.profile-music-play-v97'),seek=node.querySelector('input');
    const disc=node.querySelector('.profile-music-disc-v247'),controls=node.querySelector('.profile-music-controls-v247');
    controls.id='profile-music-controls-v247-'+(++nextPlayerId);disc.setAttribute('aria-controls',controls.id);
    const row={node,anchor,editable,nick:user.nick,music,cloud,button,seek,disc,controls,artist,active:false,pointer:null,seekUntil:0,
      cover:node.querySelector('.profile-music-art-v246 img'),ambient:node.querySelector('.profile-music-ambient-v246 img'),art:''};
    players.set(node,row);
    setExpanded(row,false);
    disc.addEventListener('click',()=>setExpanded(row,!node.hasAttribute('data-expanded')));
    // Handle Escape on the controls themselves so rebuilding a profile never accumulates listeners.
    const escape=event=>{if(event.key==='Escape'&&node.hasAttribute('data-expanded')){event.preventDefault();event.stopPropagation();setExpanded(row,false,true);}};
    disc.addEventListener('keydown',escape);controls.addEventListener('keydown',escape);
    labelArtist(row);paintArtwork(row,music.cover_url||'');sync(row,playback);
    button.addEventListener('click',async()=>{
      const core=window.telechatMusicV96;if(!core||!meNow())return;
      button.disabled=true;
      try{
        if(button.dataset.state==='pause'&&core.pause)core.pause();
        else await core.playLink(music,user.nick);
      }catch(error){window.showToast?.(error.message||'Не удалось включить трек');}finally{button.disabled=false;}
    });
    seek.addEventListener('pointerdown',event=>{row.pointer=event.pointerId;});
    seek.addEventListener('input',()=>paintProgress(row,Number(seek.value),Number(seek.max),true));
    seek.addEventListener('change',()=>{
      if(seek.disabled||!row.active||playback?.track?.url!==music.url||!meNow())return;
      row.seekUntil=performance.now()+350;window.telechatMusicV96?.seek?.(Number(seek.value));
    });
    if(editable){
      const remove=document.createElement('button');remove.type='button';remove.className='profile-music-remove-v97';remove.innerHTML=closeIcon;remove.setAttribute('aria-label','Убрать музыку из профиля');remove.title='Убрать из профиля';
      remove.addEventListener('click',async()=>{if(meNow()?.nick!==row.nick)return;remove.disabled=true;try{await save(null);window.showToast?.('Музыка убрана из профиля');}catch(error){remove.disabled=false;window.showToast?.(error.message||'Не удалось сохранить профиль');}});button.after(remove);
    }
  }
  window.addEventListener('telechat-music-progress-v117',event=>{
    playback=event.detail||null;
    for(const [node,row] of players){
      if(!node.isConnected){players.delete(node);continue;}
      if(row.active||row.music.url===playback?.track?.url)sync(row,playback);
    }
  });
  const endDrag=event=>{for(const row of players.values())if(row.pointer===event.pointerId)row.pointer=null;};
  window.addEventListener('pointerup',endDrag,{passive:true});window.addEventListener('pointercancel',endDrag,{passive:true});
  window.telechatProfileMusicV97={clean,save,renderAfter,getOwn:()=>fromStatus(meNow()?.status)};
})();
