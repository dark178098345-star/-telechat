/* TELECHAT APP PERFORMANCE V17 — INSTANT SIDEBAR TABS */
(()=>{
  const css=document.createElement('style');css.textContent=`
  html,body,body *{-webkit-user-select:none;user-select:none}
  input,textarea,[contenteditable="true"]{-webkit-user-select:text;user-select:text}
  .chat-photo{background:rgba(124,110,247,.06)}
  .contacts-list.tab-swap-v17{contain:layout paint}
  body.telechat-app-paused *,body.telechat-app-paused *::before,body.telechat-app-paused *::after{animation-play-state:paused!important}
  @media (prefers-reduced-motion:reduce){.emoji-bg::before,.emoji-bg::after,.emoji-particle{animation:none!important}}`;
  document.head.appendChild(css);

  const USER_FIELDS_V15='nick,name,av,status,last_seen,avatar_video,animated_profile';
  const sidebarUserFreshV18=new Map();
  async function batchUsersV15(nicks,force=false){
    if(window.telechatUserCacheV123)return window.telechatUserCacheV123.many(nicks,force);
    const unique=[...new Set((nicks||[]).map(nick=>String(nick||'').toLowerCase()).filter(Boolean))];
    const missing=unique.filter(nick=>!userCache[nick]||(force&&Date.now()-(sidebarUserFreshV18.get(nick)||0)>60000));
    for(let start=0;start<missing.length;start+=100){
      const part=missing.slice(start,start+100);
      let result=await sb.from('users').select(USER_FIELDS_V15).in('nick',part);
      if(result.error)result=await sb.from('users').select('nick,name,av,status,last_seen').in('nick',part);
      if(result.error)throw result.error;
      (result.data||[]).forEach(user=>{userCache[user.nick]={...(userCache[user.nick]||{}),...user};sidebarUserFreshV18.set(user.nick,Date.now());});
    }
    return unique.map(nick=>userCache[nick]).filter(Boolean);
  }
  window.batchUsersV15=batchUsersV15;

  const renderContactsFallbackV17=renderContacts;
  let contactsInFlightV17=null;
  let sidebarMessagesCacheV17=[],sidebarCacheReadyV17=false,sidebarCacheUpdatedAtV17=0,sidebarLocalPaintCreditsV25=0;
  const sidebarPendingPatchesV51=new Map();
  const rowMarkupV105=new WeakMap();
  let sidebarLayoutV105='',sidebarPaintV105=0;

  function commitSidebarV105(list,fragment,emptyState){
    const existing=new Map([...list.querySelectorAll('.contact[data-chat-key]')].map(row=>[row.dataset.chatKey,row]));
    const desired=[...fragment.children].map(next=>{
      const key=next.dataset.chatKey,old=key&&existing.get(key);
      const marks={};
      for(const selector of ['.av','.room-avatar','.contact-name','.contact-last','.contact-time']){
        const part=next.querySelector(selector);if(part)marks[selector]=part.innerHTML;
      }
      if(!old){rowMarkupV105.set(next,marks);return next;}
      const previous=rowMarkupV105.get(old)||{};
      for(const [selector,html] of Object.entries(marks)){
        const part=old.querySelector(selector);
        if(part&&previous[selector]!==html)part.innerHTML=html;
      }
      old.classList.toggle('active',next.classList.contains('active'));
      old.querySelector('.av')?.classList.toggle('av-online',!!next.querySelector('.av.av-online'));
      Object.assign(old.dataset,next.dataset);old.onclick=next.onclick;
      rowMarkupV105.set(old,marks);existing.delete(key);return old;
    });
    if(emptyState){
      const [kind,title,detail]=emptyState,signature=kind+'|'+roomsAvailable;
      let empty=list.querySelector('[data-empty-filter-v218]');
      if(empty?.dataset.emptyFilterV218!==signature){
        empty=window.exstraEmptyV218?.state(kind,title,detail)||document.createElement('div');
        if(!empty.childElementCount)empty.textContent=title;
        if(!roomsAvailable){const note=document.createElement('p');note.textContent='Группы и каналы пока недоступны.';empty.append(note);}
        empty.dataset.emptyFilterV218=signature;
      }
      desired.push(empty);
    }
    // Preserve the mounted empty illustration through background list paints.
    // The unread renderer removes it when there actually is an unread row.
    const unreadEmpty=sidebarFilter==='unread'&&list.querySelector('#unread-empty-v174');
    const layout=JSON.stringify([sidebarFilter,desired.map(row=>row.dataset.chatKey||row.textContent)]);
    if(layout!==sidebarLayoutV105||desired.some(row=>(row.dataset.chatKey||row.dataset.emptyFilterV218)&&row.parentNode!==list)){
      const before=window.exstraMotionEventsV244?.beforeList(list);
      const keep=new Set(desired);
      if(unreadEmpty)keep.add(unreadEmpty);
      [...list.children].forEach(row=>{if(!keep.has(row))row.remove();});
      desired.forEach((row,index)=>{if(list.children[index]!==row){if(list.moveBefore&&row.parentNode===list)list.moveBefore(row,list.children[index]||null);else list.insertBefore(row,list.children[index]||null);}});
      sidebarLayoutV105=layout;
      window.exstraMotionEventsV244?.afterList(list,before);
    }
  }
  const SIDEBAR_SNAPSHOT_TTL_V18=7*24*60*60*1000;
  const SIDEBAR_NETWORK_TTL_V18=15000;
  const loadMyRoomsNetworkV18=loadMyRooms;
  const roomMembershipChangeNetworkV18=handleRoomMembershipChangeV4;
  let sidebarSnapshotHydratedForV18='',sidebarRefreshTimerV18=null,sidebarSnapshotTimerV18=null;
  let roomsInFlightV18=null,roomsFreshAtV18=0;

  function privatePeerFromKeyV18(key){
    if(!me||typeof key!=='string'||key.startsWith('room_'))return '';
    const ownAtStart=me.nick+'_',ownAtEnd='_'+me.nick;
    if(key.startsWith(ownAtStart))return key.slice(ownAtStart.length);
    if(key.endsWith(ownAtEnd))return key.slice(0,-ownAtEnd.length);
    return '';
  }
  window.exstraMediaChatsV248=()=>{
    if(!me?.nick||sidebarSnapshotHydratedForV18!==me.nick||!sidebarCacheReadyV17)return [];
    const rooms=new Set((roomRows||[]).map(room=>'room_'+room.id));
    const keys=sidebarMessagesCacheV17.map(row=>row.chat_key).filter(key=>rooms.has(key)||privatePeerFromKeyV18(key));
    return [...new Set([...keys,...rooms])];
  };

  function compactSidebarMessageV18(message){
    let preview='';
    try{preview=messagePreviewText(message?.text||'');}catch(error){preview=String(message?.text||'');}
    return{id:message?.id,chat_key:String(message?.chat_key||''),from_nick:String(message?.from_nick||''),ts:Number(message?.ts)||0,edited_at:Number(message?.edited_at)||0,text:String(preview||'').slice(0,180)};
  }

  function sidebarSnapshotKeyV18(){return me?.nick?'telechat.sidebar.v18.'+me.nick:'';}

  function saveSidebarSnapshotV18(){
    const key=sidebarSnapshotKeyV18();if(!key||!sidebarCacheReadyV17)return;
    try{
      const nicks=[...new Set(sidebarMessagesCacheV17.map(message=>privatePeerFromKeyV18(message.chat_key)).filter(Boolean))];
      const users={};
      nicks.forEach(nick=>{
        const user=userCache[nick];if(!user)return;
        let status='';try{status=unpackProfileData(user.status).status||'';}catch(error){status=String(user.status||'').slice(0,100);}
        users[nick]={nick:user.nick||nick,name:user.name||nick,av:Number(user.av)||0,status:String(status).slice(0,100),last_seen:Number(user.last_seen)||0,avatar_video:user.avatar_video||'',animated_profile:!!user.animated_profile};
      });
      const payload={version:18,at:Date.now(),rooms:(roomRows||[]).slice(0,100),messages:sidebarMessagesCacheV17.slice(0,180).map(compactSidebarMessageV18),users};
      localStorage.setItem(key,JSON.stringify(payload));
    }catch(error){}
  }

  function queueSidebarSnapshotV18(){
    clearTimeout(sidebarSnapshotTimerV18);sidebarSnapshotTimerV18=setTimeout(saveSidebarSnapshotV18,220);
  }

  function hydrateSidebarSnapshotV18(){
    if(!me||sidebarSnapshotHydratedForV18===me.nick)return sidebarCacheReadyV17;
    sidebarMessagesCacheV17=[];sidebarCacheReadyV17=false;sidebarCacheUpdatedAtV17=0;sidebarPendingPatchesV51.clear();sidebarLocalPaintCreditsV25=0;sidebarPaintV105++;contactsInFlightV17=null;
    sidebarSnapshotHydratedForV18=me.nick;
    try{
      const raw=localStorage.getItem(sidebarSnapshotKeyV18());if(!raw)return false;
      const snapshot=JSON.parse(raw),age=Date.now()-Number(snapshot.at||0);
      if(snapshot.version!==18||age<0||age>SIDEBAR_SNAPSHOT_TTL_V18)return false;
      roomRows=Array.isArray(snapshot.rooms)?snapshot.rooms:[];roomsAvailable=true;
      Object.entries(snapshot.users||{}).forEach(([nick,user])=>{userCache[nick]={...user,...(userCache[nick]||{})};});
      sidebarMessagesCacheV17=(Array.isArray(snapshot.messages)?snapshot.messages:[]).map(compactSidebarMessageV18).filter(message=>message.chat_key);
      sidebarCacheReadyV17=true;sidebarCacheUpdatedAtV17=Number(snapshot.at)||0;return true;
    }catch(error){return false;}
  }

  loadMyRooms=async function(force=false){
    if(!force&&roomsFreshAtV18&&Date.now()-roomsFreshAtV18<SIDEBAR_NETWORK_TTL_V18)return roomRows;
    if(roomsInFlightV18)return roomsInFlightV18;
    roomsInFlightV18=Promise.resolve(loadMyRoomsNetworkV18()).then(rows=>{roomsFreshAtV18=Date.now();return rows;}).finally(()=>{roomsInFlightV18=null;});
    return roomsInFlightV18;
  };

  handleRoomMembershipChangeV4=async function(...args){
    roomsFreshAtV18=0;sidebarCacheUpdatedAtV17=0;
    return roomMembershipChangeNetworkV18(...args);
  };

  async function fetchSidebarMessagesV18(){
    const actor=me?.nick,previous=new Map(sidebarMessagesCacheV17.filter(m=>m.id!=null).map(m=>[String(m.id),m]));let reusable=true;
    const metadata=fields=>sb.from('messages').select(fields).eq('deleted',false).order('ts',{ascending:false}).limit(800);
    let metaResult=await metadata('id,chat_key,from_nick,ts,edited_at');if(metaResult.error&&/edited_at/.test(String(metaResult.error.message||''))){reusable=false;metaResult=await metadata('id,chat_key,from_nick,ts');}
    if(metaResult.error)throw metaResult.error;
    if(me?.nick!==actor)return [];
    const latest=[],seen=new Set();
    for(const message of metaResult.data||[]){
      const key=String(message.chat_key||''),relevant=key.startsWith('room_')||!!privatePeerFromKeyV18(key);
      if(!relevant||seen.has(key)||message.id==null)continue;
      seen.add(key);latest.push(message);if(latest.length>=180)break;
    }
    const textById=new Map();
    // Profile/photo loading is not a prerequisite for showing the chat rows.
    const tasks=[];if(window.telechatUserCacheV123?.warm)window.telechatUserCacheV123.warm(sidebarPrivateNicksV18(latest));else tasks.push(batchUsersV15(sidebarPrivateNicksV18(latest),true));
    const needed=[];for(const message of latest){const old=previous.get(String(message.id));if(reusable&&old&&old.chat_key===message.chat_key&&old.from_nick===message.from_nick&&Number(old.ts)===Number(message.ts)&&Number(old.edited_at||0)===Number(message.edited_at||0))textById.set(String(message.id),old.text);else needed.push(message);}
    for(let start=0;start<needed.length;start+=80){
      const ids=needed.slice(start,start+80).map(message=>message.id);
      tasks.push((async()=>{
        const textResult=await sb.from('messages').select('id,text').in('id',ids);
        if(textResult.error)throw textResult.error;
        (textResult.data||[]).forEach(message=>textById.set(String(message.id),message.text));
      })());
    }
    await Promise.all(tasks);
    return latest.map(message=>compactSidebarMessageV18({...message,text:textById.get(String(message.id))||''}));
  }

  function collectPrivateChatsV17(allMsgs){
    const seen=new Set(),chats=[];
    if(!['all','unread'].includes(sidebarFilter))return chats;
    for(const message of allMsgs){
      if(!message.chat_key||message.chat_key.startsWith('room_')||!message.chat_key.includes(me.nick))continue;
      const ownAtStart=me.nick+'_',ownAtEnd='_'+me.nick;
      const other=message.chat_key.startsWith(ownAtStart)?message.chat_key.slice(ownAtStart.length):message.chat_key.endsWith(ownAtEnd)?message.chat_key.slice(0,-ownAtEnd.length):'';
      if(other&&!seen.has(other)){seen.add(other);chats.push({nick:other,last:message.text,ts:message.ts});}
    }
    return chats;
  }

  async function paintSidebarV17(allMsgs){
    const paint=++sidebarPaintV105,owner=me?.nick,filter=sidebarFilter;
    const list=document.getElementById('contacts-list');
    if(!list||!me)return false;
    const roomLast={};
    for(const message of allMsgs){if(message.chat_key&&message.chat_key.startsWith('room_')&&!roomLast[message.chat_key])roomLast[message.chat_key]=message;}
    const visibleRooms=roomRows.filter(room=>['all','unread'].includes(sidebarFilter)||room.type===sidebarFilter);
    const chats=collectPrivateChatsV17(allMsgs);
    if(chats.length){if(window.telechatUserCacheV123?.warm)window.telechatUserCacheV123.warm(chats.map(chat=>chat.nick));else await batchUsersV15(chats.map(chat=>chat.nick));}
    if(paint!==sidebarPaintV105||me?.nick!==owner||sidebarFilter!==filter)return false;

    const fragment=document.createDocumentFragment();let rendered=0;
    if(visibleRooms.length){
      const title=document.createElement('div');title.className='list-section-title';title.textContent=sidebarFilter==='channel'?'Каналы':sidebarFilter==='group'?'Группы':'Пространства';fragment.appendChild(title);
      for(const room of visibleRooms){
        const last=roomLast['room_'+room.id],element=document.createElement('div');
        element.className='contact'+(currentRoom&&String(currentRoom.id)===String(room.id)?' active':'');
        element.innerHTML='<div class="room-avatar">'+roomAvatarMarkupV113(room)+'</div><div class="contact-info"><div class="contact-name">'+escHtml(room.name)+'<span class="room-type-badge">'+(room.type==='channel'?'канал':'группа')+'</span>'+roomVisibilityBadge(room)+(room.owner_nick===me.nick?'<span class="room-owner-star">★</span>':'')+'</div><div class="contact-last">'+(last?escHtml(messagePreviewText(last.text).substring(0,38)):escHtml(room.description||'Пока без сообщений'))+'</div></div><div class="contact-time">'+(last?formatMsgTime(last.ts):'')+'</div>';
        window.exstraRoomsV177?.paintBadge?.(element.querySelector('.contact-name'),room);
        element.dataset.chatKey='room_'+room.id;
        element.dataset.chatKind='room';
        element.dataset.roomId=String(room.id);
        element.dataset.originalName=room.name||'Пространство';
        element.onclick=()=>openRoom(room);fragment.appendChild(element);rendered++;
      }
    }
    if(['all','unread'].includes(sidebarFilter)){
      if(chats.length){const title=document.createElement('div');title.className='list-section-title';title.textContent='Личные чаты';fragment.appendChild(title);}
      for(const chat of chats){
        const user=userCache[chat.nick]||{nick:chat.nick,name:chat.nick,av:0,status:'',last_seen:0};
        const presence=window.telechatPresenceV120?.state(chat.nick),online=presence?presence.state==='online':isOnline(user.last_seen),element=document.createElement('div');element.className='contact'+(currentChat===chat.nick&&!currentRoom?' active':'');
        element.innerHTML='<div class="av'+(online?' av-online':'')+'">'+avatarMarkup(user)+'</div><div class="contact-info"><div class="contact-name">'+escHtml(user.name)+'</div><div class="contact-last">'+escHtml(messagePreviewText(chat.last).substring(0,38))+'</div></div><div class="contact-time">'+formatMsgTime(chat.ts)+'</div>';
        element.dataset.chatKey=chatKey(me.nick,chat.nick);
        element.dataset.chatKind='private';
        element.dataset.nick=chat.nick;
        element.dataset.contactNick=chat.nick;
        element.dataset.originalName=user.name||chat.nick;
        element.onclick=()=>openChat(chat.nick);fragment.appendChild(element);rendered++;
      }
    }
    const emptyState=rendered||sidebarFilter==='unread'?null:sidebarFilter==='group'?['group','Пока нет групп','Найди группу или создай своё пространство.']:sidebarFilter==='channel'?['channel','Пока нет каналов','Найди канал через поиск или создай свой.']:['chats','Пока нет чатов','Найди друга или создай первое пространство.'];
    commitSidebarV105(list,fragment,emptyState);
    if(typeof window.telechatApplySidebarCustomV52==='function')window.telechatApplySidebarCustomV52();
    if(typeof enhanceVerifiedBadges==='function')enhanceVerifiedBadges(list);
    window.telechatExperienceV62?.decorate();
    window.telechatPresenceV120?.paintContacts?.();
    return true;
  }

  function applySidebarMessageV25(message){
    if(!sidebarCacheReadyV17||!message?.chat_key)return false;
    // A pending avatar/user lookup must not commit a preview captured before
    // this local message. The next patch/full paint owns the updated snapshot.
    sidebarPaintV105++;
    const compact=compactSidebarMessageV18(message);
    sidebarMessagesCacheV17=[compact,...sidebarMessagesCacheV17.filter(item=>{
      if(compact.id&&item.id)return String(item.id)!==String(compact.id);
      return !(item.chat_key===compact.chat_key&&item.from_nick===compact.from_nick&&Number(item.ts)===Number(compact.ts));
    })].sort((a,b)=>Number(b.ts||0)-Number(a.ts||0)).slice(0,180);
    sidebarCacheUpdatedAtV17=Date.now();sidebarLocalPaintCreditsV25++;
    sidebarPendingPatchesV51.set(compact.chat_key,compact);
    window.exstraMediaPreloadV248?.offer(message);
    queueSidebarSnapshotV18();return true;
  }
  window.telechatApplySidebarMessageV25=applySidebarMessageV25;

  function sidebarPrivateNicksV18(messages){
    return[...new Set((messages||[]).map(message=>privatePeerFromKeyV18(message.chat_key)).filter(Boolean))];
  }

  async function renderContactsNowV17(){
    const owner=me?.nick;
    try{
      const list=document.getElementById('contacts-list');if(!list||!me)return;
      const [,messages]=await Promise.all([loadMyRooms(),fetchSidebarMessagesV18()]);
      if(me?.nick!==owner)return;
      sidebarMessagesCacheV17=messages;sidebarCacheReadyV17=true;sidebarCacheUpdatedAtV17=Date.now();
      window.exstraMediaPreloadV248?.schedule();
      await paintSidebarV17(sidebarMessagesCacheV17);saveSidebarSnapshotV18();
    }catch(error){if(me?.nick===owner)return renderContactsFallbackV17();}
  }

  function requestSidebarRefreshV18(){
    if(contactsInFlightV17)return contactsInFlightV17;
    const job=renderContactsNowV17().finally(()=>{if(contactsInFlightV17===job)contactsInFlightV17=null;});contactsInFlightV17=job;return job;
  }

  renderContacts=async function(){
    hydrateSidebarSnapshotV18();
    if(sidebarCacheReadyV17){
      if(sidebarLocalPaintCreditsV25>0&&sidebarPendingPatchesV51.size){
        const list=document.getElementById('contacts-list');let missing=false;
        for(const [key,message] of sidebarPendingPatchesV51){
          const row=[...(list?.querySelectorAll('.contact[data-chat-key]')||[])].find(element=>element.dataset.chatKey===key);
          if(!row){missing=true;continue;}
          const preview=row.querySelector('.contact-last'),time=row.querySelector('.contact-time');
          if(preview)preview.textContent=messagePreviewText(message.text).substring(0,38);
          if(time)time.textContent=formatMsgTime(message.ts);
          sidebarPendingPatchesV51.delete(key);
        }
        sidebarLocalPaintCreditsV25=0;
        if(!missing)return true;
      }
      sidebarLocalPaintCreditsV25=0;
      const painted=await paintSidebarV17(sidebarMessagesCacheV17);
      if(Date.now()-sidebarCacheUpdatedAtV17>SIDEBAR_NETWORK_TTL_V18&&!sidebarRefreshTimerV18){
        sidebarRefreshTimerV18=setTimeout(()=>{sidebarRefreshTimerV18=null;requestSidebarRefreshV18();},60);
      }
      return painted;
    }
    return requestSidebarRefreshV18();
  };

  async function renderSidebarCachedV17(){hydrateSidebarSnapshotV18();if(!sidebarCacheReadyV17)return false;return paintSidebarV17(sidebarMessagesCacheV17);}
  let tabRefreshTimerV17=null;
  setSidebarFilter=async function(filter,btn){
    sidebarFilter=['all','unread','group','channel'].includes(filter)?filter:'all';
    document.querySelectorAll('.sidebar-tab').forEach(element=>element.classList.toggle('active',element.dataset.filter===sidebarFilter));
    const usedCache=await renderSidebarCachedV17();
    if(!usedCache)return requestSidebarRefreshV18();
    if(Date.now()-sidebarCacheUpdatedAtV17>SIDEBAR_NETWORK_TTL_V18){clearTimeout(tabRefreshTimerV17);tabRefreshTimerV17=setTimeout(requestSidebarRefreshV18,120);}
  };
  window.renderSidebarCachedV17=renderSidebarCachedV17;
  let userPaintFrameV123=0;
  window.addEventListener('telechat-user-updated-v123',event=>{
    const nick=event.detail?.nick;
    if(nick&&currentChat===nick&&!currentRoom&&typeof setAvatarElement==='function')setAvatarElement(document.getElementById('chat-av'),userCache[nick]);
    if(!sidebarCacheReadyV17||userPaintFrameV123)return;
    userPaintFrameV123=requestAnimationFrame(()=>{userPaintFrameV123=0;paintSidebarV17(sidebarMessagesCacheV17).catch(()=>{});});
  });
  window.telechatSidebarCacheInfoV17=()=>({ready:sidebarCacheReadyV17,age:sidebarCacheReadyV17?Date.now()-sidebarCacheUpdatedAtV17:null,messages:sidebarMessagesCacheV17.length,snapshot:sidebarSnapshotHydratedForV18===me?.nick});
  const renderMessagesFallbackV15=renderMessages;
  let messageRequestV15=0;
  renderMessages=async function(){
    const key=conversationKey();if(!key)return;
    const request=++messageRequestV15;
    try{
      const [messageResult,pollResult]=await Promise.all([
        sb.from('messages').select('*').eq('chat_key',key).order('ts',{ascending:true}),
        sb.from('polls').select('*').eq('chat_key',key).order('ts',{ascending:true})
      ]);
      if(messageResult.error||pollResult.error)throw messageResult.error||pollResult.error;
      await batchUsersV15((messageResult.data||[]).map(message=>message.from_nick));
      if(request!==messageRequestV15||key!==conversationKey())return;
      const box=document.getElementById('messages');box.innerHTML='';lastRenderedDate='';
      const all=[...(messageResult.data||[]).map(message=>({...message,_type:'msg'})),...(pollResult.data||[]).map(poll=>({...poll,_type:'poll'}))].sort((a,b)=>a.ts-b.ts);
      if(!all.length){box.innerHTML='<div style="text-align:center;padding:30px;font-size:13px;color:var(--text3)">Начни первым! 👋</div>';return;}
      for(const item of all){
        if(request!==messageRequestV15||key!==conversationKey())return;
        if(item._type==='poll')renderPoll(item,box);else await appendMessage(item,false);
      }
      if(request===messageRequestV15)scrollToBottom();
    }catch(error){
      if(request===messageRequestV15)return renderMessagesFallbackV15();
    }
  };

  const appendMessageBeforeV25=appendMessage;
  appendMessage=async function(message,doScroll=true){
    const value=await appendMessageBeforeV25(message,doScroll);
    if(doScroll&&message?.chat_key)applySidebarMessageV25(message);
    return value;
  };
  const renderMessageContentBeforeV15=renderMessageContent;
  renderMessageContent=function(text){
    return renderMessageContentBeforeV15(text).replace('<img class="chat-photo"','<img class="chat-photo" loading="lazy" decoding="async"');
  };

  // Visibility is cosmetic here. Presence owns wake/publish, viewport-v124 owns
  // decorative avatars, and the call/player modules own their media lifecycle.
  function syncVisibilityV15(){
    document.body.classList.toggle('telechat-app-paused',document.hidden);
  }
  document.addEventListener('visibilitychange',syncVisibilityV15,{passive:true});
  syncVisibilityV15();
})();
