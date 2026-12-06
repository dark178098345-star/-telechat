/* An optional profile symbol. The wallet's verified Premium state controls FX. */
(()=>{
 'use strict';
 const prefix='__telechat_profile_v1__:';
 const symbols=new Map([
  ['female',{label:'Женский',path:'M8 12v7m-3-2.5h6',circle:[8,7.5,4.5]}],
  ['male',{label:'Мужской',path:'m11.2 8.8 6.3-6.3m-5 0h5v5',circle:[8,12,4.5]}]
 ]);
 const kind=value=>symbols.has(value)?value:'';
 const profile=raw=>{
  if(typeof raw==='string'&&raw.startsWith(prefix)){
   try{const data=JSON.parse(raw.slice(prefix.length));if(data&&typeof data==='object'&&!Array.isArray(data))return data;}catch(_){}
  }
  return {status:typeof raw==='string'?raw:''};
 };
 const read=raw=>kind(profile(raw).genderBadge);
 const panel=document.querySelector('#profile-panel .profile-fields-card');
 let options,editorOwner=null,nativeHidden=false;
 if(panel){
  const field=document.createElement('fieldset');field.className='profile-gender-options-v260';
  field.innerHTML='<legend>Значок пола</legend><div><label><input type="radio" name="profile-gender-v260" value="" checked><span>Не показывать</span></label><label><input type="radio" name="profile-gender-v260" value="female"><span>Женский</span></label><label><input type="radio" name="profile-gender-v260" value="male"><span>Мужской</span></label></div><p>Виден в карточке профиля. Лепестки и свечение — с Premium.</p>';
  panel.append(field);options=field.querySelectorAll('input');
 }
 function loadEditor(user){
  editorOwner=user;const selected=read(user?.status);
  for(const option of options||[])option.checked=option.value===selected;
 }
 function encode(packed,user){
   const selected=user&&editorOwner===user&&options?kind([...options].find(option=>option.checked)?.value):read(user?.status);
  const data=profile(packed);
  if(selected)data.genderBadge=selected;else delete data.genderBadge;
  if(Object.keys(data).every(key=>key==='status'||key==='photo')&&!data.photo)return data.status||'';
  return prefix+JSON.stringify(data);
 }
 const ns='http://www.w3.org/2000/svg';
 function glyph(def){
  const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 20 21');svg.setAttribute('aria-hidden','true');
  const circle=document.createElementNS(ns,'circle'),[x,y,r]=def.circle;
  circle.setAttribute('cx',x);circle.setAttribute('cy',y);circle.setAttribute('r',r);
  const path=document.createElementNS(ns,'path');path.setAttribute('d',def.path);
  svg.append(circle,path);return svg;
 }
 function paint(handle,user){
  if(!handle)return;
  const selected=read(user?.status),existing=handle.querySelector(':scope > .profile-gender-badge-v260');
  if(existing?.dataset.gender===selected)return;
  existing?.remove();if(!selected)return;
  const def=symbols.get(selected),badge=document.createElement('span'),fx=document.createElement('span');
  badge.className='profile-gender-badge-v260';badge.dataset.gender=selected;badge.setAttribute('role','img');
  badge.title=def.label+' значок';badge.setAttribute('aria-label',badge.title);
  fx.className='profile-gender-fx-v260';fx.setAttribute('aria-hidden','true');
  fx.append(document.createElement('i'),document.createElement('i'),document.createElement('i'));
  badge.append(fx,glyph(def));handle.append(badge);
 }
 function pause(){
  document.getElementById('view-profile-nick')?.toggleAttribute('data-gender-paused-v260',document.hidden||nativeHidden);
 }
 document.addEventListener('visibilitychange',pause);
 addEventListener('telechat-native-visibility',e=>{nativeHidden=e.detail?.background===true;pause();});
 addEventListener('telechat-account-ready-v175',()=>loadEditor(null));
 pause();
 window.exstraGenderBadgeV260=Object.freeze({loadEditor,encode,paint});
})();
