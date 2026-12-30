/* Microsoft Fluent Emoji 3D (1ffb34c7), MIT: assets/emoji-fluent/LICENSE.
 * SVG wraps the local image for animation, not a second drawing. */
(()=>{
 'use strict';
 const catalog=window.exstraEmojiCatalogV182;
 if(!catalog)return;
 const markup=new Map(),decoded=new Map();
 const source=(id,size)=>'./assets/emoji-fluent/'+id+'-'+size+'.webp';
 // Keep only a small working set of visible thumbnails (48 × 80² × 4 bytes).
 function loadThumb(node){
  const image=node.querySelector('image[data-thumb]');
  if(!image)return;
  const src=image.dataset.thumb;image.removeAttribute('data-thumb');
  let bitmap=decoded.get(src);
  if(!bitmap){
   bitmap=new Image();bitmap.decoding='async';bitmap.src=src;
   if(decoded.size>=48)decoded.delete(decoded.keys().next().value);
  }
  decoded.delete(src);decoded.set(src,bitmap);
  const show=()=>{if(node.isConnected)image.setAttribute('href',src);};
  if(bitmap.complete&&bitmap.naturalWidth)show();
  else bitmap.decode().then(show,()=>{decoded.delete(src);show();});
 }
 function enlarge(span){
  const image=span.querySelector('image'),id=span.querySelector('[data-emoji-id]')?.dataset.emojiId;
  if(image&&byId.has(id))image.setAttribute('href',source(id,256));
 }
 function html(item,mode='large'){
  const key=item.id+':'+mode;
  if(!markup.has(key)){
   const image='<image '+(mode==='picker'?'data-thumb':'href')+'="'+source(item.id,mode==='large'?256:80)+'" width="100" height="100" pointer-events="none"/>';
   const body=item.id==='fire'?'<g data-emoji-part="flame">'+image+'</g>':image;
   markup.set(key,'<svg class="tele-emoji-art-v127 reaction-art-v126 exstra-emoji-art-v182" data-emoji-id="'+item.id+
    '" data-emoji-motion="'+item.motion+'" data-art-revision="fluent" viewBox="-3 -3 106 106" fill="none" aria-hidden="true" focusable="false">'+
    '<g data-emoji-part="body">'+body+'</g></svg>');
  }
  return markup.get(key);
 }
 const all=Object.freeze(catalog.all.map(item=>Object.freeze({
  ...item,color:item.id==='fire'?'#ff924e':item.group==='love'?'#f46b8d':'#ffcf43',
  get html(){return html(item);},get small(){return html(item,'small');},get thumbnail(){return html(item,'picker');}
 })));
 const byId=new Map(all.map(item=>[item.id,item]));
 function get(token){
  const item=catalog.get(token);
  if(!item)return;
  if(!item.legacy)return byId.get(item.id);
  if(token===item.token)return {...item,color:'#ffcf43',html:item.emoji};
 }
 // Cold offline cache: show the original symbol, never an empty message.
 if(typeof document!=='undefined')document.addEventListener('error',event=>{
  if(event.target.localName!=='image')return;
  const root=event.target.closest('.tele-emoji-art-v127[data-art-revision="fluent"]');
  const item=byId.get(root?.dataset.emojiId);
  if(item)root.replaceWith(document.createTextNode(item.emoji));
 },true);
 window.telechatEmojiArtV127=Object.freeze({all,loadThumb,enlarge,has3D:id=>byId.has(id),get});
})();
