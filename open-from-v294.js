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
  // Only active while moving a layer. Three slow frames disable backdrop blur for this session.
  function monitor(run){
    if(root.hasAttribute('data-flight-light')||!full())return;
    let last=0,slow=0,id;
    function sample(now){
      if(run.done)return;
      if(last && now-last>28 && ++slow===3){root.dataset.flightLight='';return;}
      last=now;id=requestAnimationFrame(sample);
    }
    id=requestAnimationFrame(sample);
    run.cleanup.push(()=>cancelAnimationFrame(id));
  }
  function refocus(el){
    if(!rect(el)||el.closest('[inert]'))return;
    const temporary=!el.hasAttribute('tabindex')&&el.tabIndex<0;
    if(temporary)el.tabIndex=-1;
    el.focus({preventScroll:true});
    if(temporary)el.removeAttribute('tabindex');
  }
  const locks=new Set();
  function lock(host){
    locks.add(host);
    root.dataset.flightLocked='';
  }
  function unlock(host){
    locks.delete(host);
    if(!locks.size)delete root.dataset.flightLocked;
  }
  function finish(run){
    if(run.done)return;
    run.done=true;
    run.release?.();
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
    // The desktop pane is already beside the list. Moving it from the row
    // shifts the whole conversation by hundreds of pixels as history arrives.
    if(options.fixedPane){
      play(run,target,[{opacity:0},{opacity:1}],full()?165:120);
      return;
    }
    const a=back?rect(resolve(run.source)):run.start,b=rect(target);
    if(!b)return;
    const motion=full();
    if(!motion || !a || options.menu){
      let transform='scale(.94)';
      if(a && options.menu){
        style(run,target,'transformOrigin',(a.x+a.width/2-b.x)+'px '+(a.y+a.height/2-b.y)+'px');
        transform='scale(.85)';
      }
      const base=getComputedStyle(target).transform;
      const from=base==='none'?transform:base+' '+transform;
      play(run,target,[motion?{opacity:0,transform:from}:{opacity:0},motion?{opacity:1,transform:base}:{opacity:1}],motion?190:120);
      return;
    }
    const surface=document.createElement('div'),css=getComputedStyle(target);
    const face=resolve(options.parts?.face?.[1]),dest=rect(face);
    const startFace=back?rect(resolve(options.parts?.face?.[0])):run.face;
    if(dest&&startFace){
      const image=face.querySelector('img:not(.avatar-frame)')||face.querySelector('video');
      const copy=document.createElement('div');
      copy.className='flight-shell';
      copy.setAttribute('aria-hidden','true');
      Object.assign(copy.style,{width:dest.width+'px',height:dest.height+'px',left:dest.x+'px',top:dest.y+'px',
        zIndex:2147483601,borderRadius:getComputedStyle(face).borderRadius,overflow:'hidden',
        background:getComputedStyle(face).backgroundColor,display:'grid',placeItems:'center'});
      const src=image?.poster||image?.currentSrc||image?.getAttribute('src');
      if(src&&(!image.matches('video')||image.poster)){
        const img=new Image();img.src=src;img.style.cssText='width:100%;height:100%;object-fit:cover';copy.append(img);
      }else copy.textContent=face.textContent.slice(0,4);
      document.body.append(copy);
      run.cleanup.push(()=>copy.remove());
      play(run,copy,[{transform:delta(startFace,dest),opacity:1},{transform:'none',opacity:1,offset:.85},{transform:'none',opacity:0}],410);
    }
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
    monitor(run);
    const useNative=document.startViewTransition && !options.menu && !options.fixedPane && !options.start && !options.alreadyOpen && full() &&
      (back?rect(target)&&(rect(resolve(source))||options.restore):run.start);
    let ready;
    try{
      if(useNative)ready=native(run,apply);
      else{
        if(!back){
          run.face=rect(resolve(options.parts?.face?.[0]));
          apply();
        }
        flip(run);
      }
    }catch(e){finish(run);throw e;}
    // A cancelled CSS animation can return a fresh, never-settling finished promise.
    // The transition already owns its pseudo-elements. Only wait on live WAAPI jobs.
    const played=Promise.resolve(ready).then(()=>Promise.allSettled(
      run.jobs.filter(a=>!a.animationName&&a.playState!=='idle').map(a=>a.finished)
    ));
    const released=new Promise(resolve=>{
      const timer=setTimeout(()=>{run.vt?.skipTransition();resolve();},900);
      run.release=()=>{clearTimeout(timer);resolve();};
      if(run.done)run.release();
    });
    run.finished=Promise.race([played,released]).finally(()=>{
      if(!run.done && back)apply();
      finish(run);
    });
    return run;
  }
  function openFrom(source,opener,options={}){
    let target;
    const run=options.alreadyOpen?{target:opener(),finished:Promise.resolve()}:transaction(source,null,options,false,()=>{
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
      unlock(s.host);
      if(s.kind==='photo')window.closeMediaViewer();
      else (button||s.host?.querySelector(s.close))?.click();
      refocus(s.focus);
    });
  }
  function surface(kind,source,show){
    const [id,selector,close]=views[kind];
    if(!rect(source)||byId(id)?.open)return show();
    const s={kind,source,close,focus:source.closest('button')||source.querySelector('button')||source};
    if(current){
      current.observer?.disconnect();
      unlock(current.host);
    }
    current=s;
    s.handle=openFrom(source,()=>{
      show();
      const host=s.host=byId(id);
      if(!host||!rect(host)){if(current===s)current=null;return;}
      lock(host);
      if(!host.contains(document.activeElement))refocus(host.querySelector('button')||host);
      s.observer=new MutationObserver(()=>{
        if(host.open||host.matches('.open-v115,.show'))return;
        unlock(host);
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
  function chatStart(host,wasOpen){
    const row=press?.row;
    // Invalidate any pending Back before cancelling its animation: stop() can run its callback.
    chat=null;
    if(active?.target===host)stop();
    if(!row||(!wasOpen&&!press.start))return false;
    const key=row.dataset.chatKey;
    const source=()=>row.isConnected&&row.dataset.chatKey===key?row:
      key&&document.querySelector('#contacts-list [data-chat-key="'+CSS.escape(key)+'"]');
    // Switching conversations reuses a visible pane. Only animate entry from the list.
    const fixedPane=innerWidth>640&&!document.body.classList.contains('telechat-phone-v159');
    const handle=openFrom(source,()=>host,{alreadyOpen:wasOpen,fixedPane,start:press.start,blocks:'.chat-header,#messages,.composer-shell'});
    chat={source,handle};
    return true;
  }
  function back(){
    const s=chat;if(!s||s.closing)return;
    s.closing=true;
    s.handle.close(()=>{
      if(chat!==s)return;
      chat=null;window.goBack();refocus(s.source());
    });
  }
  window.addEventListener('click',event=>{
    const el=event.target;
    if(!el.closest)return;
    const row=el.closest('#contacts-list .contact');
    press={row,start:row&&byId('active-chat')?.style.display!=='flex'?rect(row):null,button:el.closest('button,[role=button]')};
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
    if(e.key!=='Escape'||e.defaultPrevented||document.fullscreenElement)return;
    if(!current){
      if(chat&&!profileSession&&rect(byId('active-chat'))&&!document.querySelector('dialog[open],.modal-overlay.show,.side-panel.open,#emoji-picker.open,#ctx-menu.show,.chat-actions-v52.show,#attachment-menu-v141:not([hidden]),#chat-search-bar.show,#profile-quick-v91:not([hidden])') && !e.target.closest('input,textarea,[contenteditable]')){
        e.stopImmediatePropagation();e.preventDefault();back();
      }
      return;
    }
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
        lock(modal);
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
      refocus(s.focus);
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
        unlock(modal);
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
