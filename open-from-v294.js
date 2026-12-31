/* One visual transaction; the owning component retains its state and event handlers. */
(()=>{
  'use strict';
  const ease='cubic-bezier(.22,1,.36,1)', root=document.documentElement;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const full=()=>!reduced.matches && !['off','lite'].includes(document.body.dataset.uiMotionV184);
  const rect=el=>{
    if(!el?.isConnected)return;
    const r=el.getBoundingClientRect();
    if(!r.width||!r.height||r.bottom<=0||r.right<=0||r.left>=innerWidth||r.top>=innerHeight)return;
    const list=el.closest('#contacts-list,#messages,.stories-list-v115');
    if(list){
      const b=list.getBoundingClientRect();
      if(r.bottom<=b.top||r.top>=b.bottom||r.right<=b.left||r.left>=b.right)return;
    }
    return r;
  };
  const delta=(a,b)=>`translate(${a.x-b.x}px,${a.y-b.y}px) scale(${a.width/b.width},${a.height/b.height})`;
  const resolve=x=>typeof x==='function'?x():x;
  let active;
  function finish(run){
    if(run.done)return;
    run.done=true;
    run.jobs.forEach(job=>job.cancel());
    run.cleanup.reverse().forEach(fn=>fn());
    if(active===run)active=null;
  }
  function stop(){
    if(!active)return;
    const old=active;
    old.vt?.skipTransition();
    finish(old);
    old.apply();
  }
  function style(run,node,prop,value){
    const prev=node.style[prop];
    node.style[prop]=value;
    run.cleanup.push(()=>node.style[prop]=prev);
  }
  function play(run,el,frames,duration,delay=0){
    if(!el?.animate)return;
    style(run,el,'willChange',Object.keys(frames[0]).map(k=>k==='clipPath'?'clip-path':k).join(','));
    const job=el.animate(frames,{duration,delay,easing:ease,fill:'both',direction:run.back?'reverse':'normal'});
    run.jobs.push(job);
    return job;
  }
  function cascade(run){
    const {target,options}=run;
    if(!options.blocks || !full())return;
    const blocks=[...target.querySelectorAll(options.blocks)].filter(n=>n.getClientRects().length).slice(0,9);
    blocks.forEach((el,i)=>play(run,el,[{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],175,65+i*34));
  }
  function flip(run){
    const {target,options,back}=run;
    const a=back?rect(resolve(run.source)):run.start,b=rect(target);
    if(!b)return;
    const motion=full();
    if(!motion || !a || options.menu){
      let transform='scale(.94)';
      if(a && options.menu){
        style(run,target,'transformOrigin',(a.x+a.width/2-b.x)+'px '+(a.y+a.height/2-b.y)+'px');
        transform='scale(.85)';
      }
      play(run,target,[motion?{opacity:0,transform}:{opacity:0},motion?{opacity:1,transform:'none'}:{opacity:1}],motion?190:120);
      return;
    }
    const surface=document.createElement('div'),css=getComputedStyle(target);
    surface.className='flight-shell';
    const radius=css.borderRadius||'20px';
    Object.assign(surface.style,{left:b.x+'px',top:b.y+'px',width:b.width+'px',height:b.height+'px',
      background:css.backgroundColor==='rgba(0, 0, 0, 0)'?'var(--bg3,#191919)':css.backgroundColor});
    (target.closest('dialog[open]')||document.body).append(surface);
    run.cleanup.push(()=>surface.remove());
    play(run,surface,[{transform:delta(a,b),clipPath:'inset(0 round 42px)',opacity:.9},
      {transform:'none',clipPath:'inset(0 round '+radius+')',opacity:0}],410);
    const x=a.x+a.width/2-b.x-b.width/2,y=a.y+a.height/2-b.y-b.height/2;
    play(run,target,[{opacity:0,transform:'translate('+x+'px,'+y+'px)',clipPath:'inset(48% round 32px)'},
      {opacity:1,transform:'none',clipPath:'inset(0 round '+radius+')'}],370,back?0:36);
    cascade(run);
  }
  function mark(run,name,node){
    if(!rect(node))return;
    style(run,node,'viewTransitionName','flight-'+name);
  }
  function shared(run,atSource){
    const {options,source,target}=run;
    const nodes={box:atSource?resolve(source):target};
    for(const [key,pair] of Object.entries(options.parts||{}))nodes[key]=resolve(pair[atSource?0:1]);
    return nodes;
  }
  function native(run,update){
    const first=shared(run,!run.back),sizes={};
    root.dataset.flight='';
    run.cleanup.push(()=>delete root.dataset.flight);
    const count=run.cleanup.length;
    for(const [name,node] of Object.entries(first)){
      sizes[name]=rect(node);
      if(sizes[name] && !(name==='box'&&node===first.face))mark(run,name,node);
    }
    const change=()=>{
      if(run.done)return;
      while(run.cleanup.length>count)run.cleanup.pop()();
      update();
      if(run.done)return;
      const last=shared(run,run.back);
      for(const [name,node] of Object.entries(last)){
        const a=sizes[name],b=rect(node);
        if(!a||!b)continue;
        const faceOnly=name==='box'&&node===last.face;
        if(!faceOnly)mark(run,name,node);
        const prop='--flight-'+name;
        const base=faceOnly?a:b;
        for(const [suffix,r] of [['-a',a],['-b',b]]){
          root.style.setProperty(prop+suffix,`translate(${r.x}px,${r.y}px) scale(${r.width/base.width},${r.height/base.height})`);
        }
        run.cleanup.push(()=>{root.style.removeProperty(prop+'-a');root.style.removeProperty(prop+'-b');});
      }
      if(!run.back)cascade(run);
    };
    try{run.vt=document.startViewTransition(change);}
    catch{update();return Promise.resolve();}
    return run.vt.ready.then(()=>{
      if(run.done)return;
      const animations=document.getAnimations().filter(a=>a.animationName?.startsWith('flight-'));
      run.jobs.push(...animations);
      if(run.reverse)reverse(run);
    },()=>{}).then(()=>run.vt.finished).catch(()=>{});
  }
  function reverse(run){
    for(const job of run.jobs)if(job.playState!=='idle')job.reverse();
  }
  function transaction(source,target,options,back,update){
    stop();
    const run=active={source,target,options,back,jobs:[],cleanup:[],start:options.start||rect(resolve(source))};
    let changed=false;
    const apply=()=>{
      if(changed)return;
      changed=true;
      update();
      run.target=target=resolve(options.target)||run.target;
      if(!back&&target&&!run.done){
        target.dataset.flightTarget='';
        run.cleanup.push(()=>delete target.dataset.flightTarget);
      }
    };
    run.apply=apply;
    const useNative=document.startViewTransition && !options.menu && !options.start && full() &&
      (back?rect(target)&&(rect(resolve(source))||options.restore):run.start);
    let ready;
    try{
      if(useNative)ready=native(run,apply);
      else{
        if(!back)apply();
        flip(run);
      }
    }catch(e){finish(run);throw e;}
    run.finished=Promise.resolve(ready).then(()=>Promise.allSettled(run.jobs.map(a=>a.finished))).finally(()=>{
      if(!run.done && back)apply();
      finish(run);
    });
    return run;
  }
  function openFrom(source,opener,options={}){
    let target;
    const run=transaction(source,null,options,false,()=>{
      target=opener();
      if(!options.target && target instanceof Element)options.target=target;
    });
    return {
      finished:run.finished,
      close(close){
        if(run.closing)return run.closing;
        if(active===run){
          run.reverse=true;
          if(!run.vt||run.jobs.some(a=>a.animationName))reverse(run);
          return run.closing=run.finished.then(close);
        }
        return run.closing=transaction(source,run.target,options,true,close).finished;
      }
    };
  }
  const byId=id=>document.getElementById(id);
  const views={
    story:['story-viewer-v115','.story-card-v115','#story-viewer-close-v115'],
    photo:['media-viewer','#media-viewer-image',null],
    album:['album-viewer-v183',null,'[data-close]'],
    video:['flight-video',null,'button'],
    gift:['gift-card-v207',null,'[data-gift-card-close],[data-gift-card-action]']
  };
  let current,chat,press;
  function dismiss(s=current,button){
    if(!s||s.closing)return;
    s.closing=true;
    s.handle.close(()=>{
      if(current!==s)return;
      current=null;
      s.observer?.disconnect();
      if(s.kind==='photo')window.closeMediaViewer();
      else (button||s.host?.querySelector(s.close))?.click();
    });
  }
  function surface(kind,source,show){
    const [id,selector,close]=views[kind];
    if(!rect(source)||byId(id)?.open)return show();
    const s={kind,source,close};
    current?.observer?.disconnect();
    current=s;
    s.handle=openFrom(source,()=>{
      show();
      const host=s.host=byId(id);
      if(!host||!rect(host)){if(current===s)current=null;return;}
      s.observer=new MutationObserver(()=>{
        if(host.open||host.matches('.open-v115,.show'))return;
        if(current===s)current=null;
        s.observer.disconnect();
      });
      s.observer.observe(host,{attributes:true,attributeFilter:['class','open']});
      return selector?host.querySelector(selector):host;
    });
  }
  // Play the existing decoder in the top layer, without copying the blob.
  function video(node,player){
    let d=byId('flight-video');
    if(!d){
      d=document.createElement('dialog');d.id='flight-video';
      d.innerHTML='<button type="button" aria-label="Закрыть видео">×</button>';
      d.querySelector('button').onclick=()=>d.close();
      document.body.append(d);
    }
    surface('video',node,()=>{
      if(!player.isConnected||!player.hasAttribute('src'))return;
      const parent=player.parentNode,playing=!player.paused;
      d.append(player);d.showModal();
      if(playing)player.play()?.catch(()=>{});
      d.addEventListener('close',()=>{
        if(player.parentNode!==d)return;
        player.pause();parent.append(player);
      },{once:true});
    });
  }
  function chatStart(host){
    const row=press?.row;
    chat=null;
    if(!row||!press.start)return false;
    const key=row.dataset.chatKey;
    const source=()=>row.isConnected&&row.dataset.chatKey===key?row:
      key&&document.querySelector('#contacts-list [data-chat-key="'+CSS.escape(key)+'"]');
    const handle=openFrom(source,()=>host,{start:press.start,blocks:'.chat-header,#messages,.composer-shell'});
    chat={source,handle};
    return true;
  }
  function back(){
    const s=chat;if(!s)return;
    chat=null;
    s.handle.close(()=>window.goBack());
  }
  window.addEventListener('click',event=>{
    const el=event.target;
    if(!el.closest)return;
    const row=el.closest('#contacts-list .contact');
    press={row,start:row?rect(row):null,button:el.closest('button,[role=button]')};
    const token=press;
    setTimeout(()=>{if(press===token)press=null},0);
    if(current?.host?.contains(el)){
      const s=current;
      const btn=s.close&&el.closest(s.close);
      if(btn||s.kind==='photo'||el===s.host && !s.host.matches('dialog')){
        event.preventDefault();event.stopImmediatePropagation();dismiss(s,btn);return;
      }
    }
    if(chat&&el.closest('#active-chat .back-btn')){
      event.preventDefault();event.stopImmediatePropagation();back();
    }
  },true);
  window.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||!current||document.fullscreenElement)return;
    if(document.querySelector('dialog[open]')&&!current.host?.open)return;
    e.preventDefault();e.stopImmediatePropagation();dismiss();
  },true);
  let touch;
  document.addEventListener('touchstart',e=>{
    touch=null;
    if(!current||!['photo','album','video'].includes(current.kind)||!current.host?.contains(e.target)||e.touches.length!==1)return;
    const t=e.touches[0];touch={x:t.clientX,y:t.clientY,s:current};
  },{passive:true,capture:true});
  document.addEventListener('touchend',e=>{
    if(!touch||touch.s!==current||!e.changedTouches.length)return;
    const t=e.changedTouches[0],dy=t.clientY-touch.y;
    if(dy>70&&dy>1.5*Math.abs(t.clientX-touch.x)){
      e.stopPropagation();dismiss();
    }
    touch=null;
  },{passive:true,capture:true});
  function menu(el){
    if(!el.matches('#emoji-picker,#ctx-menu,.contact-menu,.chat-actions-v52,#attachment-menu-v141'))return false;
    const button=press?.button||document.querySelector(el.id==='emoji-picker'?'[onclick*="toggleEmojiPicker"]':
      el.id==='attachment-menu-v141'?'#attach-button-v141':'.chat-more-v52[aria-expanded="true"]');
    if(!button)return false;
    openFrom(button,()=>el,{menu:true});
    return true;
  }
  window.openFrom=openFrom;
  const modal=document.getElementById('user-profile-modal');
  let profileSession;
  function profile(source,show,{restore,focus=source}={}){
    if(!modal || modal.classList.contains('show'))return show();
    const card=modal.querySelector('.user-profile-card');
    const parts={face:[()=>source.querySelector('.pq-avatar')||source,()=>document.getElementById('view-profile-avatar')]};
    if(restore)parts.cover=[()=>source.querySelector('.pq-cover'),()=>document.getElementById('view-profile-cover')];
    const session={focus,restore};
    profileSession=session;
    session.handle=openFrom(source,()=>{
      show();
      if(modal.classList.contains('show')){
        modal.dataset.flightProfile='';
        modal.querySelector('.user-profile-close')?.focus({preventScroll:true});
      }
      return card;
    },{target:card,parts,restore,blocks:'.user-profile-body > :not(#view-profile-avatar,[hidden],.profile-layout-kicker-v196)'});
  }
  function dismissProfile(){
    const s=profileSession;
    if(!s||s.closing)return;
    s.closing=true;
    s.handle.close(()=>{
      if(profileSession!==s)return;
      profileSession=null;
      window.closeUserProfile();
      if(s.restore)s.restore();
      if(rect(s.focus))s.focus.focus({preventScroll:true});
    });
  }
  if(modal){
    document.addEventListener('click',event=>{
      const avatar=event.target.closest?.('#contacts-list .contact .av,#chat-av,.message-avatar-v189');
      if(!avatar||event.defaultPrevented||modal.classList.contains('show'))return;
      const row=avatar.closest('.contact');
      if(row && row.dataset.chatKind!=='private')return;
      const header=avatar.id==='chat-av';
      if(header && typeof currentRoom!=='undefined' && currentRoom)return;
      const nick=header?currentChat:row?.dataset.nick||avatar.dataset.sender;
      if(!nick||!window.openUserProfile)return;
      event.preventDefault();event.stopImmediatePropagation();
      profile(avatar,()=>window.openUserProfile(nick),{focus:header?avatar.closest('#chat-identity'):avatar});
    },true);
    new MutationObserver(()=>{
      if(!modal.classList.contains('show')){
        delete modal.dataset.flightProfile;
        profileSession=null;
      }
    }).observe(modal,{attributes:true,attributeFilter:['class']});
    modal.addEventListener('click',e=>{
      if(!profileSession || (e.target!==modal && !e.target.closest('.user-profile-close')))return;
      e.stopImmediatePropagation();e.preventDefault();dismissProfile();
    },true);
    window.addEventListener('keydown',e=>{
      if(e.key!=='Escape'||!profileSession||document.querySelector('dialog[open]'))return;
      e.stopImmediatePropagation();e.preventDefault();dismissProfile();
    },true);
  }
  window.exstraFlight={rect,full,stop,profile,surface,video,chatStart,menu};
})();
