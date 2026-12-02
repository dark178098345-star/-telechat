/* A single scene-local burst borrows CPU buffers; GPU buffers live only two seconds. */
(()=>{
 'use strict';
 const max=500,positions=new Float32Array(max*3),velocities=new Float32Array(max*3),spins=new Float32Array(max);
 const vtx='uniform float size; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=clamp(size*6./-p.z,2.,20.); }';
 const frag=`uniform vec3 tint;uniform float opacity;uniform bool heart;
 void main(){
  vec2 p=vec2(gl_PointCoord.x-.5,.5-gl_PointCoord.y);
  float d;
  if(heart){p=p*2.9-vec2(0.,.27);float a=p.x*p.x+p.y*p.y-1.;d=a*a*a-p.x*p.x*p.y*p.y*p.y;}
  else d=length(p)-.38;
  if(d>0.)discard;
  gl_FragColor=vec4(tint,opacity*smoothstep(0.,.13,-d));
 }`;
 function burst(T,scene,color,heart,small,scale){
  const dots=small?56:110,flakes=small?12:28,total=dots+flakes;
  for(let i=0;i<total;i++){
   const a=i*2.39996,force=.65+Math.random()*1.22,k=i*3;
   velocities[k]=Math.cos(a)*force;velocities[k+1]=Math.sin(a)*force*.75+.54;velocities[k+2]=(Math.random()-.5)*1.65;spins[i]=(Math.random()-.5)*11;
  }
  positions.fill(0,0,dots*3);
  const shape=new T.BufferGeometry(),attribute=new T.BufferAttribute(positions.subarray(0,dots*3),3).setUsage(T.DynamicDrawUsage);
  shape.setAttribute('position',attribute);
  const ink=new T.ShaderMaterial({vertexShader:vtx,fragmentShader:frag,uniforms:{tint:{value:new T.Color(color)},opacity:{value:1},size:{value:scale*(heart?10:7)},heart:{value:heart}},transparent:true,depthWrite:false});
  const points=new T.Points(shape,ink);points.frustumCulled=false;scene.add(points);
  const paper=new T.PlaneGeometry(.088,.047),paint=new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,depthWrite:false});
  const confetti=new T.InstancedMesh(paper,paint,flakes),dummy=new T.Object3D();confetti.frustumCulled=false;confetti.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(confetti);
  let ended=false;
  function dispose(){
   if(ended)return;ended=true;scene.remove(points,confetti);shape.dispose();ink.dispose();confetti.dispose();paper.dispose();paint.dispose();
  }
  return {dispose,update(t){
   if(t>=2){dispose();return false;}
   const opacity=Math.min(1,(2-t)*1.2);
   for(let i=0;i<total;i++){
    const k=i*3,x=velocities[k]*t,y=velocities[k+1]*t-.68*t*t,z=velocities[k+2]*t;
    if(i<dots){positions[k]=x;positions[k+1]=y;positions[k+2]=z;}
    else{dummy.position.set(x,y,z);dummy.rotation.set(t*spins[i],t*3+i,t*2);dummy.scale.setScalar(.95+Math.sin(i)*.22);dummy.updateMatrix();confetti.setMatrixAt(i-dots,dummy.matrix);}
   }
   attribute.needsUpdate=confetti.instanceMatrix.needsUpdate=true;ink.uniforms.opacity.value=opacity;paint.opacity=opacity;return true;
  }};
 }
 window.exstraGiftParticlesV257=Object.freeze({burst,max});
})();
