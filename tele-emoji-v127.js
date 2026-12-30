/* Render known Unicode emoji using local artwork, without changing stored text. */
(()=>{
 'use strict';
 const art=window.telechatEmojiArtV127;
 if(!art||typeof window.renderMessageContent!=='function')return;
 const emojiPattern=/\[ex182:[a-z0-9-]+\]|\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:[\uFE0E\uFE0F]|\p{Emoji_Modifier})*(?:\u200D\p{Extended_Pictographic}(?:[\uFE0E\uFE0F]|\p{Emoji_Modifier})*)*/gu;
 const candidates=/\p{Regional_Indicator}|\u20E3|\p{Extended_Pictographic}|\[ex182:/u;
 const before=window.renderMessageContent;
 function decorate(html,large=true){
  if(!candidates.test(html))return html;
  const template=document.createElement('template');template.innerHTML=html;
  const walker=document.createTreeWalker(template.content,NodeFilter.SHOW_TEXT),nodes=[];
  while(walker.nextNode())nodes.push(walker.currentNode);
  for(const node of nodes){
   if(node.parentElement?.closest('svg,script,style,button,a,code,pre,textarea,.tele-emoji-v127,.voice-message,.chat-gift-card'))continue;
   const text=node.nodeValue;let last=0,fragment=null;
   for(const match of text.matchAll(emojiPattern)){
    const item=art.get(match[0]);
    if(!item&&match[0].startsWith('[ex182:'))continue;
    if(!fragment)fragment=document.createDocumentFragment();
    fragment.append(document.createTextNode(text.slice(last,match.index)));
    if(!item||item.legacy){
     // Preserve Unicode graphemes (including flags and skin tones) without adding picker art.
     const glyph=item?.emoji||match[0];
     const span=document.createElement('span');span.className='tele-emoji-v127';span.dataset.teleEmoji=glyph;
     span.innerHTML='<span class="tele-emoji-art-v127 native-symbol" data-emoji-motion="pop"><span data-emoji-part="body"></span></span>';
     span.firstChild.firstChild.textContent=glyph;fragment.append(span);
     last=match.index+match[0].length;
     continue;
    }
    const span=document.createElement('span');span.className='tele-emoji-v127';span.dataset.teleEmoji=match[0];span.setAttribute('role','img');span.setAttribute('aria-label',item.label);span.title=item.label;
    const fallback=document.createElement('span');fallback.className='tele-emoji-text-v127';fallback.textContent=item.emoji;fallback.setAttribute('aria-hidden','true');span.append(fallback);span.insertAdjacentHTML('beforeend',item.small);fragment.append(span);last=match.index+match[0].length;
   }
   if(fragment){fragment.append(document.createTextNode(text.slice(last)));node.replaceWith(fragment);}
  }
  const plain=template.content.textContent.trim(),tokens=[...plain.matchAll(emojiPattern)];
  if(large&&tokens.length>0&&tokens.length<=3&&template.content.querySelectorAll('.tele-emoji-v127').length===tokens.length&&!plain.replace(emojiPattern,'').trim()&&template.content.querySelector('.tele-emoji-v127')&&[...template.content.children].every(node=>node.matches('.tele-emoji-v127,br'))){
   const run=document.createElement('span');run.className='tele-emoji-run-v127';run.append(...template.content.querySelectorAll('.tele-emoji-v127'));
   for(const span of run.children)art.enlarge(span);
   template.content.replaceChildren(run);
  }
  return template.innerHTML;
 }
 window.renderMessageContent=function(...args){return decorate(before.apply(this,args));};
 const plainText=text=>String(text).replace(/\[ex182:[a-z0-9-]+\]/g,token=>art.get(token)?.emoji||token);window.exstraEmojiPlainV182=plainText;
 const preview=window.messagePreviewText;if(typeof preview==='function')window.messagePreviewText=function(...args){return plainText(preview.apply(this,args));};
 window.telechatEmojiV127={decorate};
})();
