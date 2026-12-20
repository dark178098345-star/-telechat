/* One in-chat music controller. All playback and audio decoding stay with the music core. */
(()=>{
 'use strict';
 const by=id=>document.getElementById(id),body=document.body,screen=by('chat-screen'),sidebar=by('sidebar'),active=by('active-chat');
 const header=active?.querySelector('.chat-header'),main=active?.parentElement;
 const core=()=>window.telechatMusicV96;
 const nick=()=>{try{return String(me?.nick||'');}catch{return '';}};
 const shapes={
  disc:'<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="12" cy="12" r="2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M8 8a5.7 5.7 0 0 1 4-1.7m4.1 9.5a5.7 5.7 0 0 1-4.1 1.9" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>',
  play:'<path d="M7 4.8a1.1 1.1 0 0 1 1.7-.9l12.2 7.2a1 1 0 0 1 0 1.8L8.7 20.1a1.1 1.1 0 0 1-1.7-.9z"/>',
  pause:'<rect x="5" y="3" width="5" height="18" rx="1.1"/><rect x="14" y="3" width="5" height="18" rx="1.1"/>',
  previous:'<path d="M21 5.8a1 1 0 0 0-1.5-.8l-7.1 4.8V5.8a1 1 0 0 0-1.54-.8L2.65 10.8a1.4 1.4 0 0 0 0 2.4l8.21 5.8a1 1 0 0 0 1.54-.8v-4l7.1 4.8a1 1 0 0 0 1.5-.8Z"/>',
  next:'<path d="M3 5.8a1 1 0 0 1 1.5-.8l7.1 4.8V5.8a1 1 0 0 1 1.54-.8l8.21 5.8a1.4 1.4 0 0 1 0 2.4L13.14 19a1 1 0 0 1-1.54-.8v-4l-7.1 4.8a1 1 0 0 1-1.5-.8Z"/>',
  stop:'<path d="m7 7 10 10M17 7 7 17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  repeat:'<path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>',
  retry:'<path d="M19 5v5h-5m5 0a7 7 0 1 0 .5 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
 };
 const icon=name=>'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">'+shapes[name]+'</svg>';
 const button=(action,label,art)=>'<button type="button" data-dock-music="'+action+'" aria-label="'+label+'" title="'+label+'">'+art+'</button>';
 const seconds=value=>Number.isFinite(Number(value))?Math.max(0,Number(value)):0;
 const time=value=>{const n=Math.floor(seconds(value));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');};
 let card,parts,latest,owner='',meta='',artURL='',trackKey='',expanded=false,started=false,dragging=false;
 let layoutFrame=0,seekMark=0;
 const desktop=window.telechatDesktop;
 let site=null,music=null,showSite=false,revision=0;
 function siteAction(action){
  if(!site||owner!==nick())return;
  desktop.siteListening(site.id,action).catch(()=>window.showToast?.('Не удалось связаться с вкладкой'));
  if(action==='open')setExpanded(false);
 }
 function cover(value){
  if(typeof value!=='string'||!value)return '';
  if(/^data:image\/(png|jpeg|webp|avif|gif);base64,[a-z0-9+/=]+$/i.test(value))return value.length<=300000?value:'';
  try{
   const u=new URL(value,location.href);
   if(value.length<=4096&&!u.username&&!u.password&&(['http:','https:'].includes(u.protocol)||(u.protocol==='blob:'&&u.origin===location.origin)))return u.href;
  }catch{}
  return '';
 }
 function artist(track){
  if(track.artist||track.author_nick)return String(track.artist||track.author_nick).slice(0,200);
  if(track.fileName)return String(track.fileName).slice(0,200);
  if(track.kind==='file')return 'На этом устройстве';
  try{
   const u=new URL(track.url),name=decodeURIComponent(u.pathname.split('/').pop()||'');
   if(/(^|\.)soundcloud\.com$/i.test(u.hostname))return 'SoundCloud';
   if(/\.(mp3|m4a|aac|wav|ogg|opus|flac|webm)$/i.test(name))return name.slice(0,200);
  }catch{}
  return 'ExstraChat · Музыка';
 }
 function mount(){
  if(card)return true;
  if(!screen||!sidebar||!header||!main)return false;
  card=document.createElement('aside');card.id='music-dock-v230';card.hidden=true;card.setAttribute('aria-label','Плеер в чатах');
  card.toggleAttribute('data-page-hidden',document.hidden);
  card.innerHTML='<div class="md-head-v230">'+button('library','Открыть раздел музыки',
   '<span class="md-cover-v230">'+icon('disc')+'<img alt="" width="32" height="32" decoding="async" referrerpolicy="no-referrer" hidden></span>')+
   button('compact','Развернуть плеер','<strong class="md-title-v230"></strong><time data-dock-elapsed>0:00</time><span class="md-wave-v230" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>')+
   '</div><div id="music-dock-controls-v230" inert aria-hidden="true"><div class="md-detail-v245"><span>Сейчас играет</span><strong></strong><small></small></div>'+
   '<div class="md-timeline-v230"><time data-dock-position>0:00</time><input class="music-seek" type="range" min="0" max="0" value="0" step=".1" aria-label="Позиция в треке" disabled><time data-dock-remaining aria-label="Осталось">−0:00</time></div>'+
   '<div class="md-controls-v230">'+button('repeat','Повтор трека',icon('repeat'))+button('previous','Предыдущий трек',icon('previous'))+
   button('toggle','Воспроизвести',icon('play'))+button('next','Следующий трек',icon('next'))+
   button('stop','Остановить музыку и закрыть плеер',icon('stop'))+'</div><p data-dock-error role="status" hidden></p></div>';
  const $=s=>card.querySelector(s);
  if(desktop?.onSiteListening){
   $('#music-dock-controls-v230').insertAdjacentHTML('beforeend',
    '<div class="md-sites" hidden><button type="button" data-site="open">К сайту</button><button type="button" data-site="mute"></button><button type="button" data-site="off">Отключить фоновый режим</button></div><button type="button" data-site="switch" hidden></button>');
   card.addEventListener('click',event=>{
    const action=event.target.closest('[data-site]')?.dataset.site;
    if(!action||!site||card.hidden||owner!==nick())return;
    if(action==='switch'){showSite=!showSite;renderSource();}
    else if(showSite)siteAction(action);
   });
  }
  parts={image:$('img'),title:$('.md-title-v230'),fullTitle:$('.md-detail-v245 strong'),artist:$('small'),controls:$('#music-dock-controls-v230'),
   compact:$('[data-dock-music=compact]'),toggle:$('[data-dock-music=toggle]'),previous:$('[data-dock-music=previous]'),
   next:$('[data-dock-music=next]'),repeat:$('[data-dock-music=repeat]'),seek:$('input'),elapsed:$('[data-dock-elapsed]'),
   position:$('[data-dock-position]'),remaining:$('[data-dock-remaining]'),
   error:$('[data-dock-error]'),library:$('[data-dock-music=library]')};
  parts.compact.setAttribute('aria-controls',parts.controls.id);
  parts.compact.setAttribute('aria-expanded','false');
  card.addEventListener('click',event=>{
   const action=event.target.closest('[data-dock-music]')?.dataset.dockMusic;
   if(!action||card.hidden||!owner||nick()!==owner)return;
   if(showSite&&action!=='compact'){
    if(action==='library')siteAction('open');
    return;
   }
   const player=core();
   if(action==='library'){if(window.telechatMusicHubV117?.open)window.telechatMusicHubV117.open();else player?.openLocal?.(parts.library);}
   else if(action==='compact')setExpanded(!expanded);
   else if(action==='toggle'){
    if(latest?.error&&player?.retry)player.retry();
    else player?.toggle?.();
   }else if(action==='stop')player?.stop?.();
   else if(action==='previous'||action==='next')player?.step?.(action==='previous'?-1:1);
   else if(action==='repeat')player?.setRepeat?.(!latest?.repeat);
  });
  document.addEventListener('pointerdown',event=>{if(expanded&&!card.contains(event.target))setExpanded(false);},{passive:true});
  card.addEventListener('keydown',event=>{
   if(event.key!=='Escape'||!expanded)return;
   event.preventDefault();event.stopPropagation();setExpanded(false,true);
  });
  parts.seek.addEventListener('pointerdown',()=>{dragging=true;});
  parts.seek.addEventListener('input',()=>showTimes(Number(parts.seek.value),Number(parts.seek.max),false));
  parts.seek.addEventListener('change',()=>{
   dragging=false;
   if(showSite||nick()!==owner||!latest?.track||card.hidden)return;
   seekMark=performance.now()+350;core()?.seek?.(Number(parts.seek.value));
  });
  const finish=()=>{dragging=false;};
  window.addEventListener('pointerup',finish,{passive:true});window.addEventListener('pointercancel',finish,{passive:true});
  return true;
 }
 function showTimes(value,total,setValue=true){
  const t=total?Math.min(total,seconds(value)):seconds(value);
  const clock=time(t);
  setText(parts.elapsed,clock);setText(parts.position,clock);setText(parts.remaining,total?'−'+time(total-t):'–:–');
  if(setValue&&Math.abs(Number(parts.seek.value)-t)>=.1)parts.seek.value=t;
  const fill=total?(t/total*100).toFixed(2)+'%':'0%';
  if(card.style.getPropertyValue('--md-fill')!==fill)card.style.setProperty('--md-fill',fill);
 }
 function setText(node,value){if(node.textContent!==value)node.textContent=value;}
 function setExpanded(value,focus=false){
  if(!card||expanded===value)return;
  expanded=value;
  if(focus||!value&&parts.controls.contains(document.activeElement))parts.compact.focus({preventScroll:true});
  const label=value?'Свернуть плеер':'Развернуть плеер';
  card.toggleAttribute('data-expanded',value);parts.controls.inert=!value;
  parts.controls.setAttribute('aria-hidden',String(!value));parts.compact.setAttribute('aria-expanded',String(value));
  parts.compact.setAttribute('aria-label',label);parts.compact.title=label;
 }
 function updateMeta(track){
  const title=String(track.title||'Без названия').slice(0,180),sub=artist(track);
  const url=cover(track.cover_url||track.artwork),mark=JSON.stringify([title,sub,url]);
  if(mark===meta)return;
  meta=mark;setText(parts.title,title);setText(parts.fullTitle,title);setText(parts.artist,sub);parts.library.title='Открыть музыку · '+title;
  if(url!==artURL){
   artURL=url;const img=parts.image;
   img.onload=img.onerror=null;img.hidden=true;img.removeAttribute('src');
   if(url){img.onload=()=>{if(artURL===url)img.hidden=false;};img.onerror=()=>{if(artURL===url)img.hidden=true;};img.src=url;}
  }
 }
 function present(){
  if(!card||!started||!latest?.track)return;
  const phone=body.classList.contains('telechat-phone-v159')||body.classList.contains('telechat-mobile-v100'),
   inChat=phone?sidebar.classList.contains('hidden'):active.style.display!=='none';
  const hidden=!screen.classList.contains('active')||body.classList.contains('music-hub-open-v117')||
   (phone&&((body.dataset.phonePage&&body.dataset.phonePage!=='chats')||body.classList.contains('telechat-mobile-keyboard-v100')||
     body.classList.contains('telechat-mobile-cramped-v159')));
  const placement=phone?(inChat?'phone-chat':'phone-list'):(inChat?'header':'idle');
  if(card.dataset.placement!==placement||!card.isConnected){
   if(card.isConnected)setExpanded(false);
   card.dataset.placement=placement;
   if(placement==='header'){
    const actions=header.querySelector('.chat-header-actions');
    if(actions)actions.before(card);else header.append(card);
   }else if(placement==='phone-chat')header.after(card);
   else if(placement==='phone-list'){
    const top=by('phone-home-head-v159')||sidebar.querySelector('.sidebar-top');
    if(top?.parentElement===sidebar)top.after(card);else sidebar.prepend(card);
   }else main.prepend(card);
  }
  if(card.hidden!==hidden){card.hidden=hidden;if(hidden){dragging=false;setExpanded(false);}}
 }
 function scheduleLayout(){
  if(!started||layoutFrame)return;
  layoutFrame=requestAnimationFrame(()=>{layoutFrame=0;if(owner!==nick())reset();else present();});
 }
 function reset(){
  owner=nick();started=false;latest=null;trackKey=meta='';dragging=false;seekMark=0;
  if(layoutFrame)cancelAnimationFrame(layoutFrame);layoutFrame=0;
  if(!card)return;
  card.hidden=true;setExpanded(false);card.removeAttribute('data-playing');artURL='';
  parts.image.hidden=true;parts.image.onload=parts.image.onerror=null;parts.image.removeAttribute('src');
  parts.title.textContent=parts.fullTitle.textContent=parts.artist.textContent='';parts.error.textContent='';parts.library.title='Открыть раздел музыки';
 }
 function update(info){
  const who=nick();if(who!==owner)reset();
  const track=info?.track;
  if(track&&track.owner!==who)return;
  if(!who||!track){
   if(who&&started&&!track&&info?.loading&&latest?.track)info={...info,track:latest.track,paused:true};
   else{if(started)reset();return;}
  }
  const playing=!info.paused&&!info.loading&&!info.error;
  if(!started&&!playing)return;
  if(!mount())return;
  const previous=latest,key=String(info.track.id||info.track.url||'');
  if(key!==trackKey){seekMark=0;dragging=false;trackKey=key;}
  started=true;latest=info;
  // Layout (including reparenting on phones) is checked only on actual UI changes.
  if(!card.isConnected)present();
  updateMeta(info.track);
  if(card.dataset.playing!==String(playing))card.dataset.playing=String(playing);
  card.toggleAttribute('data-track-error',!!info.error);
  const mode=info.error?'retry':playing||info.loading?'pause':'play';
  if(parts.toggle.dataset.state!==mode){
   parts.toggle.dataset.state=mode;parts.toggle.innerHTML=icon(mode);
   const label=mode==='retry'?'Повторить воспроизведение':mode==='pause'?'Пауза':'Воспроизвести';
   parts.toggle.setAttribute('aria-label',label);parts.toggle.title=label;
  }
  const limited=info.canStep===false;
  if(parts.previous.disabled!==limited)parts.previous.disabled=limited;
  if(parts.next.disabled!==limited)parts.next.disabled=limited;
  const loop=String(!!info.repeat);
  if(parts.repeat.getAttribute('aria-pressed')!==loop)parts.repeat.setAttribute('aria-pressed',loop);
  const duration=seconds(info.duration||info.track.duration);
  if(Number(parts.seek.max)!==duration)parts.seek.max=duration;
  const unavailable=!duration||!!info.loading||!!info.error;
  if(parts.seek.disabled!==unavailable)parts.seek.disabled=unavailable;
  if(!dragging&&performance.now()>=seekMark)showTimes(info.time,duration);
  if(parts.error.hidden===!!info.error)parts.error.hidden=!info.error;
  setText(parts.error,info.error?'Не удалось воспроизвести. Нажми повтор.':'');
  if(!previous)present();
 }
 function renderSource(){
  if(!nick())return;
  if(owner!==nick())reset();
  if(!site)showSite=false;
  if(showSite){
   if(!mount())return;
   const title=site.host.replace(/^www\./i,'');
   const playing=site.playing&&!site.muted;
   started=true;dragging=false;seekMark=0;
   latest={track:{title,artist:site.muted?'Звук выключен':playing?'Сейчас играет':'Нет воспроизведения'}};
   updateMeta(latest.track);
   card.dataset.playing=String(playing);
   card.removeAttribute('data-track-error');
   parts.error.hidden=true;
   setText(card.querySelector('[data-site=mute]'),site.muted?'Включить звук':'Без звука');
   present();
  }else update(music);
  if(!card)return;
  card.toggleAttribute('data-site-active',showSite);
  card.querySelector('.md-sites').hidden=!showSite;
  setText(card.querySelector('.md-detail-v245>span'),showSite?'Фоновое прослушивание':'Сейчас играет');
  const label=showSite?'Открыть сайт':'Открыть раздел музыки';
  parts.library.setAttribute('aria-label',label);parts.library.title=label;
  const change=card.querySelector('[data-site=switch]');
  change.hidden=!site||!music?.track;
  setText(change,showSite?'К плееру музыки':'К сайту · '+(site?.host||''));
 }
 function receive(value){
  revision++;
  const next=value&&Number.isInteger(value.id)&&typeof value.host==='string'?value:null;
  if(!next&&!site)return;
  if(next&&(!site||site.id!==next.id||!music?.track))showSite=true;
  site=next;
  renderSource();
 }
 function syncSite(){
  if(!desktop?.onSiteListening||!nick())return;
  const stamp=++revision;
  desktop.siteListening(0,'state').then(value=>{if(stamp===revision)receive(value);}).catch(()=>{});
 }
 window.addEventListener('telechat-music-progress-v117',event=>{
  const info=event.detail;
  if(!desktop?.onSiteListening)return update(info);
  if(info?.track&&info.track.owner!==nick())return;
  const wasPlaying=music?.track&&!music.paused&&!music.loading;
  const hadTrack=!!music?.track;
  music=info;
  if(!site)return update(info);
  if(!info?.track)showSite=true;
  else if(!wasPlaying&&!info.paused&&!info.loading&&!info.error)showSite=false;
  if(showSite!==!!card?.hasAttribute('data-site-active')||hadTrack!==!!info?.track)renderSource();
  else if(!showSite)update(info);
 });
 function clearSources(){revision++;site=music=null;showSite=false;reset();
  if(card?.hasAttribute('data-site-active')){
   card.removeAttribute('data-site-active');card.querySelector('.md-sites').hidden=true;
   setText(card.querySelector('.md-detail-v245>span'),'Сейчас играет');
   parts.library.setAttribute('aria-label','Открыть раздел музыки');
  }
  const change=card?.querySelector('[data-site=switch]');if(change)change.hidden=true;
 }
 desktop?.onSiteListening?.(receive);
 window.addEventListener('telechat-account-ready-v175',()=>{clearSources();syncSite();});
 window.addEventListener('pagehide',clearSources);
 window.addEventListener('pageshow',syncSite);
 window.addEventListener('resize',scheduleLayout,{passive:true});
 document.addEventListener('visibilitychange',()=>{
  card?.toggleAttribute('data-page-hidden',document.hidden);
  if(!document.hidden)scheduleLayout();
 });
 const observer=new MutationObserver(()=>{if(owner!==nick())reset();else scheduleLayout();});
 for(const node of [body,screen,sidebar])if(node)observer.observe(node,{attributes:true,attributeFilter:['class','data-phone-page']});
 if(active)observer.observe(active,{attributes:true,attributeFilter:['style']});
 owner=nick();
 syncSite();
})();
