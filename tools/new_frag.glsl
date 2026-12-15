#version 300 es
precision highp float;
out vec4 fragColor;
uniform vec2  uRes;
uniform float uTime;

/* ═══ 轴测玻璃缸 · 无框通透版 ═══
   参考：真实轴测水族箱 + 像素水光影。玻璃仅细青切割面，无黑笼框。
   体积感来自：软阴影 + AO + 双面法线光照 + 次表面透光。 */

const vec3  BOX   = vec3(1.02, 0.80, 0.80);   // 缸体半尺寸
const float WALLY = 0.60;                      // 水面 y
const float SANDY = -0.52;                     // 底砂顶面基准 y
const vec3  LIGHT = vec3(-0.62, 0.70, 0.30);   // 主光（左上）

/* ── 有限色板：清澈蓝水体 + 翠绿草 + 蓝灰岩 + 暖砂 + 暖色鱼 ── */
const int NPAL = 40;
const vec3 PAL[40] = vec3[40](
  /* 0-3 背景 */ vec3(0.90,0.91,0.88), vec3(0.82,0.85,0.82), vec3(0.70,0.74,0.72), vec3(0.55,0.60,0.59),
  /* 4-6 深灰顶盖 */ vec3(0.10,0.12,0.13), vec3(0.17,0.19,0.20), vec3(0.26,0.29,0.30),
  /* 7-10 玻璃青边 */ vec3(0.32,0.72,0.70), vec3(0.50,0.86,0.82), vec3(0.70,0.94,0.90), vec3(0.86,0.98,0.95),
  /* 11-15 水体(浅→深) */ vec3(0.44,0.74,0.80), vec3(0.30,0.62,0.72), vec3(0.20,0.49,0.62), vec3(0.13,0.36,0.50), vec3(0.08,0.24,0.38),
  /* 16-18 光束 */ vec3(0.62,0.86,0.88), vec3(0.74,0.92,0.92), vec3(0.86,0.97,0.95),
  /* 19-22 岩石 */ vec3(0.28,0.34,0.34), vec3(0.38,0.45,0.44), vec3(0.50,0.57,0.54), vec3(0.62,0.68,0.63),
  /* 23-25 砂 */ vec3(0.52,0.47,0.36), vec3(0.66,0.60,0.45), vec3(0.78,0.71,0.53),
  /* 26-30 水草 */ vec3(0.12,0.34,0.22), vec3(0.18,0.48,0.28), vec3(0.26,0.62,0.34), vec3(0.38,0.74,0.42), vec3(0.54,0.84,0.52),
  /* 31-33 沉木 */ vec3(0.20,0.15,0.10), vec3(0.32,0.24,0.16), vec3(0.44,0.34,0.22),
  /* 34-36 鱼(橙/红/蓝) */ vec3(0.92,0.52,0.16), vec3(0.84,0.22,0.20), vec3(0.20,0.55,0.86),
  /* 37-39 气泡/高光/暗 */ vec3(0.88,0.96,0.98), vec3(0.98,0.99,0.96), vec3(0.05,0.14,0.20)
);

float g3(vec3 p);
vec3  snapOut(vec3 c, vec2 frag);

float bayer4(vec2 p){
  int idx = int(mod(floor(p.x),4.0)) + int(mod(floor(p.y),4.0))*4;
  float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
  return m[idx]/16.0;
}
float hash21(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);
}
float fbm(vec2 p){ float v=0.0,a=0.5; for(int i=0;i<4;i++){v+=a*noise(p);p*=2.03;a*=0.5;} return v; }
float sdBox(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.0))+min(max(q.x,max(q.y,q.z)),0.0);}
float sdEllipsoid(vec3 p,vec3 r){return (length(p/r)-1.0)*min(min(r.x,r.y),r.z);}
float sdCap(vec3 p,vec3 a,vec3 b,float r){vec3 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0);return length(pa-ba*h)-r;}
float sdTri(vec3 p,float r){ // 简化锥/三角截面（用八面体近似）
  return (abs(p.x)+abs(p.y)+abs(p.z)-r)*0.577;
}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}

/* 焦散：投射到底砂的可信光影 */
float caustic(vec2 p,float t){
  float v=0.0;
  for(int i=0;i<3;i++){
    float f=float(i)+1.0;
    vec2 q=p*(2.4+f*1.6)+vec2(t*(0.25+f*0.07),-t*0.18);
    v+=abs(sin(q.x+sin(q.y))+cos(q.y+cos(q.x+f)));
  }
  return pow(1.0-clamp(v/6.0,0.0,1.0),3.0);
}

