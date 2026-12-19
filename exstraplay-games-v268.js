/* On-demand local games. Scores are for friendly challenges, never for rewards. */
function node(parent,tag,text,cls){
 const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;
 if(tag==='button')n.type='button';
 parent.append(n);return n;
}
function surface(stage,w,h,description){
 const canvas=node(stage,'canvas');canvas.width=w;canvas.height=h;
 canvas.setAttribute('aria-label',description);canvas.tabIndex=0;
 return [canvas,canvas.getContext('2d')];
}
function disc(ctx,x,y,r,color){
 ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();
}
export function darts(stage,done){
 const status=node(stage,'p','Поймай центр прицелом: коснись мишени или нажми пробел.');
 const [board,c]=surface(stage,520,420,'Бросить дротик');
 const hits=[];let frame,score=0,elapsed=0,last=0,x=0,y=0;
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
 function draw(){
  c.fillStyle='#13162a';c.fillRect(0,0,520,420);
  ['#4c427e','#f1e3db','#9f4786','#fff4d6','#ee576d'].forEach((color,i)=>disc(c,260,210,185-i*37,color));
  for(const [a,b] of hits){disc(c,a,b,9,'#1f2032');disc(c,a,b,5,'#ffe099');}
  if(hits.length===3)return;
  c.lineWidth=3;c.strokeStyle='#281d44';c.beginPath();c.arc(x,y,16,0,Math.PI*2);c.stroke();
  c.strokeStyle='#4dffcc';c.beginPath();c.moveTo(x-19,y);c.lineTo(x+19,y);c.moveTo(x,y-19);c.lineTo(x,y+19);c.stroke();
 }
 function tick(t){
  if(last)elapsed+=Math.min(40,t-last);last=t;
  if(still){x=260+170*Math.sin(Math.floor(elapsed/520)*2.5+1);y=210;}
  else{x=260+174*Math.cos(elapsed*.0024);y=210+145*Math.sin(elapsed*.0048);}
  draw();frame=requestAnimationFrame(tick);
 }
 function shot(){
  if(hits.length===3||!last)return;
  const points=Math.max(0,50-10*Math.floor(Math.hypot(x-260,y-210)/37));
  score+=points;hits.push([x,y]);elapsed+=680;
  status.textContent=hits.length+' / 3   ·   +'+points+'   ·   Всего '+score;
  draw();if(hits.length===3){cancelAnimationFrame(frame);done(score);}
 }
 board.onclick=shot;board.onkeydown=e=>{if(e.code==='Space'){e.preventDefault();if(!e.repeat)shot();}};
 frame=requestAnimationFrame(tick);return ()=>cancelAnimationFrame(frame);
}
export function duel(stage,done){
 const status=node(stage,'p','Три раунда. Дождись зелёного сигнала. Фальстарт — ноль очков.');
 const pad=node(stage,'button','Начать','xp-pad');let timer,round=0,score=0,phase='idle',green;
 function arm(){
  phase='wait';pad.textContent='Жди…';pad.dataset.phase=phase;
  timer=setTimeout(()=>{phase='go';pad.dataset.phase=phase;pad.textContent='Жми!';green=performance.now();},1100+Math.random()*2350);
 }
 pad.onclick=()=>{
  if(phase==='idle'){arm();return;}
  if(phase==='end')return;
  const ms=Math.round(performance.now()-green),points=phase==='go'?Math.max(0,1000-ms):0;
  score+=points;round++;clearTimeout(timer);
  status.textContent=round+' / 3 · '+(phase==='go'?ms+' мс':'Фальстарт')+' · Всего '+score;
  phase=round===3?'end':'idle';pad.dataset.phase=phase;
  pad.textContent=phase==='end'?'Финиш':'Дальше';if(phase==='end'){pad.disabled=true;done(score);}
 };
 function pause(){
  if(!document.hidden||phase==='end')return;
  clearTimeout(timer);phase='idle';pad.dataset.phase=phase;pad.textContent='Продолжить';
 }
 document.addEventListener('visibilitychange',pause);
 return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',pause);};
}
export function pool(stage,done){
 node(stage,'p','Оттяни кий от белого шара и отпусти. За шар — 10 очков, за оставшийся удар — 1, если стол очищен.');
 const [table,c]=surface(stage,560,320,'Бильярдный стол');
 const status=node(stage,'p'),holes=[[24,24],[280,20],[536,24],[24,296],[280,300],[536,296]];
 const balls=['#fff5dd','#ffbf4d','#ff6380','#a696ff'].map((color,i)=>({
  x:[135,340,390,390][i],y:[160,160,130,190][i],vx:0,vy:0,color,out:false
 }));
 let shots=5,frame=0,drag=null,last=0,acc=0,over=false;
 const cue=balls[0],count=()=>balls.slice(1).filter(b=>b.out).length;
 function paint(){
  c.fillStyle='#121926';c.fillRect(0,0,560,320);
  c.fillStyle='#177966';c.fillRect(20,20,520,280);
  for(const [x,y] of holes)disc(c,x,y,19,'#061a1c');
  for(const b of balls)if(!b.out){
   disc(c,b.x,b.y+3,13,'#0b5649');disc(c,b.x,b.y,13,b.color);disc(c,b.x-4,b.y-5,4,'#ffffff9c');
  }
  if(drag){
   c.lineWidth=4;c.strokeStyle='#f7cf82';c.beginPath();c.moveTo(cue.x,cue.y);c.lineTo(drag.x,drag.y);c.stroke();
   c.lineWidth=2;c.strokeStyle='white';c.setLineDash([6,6]);c.beginPath();c.moveTo(cue.x,cue.y);
   c.lineTo(cue.x+(cue.x-drag.x)*2,cue.y+(cue.y-drag.y)*2);c.stroke();c.setLineDash([]);
  }
  status.textContent='Забито: '+count()+' / 3   ·   Ударов: '+shots;
 }
 function step(){
  for(const b of balls)if(!b.out){
   b.x+=b.vx;b.y+=b.vy;b.vx*=.988;b.vy*=.988;
   if(holes.some(([x,y])=>Math.hypot(b.x-x,b.y-y)<22)){b.out=true;continue;}
   if(b.x<33||b.x>527){b.x=Math.max(33,Math.min(527,b.x));b.vx*=-.91;}
   if(b.y<33||b.y>287){b.y=Math.max(33,Math.min(287,b.y));b.vy*=-.91;}
  }
  for(let i=0;i<balls.length;i++)for(let j=i+1;j<balls.length;j++){
   const a=balls[i],b=balls[j];if(a.out||b.out)continue;
   const d=Math.hypot(a.x-b.x,a.y-b.y)||.001;if(d>=26)continue;
   const x=(a.x-b.x)/d,y=(a.y-b.y)/d,v=Math.min(0,(a.vx-b.vx)*x+(a.vy-b.vy)*y);
   a.vx-=x*v;a.vy-=y*v;b.vx+=x*v;b.vy+=y*v;
   const shift=(26-d)/2;a.x+=x*shift;a.y+=y*shift;b.x-=x*shift;b.y-=y*shift;
  }
 }
 function tick(t){
  acc+=Math.min(50,t-last);last=t;
  while(acc>=1000/120){step();acc-=1000/120;}
  if(balls.some(b=>!b.out&&Math.hypot(b.vx,b.vy)>.045))frame=requestAnimationFrame(tick);
  else{
   frame=0;
   for(const b of balls)b.vx=b.vy=0;
   if(cue.out){
    cue.out=false;cue.y=160;cue.x=135;
    while(balls.slice(1).some(b=>!b.out&&Math.hypot(b.x-cue.x,b.y-160)<27))cue.x+=30;
   }
   if(!shots||count()===3){over=true;done(count()*10+shots);}
  }
  paint();
 }
 function pointer(e){
  const r=table.getBoundingClientRect();
  drag={id:e.pointerId,x:(e.clientX-r.left)*560/r.width,y:(e.clientY-r.top)*320/r.height};paint();
 }
 table.onpointerdown=e=>{if(frame||over||drag)return;table.setPointerCapture(e.pointerId);pointer(e);};
 table.onpointermove=e=>{if(drag?.id===e.pointerId)pointer(e);};
 table.onpointercancel=()=>{drag=null;paint();};
 table.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return;
  pointer(e);const x=cue.x-drag.x,y=cue.y-drag.y;drag=null;
  const dist=Math.hypot(x,y);if(dist<8){paint();return;}
  const speed=Math.min(.055,9/dist);cue.vx=x*speed;cue.vy=y*speed;shots--;last=performance.now();frame=requestAnimationFrame(tick);
 };
 paint();return ()=>cancelAnimationFrame(frame);
}

