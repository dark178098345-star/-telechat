/* Original pixel artwork and local chat companion. No message or profile data is stored. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id),self=()=>typeof me!=='undefined'?String(me?.nick||''):'';
 const conversation=()=>typeof conversationKey==='function'?String(conversationKey()||''):'';
 const styles=[['classic','Классика','#8793b2'],['anime','Аниме','#a68aff'],['kawaii','Кавай','#ed8fc5'],['cat','Котик','#b9d958'],['robot','Робот','#60dbed'],['demon','Демон','#f18b54'],['cyclops','Циклоп','#a8db83']];
 const eyeIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3-6 10-6 10 6 10 6-3 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
 const active=$('active-chat'),messages=$('messages'),input=$('msg-input');if(!active||!messages||!input)return;
 const nimb=window.exstraNimbV221;
 const defaults={enabled:true,style:'classic',shake:false,aura:true,speech:true,character:nimb?'pet':'eyes',petSound:false,petFlight:true,petSize:100};
 const cleanSize=value=>Number.isFinite(value)?Math.max(75,Math.min(125,Math.round(value/5)*5)):100;
 let owner='',prefs={...defaults},stage,canvas,dialog,preview,focusBefore,stageAura,previewAura,speech;
 let stagePet,previewPet,previewTouch,air,drag,petTimer=0,petDeadline=0,petVoiceUntil=0,petVoicePreview=false,playingVoice=null,draftRival=false;
 const isPet=()=>!!nimb&&prefs.character==='pet';
 let musicPlaying=false,speechUntil=0,lastSpeech=-Infinity;const replyCounts=new Map(),recentReplies=new Map();
 const replies={love:['Да у вас любовь)','Сердечки уже не помещаются)'],sad:['Побуду с тобой тихонько.','Давай немного выдохнем.'],laugh:['Ну всё, я тоже смеюсь)','Заразительный смех)'],angry:['Выдохнем? Я рядом.'],happy:['Вот это настроение!','Забираю немного твоего позитива)'],sleep:['Пора отдыхать. Я потише.'],surprised:['Ого! Глаза ещё шире)'],think:['Думаем вместе)'],jealous:['Хм. Я тоже умею удивлять!','А Нимб тут вообще-то рядом)']};
 let frame=0,lastFrame=0,running=false,nativeHidden=false,mood='idle',until=0,moodStart=0,typingUntil=0,remoteTyping=false;
 let typingX=0,readingUntil=0,readingY=0,scrollIntentUntil=0,lastScroll=0;
 let previewMood='',previewUntil=0,previewStart=0;
 let welcomePending=false;
 const artCanvases=new WeakMap();
 function flower(lobes,depth,phase=0,asymmetry=0){
  const points=Array.from({length:120},(_,i)=>{const a=i*Math.PI*2/120,r=40+depth*Math.cos(lobes*a+phase)+asymmetry*Math.sin(3*a+phase);return [50+Math.cos(a)*r,50+Math.sin(a)*r];});
  const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2].map(n=>n.toFixed(2)).join(' ');
  let path='M '+mid(points.at(-1),points[0]);points.forEach((point,i)=>{path+=' Q '+point.map(n=>n.toFixed(2)).join(' ')+' '+mid(point,points[(i+1)%points.length]);});return path+' Z';
 }
 const auraShapes=new Map(Object.entries({
  idle:['#AA98FA',flower(11,3.8,.2,1)],happy:['#FFC64D',flower(5,7,.5)],laugh:['#FFD66E',flower(7,5,.15,1)],angry:['#EF818A',flower(9,8,.25)],dance:['#BAA5ED',flower(7,3.2,.5,1)],
  love:['#EDA3C4','M50 26 C29 2 2 20 9 44 C15 66 36 79 50 92 C64 79 85 66 91 44 C98 20 71 2 50 26 Z'],
  sad:['#85B4F1','M50 5 C43 20 9 42 9 63 C9 83 27 94 50 94 C73 94 91 83 91 63 C91 42 57 20 50 5 Z'],
  dizzy:['#78D7CC',flower(4,6,.6,3)],surprised:['#F3C57E',flower(6,8,.2)],
  sleep:['#98A5DE','M18 76 C4 70 6 49 20 45 C16 24 42 14 51 32 C65 13 87 29 81 45 C99 51 97 76 79 80 C58 87 37 87 18 76 Z'],
  think:['#BBAAE8',flower(8,3,.9,2)],wink:['#C6A1E7',flower(10,2.8,.4)],excited:['#F3AD92',flower(12,5.5,.1)],
  curious:['#9CA9EF',flower(7,3.8,.7)],typing:['#B3A4E2',flower(6,3,.5,1)],focus:['#BAADD9',flower(10,2,.2)],
  read:['#94C7D3',flower(5,2.7,.4,1)],record:['#E5A3B5',flower(4,3.7,.3)],attach:['#A1CFB7',flower(4,5,.7)],welcome:['#AD9DF7',flower(9,4.8,.3)]
 }));
 const auraMarkup=()=>'<svg class="pe-aura-v158" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path></path></svg>';
 function paintAura(svg,expression,animate=true){
  if(!svg)return;svg.toggleAttribute('hidden',!prefs.aura);if(!prefs.aura){svg._peMotion?.cancel();return;}
  const state=auraShapes.has(expression)?expression:'idle';if(svg.dataset.emotion===state)return;
  const [color,path]=auraShapes.get(state);svg.dataset.emotion=state;const shape=svg.querySelector('path');shape.setAttribute('d',path);shape.setAttribute('fill',color);
  if(animate&&svg.isConnected&&!matchMedia('(prefers-reduced-motion:reduce)').matches){svg._peMotion?.cancel();svg._peMotion=svg.animate?.([{transform:'translate(-50%,-50%) scale(.94)'},{transform:'translate(-50%,-50%) scale(1)'}],{duration:220,easing:'ease-out'});}
 }
 let key='',primed=false,primeTimer=0,scanQueued=false,seen=new Set(),look={x:0,y:0},motionOn=false,motionAllowed=false,lastMotion=null,lastShake=0;
 const emotions=new Map();
 for(const [expression,tokens] of Object.entries({angry:['😡','😠','😤','🤬','👿','😾','💢'],laugh:['😀','😃','😄','😁','😆','😅','😂','🤣','😊','☺','🙂','🙃','😋','😛','😜','😝','🤪','😸','😹'],sad:['😢','😭','😥','😞','😔','😟','😩','☹','🙁','😿'],love:['❤','♥','💕','💖','💗','💘','💝','💜','💙','💚','💛','🧡','🤍','🖤','🤎','🩷','🩵','🩶','😍','🥰','😘','<3'],surprised:['😮','😯','😲','😳','😱','😨','😰','🤯'],sleep:['😴','🥱','😪','💤'],think:['🤔','🧐','🤨'],wink:['😉'],dizzy:['😵','🥴'],excited:['🥳','🎉','🔥','👍','👏','🤩']}))for(const token of tokens)emotions.set(token,expression);
 const emotionPattern=new RegExp('(?:'+[...emotions.keys()].join('|')+')[\\uFE0E\\uFE0F]?','gu');
 function messageText(text){
  let value=String(text||'');
  if(value.startsWith('__telechat_story_reply_v152__:')){try{value=JSON.parse(value.slice('__telechat_story_reply_v152__:'.length)).text||'';}catch(_){return '';}}
  else if(value.startsWith('__telechat_media_v1__:')){try{const media=JSON.parse(value.slice('__telechat_media_v1__:'.length));value=['image','voice','file','album'].includes(media.kind)?String(media.caption||''):'';}catch(_){return '';}}
  else if(value.startsWith('__telechat_'))return '';
  return String(value||'').slice(0,8000).replace(/https?:\/\/\S+|```[\s\S]*?```|`[^`]*`/gi,'');
 }
 const rival=/(?:^|[^\p{L}\p{N}])(?:chat\s*gpt|deep\s*seek|gemini|чат\s*гпт|дип\s*сик|джемини)(?![\p{L}\p{N}])/iu;
 function emotion(text){
  const value=messageText(text);let found='';
  for(const match of value.matchAll(emotionPattern))found=emotions.get(match[0].replace(/[\uFE0E\uFE0F]/g,''))||found;
  if(found)return found;
  if(isPet()){
   if(/(?:^|\s)ты (?:лучше всех|лучш(?:ий|ая))(?!\p{L})/iu.test(value))return 'love';
   if(rival.test(value))return 'jealous';
  }
  return window.telechatPixelEmotionsV163?.analyze?.(value)?.mood||window.telechatPixelEmotionsV163?.detect(value)||'';
 }
 const emotionDuration=expression=>({angry:2300,laugh:2500,sad:2400,love:2400,sleep:2200,dizzy:2400,surprised:1800,think:1800,excited:1800,jealous:2000})[expression]||1600;
 const storageKey=nick=>'telechat.pixel-eyes.v155.'+nick;
 function read(){try{const p=JSON.parse(localStorage.getItem(storageKey(owner))||'null');prefs={enabled:p?.enabled!==false,style:styles.some(([id])=>id===p?.style)?p.style:'classic',shake:p?.shake===true,aura:p?.aura!==false,speech:p?.speech!==false,character:nimb&&p?.character!=='eyes'?'pet':'eyes',petSound:p?.petSound===true,petFlight:p?.petFlight!==false,petSize:cleanSize(p?.petSize)};}catch(_){prefs={...defaults};}}
 function save(){try{localStorage.setItem(storageKey(owner),JSON.stringify(prefs));}catch(_){}sync();scheduleScan();paintSettings();}
 function pixel(ctx,color,x,y,w=1,h=1){ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),w,h);}
 function heartPixels(ctx,x,y,color,scale=1){['0110110','1111111','1111111','0111110','0011100','0001000'].forEach((row,yy)=>[...row].forEach((v,xx)=>{if(v==='1')pixel(ctx,color,x+xx*scale,y+yy*scale,scale,scale);}));}
 function draw(target,style,expression,time,pointer={x:0,y:0},talking=false){
  let art=artCanvases.get(target);if(!art){art=document.createElement('canvas');art.width=64;art.height=32;artCanvases.set(target,art);}
  const ctx=art.getContext('2d',{willReadFrequently:true});ctx.clearRect(0,0,64,32);ctx.imageSmoothingEnabled=false;
  const ink='#202335',white='#fff8ee',shadow='#aab5c6',accent=expression==='angry'?'#ee7974':styles.find(([id])=>id===style)?.[2]||'#8793b2';
  const phase=(time%5200),blink=['idle','focus','typing','read','think','record','attach'].includes(expression)&&phase>4750&&phase<4900;
  const laugh=expression==='laugh',angry=expression==='angry',sleep=expression==='sleep';
  const dance=expression==='dance',happy=expression==='happy'||laugh||dance,sad=expression==='sad',love=expression==='love',dizzy=expression==='dizzy';
  const positions=style==='cyclops'?[24]:[9,39];
  const px=Math.round(expression==='typing'?typingX+Math.sin(time/300):['think','attach','record'].includes(expression)?Math.sin(time/400)*2:['curious','surprised'].includes(expression)?Math.sin(time/280)*2:expression==='read'?pointer.x+Math.sin(time/400):expression==='idle'?pointer.x:0);
  const py=Math.round(['typing','focus','attach'].includes(expression)?2:expression==='read'?readingY:expression==='think'?-1:expression==='idle'?pointer.y:sad?2:0);
  positions.forEach((x,i)=>{
   const bounce=dance?Math.round(Math.sin(time/160+i*.9)*2):happy?Math.round(Math.abs(Math.sin(time/(laugh?75:110)))*(laugh?3:2)):angry?Math.round(Math.sin(time/80)):love?Math.round(Math.sin(time/180)):expression==='welcome'?Math.round(Math.sin(time/100)*Math.max(0,2-time/500)):sad?1:0;
   const y=8-bounce;
   const wink=expression==='wink'&&i===0&&(Math.floor(time/160)%3!==2);
   if(happy&&Math.floor(time/(laugh?140:200))%4!==3||blink||wink||sleep){
    if(happy){pixel(ctx,white,x+2,y+8,3,2);pixel(ctx,white,x+5,y+6,6,2);pixel(ctx,white,x+11,y+8,3,2);pixel(ctx,accent,x+3,y+12,3,1);pixel(ctx,accent,x+10,y+12,3,1);}
    else{pixel(ctx,ink,x+1,y+7,14,4);pixel(ctx,shadow,x+3,y+8,10,2);}
    if(laugh){const drop=Math.floor(time/90)%7;pixel(ctx,'#74d4ef',x+(i?16:-2),y+8+drop,2,3);pixel(ctx,'#d8faff',x+(i?16:-2),y+8+drop,1,1);}return;
   }
   if(style==='robot'){
    pixel(ctx,ink,x,y+1,16,14);pixel(ctx,'#375269',x+1,y+2,14,12);pixel(ctx,accent,x+3,y+4,10,8);pixel(ctx,ink,x+5+px,y+5+py,6,6);pixel(ctx,'#e6ffff',x+6+px,y+6+py,2,2);pixel(ctx,'#8bebed',x+1,y+2,2,2);
    if(love)heartPixels(ctx,x+4,y+5,'#ee628c');
    if(dizzy){const step=Math.floor(time/100)%4;pixel(ctx,ink,x+5,y+5,6,6);pixel(ctx,white,x+5+(step%2)*4,y+5+Math.floor(step/2)*4,2,2);}
   }else{
    const cat=style==='cat'||style==='demon';
    const shape=cat?[6,10,14,16,16,16,14,10,6]:[8,12,14,16,16,16,16,16,16,16,14,12,8];
    const shift=cat?3:1;
    shape.forEach((w,row)=>{const left=(16-w)/2;pixel(ctx,ink,x+left,y+shift+row,w,1);if(row>0&&row<shape.length-1)pixel(ctx,cat?accent:white,x+left+1,y+shift+row,w-2,1);});
    pixel(ctx,cat?'#899e42':shadow,x+4,y+shift+shape.length-3,8,1);
    if(style==='kawaii'&&!love&&!dizzy){
     pixel(ctx,ink,x+3,y+3,10,10);pixel(ctx,accent,x+4,y+10,8,3);pixel(ctx,'#fff8f3',x+4,y+4,3,3);pixel(ctx,'#fff8f3',x+10,y+8,2,2);
    }else if(love){heartPixels(ctx,x+4,y+5,'#ee628c');}
    else if(dizzy){
     const step=Math.floor(time/100)%4;pixel(ctx,accent,x+4,y+4,8,8);pixel(ctx,ink,x+6,y+6,4,4);pixel(ctx,white,x+5+(step%2)*4,y+5+Math.floor(step/2)*4,2,2);
    }else if(cat){pixel(ctx,ink,x+7+px,y+4,2,8);pixel(ctx,white,x+4,y+5,2,2);}
    else{
     const iris=style==='anime'?8:style==='cyclops'?9:6;
     pixel(ctx,accent,x+Math.round((16-iris)/2)+px,y+4+py,iris,8);
     pixel(ctx,ink,x+6+px,y+5+py,4,5);pixel(ctx,white,x+5+px,y+4+py,2,2);pixel(ctx,white,x+9+px,y+8+py,1,1);
    }
    if(style==='anime'){pixel(ctx,ink,x-1,y+5,2,2);pixel(ctx,ink,x+15,y+5,2,2);pixel(ctx,ink,x+3,y,10,1);}
    if(style==='demon'){pixel(ctx,'#cc5862',x+1,y+1,5,2);pixel(ctx,'#cc5862',x+9,y+1,5,2);}
   }
   if(sad){const drop=Math.floor(time/130)%8;pixel(ctx,'#66ccef',x+(i?2:12),y+13+drop,2,3);pixel(ctx,'#c8f6ff',x+(i?2:12),y+13+drop,1,1);pixel(ctx,ink,x+2,y,4,1);pixel(ctx,ink,x+10,y+1,4,1);}
   if(laugh){const drop=Math.floor(time/90)%7;pixel(ctx,'#74d4ef',x+(i?16:-2),y+8+drop,2,3);}
   if(angry){for(let step=0;step<3;step++){const xx=x+1+step*5,yy=y+(i?3-step:1+step);pixel(ctx,'#713e50',xx,yy+1,5,2);pixel(ctx,'#f48a82',xx,yy,5,2);}}
   if(['curious','welcome','excited','surprised'].includes(expression)){pixel(ctx,'#e9bf6c',x+7,y-5,2,3);pixel(ctx,'#fff2bd',x+7,y-1,2,1);}
   if(expression==='think'){pixel(ctx,shadow,x+2,y-2,4,1);pixel(ctx,shadow,x+10,y-1,4,1);}
  });
  if(love){const rise=Math.floor(time/180)%5;heartPixels(ctx,21,5-rise,'#ee779e');heartPixels(ctx,51,7-rise,'#f6a0bf');}
  if(dizzy){pixel(ctx,'#e1bb70',29,5,2,2);pixel(ctx,'#d0adfb',31,26,2,2);}
  if(expression==='record'){for(let i=0;i<4;i++){const height=2+Math.round((1+Math.sin(time/140+i))*2);pixel(ctx,'#ee829f',27+i*3,29-height,2,height);}}
  if(expression==='attach'){const lift=Math.round(Math.sin(time/200));pixel(ctx,'#ccb0f3',29,2-lift,6,4);pixel(ctx,'#ccb0f3',27,4-lift,10,5);pixel(ctx,'#514362',28,5-lift,8,3);}
  if(expression==='think'){const p=Math.floor(time/180)%3;for(let i=0;i<3;i++)pixel(ctx,i===p?'#eed5a2':'#746581',28+i*3,3,2,2);}
  if(expression==='excited'){const step=Math.floor(time/130)%3;pixel(ctx,'#efd898',29,3,6,2);pixel(ctx,'#efd898',31,1,2,6);pixel(ctx,'#b9a0ea',24-step,25,2,2);pixel(ctx,'#f09ec0',39+step,26,2,2);}
  if(angry){const lift=Math.floor(time/150)%2;pixel(ctx,'#f48a82',29,1+lift,2,3);pixel(ctx,'#f48a82',31,3+lift,2,2);pixel(ctx,'#f48a82',34,1+lift,2,3);}
  if(sleep){const rise=Math.floor(time/260)%5;pixel(ctx,'#c7b5f2',29,7-rise,5,1);pixel(ctx,'#c7b5f2',32,8-rise,1,1);pixel(ctx,'#c7b5f2',31,9-rise,1,1);pixel(ctx,'#c7b5f2',30,10-rise,1,1);pixel(ctx,'#c7b5f2',29,11-rise,5,1);}
  if(dance){const rise=Math.round(Math.sin(time/180)*2);pixel(ctx,'#ddcaff',29,2+rise,2,5);pixel(ctx,'#ddcaff',31,2+rise,3,1);pixel(ctx,'#ddcaff',27,6+rise,4,2);}
  if(talking){const open=Math.floor(time/115)%3;pixel(ctx,ink,29,25,7,open+2);pixel(ctx,white,30,25,5,1);if(open)pixel(ctx,'#ed9fb7',31,27,3,open);}
  // A one-pixel dark contour and a stepped silver lower edge, like the reference.
  const out=target.getContext('2d');out.clearRect(0,0,64,32);out.imageSmoothingEnabled=false;
  const pixels=ctx.getImageData(0,0,64,32).data,occupied=[];
  for(let y=0;y<32;y++)for(let x=0;x<64;x++)if(pixels[(y*64+x)*4+3])occupied.push([x,y]);
  out.fillStyle='#9298ad';for(const [x,y] of occupied)out.fillRect(x+1,y+2,1,1);
  out.fillStyle='#0b0e19';for(const [x,y] of occupied)for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]])out.fillRect(x+dx,y+dy,1,1);
  out.drawImage(art,0,0);
 }
 function currentMood(now){if(now<until)return mood;if($('record-btn')?.dataset.voiceState==='recording')return 'record';if(document.activeElement?.id==='message-edit-input-v36')return 'think';if(musicPlaying)return 'dance';if(now<typingUntil)return 'typing';if(now<readingUntil)return 'read';if(document.activeElement===input)return 'focus';return remoteTyping?'curious':'idle';}
 function clearSpeech(){speechUntil=0;if(speech){speech.hidden=true;speech.textContent='';}stage?.classList.remove('pe-talking-v165');}
 function say(text){const now=performance.now();if(!text||!prefs.speech||!prefs.enabled||stage.hidden||now<speechUntil||now-lastSpeech<3000||isPet()&&window.exstraCompanion?.quiet())return false;lastSpeech=now;speechUntil=lastSpeech+4200;speech.textContent=text;speech.hidden=false;stage.classList.add('pe-talking-v165');if(isPet())renderPet();return true;}
 function reply(expression,text){
  const model=window.telechatPixelEmotionsV163,value=messageText(text),analysis=model?.analyze?.(value);
  const topic=analysis?.mood===expression?analysis.topic:expression,list=model?.replies?.[topic]||replies[expression];if(!list)return;
  // Keep only bounded, short-lived fingerprints, never the message itself.
  let fingerprint=2166136261;for(const char of value.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim())fingerprint=Math.imul(fingerprint^char.codePointAt(0),16777619);
  const now=performance.now(),id=topic+':'+(fingerprint>>>0);for(const [item,ts] of recentReplies)if(now-ts>=30000)recentReplies.delete(item);
  if(recentReplies.has(id))return;const count=replyCounts.get(topic)||0;
  const original=list[count%list.length],line=isPet()?window.exstraCompanion?.line(expression,original,count):null;
  if(say(line||original)){replyCounts.set(topic,count+1);recentReplies.set(id,now);if(recentReplies.size>32)recentReplies.delete(recentReplies.keys().next().value);}
 }
 function tick(now){
  if(!running)return;frame=requestAnimationFrame(tick);if(now-lastFrame<50)return;lastFrame=now;
  if(speechUntil&&now>=speechUntil)clearSpeech();
  const state=currentMood(now),pointer={x:look.x||Math.round(Math.sin(now/1900)*2),y:look.y};
  const talking=prefs.speech&&now<speechUntil;
  if(!stage.hidden){paintAura(stageAura,state);draw(canvas,prefs.style,state,now-moodStart,pointer,talking);}
  if(dialog?.open){const previewState=now<previewUntil?previewMood:state;paintAura(previewAura,previewState);draw(preview,prefs.style,previewState,now<previewUntil?now-previewStart:now-moodStart,pointer,talking);}
 }
 function hushPet(){if(!petVoiceUntil)return;petVoiceUntil=0;nimb?.silence();}
 function voiceBusy(){
  return musicPlaying||document.body.classList.contains('voice-call-full-v32')||
   !!document.querySelector('#voice-call-overlay.show,#voice-call-mini.show')||
   ['requesting','recording','stopping'].includes($('record-btn')?.dataset.voiceState)||
   !!(playingVoice?.isConnected&&!playingVoice.paused&&!playingVoice.ended);
 }
 function playPet(expression,demo=false){
  if(!isPet()||!prefs.petSound||document.hidden||nativeHidden||voiceBusy()||
   (demo?!dialog?.open:stage.hidden||dialog?.open))return;
  const length=nimb.speak(expression);
  if(length){petVoiceUntil=performance.now()+length;petVoicePreview=demo;renderPet();}
 }
 function canMovePet(){
  return isPet()&&!stage.hidden&&!document.hidden&&!nativeHidden&&owner===self()&&key===conversation()&&
   !document.querySelector('dialog[open],.side-panel.open,.modal-overlay.show,#voice-call-overlay.show,#voice-call-mini.show');
 }
 function wantsFlight(){return prefs.petFlight&&!drag?.away()&&canMovePet();}
 function applyPetSize(){
  const size=String(prefs.petSize/100);
  for(const host of [stage,dialog])if(host&&host.style.getPropertyValue('--nimb-size')!==size)host.style.setProperty('--nimb-size',size);
  const value=$('pe-pet-size-value-v224');if(value)value.textContent=prefs.petSize+'%';
 }
 function flyTo(row,expression){
  const flights=window.exstraNimbFlightV222;
  if(!flights?.celebrates(expression)||!wantsFlight()||!nimb.motionAllowed())return;
  air??=flights.create(stage,messages,wantsFlight);
  air?.request(row,expression,prefs.aura);
 }
 function renderPet(){
  const now=performance.now(),pet=isPet(),onscreen=!document.hidden&&!nativeHidden;
  const demo=pet&&onscreen&&!!dialog?.open,visible=pet&&onscreen&&!stage.hidden;
  if(petVoiceUntil&&(!prefs.petSound||!pet||(petVoicePreview?!demo:!visible||demo)))hushPet();
  else if(petVoiceUntil&&now>=petVoiceUntil)petVoiceUntil=0;
  if(petVoiceUntil&&voiceBusy())hushPet();
  if(speechUntil&&now>=speechUntil)clearSpeech();
  if(stage.dataset.character!==(pet?'pet':'eyes'))stage.dataset.character=pet?'pet':'eyes';
  if(pet)applyPetSize();
  canvas.hidden=pet;
  if(pet)stageAura.setAttribute('hidden','');
  if(visible&&!stagePet){
   const dock=canvas.parentElement;
   stagePet=nimb.make();canvas.after(stagePet);nimb.track(stagePet,dock);
   drag=window.exstraNimbDragV224?.create({stage,messages,dock,eligible:canMovePet,onGrab:()=>{air?.cancel();nimb.setFloat(stagePet,false);},
    onDrop:()=>renderPet(),react:expression=>react(expression,1700,true)});
  }
  if(drag?.away()&&!canMovePet())drag.reset();
  if(stagePet){
   stagePet.toggleAttribute('hidden',!visible);
   if(visible){
    const expression=currentMood(now),talking=now<speechUntil||!petVoicePreview&&now<petVoiceUntil;
    if(!drag?.away())nimb.paint(stagePet,expression,talking,prefs.aura);
    drag?.paint(expression,talking,prefs.aura);
   }
   nimb.setFloat(stagePet,visible&&!demo&&!drag?.away());
   if(!visible||demo)nimb.stop(stagePet);
  }
  if(demo&&!previewPet){previewPet=nimb.make();previewTouch.append(previewPet);nimb.track(previewPet,previewTouch);}
  if(previewPet){
   previewPet.toggleAttribute('hidden',!demo);
   if(demo){nimb.paint(previewPet,now<previewUntil?previewMood:'idle',petVoicePreview&&now<petVoiceUntil,prefs.aura);nimb.setFloat(previewPet,true);}
   else nimb.stop(previewPet);
  }
  if(air&&(!wantsFlight()||!nimb.motionAllowed()))air.cancel();
  let next=Infinity;
  if(visible)for(const moment of [until,typingUntil,readingUntil,speechUntil])if(moment>now)next=Math.min(next,moment);
  if(demo&&previewUntil>now)next=Math.min(next,previewUntil);
  if(petVoiceUntil>now)next=Math.min(next,petVoiceUntil);
  if(next===petDeadline)return;
  clearTimeout(petTimer);petDeadline=next;
  if(Number.isFinite(next))petTimer=setTimeout(()=>{petDeadline=0;renderPet();},Math.ceil(next-now)+1);
 }
 function react(expression,duration=1700,force=false){
  if(!owner||owner!==self()||!prefs.enabled||stage.hidden)return;
  const priority=value=>['love','sad','dizzy','angry','jealous'].includes(value)?4:['happy','laugh','wink'].includes(value)?3:['think','attach','excited','surprised','sleep'].includes(value)?2:1;
  if(!force&&expression!=='idle'&&performance.now()<until&&priority(mood)>priority(expression))return;
  mood=expression;moodStart=performance.now();until=moodStart+duration;stage.dataset.mood=expression;sync();
  if(isPet()&&!dialog?.open)nimb.bounce(stagePet,expression);
 }
 function resetConversation(){clearSpeech();hushPet();air?.cancel();drag?.reset();draftRival=false;lastSpeech=-Infinity;recentReplies.clear();clearTimeout(primeTimer);primeTimer=0;key=conversation();welcomePending=!!key;primed=false;seen.clear();mood='idle';until=typingUntil=readingUntil=0;remoteTyping=$('chat-status-text')?.classList.contains('typing')||false;stage.dataset.mood='idle';scheduleScan();}
 function sync(){
  const account=self();if(account!==owner){owner=account;read();replyCounts.clear();const player=window.telechatMusicV96?.getState?.();musicPlaying=!!player?.track&&!player.paused;resetConversation();if(dialog?.open)dialog.close();paintSettings();}
  const pet=isPet(),musicOpen=document.body.classList.contains('music-hub-open-v117');
  stage.classList.toggle('pe-has-aura-v158',prefs.aura&&!pet);dialog?.classList.toggle('pe-has-aura-v158',prefs.aura&&!pet);
  if(!prefs.aura){stageAura?.setAttribute('hidden','');previewAura?.setAttribute('hidden','');}
  if(key!==conversation())resetConversation();
  const phoneSuppressed=document.body.classList.contains('telechat-phone-v159')&&(document.body.classList.contains('telechat-mobile-cramped-v159')||musicOpen);
  // During history hydration each row can schedule a scan. Desktop navigation
  // sets display explicitly, so don't flush the layout of a partially built chat.
  const visible=!!owner&&prefs.enabled&&!phoneSuppressed&&!(pet&&musicOpen)&&!window.telechatComfortV167?.isFocused()&&!document.hidden&&!nativeHidden&&$('chat-screen')?.classList.contains('active')&&!!conversation()&&
   !active.hidden&&active.style.display!=='none'&&(!document.body.classList.contains('telechat-phone-v159')||active.getClientRects().length>0);
  const wasHidden=stage.hidden;if(wasHidden===visible)stage.hidden=!visible;
  if(visible&&(wasHidden||welcomePending)){welcomePending=false;scheduleScan();react('welcome',800);}
  if(!visible||!prefs.speech)clearSpeech();
  const shouldRun=!pet&&!document.hidden&&!nativeHidden&&(visible||dialog?.open);
  if(shouldRun&&!running){running=true;frame=requestAnimationFrame(tick);}
  if(!shouldRun&&running){running=false;cancelAnimationFrame(frame);frame=0;}
  if(nimb){
   const expanded=String(!!dialog?.open);
   if(canvas.parentElement.getAttribute('aria-expanded')!==expanded)canvas.parentElement.setAttribute('aria-expanded',expanded);
   if(pet||stagePet||previewPet)renderPet();
  }
  if(!visible){primed=false;seen.clear();}
  if(prefs.shake&&!(typeof window.DeviceMotionEvent?.requestPermission==='function'))motionAllowed=true;
  motion(prefs.shake&&motionAllowed&&visible);
 }
 function scan(){
  scanQueued=false;sync();if(stage.hidden)return;
  const rows=[];for(let row=messages.lastElementChild;row&&rows.length<12;row=row.previousElementSibling)if(row.classList.contains('msg'))rows.push(row);
  rows.reverse();
  const first=!primed;let flightRow=null,flightMood='';for(const row of rows){
   const source=row._messageSourceV136;if(!source)continue;
   const id=String(source.id||source.client_id||row.dataset.messageKeyV105||row.dataset.id||'');if(!id||seen.has(id))continue;seen.add(id);
   if(first||source.from_nick===owner||source.deleted||source.chat_key&&source.chat_key!==key||!Number.isFinite(Number(source.ts))||Math.abs(Date.now()-Number(source.ts))>30000)continue;
   const game=window.exstraPlay?.parse(source.text);
   if(game){
    if(game.ply===1&&game.b===owner&&game.actor===source.from_nick)window.dispatchEvent(new CustomEvent('exstra-play-result',{detail:{owner,result:'invite'}}));
    continue;
   }
   const expression=emotion(source.text);react(expression||'curious',expression?emotionDuration(expression):1500,!!expression);if(expression)reply(expression,source.text);
   if(window.exstraNimbFlightV222?.celebrates(expression)&&Math.abs(Date.now()-Number(source.ts))<=6000){flightRow=row;flightMood=expression;}
  }
  if(flightRow)flyTo(flightRow,flightMood);
  if(rows.length){primed=true;clearTimeout(primeTimer);primeTimer=0;}
  else if(!primeTimer){const initialKey=key;primeTimer=setTimeout(()=>{primeTimer=0;if(initialKey===key&&!stage.hidden)primed=true;},200);}
  if(seen.size>250)seen=new Set([...seen].slice(-150));
 }
 function scheduleScan(){if(scanQueued)return;scanQueued=true;queueMicrotask(scan);}
 function motion(enable){if(enable===motionOn)return;motionOn=enable;lastMotion=null;if(enable)window.addEventListener('devicemotion',onMotion);else window.removeEventListener('devicemotion',onMotion);}
 function onMotion(event){
  const a=event.accelerationIncludingGravity;if(!a||![a.x,a.y,a.z].every(Number.isFinite))return;
  if(lastMotion){const distance=Math.hypot(a.x-lastMotion.x,a.y-lastMotion.y,a.z-lastMotion.z);if(distance>19&&Date.now()-lastShake>2800){lastShake=Date.now();react('dizzy',2400);}}
  lastMotion={x:a.x,y:a.y,z:a.z};
 }
 async function shake(){
  if(prefs.shake){prefs.shake=false;save();return;}
  const account=owner;try{if(!prefs.shake&&typeof window.DeviceMotionEvent?.requestPermission==='function'){const allowed=await DeviceMotionEvent.requestPermission();if(account!==self())return;if(allowed!=='granted'){$('pe-shake-note-v155').textContent='Доступ не разрешён. Остальные анимации работают.';return;}}
   if(!window.DeviceMotionEvent){$('pe-shake-note-v155').textContent='На этом устройстве нет доступного датчика. Остальные анимации работают.';return;}
   motionAllowed=true;prefs.shake=!prefs.shake;save();
  }catch(_){$('pe-shake-note-v155').textContent='Не удалось включить датчик. Можно попробовать ещё раз.';}
 }
 function paintSettings(){
  if(!dialog)return;$('pe-enabled-v155').checked=prefs.enabled;
  const pet=isPet();
  dialog.dataset.character=pet?'pet':'eyes';
  $('pe-speech-v165').checked=prefs.speech;
  $('pe-aura-v158').checked=prefs.aura;dialog.classList.toggle('pe-has-aura-v158',prefs.aura&&!pet);
  if(nimb){
   $('pe-title-v155').textContent=pet?'Питомец Нимб':'Живые глазки';
   window.exstraCompanion?.mount(dialog,testMood);
   dialog.querySelector('.pe-preview-v155>span').textContent=pet?nimb.localSky().label+' · Нажми на каплю, чтобы она поплыла по инерции.':'Смотрят, радуются и переживают вместе с тобой';
   dialog.querySelector('.pe-catalog-v155').hidden=pet;
   dialog.querySelectorAll('[data-nimb-control],[data-pe-pet-demo]').forEach(node=>node.hidden=!pet);
   dialog.querySelectorAll('[data-pe-character]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.peCharacter===prefs.character)));
   $('pe-show-note-v221').textContent=pet?'Перетащи Нимба в чате. Esc возвращает его на место.':'Нажми на глазки в чате, чтобы изменить их';
   $('pe-pet-sound-v221').checked=prefs.petSound;
   $('pe-pet-flight-v222').checked=prefs.petFlight;
   $('pe-pet-size-v224').value=String(prefs.petSize);applyPetSize();
   $('pe-demo-sound-v221').disabled=!prefs.petSound;
   $('pe-details-label-v221').textContent=pet?'Искорки и детали':'Цветная обводка';
   $('pe-details-note-v221').textContent=pet?'Сердечки, нотки и другие детали эмоций':'Своя форма и цвет для каждой эмоции';
   $('pe-speech-label-v221').textContent=pet?'Реплики Нимба':'Реплики глазок';
   $('pe-shake-note-v155').textContent=pet?'Встряхни телефон — Нимб закружится.':'Встряхни телефон — глазки закружатся.';
  }
  preview.hidden=pet;
  if(pet){previewAura.setAttribute('hidden','');renderPet();}
  else{
   dialog.querySelectorAll('[data-pe-style] .pe-aura-v158').forEach(svg=>paintAura(svg,'idle',false));paintAura(previewAura,'idle',false);
   dialog.querySelectorAll('[data-pe-style]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.peStyle===prefs.style)));
   draw(preview,prefs.style,'idle',0);
  }
  $('pe-shake-v155').textContent=prefs.shake?'Встряска включена':'Включить встряску';$('pe-shake-v155').setAttribute('aria-pressed',String(prefs.shake));
 }
 function testMood(expression){
  previewMood=expression;previewStart=performance.now();previewUntil=previewStart+2600;
  if(isPet()){renderPet();nimb.bounce(previewPet,expression);playPet(expression,true);}
 }
 function ensureDialog(){
  if(dialog)return;dialog=document.createElement('dialog');dialog.id='pixel-eyes-dialog-v155';dialog.setAttribute('aria-labelledby','pe-title-v155');
  dialog.innerHTML='<header><div><small>МАЛЕНЬКИЙ ХАРАКТЕР ТВОЕГО ЧАТА</small><h2 id="pe-title-v155">Живые глазки</h2></div><button type="button" class="pe-close-v155" aria-label="Закрыть">×</button></header><div class="pe-preview-v155"><canvas width="64" height="32" aria-hidden="true"></canvas><span>Смотрят, радуются и переживают вместе с тобой</span></div><label class="pe-toggle-v155"><span>Показывать в чатах<small id="pe-show-note-v221">Нажми на глазки в чате, чтобы изменить их</small></span><input id="pe-enabled-v155" type="checkbox"></label><div class="pe-catalog-v155" role="group" aria-label="Внешность глазок"></div><div class="pe-motion-v155"><div><strong>Встряска телефона</strong><p id="pe-shake-note-v155">Встряхни телефон — глазки закружатся.</p></div><button type="button" id="pe-shake-v155"></button></div><footer>Выбор сохраняется для твоего аккаунта на этом устройстве.</footer>';
  document.body.append(dialog);preview=dialog.querySelector('.pe-preview-v155 canvas');
  const scene=document.createElement('div');scene.className='pe-scene-v158';preview.before(scene);scene.innerHTML=auraMarkup();scene.append(preview);previewAura=scene.querySelector('svg');
  const auraControl=document.createElement('label');auraControl.className='pe-toggle-v155';auraControl.innerHTML='<span><span id="pe-details-label-v221">Цветная обводка</span><small id="pe-details-note-v221">Своя форма и цвет для каждой эмоции</small></span><input id="pe-aura-v158" type="checkbox">';dialog.querySelector('.pe-toggle-v155').after(auraControl);
  $('pe-aura-v158').onchange=event=>{prefs.aura=event.target.checked;save();};
  const speechControl=document.createElement('label');speechControl.className='pe-toggle-v155';speechControl.innerHTML='<span><span id="pe-speech-label-v221">Реплики глазок</span><small>Текстовые реакции на фразы. Сообщения не отправляются на сервер ИИ.</small></span><input id="pe-speech-v165" type="checkbox">';auraControl.after(speechControl);
  $('pe-speech-v165').onchange=event=>{prefs.speech=event.target.checked;if(!prefs.speech)clearSpeech();save();};
  const catalog=dialog.querySelector('.pe-catalog-v155');styles.forEach(([id,label])=>{
   const button=document.createElement('button');button.type='button';button.dataset.peStyle=id;button.innerHTML='<div class="pe-mini-scene-v158">'+auraMarkup()+'<canvas width="64" height="32" aria-hidden="true"></canvas></div><span></span>';button.querySelector('span').textContent=label;draw(button.querySelector('canvas'),id,'idle',0);paintAura(button.querySelector('svg'),'idle',false);button.onclick=()=>{prefs.style=id;mood='idle';until=previewUntil=0;save();};catalog.append(button);
  });
  const demos=document.createElement('div');demos.className='pe-demos-v156';demos.setAttribute('role','group');demos.setAttribute('aria-label','Попробовать анимации');
  for(const [expression,label] of [['happy','Отправка'],['love','Сердечко'],['sad','Удаление'],['typing','Набор'],['record','Запись'],['dizzy','Встряска'],['angry','Злость'],['laugh','Смех'],['surprised','Удивление'],['sleep','Сон'],['dance','Танец']]){const button=document.createElement('button');button.type='button';button.dataset.peDemo=expression;button.textContent=label;button.onclick=()=>testMood(expression);demos.append(button);}
  catalog.after(demos);
  if(nimb){
   previewTouch=document.createElement('button');previewTouch.className='nimb-touch-v222';previewTouch.type='button';previewTouch.dataset.nimbControl='';
   previewTouch.setAttribute('aria-label','Погладить Нимба');previewTouch.onclick=()=>testMood('pet');scene.append(previewTouch);
   const choices=document.createElement('div');choices.className='pe-companions-v221';choices.setAttribute('role','group');choices.setAttribute('aria-label','Персонаж чата');
   choices.innerHTML='<button type="button" data-pe-character="eyes">'+eyeIcon+'Живые глазки</button><button type="button" data-pe-character="pet">'+nimb.mark+'Нимб</button>';
   dialog.querySelector('header').after(choices);
   choices.querySelectorAll('button').forEach(button=>button.onclick=()=>{
    const next=button.dataset.peCharacter;if(next===prefs.character)return;
    prefs.character=next;previewUntil=until=0;draftRival=false;clearSpeech();hushPet();save();
   });
   const sound=document.createElement('label');sound.className='pe-toggle-v155';sound.dataset.nimbControl='';
   sound.innerHTML='<span>Мини-озвучка<small>Короткие звуки при отправке и реакциях. Во время музыки, звонков и голосовых — без звука.</small></span><input id="pe-pet-sound-v221" type="checkbox">';
   speechControl.after(sound);$('pe-pet-sound-v221').onchange=event=>{prefs.petSound=event.target.checked;save();};
   const flights=document.createElement('label');flights.className='pe-toggle-v155';flights.dataset.nimbControl='';
   flights.innerHTML='<span>Редкие полёты<small>Иногда Нимб подхватывает каплю у сердечка, смеха или удивления. На обычные сообщения он реагирует на месте.</small></span><input id="pe-pet-flight-v222" type="checkbox">';
   auraControl.before(flights);$('pe-pet-flight-v222').onchange=event=>{prefs.petFlight=event.target.checked;save();};
   const size=document.createElement('label');size.className='pe-size-v224';size.dataset.nimbControl='';
   size.innerHTML='<span>Размер Нимба <output id="pe-pet-size-value-v224" for="pe-pet-size-v224">100%</output></span><input id="pe-pet-size-v224" aria-label="Размер Нимба" type="range" min="75" max="125" step="5">';
   dialog.querySelector('.pe-preview-v155').after(size);
   $('pe-pet-size-v224').oninput=event=>{prefs.petSize=cleanSize(event.target.valueAsNumber);applyPetSize();};
   $('pe-pet-size-v224').onchange=save;
   const sample=document.createElement('button');sample.type='button';sample.id='pe-demo-sound-v221';sample.className='pe-demo-sound-v221';sample.dataset.nimbControl='';sample.textContent='Проверить голос';sample.onclick=()=>testMood('surprised');sound.after(sample);
   const jealous=document.createElement('button');jealous.type='button';jealous.dataset.pePetDemo='jealous';jealous.textContent='Ревность';jealous.onclick=()=>testMood('jealous');demos.append(jealous);
  }
  $('pe-enabled-v155').onchange=event=>{prefs.enabled=event.target.checked;save();};$('pe-shake-v155').onclick=shake;
  dialog.querySelector('.pe-close-v155').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{previewUntil=0;sync();focusBefore?.isConnected&&focusBefore.focus({preventScroll:true});});
  dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();});
 }
 function open(){if(!self())return;drag?.reset();sync();ensureDialog();focusBefore=document.activeElement;paintSettings();if(!dialog.open)dialog.showModal();sync();}
 stage=document.createElement('section');stage.id='pixel-eyes-stage-v155';stage.hidden=true;
 stage.innerHTML='<button type="button" class="pe-character-v155" aria-haspopup="dialog" aria-label="Настроить персонажа" title="Настроить персонажа">'+auraMarkup()+'<canvas width="64" height="32" aria-hidden="true"></canvas></button><button type="button" class="pe-settings-v155" aria-haspopup="dialog" aria-label="Внешность персонажа" title="Внешность персонажа">'+eyeIcon+'</button>';
 active.insertBefore(stage,messages);canvas=stage.querySelector('canvas');stageAura=stage.querySelector('.pe-aura-v158');stage.querySelectorAll('button').forEach(button=>button.onclick=open);
 speech=document.createElement('span');speech.className='pe-speech-v165';speech.hidden=true;speech.setAttribute('role','status');speech.setAttribute('aria-live','polite');stage.querySelector('.pe-character-v155').after(speech);
 const settings=$('settings-panel');if(settings){const section=document.createElement('section');section.className='panel-section';section.id='pixel-eyes-settings-v155';section.innerHTML='<div class="panel-section-title">Живые глазки</div><button type="button" class="pe-settings-entry-v155">'+eyeIcon+'<span><strong>Персонаж чата</strong><small>Живые глазки, Нимб, анимации и звуки</small></span><span aria-hidden="true">›</span></button>';settings.append(section);section.querySelector('button').onclick=open;}
 input.addEventListener('input',()=>{
  sync();if(mood==='welcome')until=0;typingX=Math.max(-2,Math.min(2,Math.floor((input.selectionStart||input.value.length)%24/5)-2));typingUntil=input.value?performance.now()+1800:0;
  if(!isPet()||stage.hidden)return;
  const named=rival.test(messageText(input.value)),changed=named&&!draftRival;draftRival=named;
  if(changed)react('jealous',1450);else renderPet();
 });
 input.addEventListener('focus',()=>{sync();});
 input.addEventListener('blur',()=>{if(isPet())queueMicrotask(renderPet);});
 input.addEventListener('paste',event=>{if([...event.clipboardData?.items||[]].some(item=>item.kind==='file'))react('attach',1200);});
 document.addEventListener('pointermove',event=>{if(!running||stage.hidden||event.pointerType==='touch')return;const r=canvas.getBoundingClientRect();look={x:Math.max(-2,Math.min(2,Math.round((event.clientX-r.left-r.width/2)/110))),y:Math.max(-1,Math.min(1,Math.round((event.clientY-r.top-r.height/2)/130)))};},{passive:true});
 window.addEventListener('telechat-chat-action-v155',event=>{sync();const data=event.detail;if(!data||data.owner!==owner||data.key!==conversation())return;if(data.action==='send'){typingUntil=0;draftRival=false;}const detected=emotion(data.text),expression=data.action==='delete'?'sad':data.action==='edit'||data.action==='reaction'&&!data.text?'wink':detected||(data.action==='reaction'?'excited':'happy');react(expression,emotionDuration(expression),true);if(data.action==='send'&&detected)reply(detected,data.text);if(data.action==='send'||data.action==='reaction')playPet(expression);});
 window.addEventListener('telechat-message-sent-v164',event=>{
  const data=event.detail;if(data?.owner!==owner||data.key!==conversation()||!isPet())return;
  // Another message/draft can change Nimb's mood before the outgoing bubble is painted.
  flyTo(data.element,emotion(data.element?._messageSourceV136?.text));
 });
 if(nimb)new MutationObserver(renderPet).observe(stage,{attributes:true,attributeFilter:['data-nimb-away','data-nimb-drag-away']});
 window.addEventListener('telechat-music-state-v97',event=>{const next=event.detail?.playing===true;if(next===musicPlaying)return;musicPlaying=next;if(next)hushPet();sync();if(next)say('Поймал ритм)');});
 function observeFlag(id,name,expression){const node=$(id);if(!node)return;let was=node.classList.contains(name);new MutationObserver(()=>{const value=node.classList.contains(name);if(value&&!was)react(expression,1000);was=value;}).observe(node,{attributes:true,attributeFilter:['class']});}
 observeFlag('reply-bar','show','think');observeFlag('message-edit-overlay-v36','show','think');observeFlag('pending-media','show','attach');observeFlag('emoji-picker','open','excited');observeFlag('poll-modal','show','think');
 if($('record-btn'))new MutationObserver(()=>{if($('record-btn').dataset.voiceState==='requesting')react('curious',900);if(isPet())renderPet();}).observe($('record-btn'),{attributes:true,attributeFilter:['data-voice-state']});
 for(const type of ['wheel','touchmove'])messages.addEventListener(type,()=>{scrollIntentUntil=performance.now()+600;},{passive:true});
 messages.addEventListener('scroll',()=>{const now=performance.now();if(now<scrollIntentUntil){readingY=messages.scrollTop>lastScroll?1:-1;readingUntil=now+700;if(isPet()&&!stage.hidden)renderPet();}lastScroll=messages.scrollTop;},{passive:true});
 messages.addEventListener('play',event=>{if(event.target.matches?.('.voice-message audio')){playingVoice=event.target;hushPet();react('record',1800);}},true);
 for(const type of ['pause','ended','emptied'])messages.addEventListener(type,event=>{if(event.target===playingVoice)playingVoice=null;},true);
 new MutationObserver(scheduleScan).observe(messages,{childList:true});
 new MutationObserver(()=>{sync();scheduleScan();}).observe(active,{attributes:true,attributeFilter:['style','class']});
 if($('chat-screen'))new MutationObserver(sync).observe($('chat-screen'),{attributes:true,attributeFilter:['class','style']});
 if($('chat-status-text'))new MutationObserver(()=>{remoteTyping=$('chat-status-text').classList.contains('typing');if(isPet()&&!stage.hidden)renderPet();}).observe($('chat-status-text'),{attributes:true,attributeFilter:['class']});
 if(nimb){
  const observer=new MutationObserver(()=>{if(isPet())sync();});
  for(const id of ['voice-call-overlay','voice-call-mini'])if($(id))observer.observe($(id),{attributes:true,attributeFilter:['class']});
  observer.observe(document.body,{attributes:true,attributeFilter:['class','data-ui-motion-v184']});
 }
 document.addEventListener('visibilitychange',sync);window.addEventListener('pagehide',()=>{nativeHidden=true;sync();});window.addEventListener('pageshow',()=>{nativeHidden=false;sync();});window.addEventListener('telechat-native-visibility',event=>{nativeHidden=event.detail?.background===true;sync();});
 document.addEventListener('keydown',event=>{if(dialog?.open&&event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();dialog.close();}},true);
 window.telechatPixelEyesV155=Object.freeze({open,react,refresh:sync,celebrate:(expression,line)=>{if(!isPet()||!prefs.enabled)return;react(expression,2200,true);say(line);},getState:()=>({owner,enabled:prefs.enabled,style:prefs.style,shake:prefs.shake,aura:prefs.aura,speech:prefs.speech,character:prefs.character,petSound:prefs.petSound,petFlight:prefs.petFlight,petSize:prefs.petSize,petDragging:!!drag?.away(),talking:prefs.speech&&performance.now()<speechUntil,musicPlaying,mood:currentMood(performance.now()),running})});sync();scheduleScan();
})();