/* ═══ 场景 SDF：返回 (距离, 材质ID) ═══
   1 砂 2 岩 3 草 4 沉木 5 鱼 */
vec2 mapScene(vec3 p,float t){
  vec2 res=vec2(1e5,0.0);

  /* 底砂 */
  float top=SANDY+0.05*fbm(p.xz*4.0);
  float mid=(top-BOX.y)*0.5, half=(top+BOX.y)*0.5;
  float sand=sdBox(p-vec3(0.0,mid,0.0),vec3(BOX.x-0.02,half,BOX.z-0.02));
  if(sand<res.x)res=vec2(sand,1.0);

  /* 岩石群：多面切割，体积转折明显 */
  float rk=sdEllipsoid(p-vec3(-0.44,-0.40,-0.28),vec3(0.15,0.15,0.14));
  rk=max(rk,dot(p-vec3(-0.38,-0.30,-0.16),normalize(vec3(0.7,0.5,0.4)))-0.19);
  rk=max(rk,dot(p-vec3(-0.38,-0.30,-0.16),normalize(vec3(-0.5,0.6,0.2)))-0.18);
  float r2=sdEllipsoid(p-vec3(0.42,-0.40,-0.24),vec3(0.12,0.12,0.11));
  r2=max(r2,dot(p-vec3(0.34,-0.34,-0.10),normalize(vec3(0.4,0.6,-0.5)))-0.16);
  rk=min(rk,r2);
  rk=min(rk,sdEllipsoid(p-vec3(0.05,-0.44,0.26),vec3(0.12,0.10,0.11)));
  rk=min(rk,sdEllipsoid(p-vec3(-0.62,-0.46,0.30),vec3(0.09,0.09,0.09)));
  if(rk<res.x)res=vec2(rk,2.0);

  /* 沉木：横卧的枝干（参考图左下） */
  float wood=sdCap(p,vec3(-0.75,SANDY+0.05,0.20),vec3(-0.35,SANDY+0.18,0.05),0.035);
  wood=min(wood,sdCap(p,vec3(-0.35,SANDY+0.18,0.05),vec3(-0.10,SANDY+0.10,-0.10),0.022));
  if(wood<res.x)res=vec2(wood,4.0);

  /* 密集水草：蕨类丛 + 细叶，前中后三层，随时间摆 */
  float sway=sin(t*0.9)*0.05;
  float gr=1e5;
  for(int i=0;i<22;i++){
    float fi=float(i);
    float ang=fi*2.399;
    float rad=0.14+0.045*fi;
    vec2 base=vec2(cos(ang)*rad,sin(ang)*rad*0.82);
    float h=0.55+0.45*hash21(vec2(fi,7.0));
    vec3 a=vec3(base.x,SANDY+0.02,base.y);
    vec3 b=vec3(base.x+sway+0.07*sin(fi*1.3),a.y+h*0.5,base.y+0.06*cos(fi*1.1));
    vec3 c=vec3(base.x+sway*1.8+0.13*sin(fi+1.0),a.y+h,base.y+0.12*cos(fi+0.7));
    gr=min(gr,sdCap(p,a,b,0.030));
    gr=min(gr,sdCap(p,b,c,0.022));
    // 羽状叶：沿茎对称短叶
    for(int j=0;j<3;j++){
      float fj=float(j);
      vec3 q=mix(b,c,0.25+fj*0.25);
      vec3 lf=vec3(q.x+0.13*(mod(fi,2.0)<1.0?1.0:-1.0),q.y+0.07,q.z+0.08*cos(fi+fj));
      gr=min(gr,sdCap(p,q,lf,0.016));
    }
  }
  // 前景高草
  gr=min(gr,sdCap(p,vec3(-0.88,SANDY,0.55),vec3(-0.80+sway,0.34,0.50),0.026));
  gr=min(gr,sdCap(p,vec3(0.86,SANDY,0.52),vec3(0.92-sway,0.28,0.48),0.024));
  if(gr<res.x)res=vec2(gr,3.0);

  /* 鱼群：椭球身 + 尾鳍，缓慢巡游（材质5） */
  float fish=1e5;
  for(int i=0;i<3;i++){
    float fi=float(i);
    float phase=t*(0.05+0.012*fi)+fi*0.42;
    float px=sin(phase)*0.55;
    float py=0.06+0.16*sin(fi*2.3)+0.03*sin(t*1.3+fi);
    float pz=-0.14+0.14*cos(fi*1.9);
    vec3 q=p-vec3(px,py,pz);
    float body=sdEllipsoid(q,vec3(0.068,0.034,0.026));
    float tail=sdEllipsoid(q-vec3(-0.075,0.0,0.0),vec3(0.026,0.034,0.010));
    fish=min(fish,min(body,tail));
  }
  if(fish<res.x)res=vec2(fish,5.0);

  return res;
}

