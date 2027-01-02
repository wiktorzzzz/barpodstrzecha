/* Ulica w grze „Utrzymaj chłopa”: scena WebGL z zapasową wersją 2D */
(() => {
  'use strict';

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mod = (a, n) => ((a % n) + n) % n;
  const TAU = Math.PI * 2;
  // Powtarzalny „los” dla miejsca na ulicy
  const hash = (a, b) => {
    let h = Math.imul(a | 0, 374761393) ^ Math.imul((b | 0) + 77, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  /* ---------- shadery ----------
     Świat w metrach: X w bok, Y w górę, Z od kamery. Kamera stoi w (0, Hc, 0). S = Z − droga. */
  const VS = `
attribute vec3 aP; attribute vec2 aT; attribute vec4 aC;
uniform vec4 uC; uniform vec2 uS;
varying vec3 vP; varying vec2 vT; varying vec4 vC;
void main(){
  vP=aP; vT=aT; vC=aC;
  gl_Position=vec4(uC.x*aP.x+uS.x*aP.z, uC.z*aP.z+uC.y*(aP.y-uC.w)+uS.y*aP.z, 0., aP.z);
}`;
  const HEAD = `
precision highp float;
varying vec3 vP; varying vec2 vT; varying vec4 vC;
uniform vec4 uC; uniform float uD,uT,uZ;
const vec3 WARM=vec3(1.,.66,.33), FOG=vec3(.040,.046,.098), AMB=vec3(.070,.088,.170);
float fogF(float z){ return 1.-exp(-pow(max(z,0.)/55.,1.5)); }
vec3 tone(vec3 c){ return sqrt(clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.)); }
float wallU(float sx,float s){ return sx<0.?s/64.:.85-s/64.; }
vec3 skyC(float y){ return mix(FOG,vec3(.006,.010,.034),clamp(pow(max(y,0.)*1.5,.7),0.,1.)); }`;
  const LAMPS = `
vec3 lampP(float k){ return vec3(mod(k,2.)<.5?1.9:-1.9,4.2,6.4*k+1.5+uD); }
float lampW(float dz){ float w=max(0.,1.-dz*dz/92.16); return w*w; }`;

  const SKY = HEAD + `
uniform sampler2D uN; uniform vec2 uMoon;
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void main(){
  vec2 r=vec2(vP.x,vP.y-uC.w);
  vec3 c=skyC(r.y);
  c+=vec3(.16,.075,.035)*exp(-max(r.y,0.)*7.);
  vec2 d=r-uMoon; float l=length(d);
  float n=texture2D(uN,r*vec2(.5,.9)+vec2(uT*.0016,0.)).r*.62+texture2D(uN,r*vec2(1.3,2.3)+vec2(uT*.0031,.3)).r*.38;
  float cl=smoothstep(.44,.72,n)*smoothstep(-.02,.2,r.y);
  vec2 g=r*42.; vec2 id=floor(g); float h=h2(id);
  vec2 o=fract(g)-.5-.6*(vec2(h2(id+7.),h2(id+13.))-.5);
  float tw=.65+.35*sin(uT*(1.+h*3.)+h*60.);
  c+=vec3(.8,.9,1.)*step(.8,h)*smoothstep(.11,.0,length(o))*tw*(h-.7)*3.2*(1.-cl)*smoothstep(.02,.3,r.y);
  float m=smoothstep(.0505,.0485,l);
  float cr=texture2D(uN,d*2.6+.31).r;
  c=mix(c,vec3(1.25,1.12,.84)*(.52+.85*smoothstep(.3,.62,cr)),m*(1.-cl*.55));
  c+=vec3(.34,.33,.38)*exp(-l*11.)*(1.-m)*.55;
  c=mix(c,vec3(.030,.033,.066)+vec3(.30,.27,.25)*exp(-l*5.5)*(1.3-n),cl*.8);
  gl_FragColor=vec4(tone(c),1.);
}`;

  const GROUND = HEAD + LAMPS + `
uniform sampler2D uA,uM,uN,uF,uFE,uB,uBE;
uniform vec4 uE,uGa[4],uGb[4];
float capS(vec3 ro,vec3 rd,vec4 A,vec3 b,float k){
  vec3 ba=b-A.xyz,oa=ro-A.xyz;
  float od=dot(oa,rd),db=dot(rd,ba),bb=dot(ba,ba),ob=dot(oa,ba);
  vec2 t=vec2(-od*bb+db*ob,ob-od*db)/max(bb-db*db,1e-4);
  t.x=max(t.x,1e-4); t.y=clamp(t.y,0.,1.);
  float d=length(A.xyz+ba*t.y-ro-rd*t.x)-A.w;
  float s=clamp(k*d/t.x+.5,0.,1.);
  return s*s*(3.-2.*s);
}
float man(vec3 p,vec3 d,float k){
  return capS(p,d,uGa[0],uGb[0].xyz,k)*capS(p,d,uGa[1],uGb[1].xyz,k)*capS(p,d,uGa[2],uGb[2].xyz,k)*capS(p,d,uGa[3],uGb[3].xyz,k);
}
float capO(vec3 p,vec4 A,vec3 b){
  vec3 ba=b-A.xyz,pa=p-A.xyz; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);
  vec3 d=pa-h*ba; float l=max(length(d),A.w*.8);
  float o=1.-clamp(-d.y*A.w*A.w/(l*l*l),0.,1.); return o*sqrt(o);
}
void main(){
  vec3 P=vP; float S=P.z-uD, sx=P.x<0.?-1.:1.;
  vec3 a=texture2D(uA,vT).rgb, m=texture2D(uM,vT).rgb;
  float hx=texture2D(uM,vT+vec2(uE.x,0.)).r, hz=texture2D(uM,vT+vec2(0.,uE.y)).r;
  vec3 N=normalize(vec3((m.r-hx)*uE.z*sx,1.,(m.r-hz)*uE.w));
  float n1=texture2D(uN,vec2(P.x,S)/16.).r, n2=texture2D(uN,vec2(P.x+5.,S)/32.).g;
  float w=smoothstep(.55,.63,n1*.72+n2*.36-(m.r-.6)*.30);
  vec2 rp=texture2D(uN,vec2(P.x,S)*.25+uT*vec2(.021,.034)).rg-.5;
  N=normalize(mix(N,vec3(rp.x*.016,1.,rp.y*.022),w));
  float gl=mix(m.g,1.,w);
  vec3 alb=a*a*mix(1.,.42,w);
  vec3 V=vec3(0.,uC.w,0.)-P; float vd=length(V); V/=vd;
  float fr=.035+.965*pow(1.-max(dot(N,V),0.),5.);
  fr=mix(fr,.65,m.b);
  float sh=exp2(1.5+gl*7.5), sn=(sh+8.)*.04;
  bool nr=abs(P.z-uGa[0].z)<7.;
  float ao=1.;
  if(nr) ao=capO(P,uGa[0],uGb[0].xyz)*capO(P,uGa[1],uGb[1].xyz)*capO(P,uGa[2],uGb[2].xyz)*capO(P,uGa[3],uGb[3].xyz);
  vec3 dif=AMB*ao, spc=vec3(0.);
  float k0=floor((S-1.5)/6.4+.5);
  for(int i=-1;i<2;i++){
    vec3 L=lampP(k0+float(i))-P; float d2=dot(L,L); vec3 l=L/sqrt(d2);
    float q=17.*lampW(L.z)/d2;
    if(nr) q*=man(P,l,7.);
    float nl=max(dot(N,l),0.);
    dif+=WARM*(q*nl*l.y*l.y*l.y*1.05);
    spc+=WARM*(q*pow(max(dot(N,normalize(l+V)),0.),sh)*sn);
  }
  vec3 L=vec3(0.,2.5,uZ-.8)-P; float d2=dot(L,L); vec3 l=L/sqrt(d2);
  float q=34./(d2+10.);
  if(nr) q*=man(P,l,4.);
  dif+=vec3(1.,.58,.24)*q*(.25+.75*max(dot(N,l),0.));
  spc+=vec3(1.,.58,.24)*(q*pow(max(dot(N,normalize(l+V)),0.),sh)*sn);
  vec3 sl=texture2D(uFE,vec2(wallU(sx,S),.9),4.).rgb;
  dif+=sl*sl*3.4*exp(-(10.5-abs(P.x))*.34);
  // odbicie: elewacje, bar albo niebo
  vec3 R=reflect(-V,N); R.y=max(R.y,.015);
  float ss=R.x<0.?-1.:1., bi=(1.-gl)*6.+w*.7;
  float tw=(ss*10.5-P.x)/(ss*max(abs(R.x),.002)), tb=(uZ-P.z)/max(R.z,.01);
  vec3 H=P+R*tw; vec3 rc=skyC(R.y);
  vec2 uv=vec2(wallU(ss,H.z-uD),1.-clamp(H.y,0.,16.)/16.);
  vec4 fa=texture2D(uF,uv,bi); vec3 fe=texture2D(uFE,uv,bi).rgb;
  rc=mix(rc,mix(fa.rgb*fa.rgb*.3+fe*fe*2.2,FOG,fogF(H.z)),fa.a*step(H.y,16.));
  H=P+R*tb; uv=vec2(H.x/12.8+.5,1.-H.y/12.8);
  fa=texture2D(uB,clamp(uv,0.,1.),bi); fe=texture2D(uBE,clamp(uv,0.,1.),bi).rgb;
  float ib=step(abs(H.x),6.4)*step(H.y,12.8)*step(0.,tb)*step(tb,tw);
  rc=mix(rc,mix(fa.rgb*fa.rgb*.6+fe*fe*2.4,FOG,fogF(uZ)),fa.a*ib);
  if(nr) rc*=.25+.75*man(P,R,9.);
  vec3 c=alb*dif*(1.-m.b*.6)+spc*fr*.3+rc*fr*gl*gl*ao;
  gl_FragColor=vec4(tone(mix(c,FOG,fogF(P.z))),1.);
}`;

  const WALL = HEAD + LAMPS + `
uniform sampler2D uA,uM,uFE; uniform vec4 uE; uniform vec3 uNo,uTa;
void main(){
  vec4 t=texture2D(uA,vT);
  if(t.a<.004) discard;
  vec3 a=t.rgb/t.a, e=texture2D(uM,vT).rgb;
  float g=dot(a,vec3(.34)), gx=dot(texture2D(uA,vT+vec2(uE.x,0.)).rgb,vec3(.34)), gy=dot(texture2D(uA,vT+vec2(0.,uE.y)).rgb,vec3(.34));
  vec3 N=normalize(uNo+uTa*(g-gx)*uE.z*t.a+vec3(0.,(gy-g)*uE.z*t.a,0.));
  vec3 P=vP, dif=AMB*1.25; float S=P.z-uD, k0=floor((S-1.5)/6.4+.5);
  for(int i=-1;i<2;i++){
    vec3 L=lampP(k0+float(i))-P; float d=dot(L,L);
    dif+=WARM*(40.*lampW(L.z)/(d+8.)*max(dot(N,L)/sqrt(d)*.85+.15,0.));
  }
  if(uE.w>0.) dif+=vec3(1.,.62,.3)*(1.25*exp(-length(vec2(P.x*.24,(P.y-2.2)*.34)))+.14);
  else { vec3 s=texture2D(uFE,vec2(vT.x,.86),5.).rgb; dif+=s*s*3.*exp(-P.y*.3); }
  vec3 c=a*a*dif+e*e*1.9;
  gl_FragColor=vec4(tone(mix(c,FOG,fogF(P.z)))*t.a,t.a);
}`;

  // Kolor wierzchołka = światło; alfa < 0 – dodawana poświata, alfa > 1 – bez mgły
  const SPRITE = HEAD + `
uniform sampler2D uA;
void main(){
  vec4 t=texture2D(uA,vT);
  if(vC.a<0.){ gl_FragColor=vec4(t.rgb*vC.rgb*-vC.a,0.); return; }
  if(t.a<.004) discard;
  vec3 a=t.rgb/t.a;
  float al=t.a*min(vC.a,1.);
  gl_FragColor=vec4(tone(mix(a*a*vC.rgb,FOG,vC.a>1.?0.:fogF(vP.z)))*al,al);
}`;

  /* ---------- świat: co stoi na ulicy i jak jest oświetlone ---------- */
  const MAXQ = 1500, FAR = 90;
  const FOGC = [0.040, 0.046, 0.098];
  const makeWorld = (map) => {
    const buf = new Float32Array(MAXQ * 36);
    let n = 0;
    let D = 0, zBar = 20, T = 0;
    const la = [0, 0, 0], lb = [0, 0, 0];

    // Wierzchołki: lewy dolny, prawy dolny, prawy górny, lewy górny
    const quad = (ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, u0, v0, u1, v1, A, B, al) => {
      if (n >= MAXQ) return;
      let o = n++ * 36;
      const put = (x, y, z, u, v, c) => {
        buf[o++] = x; buf[o++] = y; buf[o++] = z; buf[o++] = u; buf[o++] = v;
        buf[o++] = c[0]; buf[o++] = c[1]; buf[o++] = c[2]; buf[o++] = al;
      };
      put(ax, ay, az, u0, v1, A);
      put(bx, by, bz, u1, v1, B);
      put(cx, cy, cz, u1, v0, B);
      put(dx, dy, dz, u0, v0, A);
    };
    // Płaski obrazek zwrócony do kamery
    const bb = (m, X, Y, Z, kx, ky, flip, c, al) => {
      const w = m[4] * kx, h = m[5] * ky, x0 = X - (flip ? 1 - m[6] : m[6]) * w;
      quad(x0, Y, Z, x0 + w, Y, Z, x0 + w, Y + h, Z, x0, Y + h, Z, flip ? m[2] : m[0], m[1], flip ? m[0] : m[2], m[3], c, c, al);
    };
    const flat = (m, X, Y, Z, wx, wz, c, al) => quad(X - wx / 2, Y, Z - wz / 2, X + wx / 2, Y, Z - wz / 2, X + wx / 2, Y, Z + wz / 2, X - wx / 2, Y, Z + wz / 2, m[0], m[1], m[2], m[3], c, c, al);
    // Pionowa ściana wzdłuż ulicy, od bliższego końca do dalszego
    const side = (m, X, Y, z0, z1, flip, A, B, al) => quad(X, Y, z0, X, Y, z1, X, Y + m[5], z1, X, Y + m[5], z0, flip ? m[2] : m[0], m[1], flip ? m[0] : m[2], m[3], A, B, al);

    const light = (X, Y, Z, k, out) => {
      const S = Z - D;
      const k0 = Math.round((S - 1.5) / 6.4);
      let q = 0;
      for (let i = -1; i < 2; i++) {
        const kk = k0 + i;
        const lx = (mod(kk, 2) ? -1.9 : 1.9) - X, ly = 4.2 - Y, lz = 6.4 * kk + 1.5 - S;
        const d2 = lx * lx + ly * ly + lz * lz;
        const w = Math.max(0, 1 - (lz * lz) / 92.16);
        q += ((22 * w * w) / (d2 + 3)) * (0.45 + 0.55 * Math.max(0, -lz / Math.sqrt(d2)));
      }
      const bz = zBar - 0.8 - Z;
      const b = 12 / (X * X + bz * bz + 12);
      out[0] = (0.095 + q + b) * k;
      out[1] = (0.118 + q * 0.68 + b * 0.58) * k;
      out[2] = (0.215 + q * 0.36 + b * 0.24) * k;
      return out;
    };
    const haze = (z) => Math.exp(-Math.pow(Math.max(z, 0) / 55, 1.5));
    const glow = (X, Y, Z, w, h, r, g, b, a) => {
      la[0] = r; la[1] = g; la[2] = b;
      bb(map.glow, X, Y - h / 2, Z, w, h, false, la, -a * haze(Z));
    };
    const shade = (X, Y, Z, wx, wz, a) => flat(map.shade, X, Y, Z, wx, wz, FOGC, a);

    /* lista rzeczy do narysowania w tej klatce; obiekty są używane ponownie */
    const pool = [];
    const list = [];
    let used = 0;
    const put = (t, X, Z, sd, h) => {
      const o = pool[used] || (pool[used] = {});
      used++;
      o.t = t; o.X = X; o.Z = Z; o.sd = sd; o.h = h;
      list.push(o);
    };
    const order = (a, b) => Math.abs(b.X) - Math.abs(a.X) || b.Z - a.Z;
    const SIGNS = [[0, 0], [10.4, 1], [20, 2], [32, 3], [52.4, 4]];
    const slots = (step, off, zMin, cb) => {
      for (let k = Math.ceil((zMin - D - off) / step); ; k++) {
        const Z = k * step + off + D;
        if (Z > 68) return;
        cb(k, Z);
      }
    };

    const collect = (o) => {
      used = 0;
      list.length = 0;
      slots(3.2, 1.5, 0.4, (j, Z) => {
        for (let sd = -1; sd < 2; sd += 2) {
          if (!(j & 1) && ((j / 2) & 1 ? -1 : 1) === sd) { put('lamp', 2.75 * sd, Z, sd, 0); continue; }
          const h = hash(j, sd);
          const v = hash(j + 9, sd);
          if (mod(j, 20) === 7 && sd > 0) put('pole', 2.86, Z, sd, v);
          else if (mod(j, 20) === 15 && sd < 0) { put('bench', -2.9, Z, sd, v); put('cat', -2.75, Z + 0.3, sd, 1); }
          else if (h < 0.24) put('bench', 2.9 * sd, Z, sd, v);
          else if (h < 0.36) put('bin', 2.9 * sd, Z, sd, v);
          else if (h < 0.62) { put('pot', 2.9 * sd, Z - 0.75, sd, v); put('pot', 2.9 * sd, Z + 0.75, sd, v); }
          else if (h < 0.84) { put('boll', 3.02 * sd, Z - 1, sd, v); put('boll', 3.02 * sd, Z + 0.3, sd, v); }
        }
      });
      slots(6.4, 2.6, -3, (k, Z) => {
        for (let sd = -1; sd < 2; sd += 2) if (hash(k, sd + 40) < 0.58) put('car', 7.35 * sd, Z, sd, hash(k, sd + 50));
      });
      slots(12.8, 6.2, 1, (k, Z) => {
        for (let sd = -1; sd < 2; sd += 2) if (hash(k, sd + 60) < 0.8) put('tree', 9 * sd, Z + hash(k, sd + 61) * 2, sd, hash(k, sd + 62));
      });
      SIGNS.forEach(([x0, i]) => {
        slots(64, x0 + 0.3, 2, (k, Z) => { if (i < 4) put('sign', -9.92, Z, -1, i); });
        slots(64, 54.4 - x0 - 0.3, 2, (k, Z) => put('sign', 9.92, Z, 1, i));
      });
      if (o.tram) put('tram', 5.3 * o.tram.sd, o.tram.z, o.tram.sd, 0);
      list.sort(order);
    };

    const P = {
      lamp: (o) => {
        const c = light(o.X, 2.6, o.Z - 0.3, 1.25, lb);
        bb(map.lamp, o.X, 0, o.Z, 1, 1, o.sd > 0, c, 1);
        const x = 1.9 * o.sd;
        const near = clamp((o.Z - 1) / 2, 0, 1);
        glow(x, 4.2, o.Z, 3, 3, 1, 0.68, 0.34, 0.62 * near);
        glow(x, 4.2, o.Z, 0.9, 0.9, 1, 0.93, 0.74, 0.9 * near);
        if (!o.h) {
          la[0] = 1; la[1] = 0.74; la[2] = 0.42;
          bb(map.cone, x, 0, o.Z, 4.6, 4.05, false, la, -0.5 * haze(o.Z) * near);
          if (o.Z < 26) {
            for (let i = 0; i < 2; i++) {
              const a = T * (2.1 + i) + o.Z + i * 2;
              glow(x + Math.sin(a) * 0.42, 4.1 + Math.sin(a * 1.7 + i) * 0.28, o.Z - 0.05, 0.1, 0.1, 1, 0.9, 0.7, 0.8);
            }
          }
        }
      },
      pole: (o) => bb(map.pole, o.X, 0, o.Z, 1, 1, false, light(o.X, 1.8, o.Z - 0.6, 1.1, lb), 1),
      bin: (o) => bb(map.bin, o.X, 0, o.Z, 1, 1, o.sd > 0, light(o.X, 0.6, o.Z, 1.3, lb), 1),
      boll: (o) => bb(map.boll, o.X, 0, o.Z, 1, 1, false, light(o.X, 0.6, o.Z, 1.3, lb), 1),
      pot: (o) => bb(o.h < 0.5 ? map.pot0 : map.pot1, o.X, 0, o.Z, 0.86, 0.86, o.h * 10 % 1 < 0.5, light(o.X, 0.8, o.Z, 1.2, lb), 1),
      cat: (o) => bb(map.cat, o.X, 0.46, o.Z, 0.8, 0.8, true, light(o.X, 0.8, o.Z, 1.3, lb), 1),
      bench: (o) => {
        const s = o.sd, x = o.X, z0 = o.Z - 0.85, z1 = o.Z + 0.85;
        const m = map.slats;
        const c = light(x, 0.7, o.Z, 1.25, lb);
        bb(map.bench, x, 0, z1 - 0.12, 1, 1, s < 0, c, 1);
        quad(x + 0.16 * s, 0.5, z0, x + 0.16 * s, 0.5, z1, x + 0.27 * s, 0.94, z1, x + 0.27 * s, 0.94, z0, m[0], m[1], m[2], m[3], c, c, 1);
        quad(x - 0.3 * s, 0.46, z0, x - 0.3 * s, 0.46, z1, x + 0.16 * s, 0.44, z1, x + 0.16 * s, 0.44, z0, m[0], m[1], m[2], m[3], light(x, 0.5, o.Z, 1.5, la), la, 1);
        bb(map.bench, x, 0, z0 + 0.12, 1, 1, s < 0, c, 1);
      },
      tree: (o) => bb(o.h < 0.5 ? map.tree1 : map.tree2, o.X, 0, o.Z, 1, 0.95 + o.h * 0.15, o.h * 10 % 1 < 0.5, light(o.X, 3, o.Z, 2.1, lb), 1),
      sign: (o) => {
        const m = map['sgn' + o.h];
        lb[0] = 1.15; lb[1] = 1.1; lb[2] = 1;
        bb(m, o.X, 3.1, o.Z, 1, 1, o.sd < 0, lb, 1);
        glow(o.X - 0.04 * o.sd, 3.55, o.Z, 2.4, 2.4, 1, 0.8, 0.5, 0.2);
      },
      car: (o) => {
        const i = Math.min(2, Math.floor(o.h * 3)), s = o.sd, x = o.X, z = o.Z, y = -0.12, w = 0.74;
        const c = light(x, 0.9, z, 1.35, lb);
        const t = light(x, 1.5, z + 1, 1.7, la);
        // pozioma lub pochyła powierzchnia nadwozia między dwiema głębokościami
        const top = (m, za, ya, zb, yb, k) => quad(x - w, y + ya, za, x + w, y + ya, za, x + w, y + yb, zb, x - w, y + yb, zb, m[0], m[1], m[2], m[3], k, k, 1);
        if (s < 0) {
          top(map['carT' + i], z + 1.2, 1.36, z + 2.36, 1.36, t);
          top(map.carW, z + 0.8, 0.9, z + 1.2, 1.36, t);
          top(map['carH' + i], z, 0.86, z + 0.8, 0.9, t);
        } else {
          top(map['carT' + i], z + 0.94, 1.36, z + 2.1, 1.36, t);
          top(map.carW, z + 0.12, 0.9, z + 0.94, 1.36, t);
        }
        light(x - 2 * s, 0.9, z, 1.1, la);
        side(map['carS' + i], x - w * s, y, z, z + 3.3, s > 0, la, light(x - 2 * s, 0.9, z + 3.3, 1.1, lb), 1);
        light(x, 0.9, z, 1.35, lb);
        bb(map[(s < 0 ? 'carF' : 'carR') + i], x, y, z, 1, 1, false, c, 1);
      },
      tram: (o) => {
        const s = o.sd, x = o.X, z = o.Z, y = -0.12, L = 13.6;
        const xi = x - 1.22 * s;
        const m = map.tramS, e = map.tramSE;
        for (let i = 3; i >= 0; i--) {
          const za = z + (L * i) / 4, zb = z + (L * (i + 1)) / 4;
          if (zb < 0.3) continue;
          const f = (k, a) => m === a ? m[0] + (m[2] - m[0]) * k : e[0] + (e[2] - e[0]) * k;
          const ua = s > 0 ? 1 - i / 4 : i / 4, ub = s > 0 ? 1 - (i + 1) / 4 : (i + 1) / 4;
          light(xi - s, 1.7, za, 1.15, la);
          light(xi - s, 1.7, zb, 1.15, lb);
          quad(xi, y, za, xi, y, zb, xi, y + 3.4, zb, xi, y + 3.4, za, f(ua, m), m[1], f(ub, m), m[3], la, lb, 1);
          const k = haze(za);
          la[0] = la[1] = la[2] = 1;
          quad(xi, y, za, xi, y, zb, xi, y + 3.4, zb, xi, y + 3.4, za, f(ua, e), e[1], f(ub, e), e[3], la, la, -0.85 * k);
        }
        if (z < 0.5) return;
        bb(s < 0 ? map.tramF : map.tramR, x, y, z, 1, 1, false, light(x, 1.7, z, 1.3, lb), 1);
        la[0] = la[1] = la[2] = 1;
        bb(s < 0 ? map.tramFE : map.tramRE, x, y, z, 1, 1, false, la, -0.95 * haze(z));
        if (s < 0) {
          glow(x - 0.78, 0.9, z - 0.1, 1.9, 1.9, 1, 0.95, 0.8, 0.5);
          glow(x + 0.78, 0.9, z - 0.1, 1.9, 1.9, 1, 0.95, 0.8, 0.5);
        }
      }
    };

    const SHADE = { lamp: [0.9, 0.9, 0.75], pole: [2.3, 2.1, 0.8], bin: [1, 0.9, 0.75], boll: [0.55, 0.55, 0.7], pot: [1.5, 1.3, 0.8], bench: [1.2, 2.3, 0.6], tree: [2.2, 2.2, 0.6], car: [2.5, 4.6, 0.92], tram: [3.5, 16, 0.9] };
    const ground = (o) => {
      list.forEach((i) => {
        const s = SHADE[i.t];
        if (!s) return;
        const Y = i.t === 'car' || i.t === 'tram' ? -0.115 : 0.005;
        shade(i.X, Y, i.Z + (i.t === 'car' ? 1.65 : i.t === 'tram' ? 6.8 : 0), s[0], s[1], s[2]);
        if (i.t === 'tram' && i.sd < 0) {
          la[0] = 1; la[1] = 0.9; la[2] = 0.66;
          flat(map.glow, i.X, -0.11, i.Z - 3.4, 4.6, 8, la, -0.4 * haze(i.Z));
        }
      });
      shade(0, 0.006, zBar, 15, 3, 0.7);
      if (o.lite) return;
      // liście na chodniku
      slots(0.9, 0.3, 1, (k, Z) => {
        if (Z > 24 || hash(k, 3) < 0.35) return;
        const m = map['leaf' + Math.floor(hash(k, 4) * 4)];
        const a = hash(k, 5) * TAU, X = (hash(k, 6) - 0.5) * 6.3, r = 0.085 + hash(k, 7) * 0.035;
        const c = Math.cos(a) * r, s = Math.sin(a) * r;
        light(X, 0, Z, 1.1, la);
        quad(X - c + s, 0.01, Z - s - c, X + c + s, 0.01, Z + s - c, X + c - s, 0.01, Z + s + c, X - c - s, 0.01, Z - s + c, m[0], m[1], m[2], m[3], la, la, 1);
      });
    };

    const air = (o) => {
      // dym z komina i ciepła łuna nad drzwiami baru
      for (let i = 0; i < (o.lite ? 3 : 7); i++) {
        const f = (T * 0.11 + i / (o.lite ? 3 : 7)) % 1;
        la[0] = 0.20; la[1] = 0.19; la[2] = 0.25;
        const w = 0.7 + f * 2.6;
        bb(map.puff, 2.55 + f * (1.2 + o.wind * 2.5) + Math.sin(T * 0.7 + i * 2) * 0.2 * f, 8.6 + f * 4.2 - w * 0.2, zBar, w, w, i % 2 === 0, la, 0.5 * (1 - f) * Math.min(1, f * 6));
      }
      glow(0, 2.3, zBar - 0.2, 12, 8, 1, 0.62, 0.28, 0.3);
    };
    const leaves = (o) => {
      for (let i = 0; i < 18; i++) {
        const a = hash(i, 90), b = hash(i, 91), z = 2.6 + hash(i, 92) * 14;
        const y = 4.6 - mod(T * (0.42 + b * 0.3) + a * 4.6, 4.6);
        const X = mod(a * 16 + o.drift * (0.8 + b * 0.5) + Math.sin(T * 1.3 + i) * 0.5, 16) - 8;
        const r = T * (1.2 + b * 2) + i, c = Math.cos(r) * 0.085, s = Math.sin(r) * 0.085, q = Math.cos(r * 1.7) * 0.8 + 0.2;
        const m = map['leaf' + (i % 4)];
        light(X, y, z, 1.25, la);
        quad(X - c + s * q, y - s - c * q, z, X + c + s * q, y + s - c * q, z, X + c - s * q, y + s + c * q, z, X - c - s * q, y - s + c * q, z, m[0], m[1], m[2], m[3], la, la, 1);
      }
    };

    /* cała klatka; zwraca zakresy czworokątów dla kolejnych programów */
    const R = {};
    const frame = (o) => {
      n = 0;
      D = o.dist; zBar = o.zBar; T = o.time;
      const d64 = mod(D, 64), W = [1, 1, 1];
      const wx = (o.W / 2 / o.F) * 1.1;
      quad(-wx, o.Hc - (o.H / o.F) * 1.1, 1, wx, o.Hc - (o.H / o.F) * 1.1, 1, wx, o.Hc + (o.hy / o.F) * 1.15, 1, -wx, o.Hc + (o.hy / o.F) * 1.15, 1, 0, 0, 1, 1, W, W, 1);
      R.town = n;
      lb[0] = lb[1] = lb[2] = 1.5;
      bb(map.town, 6, -3, 120, 1, 1, false, lb, 2);
      R.road = n;
      const strip = (x0, x1, y, per, off) => {
        const z0 = 0.5, z1 = 320, a = (z0 - d64 + off) / per, b = (z1 - d64 + off) / per;
        quad(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1, 0, b, 1, a, W, W, 1);
      };
      const half = (x0, x1, y, per, off) => { strip(x0, x1, y, per, 0); strip(-x0, -x1, y, per, off); };
      half(3.55, 10.5, -0.12, 12.8, 6.4);
      R.walk = n;
      half(0, 3.55, 0, 6.4, 3.6);
      R.deco = n;
      collect(o);
      ground(o);
      if (o.crack) flat(map.crack, o.crack.x, 0.012, o.zM + 0.1, 2.3, 2.3, FOGC, o.crack.a);
      R.wall = n;
      const z0 = 0.5, z1 = FAR + 30;
      quad(-10.5, -0.12, z0, -10.5, -0.12, z1, -10.5, 16, z1, -10.5, 16, z0, (z0 - d64) / 64, 0, (z1 - d64) / 64, 1.0075, W, W, 1);
      quad(10.5, -0.12, z1, 10.5, -0.12, z0, 10.5, 16, z0, 10.5, 16, z1, 0.85 - (z1 - d64) / 64, 0, 0.85 - (z0 - d64) / 64, 1.0075, W, W, 1);
      R.far = n;
      list.forEach((i) => { if (i.Z > zBar) P[i.t](i); });
      R.bar = n;
      quad(-6.4, 0, zBar, 6.4, 0, zBar, 6.4, 12.8, zBar, -6.4, 12.8, zBar, 0, 0, 1, 1, W, W, 1);
      R.near = n;
      air(o);
      list.forEach((i) => { if (i.Z <= zBar) P[i.t](i); });
      if (!o.lite) leaves(o);
      R.end = n;
      return R;
    };
    // Światło latarni padające na chłopa z lewej i z prawej
    const sides = (z, out) => {
      const S = z - D, k0 = Math.round((S - 1.5) / 6.4);
      out.l = 0; out.r = 0;
      for (let i = -1; i < 2; i++) {
        const kk = k0 + i, lz = 6.4 * kk + 1.5 - S, w = Math.max(0, 1 - (lz * lz) / 92.16);
        const q = (17 * w * w) / (lz * lz + 12) * (lz < 0 ? 1 : 0.55);
        if (mod(kk, 2)) out.l += q; else out.r += q;
      }
      return out;
    };
    return { buf, frame, sides };
  };

  /* ---------- WebGL ---------- */
  const POT = ['noise', 'walkA', 'walkM', 'roadA', 'roadM', 'faceA', 'faceE'];
  const UNIT = { noise: 2, faceA: 3, faceE: 4, barA: 5, barE: 6, props: 7 };

  const makeGL = (canvas, opt) => {
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl || gl.isContextLost()) return null;
    const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    const maxT = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    if (!hp || hp.precision < 23 || maxT < 2048 || gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) < 8) return null;
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    const amax = aniso ? Math.min(opt.lite ? 2 : 8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 0;
    gl.getExtension('KHR_parallel_shader_compile');

    const progs = {};
    const compile = (name, fs) => {
      const p = gl.createProgram();
      [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]].forEach(([type, src]) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        gl.attachShader(p, s);
        gl.deleteShader(s);
      });
      ['aP', 'aT', 'aC'].forEach((a, i) => gl.bindAttribLocation(p, i, a));
      gl.linkProgram(p);
      progs[name] = { p, u: {} };
    };
    compile('sky', SKY);
    compile('ground', GROUND);
    compile('wall', WALL);
    compile('sprite', SPRITE);
    // Wynik kompilacji sprawdzany dopiero po teksturach, żeby sterownik mógł pracować w tle
    const link = (name) => {
      const o = progs[name];
      if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) {
        console.warn(name, gl.getProgramInfoLog(o.p), gl.getAttachedShaders(o.p).map((s) => gl.getShaderInfoLog(s)).join('|'));
        return false;
      }
      const cnt = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < cnt; i++) {
        const nm = gl.getActiveUniform(o.p, i).name;
        o.u[nm.replace('[0]', '')] = gl.getUniformLocation(o.p, nm);
      }
      return true;
    };

    const tex = {};
    const upload = (name, c) => {
      const t = gl.createTexture();
      tex[name] = t;
      gl.activeTexture(gl.TEXTURE0 + (UNIT[name] || 0));
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.generateMipmap(gl.TEXTURE_2D);
      const rep = POT.includes(name);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, rep && !name.startsWith('face') ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (amax > 1 && name !== 'noise') gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, amax);
      c.width = c.height = 1;
    };

    let world = null, ready = false, failed = false;
    const q = opt.lite ? 0.5 : 1;
    const it = window.bpsTekstury(q, opt.small || maxT < 4096 ? 0.5 : q);
    const names = Object.keys(progs);
    let map = null;
    // Jedna porcja budowania: tekstury, potem programy
    const step = (ms) => {
      if (ready || failed) return;
      const end = performance.now() + ms;
      do {
        const r = it.next();
        if (r.done) {
          const nm = names.shift();
          if (nm) { if (!link(nm)) { failed = true; return; } continue; }
          start();
          ready = true;
          return;
        }
        if (r.value) {
          if (r.value.map) map = r.value.map;
          upload(r.value.n, r.value.c);
        }
      } while (performance.now() < end);
    };

    const start = () => {
      world = makeWorld(map);
      const idx = new Uint16Array(MAXQ * 6);
      for (let i = 0; i < MAXQ; i++) idx.set([0, 1, 2, 0, 2, 3].map((v) => v + i * 4), i * 6);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, world.buf.byteLength, gl.DYNAMIC_DRAW);
      [[3, 0], [2, 12], [4, 20]].forEach(([size, off], i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, size, gl.FLOAT, false, 36, off);
      });
      gl.disable(gl.DEPTH_TEST);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    };

    const ga = new Float32Array(16), gb = new Float32Array(16);
    // Chłop jako cztery kapsuły (nogi, tułów, głowa): z nich liczone są cienie na chodniku
    const capsules = (o) => {
      const s = Math.sin(o.th), c = Math.cos(o.th);
      [[-0.16, 0.1, -0.16, 0.6, 0.11], [0.16, 0.1, 0.16, 0.6, 0.11], [0, 0.78, 0, 1, 0.42], [0, 1.3, 0, 1.46, 0.23]].forEach(([x0, y0, x1, y1, r], i) => {
        ga.set([o.gx + x0 * c + y0 * s, o.lift + y0 * c - x0 * s, o.zM, r], i * 4);
        gb.set([o.gx + x1 * c + y1 * s, o.lift + y1 * c - x1 * s, o.zM, 0], i * 4);
      });
    };

    const range = (a, b) => { if (b > a) gl.drawElements(gl.TRIANGLES, (b - a) * 6, gl.UNSIGNED_SHORT, a * 12); };
    const use = (name, o) => {
      const { p, u } = progs[name];
      gl.useProgram(p);
      const k = (2 * o.F) / o.W, j = (2 * o.F) / o.H;
      if (u.uC) gl.uniform4f(u.uC, k, j, 1 - (2 * o.hy) / o.H, o.Hc);
      if (u.uS) gl.uniform2f(u.uS, (2 * o.sx) / o.W, (-2 * o.sy) / o.H);
      if (u.uD) gl.uniform1f(u.uD, mod(o.dist, 64));
      if (u.uT) gl.uniform1f(u.uT, o.time);
      if (u.uZ) gl.uniform1f(u.uZ, o.zBar);
      return u;
    };
    const bind0 = (name) => {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex[name]);
    };

    const draw = (o) => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      const R = world.frame(o);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, world.buf.subarray(0, R.end * 36));
      gl.disable(gl.BLEND);
      let u = use('sky', o);
      gl.uniform1i(u.uN, 2);
      gl.uniform2f(u.uMoon, 0.19, Math.min(0.46, ((o.hy - 96) / o.F) * 0.88));
      range(0, R.town);
      gl.enable(gl.BLEND);
      u = use('sprite', o);
      gl.uniform1i(u.uA, 7);
      range(R.town, R.road);

      gl.disable(gl.BLEND);
      u = use('ground', o);
      gl.uniform1i(u.uA, 0); gl.uniform1i(u.uM, 1); gl.uniform1i(u.uN, 2); gl.uniform1i(u.uF, 3);
      gl.uniform1i(u.uFE, 4); gl.uniform1i(u.uB, 5); gl.uniform1i(u.uBE, 6);
      capsules(o);
      gl.uniform4fv(u.uGa, ga);
      gl.uniform4fv(u.uGb, gb);
      [['road', R.road, R.walk, [1 / 512, 1 / 512, 1.5, 0.8]], ['walk', R.walk, R.deco, [1 / 512, 1 / 1024, 1.9, 2.1]]].forEach(([nm, a, b, e]) => {
        bind0(nm + 'A');
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, tex[nm + 'M']);
        gl.uniform4fv(u.uE, e);
        range(a, b);
      });

      gl.enable(gl.BLEND);
      u = use('sprite', o);
      gl.uniform1i(u.uA, 7);
      range(R.deco, R.wall);

      u = use('wall', o);
      gl.uniform1i(u.uA, 3); gl.uniform1i(u.uM, 4); gl.uniform1i(u.uFE, 4);
      gl.uniform4f(u.uE, 1 / 2730, 1 / 683, 1.6, 0);
      gl.uniform3f(u.uTa, 0, 0, 1);
      gl.uniform3f(u.uNo, 1, 0, 0);
      range(R.wall, R.wall + 1);
      gl.uniform3f(u.uTa, 0, 0, -1);
      gl.uniform3f(u.uNo, -1, 0, 0);
      range(R.wall + 1, R.far);

      if (R.bar > R.far) {
        u = use('sprite', o);
        range(R.far, R.bar);
      }
      u = use('wall', o);
      gl.uniform1i(u.uA, 5); gl.uniform1i(u.uM, 6);
      gl.uniform4f(u.uE, 1 / 683, 1 / 683, 1.6, 1);
      gl.uniform3f(u.uTa, 1, 0, 0);
      gl.uniform3f(u.uNo, 0, 0, -1);
      range(R.bar, R.near);
      use('sprite', o);
      range(R.near, R.end);
    };

    const free = () => {
      const e = gl.getExtension('WEBGL_lose_context');
      if (e) e.loseContext();
    };
    return {
      step, draw, free, gl,
      sides: (z, out) => world.sides(z, out),
      get ready() { return ready; },
      get failed() { return failed || gl.isContextLost(); }
    };
  };

  /* ---------- wersja 2D: gdy WebGL jeszcze się buduje albo nie jest dostępny ---------- */
  const makeFlat = (canvas) => {
    const ctx = canvas.getContext('2d');
    const bg = document.createElement('canvas');
    let g = null, dpr = 1;
    const at = (X, Y, Z) => [g.W / 2 + (X * g.F) / Z, g.hy + ((g.Hc - Y) * g.F) / Z];
    const path = (c, pts) => {
      c.beginPath();
      pts.forEach(([X, Y, Z]) => c.lineTo(...at(X, Y, Z)));
      c.closePath();
      c.fill();
    };
    const grad = (c, y0, y1, cols) => {
      const l = c.createLinearGradient(0, y0, 0, y1);
      cols.forEach((v, i) => l.addColorStop(i / (cols.length - 1), v));
      return l;
    };
    const resize = (geo, d) => {
      g = geo; dpr = d;
      canvas.width = bg.width = Math.round(g.W * d);
      canvas.height = bg.height = Math.round(g.H * d);
      const c = bg.getContext('2d');
      c.setTransform(d, 0, 0, d, 0, 0);
      c.fillStyle = grad(c, 0, g.hy, ['#050817', '#121a3c', '#3a2c50']);
      c.fillRect(0, 0, g.W, g.hy + 1);
      c.fillStyle = '#fff';
      for (let i = 0; i < 60; i++) {
        c.globalAlpha = 0.25 + hash(i, 1) * 0.6;
        c.fillRect(hash(i, 2) * g.W, hash(i, 3) * g.hy * 0.8, 1.4, 1.4);
      }
      c.globalAlpha = 1;
      c.fillStyle = '#f6ecc9';
      c.beginPath();
      c.arc(g.W / 2 + 0.19 * g.F, g.hy - Math.min(0.46 * g.F, (g.hy - 96) * 0.88), g.F * 0.046, 0, TAU);
      c.fill();
      c.fillStyle = grad(c, g.hy, g.H, ['#2a2440', '#17141f']);
      c.fillRect(0, g.hy, g.W, g.H - g.hy);
      const near = 0.8, far = 75;
      // kamienice po obu stronach, od najdalszej
      for (let sd = -1; sd < 2; sd += 2) {
        for (let i = 8; i >= 0; i--) {
          const z0 = i ? i * 8.6 : near, z1 = (i + 1) * 8.6, top = 9 + hash(i, sd) * 4;
          c.fillStyle = ['#352a3d', '#2c2b42', '#40303a', '#2f2638'][Math.floor(hash(i, sd + 4) * 4)];
          path(c, [[10.5 * sd, 0, z0], [10.5 * sd, 0, z1], [10.5 * sd, top, z1], [10.5 * sd, top, z0]]);
          for (let k = 0; k < 4; k++) {
            const a = i * 8.6 + 0.9 + k * 2, b = a + 1.1;
            if (b < 1.5) continue;
            c.fillStyle = '#e8b25c';
            c.globalAlpha = 0.75;
            if (k % 2 === 0) path(c, [[10.5 * sd, 0.7, a], [10.5 * sd, 0.7, b + 1], [10.5 * sd, 2.6, b + 1], [10.5 * sd, 2.6, a]]);
            for (let f = 0; f < 2; f++) {
              c.globalAlpha = hash(i * 9 + k, f + sd) < 0.4 ? 0.8 : 0.1;
              path(c, [[10.5 * sd, 4.2 + f * 2.7, a], [10.5 * sd, 4.2 + f * 2.7, b], [10.5 * sd, 5.8 + f * 2.7, b], [10.5 * sd, 5.8 + f * 2.7, a]]);
            }
            c.globalAlpha = 1;
          }
        }
      }
      c.fillStyle = grad(c, g.hy, g.H, ['#4a4054', '#6d6474']);
      path(c, [[-3.2, 0, near], [3.2, 0, near], [3.2, 0, far], [-3.2, 0, far]]);
      c.fillStyle = '#948a98';
      for (let sd = -1; sd < 2; sd += 2) path(c, [[3.2 * sd, 0, near], [3.55 * sd, 0, near], [3.55 * sd, 0, far], [3.2 * sd, 0, far]]);
    };
    const bar = (z) => {
      const box = (col, x0, x1, y0, y1) => { ctx.fillStyle = col; path(ctx, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]); };
      box('#4a2e1b', -5, 5, 0, 3.4);
      box('#ffcf6b', -3.9, -1.9, 1, 2.4);
      box('#ffcf6b', 1.9, 3.9, 1, 2.4);
      box('#ffb54d', -0.75, 0.75, 0, 2.5);
      ctx.fillStyle = '#b98a3c';
      path(ctx, [[-6.1, 3, z], [6.1, 3, z], [3.4, 7.2, z], [-3.4, 7.2, z]]);
      box('#2a180c', -2, 2, 3.5, 4.4);
      const k = g.F / z;
      if (k > 5) {
        ctx.fillStyle = '#ffe2a0';
        ctx.font = '800 ' + (0.62 * k).toFixed(1) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('POD STRZECHĄ', g.W / 2, at(0, 3.72, z)[1], 3.7 * k);
      }
    };
    const draw = (o) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.drawImage(bg, 0, 0, g.W, g.H);
      ctx.translate(o.sx, o.sy);
      // fugi i jaśniejsze płyty
      for (let k = Math.ceil((1.6 - o.dist) / 0.8); ; k++) {
        const z = k * 0.8 + o.dist;
        if (z > 34) break;
        ctx.fillStyle = 'rgba(255,255,255,.05)';
        for (let i = mod(k, 2); i < 8; i += 2) path(ctx, [[i * 0.8 - 3.2, 0, z], [i * 0.8 - 2.4, 0, z], [i * 0.8 - 2.4, 0, z + 0.8], [i * 0.8 - 3.2, 0, z + 0.8]]);
        ctx.fillStyle = 'rgba(20,14,28,.45)';
        path(ctx, [[-3.55, 0, z], [3.55, 0, z], [3.55, 0, z + 0.035], [-3.55, 0, z + 0.035]]);
      }
      bar(o.zBar);
      for (let k = Math.floor((60 - o.dist - 1.5) / 6.4); ; k--) {
        const z = 6.4 * k + 1.5 + o.dist;
        if (z < 1.2) break;
        const sd = mod(k, 2) ? -1 : 1, s = g.F / z;
        if (!o.lite) {
          const [x, y] = at(1.9 * sd, 0, z);
          ctx.save();
          ctx.translate(x, y);
          ctx.scale(1, clamp(g.Hc / z, 0.06, 0.7));
          const l = ctx.createRadialGradient(0, 0, 0, 0, 0, 2.8 * s);
          l.addColorStop(0, 'rgba(255,200,110,.34)');
          l.addColorStop(1, 'rgba(255,200,110,0)');
          ctx.fillStyle = l;
          ctx.fillRect(-2.8 * s, -2.8 * s, 5.6 * s, 5.6 * s);
          ctx.restore();
        }
        ctx.fillStyle = '#15121b';
        path(ctx, [[2.69 * sd, 0, z], [2.81 * sd, 0, z], [2.81 * sd, 4.7, z], [2.69 * sd, 4.7, z]]);
        path(ctx, [[1.85 * sd, 4.62, z], [2.81 * sd, 4.62, z], [2.81 * sd, 4.72, z], [1.85 * sd, 4.72, z]]);
        const [x, y] = at(1.9 * sd, 4.3, z);
        if (!o.lite) {
          const l = ctx.createRadialGradient(x, y, 0, x, y, 1.5 * s);
          l.addColorStop(0, 'rgba(255,208,120,.55)');
          l.addColorStop(1, 'rgba(255,208,120,0)');
          ctx.fillStyle = l;
          ctx.fillRect(x - 1.5 * s, y - 1.5 * s, 3 * s, 3 * s);
        }
        ctx.fillStyle = '#ffe9b0';
        path(ctx, [[1.76 * sd, 4, z], [2.04 * sd, 4, z], [2.1 * sd, 4.5, z], [1.7 * sd, 4.5, z]]);
      }
      // cień pod chłopem: wędruje z ciałem, gdy leży
      const s = g.CH, a = Math.abs(Math.sin(o.th)), r = s * (0.34 + a * 0.24);
      ctx.save();
      ctx.translate(g.W / 2 + o.gxPx + Math.sin(o.th) * s * 0.46 * a, g.gy + s * 0.015);
      ctx.scale(1, 0.2);
      const l = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      l.addColorStop(0, 'rgba(0,0,0,.62)');
      l.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = l;
      ctx.fillRect(-r, -r, 2 * r, 2 * r);
      ctx.restore();
    };
    return { resize, draw };
  };

  /* ---------- całość: wybór wersji, płynność, sprzątanie ---------- */
  const SCALES = [2, 1.5, 1.25, 1, 0.75];
  window.bpsScena = (root, before) => {
    const mk = (cls) => {
      const c = document.createElement('canvas');
      c.className = 'kf-canvas ' + cls;
      c.setAttribute('aria-hidden', 'true');
      root.insertBefore(c, before);
      return c;
    };
    const flatC = mk('ch-flat');
    const flat = makeFlat(flatC);
    let glC = null, eng = null, tries = 0, freeT = 0;
    let lite = false, calm = false, geo = null, scale = 1, shownAt = 0;
    let lastT = 0, fSum = 0, fCnt = 0, before0 = 0, lock = false;
    let drift = 0, tram = null, tramT = 5, tramSd = -1, time = 0;
    const o = {};
    const lamp = { l: 0.5, r: 0.5 };

    const drop = () => {
      if (eng) eng.free();
      if (glC) glC.remove();
      eng = null; glC = null; shownAt = 0;
      flatC.hidden = false;
    };
    // Ograniczenie liczby pikseli na bardzo dużych monitorach
    const top = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const touch = window.matchMedia('(pointer: coarse)').matches;
      return Math.min(dpr, touch ? 1.5 : 2, lite ? 1 : 2, Math.sqrt(3.4e6 / (geo.W * geo.H)));
    };
    const sizeGL = () => {
      if (!glC || !geo) return;
      glC.width = Math.round(geo.W * scale);
      glC.height = Math.round(geo.H * scale);
    };
    const open = (opt) => {
      clearTimeout(freeT);
      lite = opt.lite; calm = opt.calm;
      tram = null; tramT = time + 5; lastT = 0;
      if (eng && eng.failed) drop();
      if (eng || tries >= 2 || !window.bpsTekstury) return;
      tries++;
      glC = mk('ch-gl');
      glC.addEventListener('webglcontextlost', (e) => e.preventDefault());
      try { eng = makeGL(glC, { lite, small: Math.min(window.innerWidth, window.innerHeight) < 560 }); } catch (e) { eng = null; }
      if (!eng) { drop(); tries = 2; }
    };
    const resize = (g) => {
      const same = geo && geo.W === g.W && geo.H === g.H;
      geo = g;
      geo.F = ((g.H - g.hy) * 2.5) / g.Hc;
      geo.zM = (geo.F * g.Hc) / (g.gy - g.hy);
      if (!same || !lock) scale = Math.min(scale === 1 && !shownAt ? 9 : Math.max(scale, 1), top());
      flat.resize(geo, lite ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      sizeGL();
    };
    // Gdy klatki trwają za długo, maleje tylko rozdzielczość tła – chłop i napisy zostają ostre
    const govern = (ms) => {
      if (ms > 250) { fSum = fCnt = 0; return; }
      fSum += ms;
      fCnt++;
      const avg = fSum / fCnt;
      if (fCnt === 12 && avg > 80 && scale > 0.75) { scale = 0.75; before0 = 0; sizeGL(); fSum = fCnt = 0; return; }
      if (fCnt < 45) return;
      fSum = fCnt = 0;
      if (before0 && avg > before0.ms * 0.9 && before0.ms < 40) {
        // mniejsza rozdzielczość nic nie dała – to ograniczenie ekranu, a nie karty
        scale = before0.scale; lock = true; before0 = 0; sizeGL();
        return;
      }
      before0 = 0;
      if (avg > 55 && scale <= 0.75) { tries = 2; drop(); return; }
      if (avg < 22 || lock) return;
      const nx = SCALES.find((s) => s < scale - 0.05);
      if (!nx) return;
      before0 = { ms: avg, scale };
      scale = nx;
      sizeGL();
    };
    const draw = (v) => {
      if (!geo) return;
      const now = performance.now();
      const ms = lastT ? now - lastT : 0;
      const dt = Math.min(0.05, ms / 1000);
      lastT = now;
      time += calm ? 0 : dt;
      drift += dt * (0.45 + v.wind * 3.2);
      Object.assign(o, geo);
      const mpp = 1.7 / geo.CH;
      o.dist = v.dist; o.th = v.th; o.time = time; o.drift = drift; o.wind = v.wind; o.lite = lite;
      o.sx = v.sx; o.sy = v.sy; o.gxPx = v.gx; o.gx = v.gx * mpp; o.lift = -v.gyo * mpp;
      o.zBar = 20 + 40 * (1 - Math.exp(-v.dist / 40));
      o.crack = v.crack > 0 ? { a: v.crack, x: o.gx + Math.sin(v.th) * 0.95 } : null;
      if (!lite && v.live) {
        if (!tram && time > tramT) { tram = { sd: tramSd, z: tramSd < 0 ? 85 : -15 }; tramSd = -tramSd; }
        if (tram) {
          tram.z += tram.sd * 8.5 * dt;
          if (tram.z < -15 || tram.z > 88) { tram = null; tramT = time + 9 + Math.random() * 10; }
        }
      }
      o.tram = tram;
      if (eng && eng.failed) { if (!eng.ready) tries = 2; drop(); }
      if (eng && !eng.ready) {
        try { eng.step(v.busy ? 5 : 18); } catch (e) { tries = 2; drop(); }
      }
      if (eng && eng.ready) {
        // zmiana rozmiaru czyści płótno, więc musi nastąpić przed rysowaniem
        if (shownAt && v.live && now - shownAt > 900) govern(ms);
      }
      if (eng && eng.ready) {
        eng.draw(o);
        eng.sides(geo.zM, lamp);
        if (!shownAt) { shownAt = now; glC.classList.add('on'); fSum = fCnt = 0; }
      }
      const faded = shownAt && now - shownAt > 700;
      if (!faded) flat.draw(o);
      if (faded !== flatC.hidden) flatC.hidden = !!faded;
    };
    // Po zamknięciu gry scena czeka jeszcze minutę, potem oddaje pamięć karty graficznej
    const close = () => {
      clearTimeout(freeT);
      freeT = setTimeout(() => { if (eng) { drop(); tries = 0; } }, 60000);
    };
    return { open, resize, draw, close, lamp, info: () => ({ gl: !!eng, ready: !!(eng && eng.ready), scale, lock, tries }) };
  };
})();