export async function chess(stage,{moves,online,black,myTurn,done,undo}){
 const {Chess}=await import('./vendor/chess-1.4.0.mjs?v=268');
 // Local silhouettes avoid the application's emoji replacement and platform colour fonts.
 const game=new Chess(),symbols={
  p:'<path d="M10 24q5-6 4-10a5 5 0 1 1 4 0q-1 4 4 10Z"/>',
  n:'<path d="M9 24q1-5 8-10l-3-1-5 4-4-3 6-8 4-1 1-3q11 4 8 22Z"/><circle cx="13" cy="9" r=".8" fill="var(--edge)"/>',
  r:'<path d="M9 24l2-11-4-3V5h4v3h3V5h4v3h3V5h4v5l-4 3 2 11Zm2-11h10"/>',
  b:'<path d="M10 24l3-6q-10-4 3-15 13 11 3 15l3 6Zm3-6h6m-4-5 4-6"/>',
  q:'<path d="M10 24 5 9l7 6 4-10 4 10 7-6-5 15ZM9 20h14"/><circle cx="5" cy="8" r="1.6"/><circle cx="16" cy="5" r="1.6"/><circle cx="27" cy="8" r="1.6"/>',
  k:'<path d="M16 3v11m-3-8h6m-9 18C9 20 1 13 7 10q5-2 9 4 4-6 9-4c6 3-2 10-3 14Zm-1-4h14"/>'
 };
 const names={p:'пешка',n:'конь',b:'слон',r:'ладья',q:'ферзь',k:'король'};
 for(const s of moves){
  try{
   if(game.isGameOver())throw Error();
   const move=game.move({from:s.slice(0,2),to:s.slice(2,4),promotion:s[4]});
   if(move.lan!==s)throw Error();
  }catch{throw Error('Нарушена последовательность ходов. Проверь, не удалены ли сообщения.');}
 }
 const status=node(stage,'p'),board=node(stage,'div',null,'xp-board'),toolbar=node(stage,'div',null,'xp-choices');
 const squares=game.board().flatMap((row,i)=>row.map((_,j)=>'abcdefgh'[j]+(8-i)));
 if(online&&black)squares.reverse();
 const player=black?'b':'w';
 let selected='',targets=[],pending=false;
 function draw(){
  const side=game.turn()==='w'?'белых':'чёрных';
  status.textContent=game.isCheckmate()?'Мат. Победа '+(side==='белых'?'чёрных':'белых'):game.isGameOver()?'Ничья':
   (pending?'Подтверди ход':(online&&myTurn?'Твой ход · ':'')+'Ход '+side+(game.inCheck()?' · шах':''));
  board.replaceChildren();
  for(const [i,sq] of squares.entries()){
   const piece=game.get(sq),b=node(board,'button');
   b.dataset.sq=sq;b.classList.toggle('dark',(i+Math.floor(i/8))%2===1);
   if(piece){
    b.dataset.color=piece.color;b.dataset.piece=piece.type;
    b.innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true">'+symbols[piece.type]+'<path d="M9 24h14l2 4H7Z"/></svg>';
   }
   b.setAttribute('aria-label',sq+(piece?' · '+(piece.color==='w'?'Белые':'Чёрные')+' · '+names[piece.type]:''));
   if(sq===selected)b.classList.add('picked');
   if(targets.some(t=>t.to===sq))b.classList.add('legal');
   b.disabled=pending||!myTurn||game.isGameOver();
   b.onclick=()=>select(sq);
  }
 }
 function play(move){
  toolbar.replaceChildren();game.move(move);selected='';targets=[];
  if(online){
   pending=true;done(move.lan);
   node(toolbar,'button','Изменить ход','xc-link').onclick=()=>{
    game.undo();pending=false;toolbar.replaceChildren();undo();draw();
   };
  }
  draw();
 }
 function select(sq){
  toolbar.replaceChildren();const choices=targets.filter(t=>t.to===sq);
  if(choices.length===1){play(choices[0]);return;}
  if(choices.length>1){
   for(const move of choices)node(toolbar,'button',names[move.promotion],'xc-link').onclick=()=>play(move);
   return;
  }
  selected=selected!==sq&&game.get(sq)?.color===game.turn()?sq:'';
  targets=selected?game.moves({square:selected,verbose:true}):[];draw();
 }
 draw();
 if(game.isGameOver())return game.isCheckmate()?(game.turn()===player?'lost':'win'):'draw';
}