vec3 normalAt(vec3 p,float t){
  vec2 e=vec2(0.004,0.0);
  return normalize(vec3(
    mapScene(p+e.xyy,t).x-mapScene(p-e.xyy,t).x,
    mapScene(p+e.yxy,t).x-mapScene(p-e.yxy,t).x,
    mapScene(p+e.yyx,t).x-mapScene(p-e.yyx,t).x));
}

/* 软阴影：向主光方向 march */
float softShadow(vec3 ro,vec3 rd,float tmin,float tmax){
  float res=1.0,t=tmin;
  for(int i=0;i<24;i++){
    float h=mapScene(ro+rd*t,0.0).x;
    res=min(res,10.0*h/t);
    t+=clamp(h,0.02,0.20);
    if(h<0.001||t>tmax)break;
  }
  return clamp(res,0.0,1.0);
}
/* 环境光遮蔽 */
float ao(vec3 p,vec3 n,float t){
  float occ=0.0,sca=1.0;
  for(int i=0;i<5;i++){
    float hr=0.02+0.05*float(i);
    vec3 aopos=p+n*hr;
    float dd=mapScene(aopos,t).x;
    occ+=-(dd-hr)*sca;
    sca*=0.72;
  }
  return clamp(1.0-1.6*occ,0.0,1.0);
}

/* 材质着色：体积光转折 = 漫反射 + 环境 + AO + 软阴影 + 高光 + 次表面 */
vec3 shade(vec3 p,vec3 n,float mat,float t,float depth,vec3 rd){
  vec3 L=normalize(LIGHT);
  float dif=clamp(dot(n,L),0.0,1.0);
  float sh=softShadow(p+n*0.01,L,0.02,1.6);
  float occ=ao(p,n,t);
  float bak=clamp(dot(n,normalize(vec3(0.4,-0.3,-0.6))),0.0,1.0); // 背光补光
  float spec=pow(clamp(dot(reflect(-L,n),-rd),0.0,1.0),18.0);
  vec3 col;

  if(mat<1.5){                          // 砂
    float topness=clamp(n.y,0.0,1.0);
    float g=mix(clamp((p.y+BOX.y)*1.4,0.0,1.0)*0.6+0.2,fbm(p.xz*9.0),topness);
    col=mix(PAL[24],PAL[25],g);
    col*=0.72+0.34*dif*sh;
    col+=caustic(p.xz,t)*topness*vec3(0.24,0.34,0.22)*sh*1.3;  // 焦散光影
    col*=occ;
  } else if(mat<2.5){                   // 岩石：硬面转折
    float g=fbm(p.xz*6.0+p.y*2.0);
    col=mix(PAL[21],PAL[22],g);
    float lit=0.55+0.55*smoothstep(0.05,0.95,dif)*sh;
    col*=lit;
    col=mix(col,PAL[22],spec*0.5*sh);
    col+=bak*PAL[18]*0.15;              // 背光冷补
    col*=occ*occ;
  } else if(mat<3.5){                   // 水草：实心翠绿 + 顶部亮 + 背面透光
    float up=clamp(n.y*0.5+0.5,0.0,1.0);
    // 用高度和横向位置做色阶，避免细管法线失真导致的灰色
    float v=fract(sin(dot(floor(p.xz*14.0),vec2(12.9,78.2)))*43758.5);
    col=mix(PAL[27],PAL[29],v*0.5+0.3);
    col=mix(col,PAL[30],up*0.45);          // 朝上的叶面更亮
    float trans=clamp(dot(-n,L),0.0,1.0);
    col+=trans*PAL[28]*0.25;               // 背面透光偏暖
    col*=0.78+0.30*dif;                    // 不乘阴影，保持明快
  } else if(mat<4.5){                   // 沉木
    float g=fbm(p.xz*8.0+p.y*4.0);
    col=mix(PAL[31],PAL[33],g);
    col*=0.45+0.55*dif*sh;
    col+=spec*0.2*PAL[33];
    col*=occ;
  } else {                              // 鱼：体积圆润 + 高光
    float up=clamp(n.y*0.5+0.5,0.0,1.0);
    col=mix(PAL[34],PAL[36],up);
    float band=step(0.5,fract(p.y*30.0));
    col=mix(col,PAL[35],band*0.25);
    col*=0.5+0.5*dif*sh;
    col+=spec*PAL[37]*0.6;
  }
  // 水体深度衰减
  if(mat<4.5||mat>4.5) col=mix(col,PAL[13],clamp(depth*(mat>1.5&&mat<2.5?0.12:0.24),0.0,0.5));
  return col;
}
float g3(vec3 p){return fbm(p.xz*8.0)+0.25*sin(p.y*18.0);}

