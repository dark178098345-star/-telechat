/* Pure, bounded device-local auto-download policy. Never guesses Wi-Fi from "4g". */
(function(root){'use strict';
 const defaults=()=>({mode:'auto',background:'wifi',respectSaver:true,wifi:{image:true,video:false,file:false,maxMB:10},mobile:{image:false,video:false,file:false,maxMB:2}});
 function clean(raw){const value=raw&&typeof raw==='object'?raw:{},out=defaults();out.mode=['auto','wifi','mobile'].includes(value.mode)?value.mode:'auto';out.background=['off','wifi','any'].includes(value.background)?value.background:out.background;out.respectSaver=value.respectSaver!==false;for(const name of ['wifi','mobile']){const p=value[name]||{};for(const kind of ['image','video','file'])if(typeof p[kind]==='boolean')out[name][kind]=p[kind];if([1,2,5,10,20].includes(Number(p.maxMB)))out[name].maxMB=Number(p.maxMB);}return out;}
 function network(prefs,connection={},online=true){if(!online)return {profile:'mobile',known:false,offline:true,label:'Нет сети'};const type=String(connection.type||'').toLowerCase(),manual=prefs.mode!=='auto',profile=manual?prefs.mode:['wifi','ethernet'].includes(type)?'wifi':'mobile',known=manual||['wifi','ethernet','cellular'].includes(type);return {profile,known,offline:false,saving:!!connection.saveData&&prefs.respectSaver,label:manual?(profile==='wifi'?'Wi-Fi · выбран вручную':'Мобильная сеть · выбрана вручную'):type==='wifi'?'Wi-Fi':type==='ethernet'?'Проводная сеть':type==='cellular'?'Мобильная сеть':'Тип сети неизвестен · правила мобильной сети'};}
 function allows(prefs,network,kind,bytes){return !network.offline&&!network.saving&&['image','video','file'].includes(kind)&&prefs[network.profile][kind]===true&&Number.isFinite(bytes)&&bytes>0&&bytes<=prefs[network.profile].maxMB*1048576;}
 function kind(file){return file?.view==='image'&&/^image\/(jpeg|png|webp)$/.test(file.mime||'')?'image':/^video\//i.test(file?.mime||'')?'video':'file';}
 function backgroundAllowed(prefs,net,connection,phone){
  if(prefs.background==='off'||net.offline||net.saving||/^(slow-)?[23]g$/.test(connection?.effectiveType||''))return false;
  return prefs.background==='any'||net.profile==='wifi'||(!phone&&!net.known);
 }
 const api={defaults,clean,network,allows,kind,backgroundAllowed};if(typeof module==='object'&&module.exports)module.exports=api;else root.exstraMediaPolicyV179=Object.freeze(api);
})(typeof window!=='undefined'?window:globalThis);
