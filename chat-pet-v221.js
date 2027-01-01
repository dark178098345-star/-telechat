/* Нимб: original vector character and locally synthesized voice. No IO or text input. */
(() => {
  'use strict';
  let sequence=0;
  const contour='M23 50C22 36 33 25 46 23C53 14 67 12 78 16C92 11 106 16 113 26C125 31 132 42 129 54C132 67 122 77 111 80C101 89 87 91 74 87C60 91 46 87 37 79C26 76 20 64 23 50Z';
  const coords=contour.match(/\d+/g).map(Number),centerX=76,centerY=51;
  const membrane=Array.from({length:coords.length/2},(_,i)=>{
    const x=coords[i*2],y=coords[i*2+1],dx=x-centerX,dy=y-centerY,normal=Math.hypot(dx,dy);
    return {x,y,angle:Math.atan2(dy/39,dx/54),nx:dx/normal,ny:dy/normal};
  });
  const gels=new WeakMap();
  const volumes=new WeakMap();
  const palettes=new WeakMap(),currents=new WeakMap(),floating=new Set();
  const skies=[
    {name:'morning',glow:'#ffc481',label:'Утренний свет'},
    {name:'day',glow:'#76f1d8',label:'Дневной свет'},
    {name:'evening',glow:'#ec9ce7',label:'Вечерний свет'},
    {name:'night',glow:'#8e9ef5',label:'Ночной свет'}
  ];
  const skyAt=hour=>hour>=5&&hour<11?skies[0]:hour>=11&&hour<17?skies[1]:hour>=17&&hour<22?skies[2]:skies[3];
  let floatTimer=0,scheduledSky=0,clockSky;
  const spark='M0-5Q1.5-1.5 5 0Q1.5 1.5 0 5Q-1.5 1.5-5 0Q-1.5-1.5 0-5Z';
  const heart='M0 5.5-5.9-.3C-9-4-4.7-8 0-4.6C4.7-8 9-4 5.9-.3Z';
  const moods=new Map(Object.entries({idle:'calm',welcome:'glad',pet:'glad',happy:'glad',laugh:'laugh',excited:'glad',love:'love',sad:'sad',angry:'angry',jealous:'angry',dance:'dance',sleep:'sleep',surprised:'wow',dizzy:'wow',wink:'glad',curious:'watch',typing:'watch',think:'watch',focus:'watch',read:'watch',record:'watch',attach:'glad'}));
  const mark='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.55" aria-hidden="true"><path d="M3 13a4 4 0 0 1 3-6 5 5 0 0 1 8-2 4 4 0 0 1 5 3 4 4 0 0 1 1 7 4 4 0 0 1-6 4 5 5 0 0 1-7-1 4 4 0 0 1-4-5Z"/><path d="M9 11v2m5-2v2" stroke-linecap="round"/></svg>';
  function make() {
    const uid='exstra-nimb-'+(++sequence),template=document.createElement('template');
    template.innerHTML=`<svg class="nimb-v221" viewBox="0 0 152 105" width="152" height="105" aria-hidden="true" focusable="false" data-feeling="calm">
      <defs>
        <radialGradient id="${uid}-shell" cx=".49" cy=".39" r=".7">
          <stop stop-color="#302452" stop-opacity=".35"/><stop offset=".54" stop-color="#201639" stop-opacity=".61"/>
          <stop offset=".81" stop-color="#5d37ab" stop-opacity=".61"/><stop offset="1" stop-color="#9874ec" stop-opacity=".49"/>
        </radialGradient>
        <linearGradient id="${uid}-edge" gradientUnits="userSpaceOnUse" x1="33" y1="14" x2="116" y2="90">
          <stop stop-color="#fff4ff" stop-opacity=".94"/><stop offset=".28" stop-color="#a8a0ff" stop-opacity=".55"/>
          <stop offset=".53" class="nimb-glow-stop" stop-opacity=".4"/><stop offset=".83" stop-color="#b884ff" stop-opacity=".9"/><stop offset="1" stop-color="#ffd2fa"/>
        </linearGradient>
        <radialGradient id="${uid}-glow" cx=".57" cy=".5" r=".5">
          <stop stop-color="#f3f7ff" stop-opacity=".84"/><stop offset=".29" class="nimb-glow-stop" stop-opacity=".8"/>
          <stop offset=".67" class="nimb-glow-stop" stop-opacity=".36"/><stop offset="1" class="nimb-glow-stop" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="${uid}-halo"><stop class="nimb-glow-stop" stop-opacity=".3"/><stop offset="1" class="nimb-glow-stop" stop-opacity="0"/></radialGradient>
        <linearGradient id="${uid}-current" x1=".08" y1=".02" x2=".83" y2=".88">
          <stop class="nimb-glow-stop" stop-opacity=".05"/><stop offset=".42" class="nimb-glow-stop" stop-opacity=".32"/>
          <stop offset=".73" stop-color="#6e50d5" stop-opacity=".19"/><stop offset="1" stop-color="#c894ff" stop-opacity=".49"/>
        </linearGradient>
        <linearGradient id="${uid}-shine" x1="0" y1="0" x2=".82" y2=".6">
          <stop stop-color="#fff" stop-opacity=".94"/><stop offset=".34" stop-color="#ebfaff" stop-opacity=".7"/>
          <stop offset="1" stop-color="#d6c9ff" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="${uid}-caustic" x1=".04" y1=".89" x2=".91" y2=".1">
          <stop stop-color="#ae8aff" stop-opacity="0"/><stop offset=".53" stop-color="#b587ff" stop-opacity=".59"/>
          <stop offset=".83" stop-color="#efd0ff" stop-opacity=".85"/><stop offset="1" stop-color="#a5f1ff" stop-opacity=".11"/>
        </linearGradient>
        <radialGradient id="${uid}-bead" cx=".35" cy=".3" r=".64"><stop stop-color="#edffff" stop-opacity=".95"/><stop offset=".4" stop-color="#c3acff" stop-opacity=".39"/><stop offset=".75" stop-color="#41346b" stop-opacity=".08"/><stop offset="1" stop-color="#d3c6ff" stop-opacity=".75"/></radialGradient>
        <radialGradient id="${uid}-soul" cx=".41" cy=".33" r=".63">
          <stop stop-color="#f8fbff" stop-opacity=".72"/><stop offset=".48" class="nimb-glow-stop" stop-opacity=".40"/>
          <stop offset=".8" class="nimb-glow-stop" stop-opacity=".12"/><stop offset="1" class="nimb-glow-stop" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="${uid}-face" x1="0" y1="0" x2=".12" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#e2d9ff"/></linearGradient>
        <radialGradient id="${uid}-shadow"><stop stop-color="#291a52" stop-opacity=".6"/><stop offset="1" stop-color="#291a52" stop-opacity="0"/></radialGradient>
        <path class="nimb-membrane-v223" id="${uid}-membrane" d="${contour}"/>
        <clipPath id="${uid}-mask"><use href="#${uid}-membrane"/></clipPath>
      </defs>
      <ellipse class="nimb-shadow" cx="76" cy="53" rx="64" ry="46" fill="url(#${uid}-shadow)" opacity=".29"/>
      <g class="nimb-pose">
        <g class="nimb-body">
          <foreignObject class="nimb-volume-v223" x="18" y="8" width="116" height="90">
            <canvas xmlns="http://www.w3.org/1999/xhtml" class="nimb-3d-canvas-v223" width="144" height="112" aria-hidden="true"></canvas>
          </foreignObject>
          <use class="nimb-shell-fallback-v223" href="#${uid}-membrane" fill="url(#${uid}-shell)" stroke="#31234b" stroke-opacity=".55" stroke-width="2.8"/>
          <g clip-path="url(#${uid}-mask)">
            <g class="nimb-depth">
              <ellipse cx="77" cy="55" rx="54" ry="39" fill="url(#${uid}-halo)"/>
              <g class="nimb-current">
                <path d="M45 61C40 53 45 42 54 40C62 37 70 43 77 39C83 35 86 30 96 32C109 35 108 45 102 52C96 60 84 59 80 67C74 78 54 78 45 61Z" fill="url(#${uid}-current)"/>
                <path d="M47 55C49 45 56 45 64 47C76 51 86 36 94 37" fill="none" stroke="url(#${uid}-caustic)" stroke-width="1" opacity=".56"/>
                <ellipse cx="76" cy="54" rx="32" ry="25" fill="url(#${uid}-glow)" opacity=".73"/>
                <circle class="nimb-soul" cx="77" cy="60" r="20" fill="url(#${uid}-soul)"/>
                <g class="nimb-beads" fill="url(#${uid}-bead)">
                  <circle cx="45" cy="60" r="3.8"/><circle cx="53" cy="69" r="1.8"/><circle cx="71" cy="35" r="2.1"/>
                  <circle cx="102" cy="43" r="3.5"/><circle cx="109" cy="56" r="1.9"/><circle cx="101" cy="72" r="2.7"/>
                  <circle cx="84" cy="76" r="1.35"/><circle cx="112" cy="38" r="1.3"/>
                </g>
              </g>
            </g>
          <g class="nimb-face" fill="none" stroke="url(#${uid}-face)" stroke-width="4.3" stroke-linecap="round" stroke-linejoin="round">
            <g class="nimb-eyes"><path d="M62 45.5v7m26-7v7"/><path d="M60 44.5h.01m26 0h.01" stroke-width="1.5" opacity=".71"/></g>
            <g class="nimb-smile"><path d="M56 51q6-10 12 0m14 0q6-10 12 0"/></g>
            <g class="nimb-frown"><path d="m55 45 11 5m18 0 11-5"/></g>
            <g class="nimb-droop"><path d="M56 48q5 7 11 2m15 2q6 5 11-2"/></g>
            <g class="nimb-sleep"><path d="M56 49q6 6 12 0m13 0q6 6 12 0"/></g>
            <g class="nimb-hearteyes" fill="#fff5fb" stroke="none"><path d="${heart}" transform="translate(62 49)"/><path d="${heart}" transform="translate(88 49)"/></g>
            <path class="nimb-mouth" d="M71 62q4 5 8 0" stroke-width="2.6"/>
            <ellipse class="nimb-open" cx="75" cy="62" rx="4.4" ry="5.1" fill="#fff8ff" stroke="none"/>
          </g>
            <g class="nimb-refraction" aria-hidden="true">
              <g class="nimb-surface-light">
              <path d="M28 48C30 36 38 31 50 29C57 20 71 17 79 22C66 21 57 26 53 32C41 33 33 40 28 48Z" fill="url(#${uid}-shine)"/>
              <path d="M83 21C97 17 108 24 113 33C104 27 96 25 88 25Z" fill="url(#${uid}-shine)" opacity=".71"/>
              <ellipse cx="40" cy="37" rx="4.8" ry="1.25" transform="rotate(-32 40 37)" fill="#f6ffff" opacity=".88"/>
              </g>
              <path d="M36 72C47 80 65 84 75 82C96 88 121 75 125 63C120 81 95 90 74 86C56 89 44 82 36 72Z" fill="url(#${uid}-caustic)"/>
              <path d="M96 81q11-2 17-8" fill="none" stroke="#fff0ff" stroke-width="1.45" stroke-linecap="round" opacity=".79"/>
            </g>
          </g>
          <use class="nimb-shell-fallback-v223" href="#${uid}-membrane" fill="none" stroke="url(#${uid}-edge)" stroke-width="1.35"/>
          <g class="nimb-winter-hat-v225" display="none" aria-hidden="true" transform="rotate(-11 72 22)">
            <path d="M49 20C54 5 61-3 70-3c9 0 15 5 20 13-6-2-10 1-8 6l3 4Z" fill="#ce4f60" stroke="#9b3b53" stroke-width="1.15"/>
            <path d="M68-2c9-1 17 4 22 12-6-2-10 1-8 6l3 4-14 0c4-9 5-15-3-22Z" fill="#a83d56"/>
            <path d="M54 14c3-7 6-11 12-13" fill="none" stroke="#ffb9a8" stroke-width="1.5" stroke-linecap="round" opacity=".64"/>
            <path d="M48 18c7 1 22 1 33-.6 2-.3 3.9.7 4.2 2.5l.3 1.9c.2 1.8-1.2 2.8-3 3-11 1.6-23 1.9-34.5.8-2-.2-3-1.4-2.7-3.3l.3-1.6c.3-1.9.9-2.9 2.4-2.7Z" fill="#fbfdff" stroke="#dce9f5" stroke-width="1.1"/>
            <circle cx="90.5" cy="10.2" r="4.7" fill="#fcf9fa" stroke="#dce9f5" stroke-width="1"/>
            <circle cx="89.5" cy="8.9" r="1.6" fill="#fff" opacity=".78"/>
          </g>
        </g>
      </g>
      <g class="nimb-heart" fill="#f5a5d5"><path d="${heart}" transform="translate(123 19)"/><path d="${heart}" transform="translate(135 30) scale(.5)" opacity=".7"/></g>
      <g class="nimb-stars" fill="#ffe4a9"><path d="${spark}" transform="translate(24 31)"/><path d="${spark}" transform="translate(129 23) scale(1.3)"/><path d="${spark}" transform="translate(136 38) scale(.49)"/></g>
      <g class="nimb-note" fill="none" stroke="#d9b6ff" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"><path d="M128 25V13l10-2v12"/><ellipse cx="125" cy="26" rx="3.4" ry="2"/><ellipse cx="135" cy="24" rx="3.4" ry="2"/></g>
      <path class="nimb-tear" fill="#97d8fa" d="M103 51q-10 10 0 12 10-2 0-12Z"/>
      <path class="nimb-fire" fill="none" stroke="#ff9a8f" stroke-width="2.3" stroke-linecap="round" d="M122 20l5 4-3-8m8 13 7-1"/>
      <path class="nimb-zzz" fill="none" stroke="#b9ccff" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" d="M117 19h6l-6 6h6m6-15h7l-7 7h7"/>
    </svg>`;
    return template.content.firstElementChild;
  }
  function paint(svg,mood,talking,extras) {
    if(!svg)return;
    window.exstraCompanion?.dress(svg);
    const feeling=moods.get(mood)||'calm';
    if(svg.dataset.feeling!==feeling)svg.dataset.feeling=feeling;
    if(svg.hasAttribute('data-talk')!==talking)svg.toggleAttribute('data-talk',talking);
    if(svg.hasAttribute('data-simple')===extras)svg.toggleAttribute('data-simple',!extras);
    atmosphere(svg);
    const state=gels.get(svg);
    if(!state)drawVolume(svg);
  }
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const motionAllowed=()=>!document.hidden&&!reduced.matches&&!['off','lite'].includes(document.body.dataset.uiMotionV184)&&window.exstraMotionV184?.enabled?.()!==false;
  function localSky(){
    const now=Date.now();
    if(!clockSky||now>=scheduledSky||now<scheduledSky-15000){clockSky=skyAt(new Date(now).getHours());scheduledSky=now+15000;}
    return clockSky;
  }
  function atmosphere(svg){
    const sky=localSky(),feeling=svg.dataset.feeling||'calm',look=palettes.get(svg);
    if(look?.sky===sky&&look?.feeling===feeling)return look.glow;
    const emotion=getComputedStyle(svg).getPropertyValue('--nimb-glow').trim();
    let glow=sky.glow;
    if(!['calm','watch','glad','sleep'].includes(feeling)&&/^#[0-9a-f]{6}$/i.test(emotion)){
      glow='#'+[1,3,5].map(i=>Math.round(parseInt(emotion.slice(i,i+2),16)*.78+parseInt(sky.glow.slice(i,i+2),16)*.22).toString(16).padStart(2,'0')).join('');
    }
    palettes.set(svg,{sky,feeling,glow});svg.dataset.skyV224=sky.name;svg.style.setProperty('--nimb-tinted-glow',glow);
    return glow;
  }
  function canFloat(svg){
    return svg.isConnected&&!svg.hasAttribute('hidden')&&!svg.closest('[data-nimb-away],[data-nimb-drag-away]')&&!document.hidden;
  }
  function scheduleFloat(){
  const budgetV315=()=>window.telechatViewportV124?.ambientBudget?.()||'full';
  window.addEventListener('exstra-ambient-v315',()=>{
    clearTimeout(floatTimer);floatTimer=0;scheduleFloat();
  });
    if(floatTimer||!floating.size)return;
    const modeV315=budgetV315();
    if(modeV315==='paused')return;
    const animated=motionAllowed()&&[...floating].some(svg=>svg.hasAttribute('data-volume-v223'));
    floatTimer=setTimeout(()=>{
      floatTimer=0;
      for(const svg of floating){
      const currentV315=budgetV315();
      if(currentV315==='paused')return;
      if(currentV315==='scroll'){scheduleFloat();return;}
        if(!canFloat(svg)){floating.delete(svg);continue;}
        if(!gels.has(svg)){
          atmosphere(svg);
          if(currentV315==='idle'){
            if(svg.hasAttribute('data-volume-v223'))drawVolume(svg);
            else atmosphere(svg);
            continue;
          }
          if(svg.hasAttribute('data-volume-v223'))drawVolume(svg,0,undefined,motionAllowed()?performance.now()/1000:undefined);
        }
      }
      scheduleFloat();
    },!animated||modeV315==='idle'?15000:modeV315==='full'?92:180);
  }
  function setFloat(svg,enabled){
    if(!svg)return;
    if(enabled&&canFloat(svg)){floating.add(svg);scheduleFloat();}
    else if(floating.delete(svg)&&!floating.size){clearTimeout(floatTimer);floatTimer=0;}
  }
  const unit=value=>Math.max(-1,Math.min(1,Number(value)||0));
  function drift(svg,x,y){
    if(!svg)return;
    const flow=[unit(x),unit(y)];
    if(Math.hypot(...flow)>.015)currents.set(svg,flow);
    else currents.delete(svg);
    if(!gels.has(svg)&&motionAllowed())drawVolume(svg,0,undefined,performance.now()/1000);
  }
  function drawVolume(svg,pulse=0,direction=-Math.PI/2,time,rippleTime=-1,rippleForce=0,flow){
    const renderer=window.exstraNimbThreeV223;
    if(!renderer||svg.hasAttribute('hidden')||document.hidden)return;
    let volume=volumes.get(svg);
    if(!volume){
      const canvas=svg.querySelector('.nimb-3d-canvas-v223');if(!canvas)return;
      if(svg.closest('#pixel-eyes-dialog-v155')){canvas.width=192;canvas.height=149;}
      volume={canvas,time:0,stamp:''};volumes.set(svg,volume);
    }
    const glow=atmosphere(svg);
    if(Number.isFinite(time))volume.time=Math.round(time*40)/40;
    const angleX=(parseFloat(svg.style.getPropertyValue('--nimb-x'))||0)/6,angleY=(parseFloat(svg.style.getPropertyValue('--nimb-y'))||0)/6;
    const [driftX,driftY]=flow||currents.get(svg)||[0,0];
    const pressure=Math.round(pulse*24)/24,stamp=[glow,angleX,angleY,pressure,volume.time,direction,rippleTime,rippleForce,driftX,driftY].join('/');
    if(stamp===volume.stamp)return;
    const drawn=renderer.draw(volume.canvas,{glow,angleX,angleY,pressure,dentX:Math.cos(direction),dentY:Math.sin(direction),time:volume.time,rippleTime,rippleForce,driftX,driftY});
    if(drawn)volume.stamp=stamp;
    svg.toggleAttribute('data-volume-v223',!!drawn);
  }
  function settle(svg){
    const current=gels.get(svg);if(!current)return;
    cancelAnimationFrame(current.frame);current.path.setAttribute('d',contour);gels.delete(svg);svg.removeAttribute('data-gel-v223');drawVolume(svg);
  }
  function deform(svg,mood,options={}){
    if(!svg||!canFloat(svg)||!motionAllowed())return;
    const flight=mood==='flight',duration=flight?options.duration:780,path=svg.querySelector('.nimb-membrane-v223');
    if(!path||!Number.isFinite(duration)||duration<=0)return;
    const now=performance.now(),old=gels.get(svg);
    // Repeated message events shouldn't freeze the recoil at the start of every wave.
    if(old&&now-old.start<350)return;
    if(old)settle(svg);
    const lookX=parseFloat(svg.style.getPropertyValue('--nimb-x'))||0,lookY=parseFloat(svg.style.getPropertyValue('--nimb-y'))||0;
    const side=options.side<0?0:Math.PI;
    const angle=mood==='pet'&&Math.hypot(lookX,lookY)>1?Math.atan2(lookY,lookX):
      mood==='sad'?Math.PI/2:mood==='angry'||mood==='jealous'?0:mood==='love'?-2.3:-Math.PI/2;
    const strength=({pet:17,happy:9,welcome:11,laugh:15,love:13,sad:10,angry:14,jealous:14,surprised:16,dizzy:13})[mood]||7;
    const hits=flight?[[45,side+Math.PI,6],[duration*.42,side,13],[duration*.76,side+Math.PI,6]]:[[0,angle,strength]];
    // Every point along the membrane receives the same spring at a different time.
    // Sharing one path keeps the outline, glass fill and clipping edge in agreement.
    const weights=membrane.map(({angle})=>hits.map(([at,direction,force])=>{
      const distance=Math.acos(Math.cos(angle-direction));
      return [(at+distance*51)/1000,force*(.48+.52*Math.cos(distance/2)**2)];
    }));
    const state={path,frame:0,start:now,last:0,lastGlass:0};gels.set(svg,state);svg.setAttribute('data-gel-v223','');
    function ripple(stamp){
      const age=stamp-state.start;
      if(age>=duration||!canFloat(svg)||!motionAllowed()){settle(svg);return;}
      if(stamp-state.last>=14){
        state.last=stamp;
        const tail=Math.max(0,Math.min(1,(duration-age)/120));let d='';
        for(let i=0;i<membrane.length;i++){
          const {x,y,nx,ny}=membrane[i];let displacement=0;
          for(const [delay,force] of weights[i]){
            const t=age/1000-delay;if(t>0)displacement-=force*1.42*Math.sin(t*23)*Math.exp(-t*5.8);
          }
          const amount=tail*displacement;
          d+=(i===0?'M':(i-1)%3===0?'C':' ')+(x+nx*amount).toFixed(1)+' '+(y+ny*amount).toFixed(1);
        }
        path.setAttribute('d',d+'Z');
        if(stamp-state.lastGlass>=31){
          state.lastGlass=stamp;
          let energy=0,surfaceAngle=angle,waveAge=-1,waveForce=0,score=0;
          for(const [at,where,force] of hits){
            const t=(age-at)/1000;
            if(t<0)continue;
            const amplitude=tail*force/17,damped=amplitude*Math.exp(-t*5.8);
            if(damped>score){score=damped;energy=1.30*Math.sin(t*23)*damped;surfaceAngle=where;waveAge=t;waveForce=amplitude;}
          }
          let flow;
          if(flight&&options.flow?.length>1){
            const t=Math.max(0,Math.min(1,age/duration))*(options.flow.length-1);
            const a=options.flow[Math.floor(t)],b=options.flow[Math.ceil(t)],mix=t-Math.floor(t);
            flow=[a[0]+(b[0]-a[0])*mix,a[1]+(b[1]-a[1])*mix];
          }
          drawVolume(svg,energy,surfaceAngle,stamp/1000,waveAge,waveForce,flow);
        }
      }
      state.frame=requestAnimationFrame(ripple);
    }
    state.frame=requestAnimationFrame(ripple);
  }
  function track(svg,target){
    function reset(){if(!svg.style.getPropertyValue('--nimb-x'))return;svg.style.removeProperty('--nimb-x');svg.style.removeProperty('--nimb-y');if(!gels.has(svg))drawVolume(svg);}
    target.addEventListener('pointerleave',reset,{passive:true});
    target.addEventListener('pointermove',event=>{
      if(event.pointerType==='touch'||!motionAllowed()||!canFloat(svg)){reset();return;}
      const rect=target.getBoundingClientRect();
      if(!rect.width||!rect.height)return;
      const step=(value,center,span)=>Math.max(-6,Math.min(6,Math.round((value-center)*12/span)))+'px';
      const x=step(event.clientX,rect.left+rect.width/2,rect.width),y=step(event.clientY,rect.top+rect.height/2,rect.height);
      if(svg.style.getPropertyValue('--nimb-x')!==x)svg.style.setProperty('--nimb-x',x);
      if(svg.style.getPropertyValue('--nimb-y')!==y)svg.style.setProperty('--nimb-y',y);
      if(!gels.has(svg))drawVolume(svg);
    },{passive:true});
  }
  function bounce(svg,mood) {
    if(!svg||!canFloat(svg)||!motionAllowed())return;
    deform(svg,mood);
    const target=svg.querySelector('.nimb-pose'),excited=['pet','happy','laugh','excited','love','welcome'].includes(mood),hot=['jealous','angry'].includes(mood);
    svg._nimbMotion?.cancel();
    const animation=target.animate?.(hot?[{transform:'none'},{transform:'translateX(-3px) rotate(-3deg)'},{transform:'translateX(2px) rotate(2deg)'},{transform:'none'}]:[
      {transform:'none'},{offset:.18,transform:'translate(-1px,1px)'},
      {offset:.52,transform:excited?'translate(4px,-3px) rotate(-3deg)':'translate(2px,-1px)'},
      {offset:.8,transform:'translate(1px,-1px)'},{transform:'none'}
    ],{duration:hot?520:excited?760:620,easing:'ease-out'});
    svg._nimbMotion=animation;
    animation?.finished.then(()=>{if(svg._nimbMotion===animation)delete svg._nimbMotion;},()=>{if(svg._nimbMotion===animation)delete svg._nimbMotion;});
    if(mood==='pet'){
      svg._nimbLiquid?.cancel();
      const wave=svg.querySelector('.nimb-current').animate?.([
       {transform:'none'},{offset:.17,transform:'translate(0,-2px) rotate(-2deg)'},
       {offset:.44,transform:'translate(-5px,5px) rotate(-9deg)'},{offset:.75,transform:'translate(4px,-3px) rotate(6deg)'},{transform:'none'}
      ],{duration:840,easing:'ease-out'});
      svg._nimbLiquid=wave;const forget=()=>{if(svg._nimbLiquid===wave)delete svg._nimbLiquid;};wave?.finished.then(forget,forget);
    }
  }
  function stop(svg){if(!svg)return;setFloat(svg,false);currents.delete(svg);settle(svg);svg._nimbMotion?.cancel();svg._nimbLiquid?.cancel();}
  let audio=null,voice=null,lastSound=-Infinity;
  const sounds={
    calm:[.23,305,245,390,1050],glad:[.24,365,640,650,1680],laugh:[.32,430,570,625,1500],
    love:[.27,322,456,440,1200],sad:[.26,298,188,360,990],angry:[.22,228,145,540,1230],
    wow:[.23,365,715,720,1790],sleep:[.24,219,171,360,960],watch:[.2,322,418,480,1360],
    dance:[.27,440,554,610,1520]
  };
  function silence(){
    const current=voice;voice=null;
    if(current){try{current.osc.stop();}catch(_){}current.gain.disconnect();}
    if(current&&audio?.state!=='closed')audio?.suspend().catch(()=>{});
  }
  function speak(mood) {
    if(document.hidden||voice||performance.now()-lastSound<650||navigator.userActivation?.hasBeenActive===false)return;
    const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
    try{
      audio??=new Audio();lastSound=performance.now();
      const [length,from,to,f1,f2]=sounds[moods.get(mood)||'calm'];
      const osc=audio.createOscillator(),gain=audio.createGain(),a=audio.createBiquadFilter(),b=audio.createBiquadFilter();
      a.type=b.type='bandpass';a.frequency.value=f1;b.frequency.value=f2;a.Q.value=1.65;b.Q.value=2.4;
      osc.type='triangle';osc.connect(a);osc.connect(b);a.connect(gain);b.connect(gain);gain.connect(audio.destination);
      const note={osc,gain};voice=note;
      const t=audio.currentTime+.014;
      osc.frequency.setValueAtTime(from,t);osc.frequency.exponentialRampToValueAtTime(to,t+length*.72);osc.frequency.exponentialRampToValueAtTime(to*.88,t+length);
      gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.145,t+.028);
      if(mood==='laugh'){gain.gain.exponentialRampToValueAtTime(.014,t+length*.37);gain.gain.exponentialRampToValueAtTime(.115,t+length*.6);}
      gain.gain.exponentialRampToValueAtTime(.0001,t+length);
      osc.onended=()=>{if(voice!==note)return;voice=null;gain.disconnect();audio.suspend().catch(()=>{});};
      osc.start(t);osc.stop(t+length+.01);
      audio.resume().catch(()=>{if(voice===note)silence();});
      return Math.ceil((length+.024)*1000);
    }catch(_){silence();}
  }
  window.exstraNimbV221=Object.freeze({make,paint,bounce,deform,stop,track,motionAllowed,drift,setFloat,skyAt,localSky,mark,speak,silence});
})();