vec2 boxHit(vec3 ro,vec3 rd,vec3 b){
  vec3 inv=1.0/rd,t0=(-b-ro)*inv,t1=(b-ro)*inv;
  vec3 tn=min(t0,t1),tf=max(t0,t1);
  return vec2(max(max(tn.x,tn.y),tn.z),min(min(tf.x,tf.y),tf.z));
}
vec3 boxNormal(vec3 p){
  vec3 d=BOX-abs(p);
  if(d.x<=d.y&&d.x<=d.z)return vec3(sign(p.x),0,0);
  if(d.y<=d.z)return vec3(0,sign(p.y),0);
  return vec3(0,0,sign(p.z));
}
vec3 env(vec3 d){
  float w=smoothstep(0.1,0.9,-d.x*0.5+d.y*0.95);
  vec3 c=mix(vec3(0.14,0.18,0.20),vec3(0.90,0.93,0.91),w);
  c+=pow(max(dot(d,normalize(vec3(-0.6,0.7,0.2))),0.0),24.0)*vec3(0.9,0.95,0.9);
  return c;
}

/* 水面：波纹法线 + 天光反射 + 台灯高光 */
vec3 waterSurface(vec3 wp,vec3 rd,float t){
  float w1=sin(wp.x*10.0+t*1.5)*0.5+sin(wp.z*12.0-t*1.2)*0.5;
  float w2=sin((wp.x+wp.z)*7.0+t*0.9);
  vec3 n=normalize(vec3(0.09*w1,1.0,0.09*w2));
  vec3 refl=reflect(rd,n);
  float fres=0.16+0.62*pow(1.0-max(dot(n,-rd),0.0),3.0);
  vec3 col=mix(PAL[12],env(refl),fres*0.75);
  col+=pow(max(dot(refl,normalize(LIGHT)),0.0),46.0)*PAL[38];
  col+=smoothstep(0.6,0.95,w1*0.5+0.5)*PAL[16]*0.3;
  return col;
}

/* 体积光束（god rays）：从上往下的半透明光柱 */
float godRay(vec3 p,float t){
  float band=0.0;
  for(int i=0;i<3;i++){
    float f=float(i);
    float x=p.x-0.35+0.22*f;
    float w=0.10+0.03*f;
    float ray=exp(-pow(x/w,2.0));
    ray*=smoothstep(SANDY,WALLY,p.y)*clamp((p.y-SANDY)*1.2,0.0,1.0);
    ray*=0.6+0.4*sin(t*0.5+f*2.0+p.z*3.0);
    band+=ray;
  }
  return band;
}

