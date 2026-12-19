/* A local companion. No message contents or chat history stored. */
(()=>{
 'use strict';
 const moods={soft:'Ласковый',play:'Озорной',quiet:'Тихий'};
 const lines={
  soft:{love:'Обнимемся?',laugh:'Улыбаюсь вместе с тобой',sad:'Я рядом ♡',happy:'Как же хорошо!',win:'Мы справились!',lost:'Ещё одну? Я за тебя!',draw:'Боевая ничья!',invite:'Тебя зовут играть!',gift:'Вот это красота!'},
  play:{love:'Лови сердечко!',laugh:'Ха! Ещё раз!',sad:'Давай я тебя обниму?',happy:'Ура-а!',win:'Чемпион у клавиатуры!',lost:'Даёшь реванш!',draw:'А вот и ничья!',invite:'Вызов! Принимаем?',gift:'Блестит! Дай посмотреть!'}
 };
 const gear={
  auto:['Сезон',''],
  off:['Без всего',''],
  crown:['Корона','<path d="M55 24 51 5 66 14 76 0 86 14 101 5 96 24Z" fill="#ffc473" stroke="#fff0b1" stroke-width="2"/><path d="M55 21Q76 16 96 21" stroke="#fff3c6" stroke-width="3" fill="none"/><path d="m76 8 5 6-5 5-5-5Z" fill="#9d76ed"/>'],
  phones:['Наушники','<path d="M28 50C22 -4 129 -4 124 50" fill="none" stroke="#514085" stroke-width="8"/><path d="M28 45C27 -2 127 -2 124 45" fill="none" stroke="#bfbaff" stroke-width="4"/><g fill="#524496" stroke="#c5c6ff" stroke-width="2.5"><rect x="17" y="40" width="17" height="31" rx="8" transform="rotate(-11 26 55)"/><rect x="118" y="40" width="17" height="31" rx="8" transform="rotate(11 126 55)"/></g><path d="M23 50l2 10m104-10-2 10" stroke="#74f6fb" stroke-width="3" stroke-linecap="round"/>'],
  flower:['Сакура','<g transform="translate(110 25)"><g fill="#ffb9d7" stroke="#f07fad" stroke-width="1.4">'+Array.from({length:5},(_,i)=>'<ellipse cy="-9" rx="6" ry="9" transform="rotate('+72*i+')"/>').join('')+'</g><circle r="5" fill="#fff1b5"/></g>']
 };
 const nick=()=>{try{return me?.nick||'';}catch{return '';}};
 let owner=null,prefs,controls,feedback,preview,score;
 const key=()=> 'exstra.nimb.v268.'+owner;
 function sync(){
  if(nick()===owner)return;
  owner=nick();let saved;
  try{saved=JSON.parse(localStorage.getItem(key()));}catch{}
  prefs={mood:Object.hasOwn(moods,saved?.mood)?saved.mood:'soft',gear:Object.hasOwn(gear,saved?.gear)?saved.gear:'auto',
    bond:Math.max(0,Math.min(100,Number(saved?.bond)||0)),last:saved?.last||{}};
  if(feedback)feedback.textContent='';refresh();
 }
 function save(){
  if(!owner||nick()!==owner)return;
  try{localStorage.setItem(key(),JSON.stringify(prefs));}catch{}
  refresh();
 }
 function dress(svg){
  sync();if(svg.dataset.outfit===prefs.gear)return;
  const base=svg.querySelector('.nimb-body');if(!base)return;
  svg.dataset.outfit=prefs.gear;base.querySelector('.nimb-gear')?.remove();
  const path=gear[prefs.gear][1];if(!path)return;
  const g=document.createElementNS('http://www.w3.org/2000/svg','g');
  g.setAttribute('class','nimb-gear');g.innerHTML=path;base.append(g);
 }
 function refresh(){
  document.querySelectorAll('.nimb-v221').forEach(dress);
  if(!controls)return;
  for(const b of controls.querySelectorAll('[data-trait]'))b.setAttribute('aria-pressed',String(prefs[b.dataset.trait]===b.value));
  score.value=prefs.bond;score.textContent=prefs.bond+' / 100';
  controls.querySelector('output').textContent=prefs.bond+' / 100';
  controls.querySelector('small').textContent=({soft:'Подбадривает и радуется вместе с тобой.',play:'Любит пошутить и зовёт на реванш.',quiet:'Общается мимикой, без реплик.'})[prefs.mood];
 }
 function bond(action){
  sync();const now=Date.now();
  if(!owner||now-Number(prefs.last[action]||0)<60000||prefs.bond>=100)return 0;
  prefs.last[action]=now;const n=Math.min(100-prefs.bond,action==='game'?5:2);prefs.bond+=n;save();return n;
 }
 function mount(dialog,demo){
  sync();preview=demo;
  if(controls){controls.hidden=dialog.dataset.character!=='pet';return;}
  controls=document.createElement('section');controls.className='nimb-care';controls.dataset.nimbControl='';
  controls.innerHTML='<div class="nc-head"><strong>Дружба с Нимбом</strong><output></output></div><progress max="100" aria-label="Дружба"></progress><div class="nc-actions"></div><p role="status"></p>';
  score=controls.querySelector('progress');feedback=controls.querySelector('p');
  function choice(name,fn){const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=fn;return b;}
  for(const [id,name,expression,reply] of [['feed','Угостить','love','Вкусно!'],['fun','Поиграть','dizzy','Ещё кружок!'],['pet','Погладить','pet','Мур-р…']]){
   controls.querySelector('.nc-actions').append(choice(name,()=>{
    const plus=bond(id);preview(expression);feedback.textContent=(prefs.mood==='quiet'?'♡':reply)+(plus?'  +'+plus+' к дружбе':'');
   }));
  }
  for(const [key,title,values] of [['mood','Характер',moods],['gear','Аксессуары',gear]]){
   const group=document.createElement('div');group.setAttribute('role','group');group.setAttribute('aria-label',title);
   const heading=document.createElement('strong');heading.textContent=title;controls.append(heading,group);
   for(const [id,label] of Object.entries(values)){
    const b=choice(Array.isArray(label)?label[0]:label,()=>{
     sync();prefs[key]=id;save();preview(id==='quiet'?'wink':id==='play'?'laugh':'love');
    });b.value=id;b.dataset.trait=key;group.append(b);
   }
   if(key==='mood')controls.append(document.createElement('small'));
  }
  dialog.querySelector('.pe-preview-v155').after(controls);controls.hidden=dialog.dataset.character!=='pet';refresh();
 }
 function reaction(event){
  const state=window.telechatPixelEyesV155?.getState();
  if(!state?.enabled||state.character!=='pet'||!event.detail||event.detail.owner!==nick())return;
  const type=event.type==='exstra-xrc-complete'?'gift':event.detail.result;
  if(!['win','lost','draw','gift','invite'].includes(type)||event.detail.op==='cancel')return;
  sync();if(['win','lost','draw'].includes(type))bond('game');
  window.telechatPixelEyesV155.celebrate?.(type==='lost'?'sad':type==='gift'?'love':type==='invite'?'surprised':'laugh',lines[prefs.mood]?.[type]);
 }
 for(const event of ['exstra-play-result','exstra-xrc-complete'])addEventListener(event,reaction);
 addEventListener('telechat-account-ready-v175',sync);
 window.exstraCompanion=Object.freeze({dress,mount,quiet(){sync();return prefs.mood==='quiet';},
  line(expression,fallback,count){sync();return count%2===0&&lines[prefs.mood]?.[expression]||fallback;}});
 sync();
})();
