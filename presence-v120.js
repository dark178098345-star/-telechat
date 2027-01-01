/* Shared presence for chat headers, avatars and profiles. No per-contact polling. */
(() => {
  'use strict';
  const model=window.telechatPresenceModelV120;if(!model||typeof sb==='undefined')return;
  const $=id=>document.getElementById(id),normalize=model.normalize;
  const MUSIC_PREFIX=model.PREFIX+'music:';
  const musicKey=key=>MUSIC_PREFIX+key.slice(model.PREFIX.length);
  const sessionKey=key=>model.PREFIX+key.slice(MUSIC_PREFIX.length);
  // Codes 3/4 are ignored by older presence reducers, so music cannot create ghost online sessions.
  const musicStamp=(at,state)=>model.encode(at,state)+(state==='offline'?0:2);
  function decodeMusic(row){const ts=Number(row.ts),code=ts%10,at=Math.floor(ts/10);if(!Number.isSafeInteger(ts)||at<=0||![0,3,4].includes(code))return null;return {key:row.chat_key,at,state:code===3?'online':code===4?'background':'offline',listening:code!==0};}
  const phone=()=>Boolean(navigator.userAgentData?.mobile||/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&/Macintosh/.test(navigator.userAgent)));
  const account=()=>{try{return normalize(me?.nick);}catch(_){return '';}};
  const chat=()=>{try{return currentRoom?'':normalize(currentChat);}catch(_){return '';}};
  const profile=()=>{try{return normalize(viewedProfileNickV5);}catch(_){return '';}};
  const blocked=nick=>!!window.telechatIsBlockedV74?.(nick);
  const rows=new Map(),seen=new Map(),checked=new Map(),live=new Map(),departed=new Map(),attempted=new Map(),pending=new Set();
  let session=null,channel=null,connected=false,generation=0,fetchJob=null,paintTimer=0,refreshTimer=0,clockOffset=0,clockReady=false,shutdown=false,nativeHidden=false;
  try{nativeHidden=window.TelechatAndroid?.isInBackground?.()===true;}catch(_){}
  let pendingTrack=null,tracking=false,retryTimer=0,retryDelay=1000,lastLegacyWrite=0,reconnectTimer=0,reconnectDelay=1000,connectionFailed=false,closingChannel=null;
  const now=()=>window.telechatTransportV172?.now()??Date.now()+clockOffset;
  let musicPlaying=false,musicOwner='';
  function listeningHere(){
    if(musicOwner!==account())return false;
    const playback=window.telechatMusicV96?.getState?.();
    return playback?!!playback.track&&playback.paused===false:musicPlaying;
  }
  function stateKind(){return shutdown||navigator.onLine===false?'offline':document.hidden||nativeHidden?'background':'online';}
  function cachedUser(nick){try{return Number(userCache[nick]?.last_seen)||0;}catch(_){return 0;}}
  function value(nick,lastSeen=0){nick=normalize(nick);if(blocked(nick))return {state:'offline',device:'',lastSeen:0};
    const peerLive=connected?[...live.values()].filter(x=>x.nick===nick):[];
    const reachable=navigator.onLine!==false;
    const stored=rows.get(nick)||[],presenceRows=stored.filter(row=>!row.chat_key.startsWith(MUSIC_PREFIX));
    const result=model.reduce({rows:presenceRows,live:peerLive,departed,lastSeen:Math.max(seen.get(nick)||0,lastSeen,cachedUser(nick)),now:now(),reachable,available:reachable&&(peerLive.length>0||now()-(checked.get(nick)||0)<65000)});
    // Short-lived playback leases share the existing batched read. No track identity is stored.
    const playback=new Map();
    for(const row of stored){if(!row.chat_key.startsWith(MUSIC_PREFIX))continue;const item=decodeMusic(row);if(item)playback.set(sessionKey(item.key),item);}
    for(const item of peerLive){const old=playback.get(item.key);if(typeof item.listening==='boolean'&&(!old||item.at>=old.at))playback.set(item.key,item);}
    result.listening=reachable&&([...playback].some(([key,item])=>{
      if(key===session?.key||!item.listening||item.state==='offline'||item.at>now()+15000)return false;
      if(now()-item.at>=model.lease(item))return false;
      if((departed.get(key)?.at||0)>=item.at)return false;
      const newer=presenceRows.find(row=>row.chat_key===key),decoded=newer&&model.decode(newer);
      return !decoded||decoded.state!=='offline'||decoded.at<item.at;
    })||(nick===account()&&stateKind()!=='offline'&&listeningHere()));
    if(result.state==='unknown')result.reason=!reachable?'offline':pending.has(nick)||!attempted.has(nick)?'loading':'unavailable';
    return result;
  }
  function syncOwn(row){const items=(rows.get(row.nick)||[]).filter(x=>x.chat_key!==row.chat_key);items.push(row);rows.set(row.nick,items);checked.set(row.nick,now());schedulePaint();}
  async function request(method,path,body,keepalive=false){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000),start=Date.now();
    try{const response=await fetch(SUPABASE_URL+'/rest/v1/'+path,{method,headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY,'Content-Type':'application/json',Prefer:method==='POST'?'resolution=ignore-duplicates,return=minimal':'return=minimal'},body:body?JSON.stringify(body):undefined,keepalive,signal:controller.signal,cache:'no-store'});
      if(!response.ok)throw new Error('presence '+response.status);
      const date=Date.parse(response.headers.get('date')||'');if(!clockReady&&Number.isFinite(date)&&Date.now()-start<4000)clockOffset=date-(start+Date.now())/2;
      return response;
    }finally{clearTimeout(timer);}
  }
  function endpoint(s,stamp){return 'typing?chat_key=eq.'+encodeURIComponent(s.key)+'&nick=eq.'+encodeURIComponent(s.nick)+(stamp===undefined?'':'&ts=lt.'+stamp);}
  async function persistMusic(s,snapshot,terminal){
    if(!snapshot.listening&&!s.musicUsed&&!s.musicReady&&!s.musicInitialising)return;
    const marker={key:musicKey(s.key),nick:s.nick};
    if(!s.musicReady){
      if(!s.musicInitialising)s.musicInitialising=request('POST','typing?on_conflict=chat_key,nick',{chat_key:marker.key,nick:s.nick,ts:model.encode(s.createdAt,'offline')},terminal).then(()=>{s.musicReady=true;}).finally(()=>{s.musicInitialising=null;});
      await s.musicInitialising;
    }
    // Keep publishing "off" after a pause: a delayed play request cannot resurrect the lease.
    const stamp=musicStamp(snapshot.at,snapshot.listening?snapshot.state:'offline');
    await request('PATCH',endpoint(marker,stamp),{ts:stamp},terminal);
  }
  async function persist(s,snapshot,terminal=false){
    if(navigator.onLine===false)return;
    try{
      const modern=await window.telechatTransportV172?.heartbeat(s,snapshot,terminal);
      if(modern){if(session===s){s.ready=true;s.persistedAt=now();retryDelay=1000;}return;}
      // Initialise offline. Even an interrupted first request cannot create a ghost online session.
      if(!s.ready){if(!s.initialising)s.initialising=request('POST','typing?on_conflict=chat_key,nick',{chat_key:s.key,nick:s.nick,ts:model.encode(s.createdAt,'offline')},terminal).then(()=>{s.ready=true;}).finally(()=>{s.initialising=null;});await s.initialising;}
      const stamp=model.encode(snapshot.at,snapshot.state);
      // Conditional PATCH makes delayed/reordered requests unable to undo a newer state.
      await request('PATCH',endpoint(s,stamp),{ts:stamp},terminal);
      await persistMusic(s,snapshot,terminal);
      if(session!==s)return;s.persistedAt=now();retryDelay=1000;
      if(snapshot.leftActive||(snapshot.state==='online'&&now()-lastLegacyWrite>25000)){lastLegacyWrite=now();sb.from('users').update({last_seen:snapshot.at}).eq('nick',s.nick).lt('last_seen',snapshot.at).then(result=>{if(result.error)lastLegacyWrite=0;}).catch(()=>{lastLegacyWrite=0;});}
    }catch(_){if(session!==s||shutdown||navigator.onLine===false)return;clearTimeout(retryTimer);retryTimer=setTimeout(()=>publish(true),retryDelay);retryDelay=Math.min(15000,retryDelay*2);}
  }
  function pulse(){
    const s=session;
    if(!s||!connected||shutdown||s.state!=='online'||stateKind()!=='online')return;
    // Do not advance sentAt: durable heartbeats and retries have their own cadence.
    s.at=Math.max(Math.floor(now()),s.at+1);
    pendingTrack={key:s.key,nick:s.nick,device:s.device,state:s.state,at:s.at,listening:s.listening};
    trackLatest();
  }
  async function trackLatest(){if(tracking||!connected||!channel)return;tracking=true;const ownChannel=channel;
    try{while(pendingTrack&&connected&&!shutdown&&ownChannel===channel){
      const item=pendingTrack;pendingTrack=null;
      const result=await ownChannel.track({...item,fast:true});
      if(result!=='ok'&&ownChannel===channel){pendingTrack=pendingTrack||item;break;}
    }}catch(_){/* The next heartbeat or reconnect retries the latest state. */}finally{
      tracking=false;
      if(channel!==ownChannel&&pendingTrack)trackLatest();
    }
  }
  function publish(force=false){ensureAccount();const s=session;if(!s)return Promise.resolve();const kind=stateKind(),listening=kind!=='offline'&&listeningHere(),changed=s.state!==kind||s.listening!==listening;if(!force&&!changed&&now()-s.sentAt<(kind==='background'?45000:25000))return Promise.resolve();
    if(force&&!changed&&now()-s.sentAt<250)return Promise.resolve();
    const leftActive=s.state==='online'&&kind!=='online';
    s.at=Math.max(Math.floor(now()),s.at+1);s.state=kind;s.listening=listening;s.musicUsed=s.musicUsed||listening;s.sentAt=now();const snapshot={key:s.key,nick:s.nick,device:s.device,state:kind,at:s.at,listening};
    syncOwn({chat_key:s.key,nick:s.nick,ts:model.encode(s.at,kind)});
    if(!shutdown){pendingTrack=snapshot;trackLatest();}
    if(s.musicUsed)syncOwn({chat_key:musicKey(s.key),nick:s.nick,ts:musicStamp(s.at,listening?kind:'offline')});
    return persist(s,{...snapshot,leftActive},document.hidden||shutdown);
  }
  let expiryTimer=0;
  function armExpiry(){
    clearTimeout(expiryTimer);
    if(!connected||document.hidden)return;
    const at=now();
    let due=Infinity;
    for(const item of live.values()){
      if(!item.fast||item.state!=='online'||item.key===session?.key)continue;
      const expires=item.at+model.lease(item);
      if(expires>at)due=Math.min(due,expires);
    }
    if(Number.isFinite(due))expiryTimer=setTimeout(()=>{schedulePaint();armExpiry();},Math.ceil(due-at));
  }
  function syncLive(ownChannel){if(channel!==ownChannel||!connected)return;const next=new Map();
    const stamp=now();
    for(const entries of Object.values(ownChannel.presenceState()))for(const item of entries||[]){
      const at=Number(item.at);
      if(typeof item.key!=='string'||!item.key.startsWith(model.PREFIX)||!normalize(item.nick)||!['online','background','offline'].includes(item.state)||!Number.isSafeInteger(at)||at<=0||at>stamp+15000)continue;
      const old=next.get(item.key);
      if(!old||at>old.at)next.set(item.key,{key:item.key,nick:normalize(item.nick),device:item.device==='phone'?'phone':'pc',state:item.state,at,fast:item.fast===true,listening:typeof item.listening==='boolean'?item.listening:undefined});
    }
    let changed=false;
    for(const [key,old] of live){
      const item=next.get(key);
      // The time we noticed a dropped socket is not proof of activity.
      if(!item){
        // An open background client stays tracked. Once its session is removed,
        // a cached background row must not keep the moon visible for two minutes.
        const state=old.fast&&old.state==='background'?'offline':old.state;
        departed.set(key,{at:Math.max(stamp,old.at),confirmed:old.at,state});
        changed=true;
      }
      else if(item.at<old.at)next.set(key,old);
      else if(old.state==='online'&&item.state!=='online')seen.set(old.nick,Math.max(seen.get(old.nick)||0,item.at));
    }
    for(const [key,item] of next){
      if(item.at<=(departed.get(key)?.confirmed||0))continue;
      const old=live.get(key);
      if(!old||old.state!==item.state||old.listening!==item.listening||old.device!==item.device||
        (item.at!==old.at&&stamp-old.at>=model.lease(old)))changed=true;
      live.set(key,item);departed.delete(key);
      if(item.state==='online')seen.set(item.nick,Math.max(seen.get(item.nick)||0,item.at));
    }
    for(const key of live.keys())if(!next.has(key))live.delete(key);
    armExpiry();
    if(changed)schedulePaint();
  }
  function connect(){if(!session||channel||shutdown||closingChannel)return;const version=generation;connectionFailed=false;
    const ownChannel=sb.channel('telechat-presence-v120',{config:{presence:{key:session.key}}});channel=ownChannel;
    ownChannel.on('presence',{event:'sync'},()=>syncLive(ownChannel)).subscribe(status=>{
      if(channel!==ownChannel||version!==generation)return;
      connected=status==='SUBSCRIBED';
      window.dispatchEvent(new Event('exstra-connection-change-v176'));
      if(connected){connectionFailed=false;reconnectDelay=1000;clearTimeout(reconnectTimer);syncLive(ownChannel);if(session?.state){pendingTrack={key:session.key,nick:session.nick,device:session.device,state:session.state,at:session.at,listening:!!session.listening};trackLatest();}publish(true);refresh(true);}
      else if(['CLOSED','CHANNEL_ERROR','TIMED_OUT'].includes(status)){connectionFailed=true;schedulePaint();clearTimeout(reconnectTimer);reconnectTimer=setTimeout(()=>{if(channel!==ownChannel||shutdown||navigator.onLine===false)return;disconnect();connect();},reconnectDelay);reconnectDelay=Math.min(30000,reconnectDelay*2);}
    });
  }
  function disconnect(){clearTimeout(reconnectTimer);const previous=channel;channel=null;connected=false;pendingTrack=null;live.clear();if(previous){const closing=Promise.resolve(sb.removeChannel(previous)).catch(()=>{});closingChannel=closing;closing.finally(()=>{if(closingChannel!==closing)return;closingChannel=null;if(session&&!shutdown&&!channel&&navigator.onLine!==false)connect();});}}
  function ensureAccount(){if(!clockReady)return;const nick=account();if(session?.nick===nick||!session&&!nick)return;if(session){const old=session;old.at=Math.max(Math.floor(now()),old.at+1);persist(old,{state:'offline',at:old.at},true);}
    ++generation;disconnect();session=null;lastLegacyWrite=0;clearTimeout(retryTimer);rows.clear();seen.clear();checked.clear();departed.clear();attempted.clear();pending.clear();
    if(!nick)return;shutdown=false;const device=phone()?'phone':'pc';session={nick,key:model.PREFIX+crypto.randomUUID()+':'+device,device,createdAt:Math.floor(now())-1,at:0,state:'',sentAt:0,ready:false};connect();
    // Only our old, expired presence rows. Never delete typing, privacy settings or another live device.
    sb.from('typing').delete().eq('nick',nick).like('chat_key',model.PREFIX+'%').lt('ts',model.encode(now()-86400000,'offline')).then(()=>{}).catch(()=>{});
  }
  const contactRows=()=>document.querySelectorAll('#contacts-list .contact[data-contact-nick],#contacts-list .contact[data-chat-kind="private"][data-nick]');
  const contactNick=row=>normalize(row.dataset.contactNick||row.dataset.nick);
  function watched(){const result=new Set([chat(),profile()]);contactRows().forEach(row=>result.add(contactNick(row)));result.delete('');return [...result];}
  async function refresh(force=false,extra=''){
    ensureAccount();if(!session||document.hidden||navigator.onLine===false)return;if(fetchJob)return fetchJob.then(()=>refresh(false,extra));
    const focus=normalize(extra),stamp=now();
    const nicks=[...new Set([...watched(),focus])].filter(n=>{
      if(!n||force)return !!n;
      // Refresh the open conversation sooner on entry or during a socket outage.
      const delay=n===focus?4000:!connected&&(n===chat()||n===profile())?8000:20000;
      return stamp-(checked.get(n)||0)>delay&&stamp-(attempted.get(n)||0)>Math.min(delay,10000);
    });
    if(!nicks.length){schedulePaint();return;}
    const version=generation;
    fetchJob=(async()=>{for(let i=0;i<nicks.length;i+=80){const group=nicks.slice(i,i+80);
      const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
      for(const nick of group){attempted.set(nick,now());pending.add(nick);}
      try{const snapshot=await window.telechatTransportV172?.snapshot(group);const results=snapshot?['modern','legacy','users'].map(name=>({status:'fulfilled',value:{data:snapshot[name],error:null}})):await Promise.allSettled([
        sb.from('typing').select('chat_key,nick,ts').in('nick',group).like('chat_key',model.PREFIX+'%').gte('ts',model.encode(now()-86400000,'offline')).abortSignal(controller.signal),
        sb.from('typing').select('chat_key,nick,ts').in('nick',group).in('chat_key',model.LEGACY).gte('ts',now()-120000).abortSignal(controller.signal),
        sb.from('users').select('nick,last_seen').in('nick',group).abortSignal(controller.signal)
      ]);if(version!==generation)return;
        const [modern,legacy,users]=results.map(result=>result.status==='fulfilled'?result.value:{error:result.reason});
        const modernOK=!!modern&&!modern.error,legacyOK=!!legacy&&!legacy.error;
        const all=[...(modernOK?modern.data||[]:[]),...(legacyOK?legacy.data||[]:[])];for(const nick of group){const previous=rows.get(nick)||[];
          // A failed source keeps its last snapshot; successful sources still update.
          const incoming=previous.filter(item=>item.chat_key.startsWith(model.PREFIX)?!modernOK:!legacyOK).map(item=>({...item}));
          incoming.push(...all.filter(x=>normalize(x.nick)===nick));
          // A slow SELECT must not undo a newer local write or realtime observation.
          for(const item of previous){const next=incoming.find(x=>x.chat_key===item.chat_key);if(item.chat_key.startsWith(model.PREFIX)&&Number(item.ts)>=model.encode(now()-86400000,'offline')&&Number(item.ts)>Number(next?.ts||0)){if(next)next.ts=item.ts;else incoming.push(item);}}
          rows.set(nick,incoming);if(modernOK&&legacyOK)checked.set(nick,now());}
        if(users&&!users.error)for(const u of users.data||[])seen.set(normalize(u.nick),Math.max(seen.get(normalize(u.nick))||0,Number(u.last_seen)||0));
      }catch(_){/* Retain confirmed state; leases still expire locally. */}finally{clearTimeout(timeout);if(version===generation)for(const nick of group)pending.delete(nick);}
    }})().finally(()=>{fetchJob=null;schedulePaint();});return fetchJob;
  }
  function schedulePaint(){if(paintTimer||document.hidden)return;paintTimer=setTimeout(()=>{paintTimer=0;paint();},40);}
  function avatar(node,v){if(!node)return;node.classList.toggle('av-online',v.state==='online');node.classList.toggle('av-background-v101',v.state==='background');}
  function badge(node,v){let moon=node?.querySelector('.presence-moon-v101');if(v.state!=='background'){moon?.remove();return;}if(node&&!moon){moon=document.createElement('span');moon.className='presence-moon-v101';moon.textContent='☾';moon.title='Приложение в фоне';moon.setAttribute('aria-label',moon.title);node.append(moon);}}
  const labelTimers=new WeakMap();
  function status(node,v,isProfile=false,nick=''){
    if(!node)return;
    clearTimeout(labelTimers.get(node));
    // Only the two visible time labels need a second tick. No list repaint or network request.
    if(v.lastSeen&&['unknown','offline'].includes(v.state)&&now()-v.lastSeen<60000){
      const tick=()=>{
        if(document.hidden||!node.isConnected||!node.getClientRects().length||node.classList.contains('typing')||
          (isProfile?profile():chat())!==nick||blocked(nick)||node.childNodes.length!==1||node.firstChild.nodeType!==3)return;
        const at=now(),label=model.label(v,at);
        if(node.firstChild.data!==label)node.firstChild.data=label;
        if(at-v.lastSeen<60000)labelTimers.set(node,setTimeout(tick,1000));
      };
      labelTimers.set(node,setTimeout(tick,1000));
    }
    const stamp=v.lastSeen&&['unknown','offline'].includes(v.state)?'Последняя подтверждённая активность: '+model.exact(v.lastSeen):'';
    const reason=v.state==='unknown'?(v.reason==='offline'?'Нет соединения с интернетом.':v.reason==='loading'?'Обновляем текущий статус.':'Текущий статус пока не получен.'):'';
    const hint=[stamp,reason].filter(Boolean).join('\n');
    if(node.title!==hint)node.title=hint;
    const activity=isProfile&&!blocked(nick)&&['online','background'].includes(v.state)?window.telechatGameStatusV151?.get(nick):null;
    const text=blocked(nick)?'был давно':activity?window.telechatGameStatusV151.label(activity):isProfile&&v.listening?'Слушает музыку':(isProfile&&v.state==='online'?'● сейчас в сети':model.label(v,now()));const signature=[nick,v.state,v.device,text,activity?.kind||''].join('|');
    const musicBadge=isProfile&&v.listening&&!blocked(nick)&&!activity;
    if(node.dataset.presenceV120===signature&&!!node.querySelector('.game-icon-v151')===!!activity&&!!node.querySelector('.listening-icon-v145')===!!musicBadge&&node.textContent===text+(v.state==='background'?'☾':'')&&node.classList.contains('background-v101')===(v.state==='background')&&node.classList.contains('online')===(v.state==='online')&&(!v.device||isProfile||v.state!=='online'||node.querySelector('.device-presence-v72')))return;
    node.dataset.presenceV120=signature;node.textContent=text;node.classList.toggle('online',v.state==='online');node.classList.toggle('offline',v.state!=='online');node.classList.toggle('background-v101',v.state==='background');
    if(isProfile)node.style.color=v.state==='online'?'var(--green)':v.state==='background'?'#e6c981':'var(--text3)';
    node.classList.toggle('listening-v145',!!musicBadge);
    node.classList.toggle('gaming-v151',!!activity);
    if(activity)node.prepend(window.telechatGameStatusV151.icon(activity.kind));
    if(musicBadge){const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');icon.setAttribute('class','listening-icon-v145');icon.innerHTML='<path d="M4 14v-3a8 8 0 0 1 16 0v3M4 12H3v7h4v-7H4Zm16 0h1v7h-4v-7h3Z"/>';node.prepend(icon);}
    badge(node,v);
    if(v.state==='online'&&v.device&&!isProfile){const icon=document.createElement('span');icon.className='device-presence-v72 '+v.device;icon.title=v.device==='phone'?'С телефона':'С компьютера';icon.setAttribute('aria-label',icon.title);icon.innerHTML=v.device==='phone'?'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="2.4"></rect><path d="M10 18.2h4"></path></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3.5" width="18" height="12.5" rx="2.2"></rect><path d="M8 20h8M12 16v4"></path></svg>';node.append(icon);}
  }
  function paintHeader(nick=chat(),lastSeen=0){
    if(!nick||chat()!==normalize(nick))return;
    const node=$('chat-status-text'),hidden=blocked(nick),v=value(nick,lastSeen);
    avatar($('chat-av'),v);
    node?.classList.toggle('v74-blocked-status',hidden);
    if(node?.classList.contains('typing')){
      const key=node.dataset.activityKey;
      if(!hidden&&navigator.onLine!==false&&(!key||key===window.conversationKey?.()))return;
      node.classList.remove('typing','activity-v65','activity-typing-v65','activity-voice-v65');
      delete node.dataset.activityKey;
    }
    status(node,v,false,nick);
  }
  function paintProfile(nick=profile(),lastSeen=0){if(!nick||profile()!==normalize(nick))return;if(!blocked(nick))window.telechatGameStatusV151?.refresh(nick);const v=value(nick,lastSeen);status($('view-profile-seen'),v,true,nick);avatar($('view-profile-avatar'),v);}
  function paintContacts(){contactRows().forEach(row=>{const nick=contactNick(row),v=value(nick);avatar(row.querySelector('.av'),v);badge(row.querySelector('.contact-name'),v);});}
  function paint(){paintHeader();paintProfile();paintContacts();
    const quick=$('profile-quick-v91');if(quick&&!quick.hidden){const own=value(account()),activity=navigator.onLine!==false&&['online','background'].includes(own.state)?window.telechatGameStatusV151?.get(account()):null,label=navigator.onLine===false?'Нет соединения':activity?window.telechatGameStatusV151.label(activity):own.state==='online'?'В сети':own.state==='background'?'В фоне':'Подключение…',node=quick.querySelector('.pq-online');if(node&&node.dataset.presenceLabel!==label){node.dataset.presenceLabel=label;node.textContent=label;node.classList.toggle('gaming-v151',!!activity);const dot=document.createElement('i');dot.setAttribute('aria-hidden','true');dot.style.background=own.state==='online'?'var(--green)':own.state==='background'?'#e6c981':'var(--text3)';node.prepend(activity?window.telechatGameStatusV151.icon(activity.kind):dot);quick.querySelector('.pq-dot')?.style.setProperty('background',dot.style.background);}}
  }
  function wake(){shutdown=false;ensureAccount();if(connectionFailed)disconnect();if(session&&!channel)connect();publish(true);refresh(true);armExpiry();}
  let leaving;
  function leave(){
    if(!session)return Promise.resolve();
    if(shutdown&&leaving)return leaving;
    shutdown=true;
    clearTimeout(retryTimer);clearTimeout(reconnectTimer);clearTimeout(expiryTimer);
    const exiting=channel;
    pendingTrack=null;
    // Send the leave frame synchronously, outside the serialized track queue.
    // pagehide may be the last turn of the event loop. Persist in parallel.
    let ack;
    try{if(connected)ack=exiting?.untrack();}catch(_){/* Socket already gone. */}
    const sent=new Promise(resolve=>{
      const timer=setTimeout(resolve,350);
      const done=()=>{clearTimeout(timer);resolve();};
      Promise.resolve(ack).then(done,done);
    }).then(()=>{if(shutdown&&channel===exiting)disconnect();});
    leaving=Promise.all([publish(true),sent]);
    return leaving;
  }
  const oldStatus=window.updateStatusBar;
  window.updateStatusBar=function(){if(!chat()){avatar($('chat-av'),{state:'offline'});return oldStatus?.apply(this,arguments);}paintHeader();return refresh(false,chat()).then(()=>paintHeader());};
  window.updateOnline=()=>publish();
  const oldContacts=window.renderContacts;if(typeof oldContacts==='function')window.renderContacts=async function(...args){const result=await oldContacts.apply(this,args);paint();refresh();return result;};
  const oldProfile=window.openUserProfile;
  if(typeof oldProfile==='function')window.openUserProfile=async function(nick,...args){
    const pending=oldProfile.call(this,nick,...args);
    const presence=refresh(false,nick).then(()=>paintProfile(nick));
    const [result]=await Promise.all([pending,presence]);return result;
  };
  const oldLogin=window.doLogin;if(typeof oldLogin==='function')window.doLogin=async function(...args){const result=await oldLogin.apply(this,args);wake();return result;};
  window.addEventListener('telechat-music-state-v97',event=>{
    musicPlaying=event.detail?.playing===true;musicOwner=account();publish();schedulePaint();
  });
  window.addEventListener('telechat-game-status-v151',schedulePaint);
  document.addEventListener('visibilitychange',()=>{publish(true);if(!document.hidden)wake();});
  window.addEventListener('pagehide',leave,{passive:true});
  window.addEventListener('pageshow',()=>{nativeHidden=false;wake();},{passive:true});
  window.addEventListener('online',wake,{passive:true});window.addEventListener('offline',()=>{publish(true);schedulePaint();},{passive:true});
  // Installed Electron builds can hide to tray without a visibilitychange event.
  let inTray=false;
  window.addEventListener('click',event=>{
    if(!window.telechatDesktop?.isDesktop||!event.target.closest?.('#telechat-desktop-close-dialog'))return;
    if(event.target.closest('.telechat-close-quit'))leave();
    else if(event.target.closest('.telechat-close-background')){
      inTray=nativeHidden=true;
      publish(true);
    }
  },true);
  window.addEventListener('focus',()=>{
    if(inTray)inTray=nativeHidden=false;
    if(!document.hidden&&!shutdown){publish();refresh();}
  },{passive:true});
  window.addEventListener('telechat-native-visibility',event=>{nativeHidden=event.detail?.background===true;publish(true);if(!nativeHidden)wake();});
  document.addEventListener('freeze',()=>{nativeHidden=true;publish(true);});document.addEventListener('resume',()=>{nativeHidden=false;wake();});
  document.addEventListener('click',event=>{if(event.target.closest?.('[data-nav="profile"]'))schedulePaint();},{passive:true});
  setInterval(pulse,model.PULSE_MS);
  setInterval(()=>{ensureAccount();if(!session||shutdown)return;publish();if(!document.hidden){refresh();paint();}for(const [key,item] of departed)if(now()-item.at>86400000)departed.delete(key);},10000);
  // Guard against an older cached profile renderer painting last_seen over an exact state.
  const observer=new MutationObserver(()=>{schedulePaint();clearTimeout(refreshTimer);refreshTimer=setTimeout(()=>refresh(),100);});
  for(const id of ['contacts-list','chat-status-text','view-profile-seen'])if($(id))observer.observe($(id),{childList:true,subtree:id==='contacts-list',characterData:id!=='contacts-list'});
  function reconnect(){if(navigator.onLine===false)return;shutdown=false;ensureAccount();disconnect();if(session&&!closingChannel)connect();publish(true);refresh(true);}
  window.telechatPresenceV120=Object.freeze({publish,refresh,wake,leave,reconnect,diagnostics:()=>({connected:!!connected&&session?.nick===account(),hasSession:!!session&&session.nick===account(),reconnecting:!!reconnectTimer||!!closingChannel}),state:nick=>value(nick),paintHeader,paintProfile,paintContacts});
  window.telechatBackgroundPresenceV101={refresh,markBackground:()=>{nativeHidden=true;return publish(true);},markActive:()=>{nativeHidden=false;wake();},state:async nick=>{await refresh(false,nick);const v=value(nick);return v.state==='offline'?'':v.state;}};
  window.telechatDevicePresenceV72={publish,refresh,device:()=>phone()?'phone':'pc'};
  request('GET','typing?select=ts&limit=0').catch(()=>{}).finally(()=>{clockReady=true;wake();});
})();