void render(vec2 frag){
  vec2 uv=(frag-0.5*uRes)/uRes.y;

  /* 正交轴测相机 */
  vec3 camDir=normalize(vec3(1.0,0.72,1.15));
  vec3 fwd=-camDir;
  vec3 right=normalize(cross(vec3(0,1,0),camDir));
  vec3 upv=cross(camDir,right);
  float ortho=1.28;
  vec3 ro=camDir*5.0+right*uv.x*ortho+upv*uv.y*ortho;
  vec3 rd=fwd;

  /* 背景：浅灰桌面 + 接触阴影 */
  vec3 bg;
  float floorY=-BOX.y-0.05;
  if(rd.y<-0.0001){
    float tf=(floorY-ro.y)/rd.y;
    if(tf>0.0){
      vec3 fp=ro+rd*tf;
      bg=mix(PAL[1],PAL[0],smoothstep(-3.0,2.0,fp.x+fp.z));
      bg*=1.0-0.18*(1.0-smoothstep(0.6,1.3,length(vec2(fp.x*0.9,fp.z*1.1))));
    }else bg=env(rd);
  }else bg=env(rd);

  vec2 tb=boxHit(ro,rd,BOX);
  if(tb.y<max(tb.x,0.0)){ snapOut(bg,frag);return; }
  float tN=max(tb.x,0.0),tF=tb.y;
  vec3 pN=ro+rd*tN;

  /* march 内部不透明体 */
  float t=tN+0.012,mat=0.0;
  for(int i=0;i<96;i++){
    vec3 p=ro+rd*t;
    vec2 h=mapScene(p,uTime);
    if(h.x<0.0022){mat=h.y;break;}
    t+=h.x*0.9;
    if(t>tF)break;
  }
  float tOpaque=(mat>0.5)?t:tF;
  vec3 col;

  if(mat>0.5){
    vec3 p=ro+rd*t;
    vec3 n=normalAt(p,uTime);
    col=shade(p,n,mat,uTime,t-tN,rd);
    col=mix(col,PAL[12],0.10);   // 前方水层
  }else{
    float thick=clamp((tOpaque-tN)*0.5,0.0,1.0);
    vec3 wt=mix(PAL[11],PAL[13],clamp((WALLY-pN.y)*0.45+0.30,0.0,1.0));
    col=mix(bg,wt,thick*0.72);
  }

  /* 体积光束：穿过水体的光柱（加色，越靠上越强） */
  if(mat<0.5||t>tN+0.3){
    vec3 mid=ro+rd*(tN+min(tOpaque-tN,0.9)*0.5);
    if(mid.y<SANDY)mid.y=SANDY+0.01;
    float gr=godRay(mid,uTime);
    col+=gr*PAL[16]*0.10;
  }

  /* 悬浮微粒（气泡/浮游）：屏幕稳定哈希点 */
  for(int i=0;i<18;i++){
    float fi=float(i);
    vec3 bp=vec3(hash21(vec2(fi,1.0))*1.8-0.9,
                 mod(hash21(vec2(fi,2.0))*2.0+uTime*(0.06+0.03*hash21(vec2(fi,5.0))),2.0)-0.6,
                 hash21(vec2(fi,3.0))*1.4-0.7);
    vec3 q=ro+rd*clamp(tN+0.4,tN,tF)-bp;
    float d=length(q);
    if(d<0.02)col=mix(col,PAL[37],0.7);
  }

  /* 水面 */
  if(rd.y<-0.0001){
    float tW=(WALLY-ro.y)/rd.y;
    if(tW>tN&&tW<tOpaque&&abs((ro+rd*tW).x)<BOX.x&&abs((ro+rd*tW).z)<BOX.z){
      vec3 wp=ro+rd*tW;
      col=mix(col,waterSurface(wp,rd,uTime),0.82);
    }
  }

  /* 玻璃：无框，仅边缘细青切割面 + 极淡菲涅尔 */
  float ndv=clamp(dot(boxNormal(pN),-rd),0.0,1.0);
  float fres=0.02+0.30*pow(1.0-ndv,5.0);
  col=mix(col,env(reflect(rd,boxNormal(pN))),fres*0.30);
  vec3 d=BOX-abs(pN);
  float s2=min(max(d.x,min(d.y,d.z)),max(min(d.x,d.y),d.z));
  float edge=1.0-smoothstep(0.0,0.030,s2);
  col+=edge*PAL[9]*0.38;               // 细青玻璃棱
  // 大片斜向窗光反光
  float wb=dot(pN.xy+pN.z*0.4,normalize(vec2(0.8,0.6)));
  float band=smoothstep(0.58,0.86,wb)*smoothstep(0.35,0.82,ndv);
  col+=band*PAL[10]*0.05;

  /* 顶部黑色灯盖（参考图长条顶灯，位于缸顶上方） */
  float hoodTop=BOX.y+0.02,hoodBot=BOX.y+0.16;
  if(rd.y<-0.0001){
    float tH=(hoodTop-ro.y)/rd.y;
    vec3 hp=ro+rd*tH;
    if(tH>tN&&abs(hp.x)<BOX.x+0.02&&abs(hp.z)<BOX.z*0.55){
      // 顶盖占据后方一半深度，形成长条
      col=mix(PAL[5],PAL[4],0.4+0.3*clamp(-rd.y*2.0,0.0,1.0));
      col+=pow(clamp(dot(boxNormal(pN),normalize(LIGHT)),0.0,1.0),8.0)*0.06;
    }
  }

  snapOut(col,frag);
}

void snapOut(vec3 c,vec2 frag){
  c+=(bayer4(frag)-0.5)*0.045;
  float best=1e9;vec3 o=c;
  for(int i=0;i<NPAL;i++){
    vec3 pc=PAL[i];float d=dot(c-pc,c-pc);
    if(d<best){best=d;o=pc;}
  }
  fragColor=vec4(o,1.0);
}
void main(){render(gl_FragCoord.xy);}
