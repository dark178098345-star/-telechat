/* One profile editor, reusing the existing controls and their save handlers. */
(()=>{'use strict';
 const $=id=>document.getElementById(id);
 const about=$('profile-pane-about-v88'),style=$('profile-pane-style-v88');
 if(!about||!style||style.dataset.profileSettingsV261)return;
 const avatar=style.querySelector('.profile-avatar-card-v88');
 const banner=style.querySelector('.profile-editor-card:not(.profile-background-card-v87)');
 const background=style.querySelector('.profile-background-card-v87');
 if(!avatar||!banner||!background)return;

 function section(parent,id,title,note){
  const node=document.createElement('section');node.className='profile-settings-group-v261';
  node.setAttribute('aria-labelledby',id+'-v261');
  const heading=document.createElement('h3');heading.id=id+'-v261';heading.textContent=title;
  const description=document.createElement('p');description.textContent=note;
  const body=document.createElement('div');body.className='profile-settings-rows-v261';
  node.append(heading,description,body);parent.append(node);return body;
 }
 const icons={
  avatar:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
  image:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m3 16 5-5 4 4 3-3 6 5"/><circle cx="16" cy="8" r="1"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
  link:'<path d="m10 13 4-4m-5 6-1 1a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m0 12a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-1 1" transform="translate(1 1) scale(.92)"/>',
  game:'<path d="M7 7h10c2 0 3 2 3.5 4l1 5c.5 3-2 4-4 2l-2-2h-7l-2 2c-2 2-4.5 1-4-2l1-5C4 9 5 7 7 7Zm0 3v4m-2-2h4m7-2h.01M18 14h.01"/>',
  music:'<path d="M9 18V6l11-2v12M9 9l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="17" cy="16" rx="3" ry="2"/>',
  gift:'<rect x="4" y="10" width="16" height="11" rx="2"/><rect x="3" y="7" width="18" height="4" rx="1"/><path d="M12 7v14m0-14C5 1 4 7 8 7m4 0c7-6 8 0 4 0"/>',
  badge:'<path d="m12 3 2.6 5.5 6 .9-4.3 4.3 1 6.1-5.3-2.8-5.3 2.8 1-6.1L3.4 9.4l6-.9L12 3Z"/>',
  layout:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16m3-10h5m-5 4h5"/>'
 };
 function rowCopy(row,name,title,note){
  row.className='profile-settings-row-v261';
  // Only fixed icon paths above enter markup. All text uses textContent.
  row.innerHTML='<span class="profile-settings-icon-v261"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name]+'</svg></span><span class="profile-settings-copy-v261"><strong></strong><small></small></span><span class="profile-settings-arrow-v261" aria-hidden="true"></span>';
  row.querySelector('strong').textContent=title;row.querySelector('small').textContent=note;
  row.dataset.tone=['gift','badge'].includes(name)?'rose':['avatar','music','game'].includes(name)?'blue':'violet';
 }
 function detail(parent,name,title,note,content){
  const block=document.createElement('details');block.className='profile-settings-detail-v261';
  const row=document.createElement('summary');rowCopy(row,name,title,note);
  const body=document.createElement('div');body.className='profile-settings-detail-body-v261';body.append(...content);
  block.append(row,body);parent.append(block);return block;
 }
 function action(parent,name,title,note,fn){
  const row=document.createElement('button');row.type='button';rowCopy(row,name,title,note);
  row.addEventListener('click',fn);parent.append(row);return row;
 }
 function openDialog(open){
  const from=document.activeElement;const result=open();
  result?.catch?.(()=>window.showToast?.('Не удалось открыть раздел. Попробуй ещё раз.'));
  const dialog=[...document.querySelectorAll('dialog[open]')].at(-1);
  if(dialog)dialog.addEventListener('close',()=>{
   if($('profile-panel')?.classList.contains('open')&&from?.isConnected&&!document.querySelector('dialog[open]'))from.focus({preventScroll:true});
  },{once:true});
 }

 style.dataset.profileSettingsV261='1';
 const media=section(style,'profile-media','Фото и фон','Изображения, которые видят в твоём профиле.');
 const avatarDetails=detail(media,'avatar','Аватарка','Фото, видео или смайлик',[avatar]);
 const bannerDetails=detail(media,'image','Баннер','Обложка над аватаркой',[banner]);
 const photoDetails=detail(media,'layers','Фон карточки','Фото и прозрачность',[background]);
 const custom=section(style,'profile-decor','Значки и витрина','Детали рядом с именем и аватаркой.');
 const badges=[style.querySelector('.ex-profile-badge-entry-v197'),about.querySelector('.profile-gender-options-v260')].filter(Boolean).reverse();
 const badgeDetails=badges.length&&detail(custom,'badge','Значки профиля','Значок пола и свой значок с Premium',badges);
 if(window.exstraWalletUIV197)action(custom,'gift','Витрина подарков','Выбрать подарок для профиля',()=>openDialog(()=>window.exstraWalletUIV197.open({tab:'gifts',collection:true})));
 const layout=$('profile-layout-settings-v196');
 if(layout){
  const display=section(style,'profile-display','На этом устройстве','Не меняет твой профиль для других людей.');
  layout.querySelector('.panel-section-title')?.remove();
  detail(display,'layout','Вид карточек','Классический или с баннером сбоку',[layout]);
 }

 const activity=section(about,'profile-activity','Статусы и музыка','Эти действия сохраняются отдельно от имени и описания.');
 const oldPair=document.querySelector('#settings-panel .pb-entry-v168');
 if(window.exstraPairV168){
  action(activity,'link','Парный пузырёк','Отметить человека в своём профиле',()=>openDialog(()=>window.exstraPairV168.open()));
  const previous=oldPair?.closest('.panel-section');oldPair?.remove();
  if(previous&&!previous.querySelector(':scope > :not(.panel-section-title)'))previous.remove();
 }
 if(window.telechatGameStatusV151)action(activity,'game','Игровой статус','Игра или приложение, которым ты занят',()=>openDialog(()=>window.telechatGameStatusV151.open()));
 const music=window.telechatProfileMusicV97;
 if(music){
  const tools=document.createElement('div');tools.className='profile-settings-music-v261';
  tools.innerHTML='<p role="status"></p><div><button type="button" data-track-action="playing">Поставить текущий</button><button type="button" data-track-action="library">Открыть музыку</button><button type="button" data-track-action="remove">Убрать трек</button></div>';
  const group=detail(activity,'music','Музыка профиля','Выбрать трек или убрать его',[tools]);
  const status=tools.querySelector('p'),library=tools.querySelector('[data-track-action="library"]');
  const put=tools.querySelector('[data-track-action="playing"]'),remove=tools.querySelector('[data-track-action="remove"]');
  const playing=()=>music.clean(window.telechatMusicV96?.getState()?.track);
  let busy=false;
  function update(){
   if(!group.open)return;
   const track=music.getOwn();
   status.textContent=track?[track.title,track.artist].filter(Boolean).join(' · '):'Трек не выбран. В меню трека можно нажать «В профиль».';
   put.disabled=busy||!playing();remove.hidden=!track;remove.disabled=busy;
  }
  async function save(track){
   if(busy)return;busy=true;update();
   try{await music.save(track);window.showToast?.(track?'Трек добавлен в профиль':'Трек убран из профиля');}
   catch(error){window.showToast?.(error?.message||'Не удалось сохранить трек.');}
   finally{busy=false;update();}
  }
  put.onclick=()=>{const track=playing();if(track)void save(track);};remove.onclick=()=>save(null);
  library.onclick=()=>window.telechatMusicHubV117?.open();
  group.addEventListener('toggle',update);
  for(const event of ['telechat-profile-music-updated-v97','telechat-account-ready-v175','telechat-music-state-v97'])window.addEventListener(event,update);
 }
 const layoutScroll=$('profile-panel').querySelector('.ps-layout');
 // The desktop rail reuses the real thumbnails (including video stills) and editors.
 const rail=document.createElement('nav');
 rail.className='ps-tools';rail.setAttribute('aria-label','Быстрое оформление профиля');
 layoutScroll.prepend(rail);
 const wide=matchMedia('(min-width:1060px)');
 function tools(title){
  const heading=document.createElement('h3');heading.textContent=title;
  const group=document.createElement('div');rail.append(heading,group);return group;
 }
 function showDetail(block){
  $('profile-tab-style-v88').click();
  for(const open of style.querySelectorAll('details[open]'))if(open!==block)open.open=false;
  block.open=true;
  block.querySelector('summary').focus({preventScroll:true});
  block.scrollIntoView({block:'nearest'});
 }
 function tool(group,title,icon,fn,thumb){
  const button=document.createElement('button');button.type='button';
  button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[icon]+'</svg>';
  const caption=document.createElement('span');caption.textContent=title;button.append(caption);
  button.onclick=fn;group.append(button);
  if(thumb){
   const home=thumb.parentNode,after=thumb.nextSibling;
   function place(){
    if(wide.matches)button.prepend(thumb);else home.insertBefore(thumb,after);
   }
   wide.addEventListener('change',place);place();
  }
 }
 const visuals=tools('Аватар и украшения');
 tool(visuals,'Аватар','avatar',()=>showDetail(avatarDetails),avatar.querySelector('.profile-avatar-thumb-v89'));
 tool(visuals,'Рамка','layout',()=>openDialog(()=>window.exstraProfileFramesV262?.open()));
 const images=tools('Обложка и фон');
 tool(images,'Баннер','image',()=>showDetail(bannerDetails),banner.querySelector('.profile-banner-thumb-v89'));
 tool(images,'Фон карточки','layers',()=>showDetail(photoDetails));
 const extras=tools('Детали профиля');
 if(badgeDetails)tool(extras,'Значки','badge',()=>showDetail(badgeDetails));
 if(window.exstraWalletUIV197)tool(extras,'Подарки','gift',()=>openDialog(()=>window.exstraWalletUIV197.open({tab:'gifts',collection:true})));
 const tabs=$('profile-tab-style-v88').parentElement;
 function resetScroll(){if(layoutScroll)layoutScroll.scrollTop=0;}
 tabs.addEventListener('click',resetScroll);
 tabs.addEventListener('keydown',event=>{if(event.defaultPrevented)resetScroll();});
 document.body.dataset.profileSettingsV261='1';
 window.exstraProfileSettingsV261=Object.freeze({editTab(part){
  $('profile-tab-style-v88').click();
  const chosen=part==='banner'?bannerDetails:avatarDetails;chosen.open=true;
  chosen.scrollIntoView({block:'nearest'});
 }});
})();
