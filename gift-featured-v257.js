/* Displays one explicitly featured gift; private wallet details never leave the feed RPC. */
(()=>{
 'use strict';
 const cache=new Map();let target='',sequence=0,tile;
 const clean=v=>/^[a-z0-9_]{1,64}$/.test(String(v||''))?String(v):'';
 const art=()=>window.exstraGiftArtV198;
 function draw(row){
  const card=document.getElementById('view-profile-name');
  if(window.exstraProfileGiftOrbitV233?.showFeatured(target,row)){tile?.remove();return;}
  if(!card||!row?.id||!art()?.ids().includes(row.id)){tile?.remove();return;}
  if(!tile){
   tile=document.createElement('div');tile.className='profile-featured-gift-v257';
   const image=document.createElement('span'),label=document.createElement('span');
   tile.append(image,label);
  }
  if(tile.dataset.art!==row.id){tile.dataset.art=row.id;tile.firstChild.innerHTML=art().html(row.id);}
  tile.lastChild.textContent=String(row.name||'Подарок').slice(0,100);
  if(card.nextElementSibling!==tile)card.after(tile);
  art().watch(tile);
 }
 async function show(user){
  const nick=target=clean(user?.nick),stamp=++sequence;if(!nick){tile?.remove();return;}
  const old=cache.get(nick);draw(old?.row);
  if(old&&Date.now()-old.at<60000)return;
  try{
   const result=await sb.rpc('exstra_featured_gift_v257',{p_nick:nick});
   if(stamp!==sequence||target!==nick||result.error)return;
   cache.delete(nick);cache.set(nick,{at:Date.now(),row:result.data});if(cache.size>36)cache.delete(cache.keys().next().value);
   draw(result.data);
  }catch(_){}
 }
 function invalidate(nick){cache.delete(nick);if(nick===target)show({nick});}
 addEventListener('telechat-account-ready-v175',()=>{show(null);cache.clear();});
 window.exstraFeaturedGiftV257=Object.freeze({show,invalidate});
})();
