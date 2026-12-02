/* Procedural instruments, regalia and keepsakes. No external models or textures. */
(()=>{
 'use strict';
 const engine=window.exstraGiftWebGLV257;if(!engine)return;
 const PI=Math.PI;
 function steel(T,low,color,roughness=.36,metalness=.65,extra={}){
  return low?new T.MeshLambertMaterial({color,...extra}):new T.MeshStandardMaterial({color,roughness,metalness,...extra});
 }
 function mesh(T,parent,geometry,material,x=0,y=0,z=0){
  const m=new T.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m;
 }
 function ring(T,root,r,t,material,low){
  const m=mesh(T,root,new T.TorusGeometry(r,t,low?6:10,low?22:40),material);
  m.rotation.x=PI/2;return m;
 }
 function guitar(T,low){
  const root=new T.Group(),body=new T.Group(),seg=low?12:24;root.add(body);
  const shell=steel(T,low,0x854c40,.27,.21),rim=steel(T,low,0x30191b,.31,.29),wood=steel(T,low,0xd09865,.32,.18),dark=steel(T,low,0x241b26,.37,.26),silver=steel(T,low,0xcac8cf,.33,.63);
  root.rotation.z=-.43;root.position.y=-.07;
  const profile=(r,d)=>[new T.Vector2(.001,-d),new T.Vector2(r*.85,-d),new T.Vector2(r,-d*.43),new T.Vector2(r,d*.38),new T.Vector2(r*.88,d),new T.Vector2(.001,d)];
  for(const [r,d,y,sx,sy] of [[.66,.18,-.51,.97,.93],[.48,.15,.08,1,.95]]){
   const m=mesh(T,body,new T.LatheGeometry(profile(r,d),seg),shell,0,y);
   m.rotation.x=PI/2;m.scale.set(sx,1,sy);
   const cap=mesh(T,body,new T.SphereGeometry(1,seg,low?6:12),wood,0,y,.128);
   cap.scale.set(r*.94*sx,r*.88*sy,.075);
  }
  const rosette=mesh(T,body,new T.TorusGeometry(.205,.024,low?6:10,seg),rim,0,-.13,.201);
  mesh(T,body,new T.CircleGeometry(.185,seg),dark,0,-.13,.205);rosette.scale.y=.98;
  mesh(T,body,new T.BoxGeometry(.36,.105,.09),rim,0,-.70,.206);
  mesh(T,body,new T.BoxGeometry(.196,1.08,.15),dark,0,.64,.105);
  mesh(T,body,new T.BoxGeometry(.29,.34,.16),shell,0,1.27,.104).rotation.z=.115;
  const fret=new T.BoxGeometry(.18,.016,.021);
  for(let i=0;i<(low?5:8);i++)mesh(T,body,fret,silver,0,.26+i*.103,.191);
  const knob=new T.CylinderGeometry(.038,.038,.067,low?6:10);
  for(const side of [-1,1])for(let i=0;i<3;i++)mesh(T,body,knob,silver,side*.171,1.14+i*.082,.108).rotation.z=PI/2;
  const count=low?4:6,positions=new Float32Array(count*9),lines=new T.BufferGeometry(),indices=[];
  for(let i=0;i<count;i++)indices.push(i*3,i*3+1,i*3+1,i*3+2);
  lines.setIndex(indices);const attr=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);lines.setAttribute('position',attr);
  const strings=new T.LineSegments(lines,new T.LineBasicMaterial({color:0xf2e8cb}));strings.frustumCulled=false;body.add(strings);
  function update(t,active){
   for(let i=0;i<count;i++){const x=(i-(count-1)/2)*.021,k=i*9;
    positions[k]=x;positions[k+1]=-.69;positions[k+2]=.277;
    positions[k+3]=x+(active?Math.sin(t*39+i)*.006:0);positions[k+4]=.27;positions[k+5]=.222;
    positions[k+6]=x*.72;positions[k+7]=1.31;positions[k+8]=.19;
   }
   attr.needsUpdate=true;root.rotation.y=active?Math.sin(t*1.55)*.22:0;root.rotation.z=-.43+(active?Math.sin(t*1.03)*.05:0);
  }
  update(0,false);return {root,update,color:0xf0a977};
 }
 function crown(T,low){
  const root=new T.Group(),gold=steel(T,low,0xe4ac53,.29,.67),pale=steel(T,low,0xffdc82,.35,.61);
  const purple=steel(T,low,0x8b56dc,.23,.23,{emissive:0x6d2bd0,emissiveIntensity:.31});
  const ice=steel(T,low,0x60dacd,.26,.18,{emissive:0x0aa298,emissiveIntensity:.24}),s=low?6:12;
  root.rotation.x=.15;
  ring(T,root,.77,.115,gold,low).position.y=-.41;ring(T,root,.79,.045,pale,low).position.y=-.25;
  const cone=new T.ConeGeometry(.23,.91,s,1),gem=new T.SphereGeometry(.123,s,low?5:8);
  for(let i=0;i<6;i++){
   const a=i*PI/3,c=Math.cos(a),d=Math.sin(a);
   mesh(T,root,cone,gold,c*.69,.09,d*.69).rotation.set(d*.19,0,-c*.19);
   mesh(T,root,gem,i%2?purple:ice,c*.74,.56,d*.74);
   mesh(T,root,gem,i%2?ice:purple,c*.85,-.29,d*.85).scale.setScalar(.70);
  }
  return {root,color:0xf4c16d,update(t,active){
   root.rotation.y=active?t*.53:.27;
   ice.emissiveIntensity=.31+(active?Math.sin(t*3.7)*.26:0);purple.emissiveIntensity=.39+(active?Math.cos(t*4.5)*.32:0);
  }};
 }
 function heart(T,low){
  const root=new T.Group(),shape=new T.Shape();
  shape.moveTo(0,-.88);shape.bezierCurveTo(-.18,-.63,-1.06,-.10,-.94,.46);
  shape.bezierCurveTo(-.83,.94,-.28,1.03,0,.59);shape.bezierCurveTo(.28,1.03,.83,.94,.94,.46);
  shape.bezierCurveTo(1.06,-.10,.18,-.63,0,-.88);
  const geom=new T.ExtrudeGeometry(shape,{depth:.27,steps:1,bevelEnabled:true,bevelThickness:.14,bevelSize:.12,bevelSegments:low?1:4,curveSegments:low?6:15});
  geom.translate(0,-.03,-.135);
  mesh(T,root,geom,steel(T,low,0xdf3671,.26,.29,{emissive:0x75132f,emissiveIntensity:.21}));
  return {root,color:0xf86c9d,particle:'heart',update(t,active){
   const wave=Math.max(0,Math.sin(t*5.1));root.scale.setScalar(active?1+.074*wave**3:1);
   root.rotation.y=active?Math.sin(t*1.7)*.26:-.16;root.rotation.z=-.07;
  }};
 }
 function coins(T,low){
  const root=new T.Group(),bright=steel(T,low,0xffd16d,.27,.62),rim=steel(T,low,0xaf721d,.29,.62),stamp=steel(T,low,0xffe195,.34,.55);
  const s=low?12:28,cylinder=new T.CylinderGeometry(.45,.45,.088,s),edge=new T.CylinderGeometry(.48,.48,.057,s);
  const moon=new T.Shape();moon.moveTo(.16,.28);moon.bezierCurveTo(-.21,.36,-.35,-.12,-.06,-.28);
  moon.bezierCurveTo(.09,-.36,.26,-.21,.30,-.09);moon.bezierCurveTo(.02,-.22,-.15,.02,.16,.28);
  const crescent=new T.ShapeGeometry(moon,low?5:12),parts=[];
  for(let i=0;i<3;i++){
   const pivot=new T.Group();root.add(pivot);parts.push(pivot);
   mesh(T,pivot,cylinder,bright).rotation.x=PI/2;mesh(T,pivot,edge,rim).rotation.x=PI/2;
   const engraving=mesh(T,pivot,crescent,stamp,0,0,.046);engraving.rotation.z=.35;
   mesh(T,pivot,crescent,stamp,0,0,-.046).rotation.y=PI;
  }
  return {root,color:0xffd16e,update(t,active){
   for(let i=0;i<parts.length;i++){
    const m=parts[i],p=active?Math.min(1,Math.max(0,(t-i*.13)/.85)):1;
    m.position.set((i-1)*.54,(1-p*p)*1.65+(i===1?-.35:.28),i===1?.31:0);
    m.rotation.set(.11+i*.10,(i-1)*.45+(active?t*1.05+(1-p)*3.2:0),-.30+i*.31);
    m.scale.setScalar(i===1?1.15:.83);
   }
  }};
 }
 engine.register('void_guitar',guitar);engine.register('orbit_crown',crown);engine.register('nova_heart',heart);engine.register('coin',coins);
})();
