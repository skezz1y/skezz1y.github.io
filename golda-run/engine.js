"use strict";
async function makeScene(canvas) {
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:true});
 if(!gl)throw Error('Для игры нужен WebGL 2. Включи аппаратное ускорение в браузере.');
 const vs=`#version 300 es
 precision highp float;
 layout(location=0) in vec3 p;
 layout(location=1) in vec3 n;
 layout(location=2) in vec2 uv;
 layout(location=3) in vec3 color;
 layout(location=4) in float kind;
 layout(location=5) in float joint;
 layout(location=6) in float jaw;
 uniform sampler2D bones;
 uniform vec4 rig;
 uniform bool backdrop;
 uniform vec4 offset;
 uniform vec4 eye;
 uniform vec4 look;
 out vec3 P,N,C; out vec2 V; flat out int mode;
 mat4 bone(int frame){
  int i=frame*int(rig.x)+int(joint);
  return mat4(texelFetch(bones,ivec2(0,i),0),texelFetch(bones,ivec2(1,i),0),texelFetch(bones,ivec2(2,i),0),texelFetch(bones,ivec2(3,i),0));
 }
 void main(){
  if(backdrop){
   vec2 st=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
   gl_Position=vec4(2.*st-1.,0.,1.);
   V=vec2(st.x,1.-st.y);
   mode=-1;
   P=vec3(0.);N=vec3(0.,0.,1.);C=vec3(1.);
   return;
  }
  vec3 q=p; q.y+=jaw*rig.z;vec3 nn=n;
  if(rig.x>0.){
   int a=int(rig.y);
   mat4 m=bone(a)*(1.-fract(rig.y))+bone((a+1)%24)*fract(rig.y);
   q=(m*vec4(q,1.)).xyz;
   nn=transpose(inverse(mat3(m)))*n;
  }
  float a=offset.w;
  mat2 r=mat2(cos(a),-sin(a),sin(a),cos(a));
  q.xz=r*q.xz; nn.xz=r*nn.xz;
  P=offset.xyz+q*rig.w;N=normalize(nn);V=uv;C=color;mode=int(kind);
  vec3 f=normalize(look.xyz-eye.xyz),rt=normalize(cross(f,vec3(0,1,0))),up=cross(rt,f);
  vec3 d=P-eye.xyz;float z=dot(d,f);
  gl_Position=vec4(dot(d,rt)*look.w,dot(d,up)*eye.w,z*1.003-.09,z);
 }`;
 const fs=`#version 300 es
 precision highp float;
 uniform sampler2D atlas,sauna;
 uniform float aspect;
 uniform vec4 eye,people;
 uniform float boost,day;
 in vec3 P,N,C;in vec2 V;flat in int mode;out vec4 frag;
 void main(){
 if(mode==-1){
  // Keep the full room in the centre, with soft edges on wide screens.
  vec2 uv=vec2((V.x-.5)*aspect+.5,V.y);
  float edge=smoothstep(.43,.56,abs(uv.x-.5));
  vec2 wide=vec2(V.x,.5+(V.y-.5)/max(aspect,1.));
  vec3 walls=textureLod(sauna,wide,4.6).rgb*vec3(.75,.70,.65);
  vec3 room=texture(sauna,uv).rgb;
  vec3 lit=mix(room,walls,edge);
  frag=vec4(lit*vec3(1.055,1.,.945),1.);
  return;
 }
 vec3 n=normalize(N),e=normalize(eye.xyz-P),c=C;
 float side=dot(n,normalize(vec3(-.75,.65,.38)));
 float key=smoothstep(-.4,.85,side);
 float rim=pow(1.-clamp(dot(n,e),0.,1.),3.);
 float line=abs(fract((P.z+day+.44*P.y+.35*P.x)/3.7)-.5);
 float sun=1.-smoothstep(.2,.24,line);
 float a=1.;
 if(mode==1 || mode==2)c=texture(atlas,V).rgb;
 if(mode==2){
  vec2 u=(V*vec2(1536.,1024.)-vec2(508.,0.))/vec2(174.,438.);
  u=(u*vec2(127.,295.)+vec2(224.,45.))/554.;
  float m=smoothstep(.031,.052,abs(u.x-.516))*smoothstep(.405,.486,u.y);
  float l=smoothstep(.052,.085,abs(u.x-.516));
  vec3 base=vec3(.69,.31,.126)*(1.+.077*sin(u.x*872.+sin(u.y*15.))+.042*sin(u.x*1700.));
  c=mix(c,base,max(m,l));
 }
 vec3 light=mix(vec3(.63,.68,.78),vec3(1.13,1.02,.91),key)+vec3(.11,.085,.047)*sun;
 if(mode==1)light=mix(light,vec3(1.),.51);
 vec3 rgb=c*light+vec3(1.,.79,.52)*rim*max(0.,-.76*n.x+.54*n.y-.38*n.z)*.59;
 if(mode==3){
  float d=min(length((P.xz-people.xy)*vec2(1.45,.95)),length((P.xz-people.zw)*vec2(1.65,1.1)));
  rgb*=1.-.56*exp(-d*d*3.);
  rgb*=.86+.15*sun;
  rgb+=.075*sun*vec3(1.,.83,.56);
 }
 if(mode==4)rgb=c;
 if(mode==11){
  float cloud=smoothstep(.4,.96,sin(P.z*1.8+day+sin(P.y*6.))*.3+.6);
  rgb=mix(vec3(.52,.83,1.),vec3(1.,.994,.89),clamp(1.31-P.y*.26+.16*cloud,0.,1.));
 }
 if(mode==7){
  float glass=smoothstep(.82,.93,cos((P.z+.23*P.y+e.z*3.)*5.2));
  rgb=texture(atlas,V).rgb*vec3(.99,.967,.92)*(.94+.068*sun)+.025+vec3(.045,.054,.064)*glass;
 }
 if(mode==8){vec2 q=abs(V-.5);a=.38*(1.-smoothstep(.405,.50,max(q.x,q.y)));rgb=vec3(.08,.14,.16);}
 if(mode==5){a=.55*(1.-smoothstep(.1,1.,length(V-.5)*2.));rgb=vec3(.06,.045,.09);}
 if(mode==6)rgb+=.05*sin(P.x*173.+sin(P.y*8.)*.7)*c;
 if(mode==9){
  vec2 v=V*2.-1.;
  float tooth=1.-smoothstep(.19,.235,V.y+.10*v.x*v.x);
  float tongue=smoothstep(.72,.76,V.y-.21*v.x*v.x);
  rgb=mix(vec3(.156,.032,.069),vec3(.80,.283,.34),tongue);
  rgb=mix(rgb,vec3(.965,.89,.815),tooth)*(1.-.56*v.x*v.x);
 }
 if(mode==12)rgb=c*1.06+vec3(.45,.32,.07)*pow(max(0.,dot(n,e)),26.);
 if(mode<2 || mode==6)rgb+=vec3(1.,.69,.06)*boost*rim;
 float fog=smoothstep(7.,20.,length(eye.xyz-P));rgb=mix(rgb,vec3(.75,.86,.92),fog*.99);
 frag=vec4(rgb,a);
 }`;
 const program=gl.createProgram();
 function compile(type,src){
  const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
  gl.attachShader(program,shader);
 }
 compile(gl.VERTEX_SHADER,vs);compile(gl.FRAGMENT_SHADER,fs);
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 const loc=Object.fromEntries('eye look offset rig bones atlas day people boost backdrop sauna aspect'.split(' ').map(k=>[k,gl.getUniformLocation(program,k)]));
 gl.uniform1i(loc.bones,1);gl.uniform1i(loc.atlas,0);
 const bath=new Image();bath.src=asset("sauna.png");
 const photo=new Image();photo.src=asset("atlas.webp");
 const [groups,bytes]=await Promise.all([fetch(asset("scene.json")).then(x=>x.json()),fetch(asset('scene.dat')).then(x=>new Response(x.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),photo.decode(),bath.decode()]);
 gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bath);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.generateMipmap(gl.TEXTURE_2D);
 gl.uniform1i(loc.sauna,2);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,photo);
 gl.generateMipmap(gl.TEXTURE_2D);
 const ext=gl.getExtension('EXT_texture_filter_anisotropic');
 if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,4);
 gl.activeTexture(gl.TEXTURE1);
 // Store all keyframes in one compact RGBA32F texture per character.
 for(const mesh of Object.values(groups)){
  mesh.vao=gl.createVertexArray();gl.bindVertexArray(mesh.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(bytes,mesh.v,mesh.n*14),gl.STATIC_DRAW);
  let ofs=0;[3,3,2,3,1,1,1].forEach((len,k)=>{
   gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,len,gl.FLOAT,false,56,ofs);ofs+=4*len;
  });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(bytes,mesh.i,mesh.l),gl.STATIC_DRAW);
  if(mesh.joints){
   const count=mesh.joints*mesh.frames;
   mesh.tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,mesh.tex);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,4,count,0,gl.RGBA,gl.FLOAT,new Float32Array(bytes,mesh.poses,count*16));
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  }
 }
 gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 function draw(name,x,y,z,yaw=0,frame=0,mouth=0,size=1){
  const g=groups[name];gl.bindVertexArray(g.vao);
  if(g.tex)gl.bindTexture(gl.TEXTURE_2D,g.tex);
  gl.uniform4f(loc.rig,g.joints||0,frame%24,mouth,size);
  gl.uniform4f(loc.offset,x,y,z,yaw);
  gl.drawElements(gl.TRIANGLES,g.l,gl.UNSIGNED_INT,0);
 }
 function camera(x,y,z,tx,ty,lens){
  gl.uniform4f(loc.eye,x,y,z,lens);
  gl.uniform4f(loc.look,tx,ty,0,lens*canvas.height/canvas.width);
 }
 const min=Math.min,max=Math.max, sin=Math.sin;
 return (s,t)=>{
  const w=canvas.clientWidth,h=canvas.clientHeight,aspect=w/h,scale=min(devicePixelRatio||1,2,Math.sqrt(2350000/(w*h)));
  if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
   canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);gl.viewport(0,0,canvas.width,canvas.height);
  }
  const win=s.mode==='win'||s.mode==='entry'&&s.entry>=.51,portrait=aspect<.9,menu=s.mode==='menu',gap=s.gap;
  gl.clearColor(.75,.86,.92,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniform1f(loc.boost,!win && s.boost>0?.97:0);
  gl.uniform1f(loc.day,s.distance*.8416);
  if(win){
   // Draw an opaque background directly into the scene before the dancer.
   gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST);
   gl.uniform1f(loc.aspect,aspect);gl.uniform1i(loc.backdrop,1);
   gl.drawArrays(gl.TRIANGLES,0,3);
   gl.uniform1i(loc.backdrop,0);gl.enable(gl.DEPTH_TEST);
   const a=s.dance;
   if(s.mode==='entry'){
    const u=min(1,max(0,(s.entry-.78)/1.47)),z=(1-u)*-3.25;
    camera(0,1.42,5.1,0,1.13,min(2.12,aspect*4.32));
    draw('shadow',0,.02,z,0,0,0,1.1);draw('hero',0,.06,z,0,s.phase+u*79,0);return;
   }
   camera(0,1.42,5.1,0,1.13,min(2.12,aspect*4.32));
   draw('shadow',0,.02,0,0,0,0,1.12);draw('dance',0,.05,0,.19*sin(4*a),a*30,.53*Math.max(0,sin(a*15.71)));
   return;
  }
  const heroX=s.x,enemyX=s.enemy;
  if(menu)camera(-.29,1.78,5.65,0,1.51,min(2.25,aspect*3.4));
  else camera(-.14+heroX*.17,3.05,7.15,heroX*.23,1.01,min(2.35,aspect*3.09)*(s.boost>0?.94:1));
  gl.uniform4f(loc.people,heroX,0,enemyX,-gap);
  const scroll=s.distance%11.4;
  for(let i=-2;i<=1;i++){
   let z=11.4*i-scroll;
   if(z<-31||z>10)continue;
   draw('stairs',0,-z*.36,z);
  }
  for(const item of s.items){
   let z=item.z-s.distance;
   if(item.used || z>5.6 || z< -2)continue;
   const y=-z*.36;
   if(item.coin){
    draw('coin',item.x,y+.47+.065*sin(t*5+item.z),z,.82*sin(4*t+item.z));
   }else{
    draw('cone',item.x,y+.035,z);
   }
  }
  draw('chaser',enemyX,gap*.36,-gap,-.1,s.phase*.96+4);
  draw('hero',heroX,.043,0,s.lean,s.phase,s.mouth);
 };
}

