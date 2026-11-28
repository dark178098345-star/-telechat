/* Chat link actions and the native Sites workspace. */
(()=>{'use strict';
 const desktop=window.telechatDesktop,available=!!desktop?.isDesktop&&typeof desktop.openBrowser==='function'&&desktop.browserVersion>=2;
 const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="4"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01m0 7.5h5m-2-2 2 2-2 2"/></svg>';
 const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function webUrl(value){if(typeof value!=='string'||value.length>2048)return '';try{const url=new URL(value);return ['http:','https:'].includes(url.protocol)&&!url.username&&!url.password?url.href:'';}catch(_){return '';}}
 async function open(value=''){if(!available){window.showToast?.('Нужна новая Windows-версия ExstraChat 1.4.0.');return;}const url=value?webUrl(value):'';if(value&&!url)return;try{const result=await desktop.openBrowser(url,'embedded');if(!result?.ok)window.showToast?.(result?.error||'Не удалось открыть раздел сайтов.');}catch(_){window.showToast?.('Не удалось открыть раздел сайтов. Попробуй ещё раз.');}}
 const previous=window.renderMessageContent;
 if(typeof previous==='function')window.renderMessageContent=function(text,...args){
  const content=previous.call(this,text,...args);
  if(typeof text!=='string'||!/:\/\//.test(text))return content;
  const media=window.unpackMedia?.(text),source=media?media.caption:/^__telechat_/i.test(text)?'':text;
  if(!source||typeof source!=='string')return content;
  const links=new Set();
  for(const match of source.matchAll(/(?:^|[\s([{"'«])((?:https?:\/\/)[^\s<>"'«»]+)/gi)){
   let candidate=match[1].replace(/[.,!;]+$/,'');
   for(const [left,right] of [['(',')'],['[',']'],['{','}']]){
    let balance=candidate.split(left).length-candidate.split(right).length;
    while(balance<0&&candidate.endsWith(right)){candidate=candidate.slice(0,-1);balance++;}
   }
   const url=webUrl(candidate);if(!url)continue;
   links.add(url);if(links.size>=3)break;
  }
  if(!links.size)return content;
  const label=available?'Открыть в ExstraChat':'Открыть ссылку',glyph=window.telechatIconsV125?.html('external')||'';
  return content+'<div class="chat-site-actions-v241">'+[...links].map(url=>{
   const host=new URL(url).host,copy=esc(label+(links.size>1?' · '+host:''));
   return '<a class="chat-site-open-v241" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer"'+(available?' data-site-open-v241':'')+'>'+glyph+'<span>'+copy+'</span></a>';
  }).join('')+'</div>';
 };
 if(!desktop?.isDesktop)return;
 document.getElementById('messages')?.addEventListener('click',event=>{const link=event.target.closest('a[data-site-open-v241]');if(!link)return;event.preventDefault();event.stopPropagation();void open(link.href);});
 const rail=document.querySelector('.section-rail-v109');
 if(rail&&!document.getElementById('browser-entry-v202')){const b=document.createElement('button');b.type='button';b.id='browser-entry-v202';b.className='browser-entry-v202';b.innerHTML=icon+'<span>Сайты</span>';b.title='Сайты · раздел с вкладками';b.onclick=()=>open();const music=rail.querySelector(':scope>.music-entry-v96');if(music)music.after(b);else rail.append(b);}
 const settings=document.getElementById('settings-home-v160');if(settings){const b=document.createElement('button');b.type='button';b.id='browser-settings-v202';b.innerHTML=icon+'<span><strong>Окно сайтов</strong></span><span aria-hidden="true">↗</span>';b.onclick=()=>open();settings.append(b);}
 window.exstraBrowserV202=Object.freeze({open});
})();
