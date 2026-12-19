/* Tiny chat adapter. Game engines are only imported when a player opens the arcade. */
(()=>{
 'use strict';
 const games={
  darts:['Дартс','Три броска в цель','◎',150],
  pool:['Бильярд','Три шара, пять ударов','❽',35],
  chess:['Шахматы','Ходы по переписке','♞'],
  duel:['Дуэль','Проверь реакцию','ϟ',3000]
 };
 const pattern=/^ExstraPlay:([a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}):(chess|pool|duel|darts):(\w{1,64}):(\w{1,64}):([1-9]\d{0,2}):([a-h][1-8][a-h][1-8][qrbn]?|0|[1-9]\d{0,3})$/;
 function parse(text){
  if(typeof text!=='string'||text.length>210||!text.startsWith('ExstraPlay:'))return;
  const match=pattern.exec(text);if(!match)return;
  const [,id,kind,a,b,n,value]=match;
  if(a===b||!(kind==='chess'?/^[a-h]/.test(value):+n<=2&&+value<=games[kind][3]))return;
  return {id,kind,a,b,ply:+n,value,actor:+n%2?a:b};
 }
 function summary(m){
  return games[m.kind][0]+' · '+(m.kind==='chess'?'Ход '+m.ply+' · '+m.value:(m.ply===1?'Вызов':'Ответ')+' · '+m.value+' очк.');
 }
 const render=window.renderMessageContent,preview=window.messagePreviewText;
 window.messagePreviewText=function(text,...rest){
  const m=parse(text);return m?'ExstraPlay · '+summary(m):preview.call(this,text,...rest);
 };
 window.renderMessageContent=function(text,...rest){
  const m=parse(text);if(!m)return render.call(this,text,...rest);
  return '<button type="button" class="xp-card" data-game="'+m.kind+'" data-play-id="'+m.id+'"><i aria-hidden="true">'+games[m.kind][2]+'</i><span><small>EXSTRAPLAY</small><b>'+summary(m)+'</b>Открыть партию ↗</span></button>';
 };
 let modal,body,session,turn=0,cleanup;
 const el=(tag,label,cls)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(label)n.textContent=label;return n;};
 function button(label,action,cls='xc-btn'){
  const b=el('button',label,cls);b.type='button';b.onclick=action;return b;
 }
 function reset(){
  ++turn;cleanup?.();cleanup=null;body.replaceChildren();modal.scrollTop=0;return turn;
 }
 const current=id=>id===turn&&modal?.open&&me?.nick===session.owner;
 function validChat(){
  return session.peer&&currentChat===session.peer&&me?.nick===session.owner&&!currentRoom&&session.peer!==session.owner&&
   !window.telechatIsBlockedV74?.(session.peer)&&canWriteCurrent();
 }
 function mount(){
  modal=el('dialog');modal.id='exstraplay-v268';modal.setAttribute('aria-labelledby','xp-title');
  const h=el('header'),box=el('div'),title=el('h2','ExstraPlay');title.id='xp-title';box.append(el('small','ИГРОВАЯ   /   EXSTRACHAT'),title);
  const exit=button('×',()=>modal.close(),'xc-close');exit.setAttribute('aria-label','Закрыть');
  h.append(box,exit);body=el('section');modal.append(h,body);document.body.append(modal);
  modal.addEventListener('close',()=>{if(!modal.open)reset();});
 }
 function open(m){
  if(!me?.nick||modal?.open)return;
  if(!modal)mount();
  session={owner:me.nick,peer:currentRoom?null:currentChat};modal.showModal();
  if(m)start(m,true);else home();
 }
 function home(){
  reset();const grid=el('div',null,'xp-grid');
  body.append(el('p',validChat()?'Сыграй для себя или вызови @'+session.peer+'. Без ставок и списаний.':'Тренировка без отправки сообщений. Для вызова открой личный чат.'),grid);
  for(const [kind,[name,hint,icon]] of Object.entries(games)){
   const tile=button('',()=>choose(kind),'xp-tile');tile.dataset.game=kind;
   tile.append(el('i',icon),el('strong',name),el('span',hint));grid.append(tile);
  }
 }
 function choose(kind){
  reset();const {owner:a,peer:b}=session;
  const game={id:crypto.randomUUID(),kind,a,b};
  body.append(button('‹ Все игры',home,'xc-link'),el('h3',games[kind][0]),
   el('p',kind==='chess'?'В тренировке играйте вдвоём за одной доской. В чате ты играешь белыми. Каждый ход отправляется после подтверждения.':'В тренировке результат видишь только ты. В вызове друг получит твой счёт после подтверждения и сможет ответить.'),
   button(kind==='chess'?'Играть на одном экране':'Тренировка',()=>start(game,false),'xc-btn subtle'));
  if(validChat())body.append(button('Вызвать @'+b,()=>start(game,true)));
 }
 function signature(m){return ['ExstraPlay',m.id,m.kind,m.a,m.b].join(':');}
 // Rebuild the game from ordered messages, never from the clicked card alone.
 async function read(m){
  if(!validChat()||![m.a,m.b].includes(session.owner)||![m.a,m.b].includes(session.peer))throw Error('Открой исходный личный чат.');
  const key=chatKey(m.a,m.b),prefix=signature(m)+':';
  const {data,error}=await sb.from('messages').select('id,chat_key,from_nick,text,deleted')
   .eq('chat_key',key).eq('deleted',false).like('text',prefix+'%').order('id',{ascending:true}).limit(1000);
  if(error)throw Error('Не удалось загрузить ходы. Проверь соединение.');
  const moves=[];
  for(const row of data||[]){
   if(row.deleted||row.chat_key!==key||!row.text?.startsWith(prefix))continue;
   const move=parse(row.text);if(!move||move.actor!==row.from_nick||move.ply!==moves.length+1)continue;
   moves.push(move.value);
  }
  if(m.ply&&moves.length<m.ply)throw Error('Партия недоступна. Возможно, один из ходов удалён.');
  return moves;
 }
 function announce(result,id){
  const key='exstra.play.result.'+session.owner+'.'+id;
  try{if(sessionStorage.getItem(key))return;sessionStorage.setItem(key,'1');}catch{}
  dispatchEvent(new CustomEvent('exstra-play-result',{detail:{owner:session.owner,result}}));
 }
 function score(m,moves){
  const [mine,theirs]=session.owner===m.a?moves:moves.slice().reverse();
  const outcome=mine===theirs?'draw':+mine>+theirs?'win':'lost';
  body.append(el('h3',({win:'Победа!',lost:'Победа @'+session.peer,draw:'Ничья'})[outcome]),
   el('p','Ты — '+mine+'  /  @'+session.peer+' — '+theirs,'xp-score'),button('Реванш',()=>choose(m.kind)));
  announce(outcome,m.id);
 }
 async function start(m,online){
  const id=reset(),loading=el('p','Открываем игру…');
  body.append(button('‹ Все игры',home,'xc-link'),el('h3',games[m.kind][0]),loading);
  const refresh=()=>start(m,online);
  try{
   const [engine,moves]=await Promise.all([import('./exstraplay-games-v268.js?v=268'),online?read(m):[]]);
   if(!current(id))return;
   loading.remove();
   const chess=m.kind==='chess',myTurn=!online||session.owner===(moves.length%2?m.b:m.a);
   if(!chess&&moves.length===2){score(m,moves);return;}
   if(!chess&&moves.length)body.append(el('p','@'+m.a+' · '+moves[0]+' очк.'));
   const stage=el('div',null,'xp-stage'),footer=el('div',null,'xp-foot');body.append(stage,footer);
   const wait=()=>footer.replaceChildren(el('p','Ожидаем ответ @'+session.peer),button('Обновить',refresh,'xc-btn subtle'));
   if(!myTurn&&!chess){wait();return;}
   function done(value){
    if(!current(id))return;
    if(!online){footer.replaceChildren(el('h3','Счёт: '+value),button('Ещё раз',refresh));return;}
    const copy=chess?'Отправить ход '+value:'Отправить '+(moves.length?'ответ':'вызов')+' · '+value+' очк.';
    const submit=button(copy+' → @'+session.peer,async()=>{
     if(!current(id)||submit.disabled)return;
     submit.disabled=true;stage.inert=true;
     const msg=signature(m)+':'+(moves.length+1)+':'+value;
     try{
      const latest=await read(m);if(!current(id))return;
      if(!validChat()||!parse(msg)||moves.join()!==latest.join())throw Error('Партия изменилась. Обнови позицию.');
      const sent=await window.telechatDeliveryV72.sendDirect(session.peer,msg);
      if(!current(id))return;
      if(!sent){footer.replaceChildren(el('p','Доставка не подтверждена. Проверь статус в чате.'));return;}
      if(!chess&&moves.length){footer.replaceChildren();score(m,[...moves,value+'']);return;}
      if(chess){start({...m,ply:moves.length+1},true);return;}
      footer.replaceChildren(el('p','Вызов отправлен!'),button('В чат',()=>modal.close()));
     }catch(e){if(current(id))footer.replaceChildren(el('p',e.message),button('Обновить',refresh));}
    });
    footer.replaceChildren(submit);
   }
   if(chess){
    const outcome=await engine.chess(stage,{moves,online,black:session.owner===m.b,myTurn,done,undo:()=>footer.replaceChildren()});
    if(!current(id))return;
    if(outcome&&online)announce(outcome,m.id);else if(!myTurn)wait();
   }else cleanup=engine[m.kind](stage,done);
  }catch(e){
   if(current(id)){loading.remove();body.append(el('p',e.message||'Не удалось открыть игру.'),button('Повторить',refresh));}
  }
 }
 const menu=document.getElementById('attachment-menu-v141');
 if(menu){
  const entry=button('',()=>{
   menu.hidden=true;document.getElementById('attach-button-v141')?.setAttribute('aria-expanded','false');open();
  },'xp-entry');
  entry.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M7 5h10q3 0 4 6l1 6q0 4-4 1l-3-3H9l-3 3q-4 3-4-1l1-6q1-6 4-6Z"/><path d="M8 8v5M5.5 10.5h5M15 11h.1M18 9h.1"/></svg><span>Игры · ExstraPlay</span>';
  menu.append(entry);
 }
 document.getElementById('messages')?.addEventListener('click',event=>{
  const card=event.target.closest('.xp-card[data-play-id]');if(!card)return;
  const source=card.closest('.msg')?._messageSourceV136,m=parse(source?.text);
  if(m&&source.from_nick===m.actor&&!source.deleted&&m.id===card.dataset.playId)open(m);
 });
 addEventListener('telechat-account-ready-v175',()=>{if(modal?.open&&session.owner!==me?.nick)modal.close();});
 window.exstraPlay=Object.freeze({parse,open:()=>open()});
})();
