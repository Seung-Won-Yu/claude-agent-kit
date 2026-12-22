// 유리구슬을 픽셀마다 광선으로 계산한다. 외부 라이브러리 없음.
// 장면 순서: 0 흩어짐, 1 여덟 줄, 2 허락, 3 명령 검사(불 꺼짐), 4 모델 가격, 5 대화 길이, 6 설치
globalThis.KIT_GLASS = function (canvas, data, sections, hooks) {
  "use strict";
  var REQ = data.requests.length, N = REQ + 16, R = 0.42;
  var gl = canvas.getContext("webgl2", { antialias: false, powerPreference: "high-performance" });
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!gl) return null;
  // 바닥색이 톤 조정 뒤 정확히 페이지 배경색이 되도록 거꾸로 계산한다
  function linear(rgb) { return "vec3(" + rgb.map(function (v) { var c = Math.pow(v / 255, 1.12); return (c < 0.72 ? c : 0.72 - 0.28 * Math.log(1 - (c - 0.72) / 0.28)).toFixed(4); }).join(",") + ")"; }

  var FRAG = `#version 300 es
precision highp float;
#define N ${N}
uniform vec2 res; uniform vec3 eye; uniform mat3 cam; uniform float zoom, rails; uniform vec2 shift;
uniform vec4 ball[N];      // 위치, 반지름
uniform float kind[N];     // 0 투명 1 파랑 2 빨강 3 투명에 파란 띠
uniform vec4 spin[N];      // 회전 (사원수)
uniform int hot; uniform vec2 gate; uniform float night, ink; uniform sampler2D print;
out vec4 color;
const vec3 DAY = ${linear([221, 225, 232])}, DARK = ${linear([11, 16, 48])};
vec3 GROUND;
const float IOR = 1.5;

vec3 turn(vec4 q, vec3 v){ vec3 t = 2.*cross(q.xyz, v); return v + q.w*t + cross(q.xyz, t); }
vec3 glass(float k){ return k < .5 || k > 2.5 ? vec3(.94,.965,.98) : k < 1.5 ? vec3(.012,.055,.60) : vec3(.72,.008,.030); }

// 스튜디오 조명: 천장 소프트박스, 옆 스트립, 어두운 반사판
float box(vec2 p, vec2 b, float s){ vec2 d = abs(p) - b; return 1. - smoothstep(-s, s, max(d.x, d.y)); }
vec3 env(vec3 d, float soft){
  vec3 c = mix(vec3(.62,.65,.71), vec3(.90,.92,.96), smoothstep(-.1,.7,d.y)) * (1.-.90*night);
  c = mix(GROUND, c, smoothstep(.0,.35,d.y));           // 지평선에서 바닥과 이어진다
  if (d.y > .02) {
    vec2 p = d.xz / d.y;
    float win = box(p - vec2(-.75,-.55), vec2(.62,.80), .03+soft);
    if (soft < .1) win *= (1. - .92*box(p - vec2(-.75,-.55), vec2(.022,2.), .014)) * (1. - .92*box(p - vec2(-.75,-.50), vec2(2.,.022), .014));
    c += win * vec3(13.,13.3,13.8) * (soft < .1 ? 1. : .12) * (1.-.55*night);
    c += box(p - vec2(2.1,.3), vec2(.22,1.7), .05+soft) * vec3(3.4,3.5,3.9) * (soft < .1 ? 1. : .4) * (1.-.4*night);
    c *= 1. - .62*box(p - vec2(.75,1.5), vec2(.8,.5), .25);
  }
  return c;
}
vec3 env(vec3 d){ return env(d, 0.); }

float hit(vec3 o, vec3 d, vec4 c){ vec3 p = o - c.xyz; float b = dot(p,d); vec3 q = p - b*d; float h = c.w*c.w - dot(q,q); return h < 0. ? -1. : -b - sqrt(h); }
float near(vec3 o, vec3 d, int skip, out int id){
  float t = 1e5; id = -1;
  for (int i=0;i<N;i++){ if (i==skip || ball[i].w<.02) continue; float h = hit(o,d,ball[i]); if (h>1e-3 && h<t){ t=h; id=i; } }
  return t;
}
// 끝이 둥근 금속 봉
float capsule(vec3 o, vec3 d, vec3 a, vec3 b, float r, out vec3 n){
  vec3 ba=b-a, oa=o-a; float baba=dot(ba,ba), bard=dot(ba,d), baoa=dot(ba,oa), rdoa=dot(d,oa), oaoa=dot(oa,oa);
  float A=baba-bard*bard, B=baba*rdoa-baoa*bard, C=baba*oaoa-baoa*baoa-r*r*baba, h=B*B-A*C, t=1e5;
  if (h>=0.){ float s=(-B-sqrt(h))/A, y=baoa+s*bard; if (y>0. && y<baba) t=s; else { vec3 oc=y<=0.?oa:o-b; B=dot(d,oc); C=dot(oc,oc)-r*r; h=B*B-C; if (h>0.) t=-B-sqrt(h); } }
  if (t<1e-3) t=1e5; vec3 p=oa+t*d; n=(p-ba*clamp(dot(p,ba)/baba,0.,1.))/r; return t;
}
// 레인을 나누는 봉과 허락 관문
float rod(vec3 o, vec3 d, out vec3 n){
  float t = 1e5;
  if (gate.x > .01) {
    float lift = gate.x*.62*(1.-gate.y) - .1*gate.y; vec3 m;
    float s = capsule(o,d,vec3(.25,lift-.12,4.15),vec3(3.35,lift-.12,4.15),.05,m); if (s<t){ t=s; n=m; }
    s = capsule(o,d,vec3(.25,-.3,4.15),vec3(.25,gate.x*.84-.1,4.15),.075,m); if (s<t){ t=s; n=m; }
    s = capsule(o,d,vec3(3.35,-.3,4.15),vec3(3.35,gate.x*.84-.1,4.15),.075,m); if (s<t){ t=s; n=m; }
  }
  if (rails < .01) return t;
  float r = .055, y = r*2.*rails - r, a = 1. - d.z*d.z;
  for (int i=0;i<9;i++){
    vec2 q = vec2(o.x - (float(i)-4.), o.y - y); float b = dot(q,d.xy), h = b*b - a*(dot(q,q)-r*r);
    if (h<0.) continue; float s = (-b-sqrt(h))/a; float z = o.z+s*d.z;
    if (s>1e-3 && s<t && abs(z)<3.75){ t=s; n = vec3((q + s*d.xy)/r, 0.); }
  }
  return t;
}

// 바닥: 부드러운 그림자와, 유리를 지나며 색이 묻은 빛
vec3 ground(vec3 p, int skip){
  vec3 lit = vec3(1.), glow = vec3(0.);
  for (int i=0;i<N;i++){
    vec3 c = ball[i].xyz; float R = ball[i].w; if (R<.02) continue; vec2 d = p.xz - c.xz; if (dot(d,d) > 22.*R*R) continue;
    float own = i==skip ? .3 : 1., lift = max(c.y - R, 0.), size = R*(1.+lift*.5);
    vec3 g = glass(kind[i]); bool clear = kind[i] < .5 || kind[i] > 2.5;
    float contact = exp(-dot(d,d)/(R*R*.34)) * exp(-lift*3./(R/.42));
    vec2 s = d - vec2(.72,.48)*c.y;                      // 빛 반대쪽으로 뻗은 그림자
    float shade = 1. - smoothstep(size*.50, size*1.50, length(s*vec2(.92,1.)));
    vec2 ax = vec2(.832,.555), e = s + R*ax*.10; float al = dot(e,ax), ac = dot(e,vec2(-ax.y,ax.x));
    float focus = exp(-(al*al/(R*R*.22) + ac*ac/(R*R*.022))) + .20*exp(-dot(e,e)/(R*R*.34));
    vec3 tint = mix(g, vec3(1.), clear ? .55 : .12);
    lit *= mix(vec3(1.), mix(vec3(.30,.33,.42), tint, .32), shade*.80*exp(-lift*.5)*own);
    vec3 beam = focus * (clear ? vec3(.50) : g*2.3 + vec3(.0,.10,.16)*step(kind[i],1.5)) * exp(-lift) * own;
    lit += beam; glow += beam * (clear ? vec3(.30,.40,.70) : vec3(.55));
    lit *= 1. - .78*contact*own;
  }
  if (rails > .01 && abs(p.x)<4.5){ float x = abs(fract(p.x+.5)-.5); lit *= 1. - .42*rails*exp(-x*x/.012)*(1.-smoothstep(3.6,3.95,abs(p.z))); }
  if (gate.x > .01) { vec2 a = p.xz - vec2(.25,4.15), b = p.xz - vec2(3.35,4.15); float bar = p.z-4.15-.30; lit *= 1. - gate.x*(.6*exp(-dot(a,a)/.03) + .6*exp(-dot(b,b)/.03)); lit *= 1. - .16*gate.x*(1.-gate.y)*exp(-bar*bar/.03)*smoothstep(.2,.6,p.x)*(1.-smoothstep(3.2,3.7,p.x)); }
  // 바닥에 인쇄한 숫자. 구슬에 비치고 굴절된다
  if (ink > .01) { vec2 t = (p.xz - vec2(-4.6,3.75)) / vec2(9.2,4.0); if (t.x>0. && t.x<1. && t.y>0. && t.y<1.) lit *= 1. - .93*ink*textureLod(print, t, max(0., log2(distance(eye,p)*400./(zoom*res.y)))).a; }
  lit *= 1. - .10*smoothstep(3.,12.,length(p.xz-vec2(1.,1.)));
  return GROUND * lit + night * glow;
}
vec3 far(vec3 p, int skip){ return mix(ground(p,skip), GROUND*.90, smoothstep(10.,22.,length(p.xz))); }

vec3 world(vec3 o, vec3 d, int skip);

// 구슬 안의 꼬인 띠
vec4 ribbon(int id, vec3 a, vec3 d, float len){
  vec4 q = spin[id]; q.xyz = -q.xyz; float k0 = kind[id], R = ball[id].w; vec4 acc = vec4(0.);
  vec3 c0 = k0<.5 ? vec3(.98) : k0<1.5 ? vec3(.05,.34,1.) : k0<2.5 ? vec3(1.,.16,.10) : vec3(.03,.13,.90);
  vec3 c1 = k0<.5 ? vec3(.86,.90,.96) : k0<1.5 ? vec3(.22,.58,1.) : k0<2.5 ? vec3(1.,.42,.30) : vec3(.10,.34,1.);
  int n = R > .6 ? 72 : 40; float dens = R > .6 ? .42 : .50;
  for (int i=0;i<n;i++){
    vec3 p = turn(q, a + d*len*(float(i)+.5)/float(n)) / R;
    float w = p.y*2.5, r = length(p.xz), an = atan(p.z,p.x) + w;
    float blade = abs(sin(an))*r;                             // 한 장짜리 띠
    float edge = .36*(1.-p.y*p.y*1.5) + .005;
    float m = (1.-smoothstep(.022,.050,blade)) * (1.-smoothstep(edge-.02,edge,r)) * step(abs(p.y),.82);
    vec3 k = mix(c0, c1, smoothstep(.2,.55,r)); k *= (.66 + .5*smoothstep(-.6,.7,p.y)) * (.90 + .10*sin(r*70.+p.y*9.));
    acc += vec4(k,1.)*m*dens*(1.-acc.a);
  }
  return acc;
}

vec3 simple(int id, vec3 p, vec3 d){   // 다른 구슬에 비친 구슬
  vec3 n = (p-ball[id].xyz)/ball[id].w, g = glass(kind[id]); float f = .05+.95*pow(1.-abs(dot(n,d)),5.);
  vec3 through = env(refract(d,n,1./IOR)*vec3(1.,-1.,1.)); vec3 base = g*(.35+.5*min(through,vec3(1.3)));
  return base + env(reflect(d,n))*f;
}
vec3 world(vec3 o, vec3 d, int skip){
  int id; float t = near(o,d,skip,id); vec3 n; float r = rod(o,d,n); float g = d.y<-1e-4 ? -o.y/d.y : 1e5;
  if (r<t && r<g) return env(reflect(d,n),.35)*vec3(.62,.64,.68) + night*vec3(.10,.12,.22);
  if (t<g) return simple(id,o+d*t,d);
  if (g<1e4){ vec3 p=o+d*g; return far(p,skip); }
  return env(d);
}

vec3 marble(int id, vec3 p, vec3 d){
  float R = ball[id].w, k0 = kind[id]; bool clear = k0<.5 || k0>2.5; vec3 c = ball[id].xyz, n = normalize(p-c), g = glass(k0);
  float cosi = max(-dot(n,d),.035), f = .055 + .945*pow(1.-cosi,5.);
  vec3 refl = world(p+n*.002, reflect(d,n), id);
  vec3 in1 = refract(d,n,1./IOR); float len = -2.*dot(p-c,in1);
  vec3 q = p + in1*len, m = -normalize(q-c); vec3 outd = refract(in1,m,IOR);
  vec4 core = ribbon(id,p-c,in1,len);
  vec3 back = dot(outd,outd)<.01 ? env(reflect(in1,m)) : world(q-m*.002,outd,id);
  float depth = len/(2.*R);
  vec3 absorb = clear ? exp(-vec3(.20,.10,.06)*depth) : pow(g+.003, vec3(.42+.62*depth));
  vec3 body = min(back,vec3(3.))*absorb;
  float gather = pow(max(dot(-m, normalize(vec3(.75,-1.,.55))),0.),5.);   // 창 반대쪽 아래로 모이는 빛
  body += (clear ? vec3(.10) : g*1.5 + vec3(0.,.10,.20)*step(k0,1.5)) * gather + (clear ? vec3(0.) : g*.10*night*(1.-depth*.35));
  vec3 ribbonLit = core.rgb*mix(vec3(1.), absorb, .22)*1.10;
  body = body*(1.-core.a) + ribbonLit;
  return mix(body, min(refl,vec3(12.)), f);
}

vec3 film(vec3 c){ c = max(c,0.); vec3 hi = 1.-exp(-(c-.72)/.28); c = mix(c, .72+.28*hi, step(.72,c)); return pow(c, vec3(1./1.12)); }

vec3 look(vec2 px){
  vec2 uv = (px - .5*res)/res.y - shift; vec3 d = normalize(cam*vec3(uv, zoom));
  int id; float t = near(eye,d,-1,id); vec3 n; float r = rod(eye,d,n); float g = d.y<-1e-4 ? -eye.y/d.y : 1e5;
  vec3 c;
  if (r<t && r<g) {
    vec3 o = eye+d*r+n*.002, l = reflect(d,n); int k; float h = near(o,l,-1,k);
    c = (h<1e4 ? mix(simple(k,o+l*h,l), env(l,.35), .35) : l.y<0. ? far(o-l*o.y/l.y,-1) : env(l,.35))*vec3(.72,.74,.78) + night*(vec3(.16,.19,.34)*(.35+.65*max(n.y,0.)) + vec3(.5,.55,.8)*pow(max(dot(n,normalize(vec3(-.5,.7,.6))),0.),24.));
  }
  else if (t<g) { c = marble(id, eye+d*t, d); if (id==hot) c += .06; }
  else if (g<1e4) { vec3 p=eye+d*g; c = far(p,-1); }
  else c = GROUND*.90;
  return c;
}
void main(){
  GROUND = mix(DAY, DARK, night);
  vec2 px = gl_FragCoord.xy;
  // 두 점을 먼저 보고, 서로 다르면(윤곽) 두 점을 더 본다
  vec3 a = film(look(px+vec2(-.125,.375))), b = film(look(px+vec2(.125,-.375))), c = .5*(a+b), e = abs(a-b);
  if (max(e.x,max(e.y,e.z)) > .035) c = .5*c + .25*(film(look(px+vec2(.375,.125))) + film(look(px+vec2(-.375,-.125))));
  color = vec4(c + (fract(sin(dot(px,vec2(12.9898,78.233)))*43758.5453)-.5)/255., 1.);
}`;
  function shader(type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  var prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, "#version 300 es\nvoid main(){ vec2 p = vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.); gl_Position = vec4(p,0.,1.); }"));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog); gl.bindVertexArray(gl.createVertexArray());
  var U = {}; ["res", "eye", "cam", "zoom", "rails", "shift", "ball", "kind", "spin", "hot", "gate", "night", "ink", "print"].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });

  /* 바닥에 인쇄할 글자: 줄 이름, 개수, 28/28 */
  var paper = document.createElement("canvas"); paper.width = 3680; paper.height = 1600;
  function printFloor() {
    var c = paper.getContext("2d"), font = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", sans-serif';
    c.clearRect(0, 0, 3680, 1600); if ("letterSpacing" in c) c.letterSpacing = "0px"; c.textAlign = "center"; c.fillStyle = "#000";
    data.bins.forEach(function (name, i) {
      var x = (i + 1.1) * 400, n = data.requests.filter(function (r) { return r.bin === i; }).length;
      c.font = "600 118px " + font; c.fillText(name + " " + n, x, 170);
    });
    c.font = "800 1120px " + font; if ("letterSpacing" in c) c.letterSpacing = "-70px";
    c.fillText("28/28", 1840 - 35, 1300, 3180);
    gl.bindTexture(gl.TEXTURE_2D, sheet); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paper); gl.generateMipmap(gl.TEXTURE_2D);
  }
  var sheet = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, sheet);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  printFloor();
  if (document.fonts) Promise.all([document.fonts.load('800 100px "Pretendard Variable"', "28/"), document.fonts.load('600 100px "Pretendard Variable"', data.bins.join("") + "0123456789")]).then(function () { printFloor(); wake(); }, function () {});

  /* 구슬: 앞의 28개는 요청, 나머지는 모델 셋과 여분 */
  var KIND = { "read-only": 0, "workspace-write": 1, "destructive": 2 }, seen = data.bins.map(function () { return 0; });
  function rnd(i, k) { var x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }
  function scatter(cx, cz, seed) {
    var spots = [];
    for (var t = 0; spots.length < REQ && t < 9000; t++) {
      var x = cx - 5.6 + rnd(t, seed) * 7.6, z = cz - 3.4 + rnd(t, seed + 1) * 7.4, dx = x - cx, dz = z - cz;
      var inside = dx * dx / 7.2 + (dz + 0.3) * (dz + 0.3) / 9 < 1 || (dz > 1.9 && dz < 3.7 && dx > -3.5 + (3.7 - dz) * 0.8 && rnd(t, seed + 2) < 0.4);
      var gap = 0.9 + 0.13 * rnd(t, seed + 3);
      if (inside && spots.every(function (s) { return Math.hypot(s[0] - x, s[1] - z) > gap; })) spots.push([x, z]);
    }
    while (spots.length < REQ) spots.push([cx + rnd(spots.length, 5) * 5 - 2, cz - 4 - spots.length * 0.1]);
    return spots;
  }
  var first = scatter(2.5, -0.2, 1), final = scatter(2.5, -0.3, 21);
  var red = data.requests.findIndex(function (r) { return r.effect === "destructive"; });
  function nearestSpot(list, x, z) { return list.reduce(function (b, s, i) { return Math.hypot(s[0] - x, s[1] - z) < Math.hypot(list[b][0] - x, list[b][1] - z) ? i : b; }, 0); }
  // 빨간 구슬은 무리 앞쪽 눈에 띄는 자리
  [first, final].forEach(function (list) { var k = nearestSpot(list, 1.1, 1.9), t = list[k]; list[k] = list[red]; list[red] = t; });
  var HAIKU = REQ, SONNET = REQ + 1, OPUS = REQ + 2, CMD = N - 1, big = 1.5;
  // 부피가 가격에 비례하도록 반지름은 세제곱근
  var rOf = function (price) { return big * Math.cbrt(price / 4); }, rNew = big * Math.cbrt(data.context.full / data.context.window);
  // 되돌릴 수 없는 요청이 줄 맨 앞에 선다
  var rows = []; data.requests.map(function (_, i) { return i; }).sort(function (a, b) { return (b === red) - (a === red) || a - b; }).forEach(function (i) { rows[i] = seen[data.requests[i].bin]++; });
  var balls = [];
  for (var i = 0; i < N; i++) {
    var a = rnd(i, 6) * 6.28, t = 0.5 + rnd(i, 7) * 2, q = [Math.sin(t / 2) * Math.cos(a), Math.sin(t / 2) * 0.4, Math.sin(t / 2) * Math.sin(a), Math.cos(t / 2)], l = Math.hypot(q[0], q[1], q[2], q[3]);
    var b = { i: i, r: R, vx: 0, vy: 0, vz: 0, q: q.map(function (v) { return v / l; }), delay: rnd(i, 8) * 0.3 };
    if (i < REQ) {
      var item = data.requests[i], row = rows[i];
      b.kind = b.own = KIND[item.effect]; b.x = first[i][0]; b.z = first[i][1]; b.y = R + (still ? 0 : 4 + rnd(i, 10) * 9);
      var lane = [item.bin - 3.5, 3.1 - row * (R * 2 + 0.03)], away = [-16 - rnd(i, 11) * 5, -4 + rnd(i, 12) * 9];
      b.at = [first[i], lane, lane, away, away, away, final[i]];
    } else {
      b.kind = b.own = 3; b.y = R; b.x = 13 + (i - REQ) * 0.9; b.z = 1;
      var off = [13 + (i - REQ) * 0.9, 1]; b.at = [off, off, off, off, off, off, off];
      if (i > OPUS) b.r = 0;
    }
    b.want = b.r; balls.push(b);
  }
  // 부피를 눈으로 견주도록 같은 거리(z)에 나란히 놓는다
  function stand(i, price, talk) { var b = balls[i]; if (price) b.at[4] = price; if (talk) b.at[5] = talk; }
  stand(HAIKU, [-1.35, 0], [-0.5, 0]); stand(SONNET, [0.7, 0], null); stand(OPUS, [3.6, 0], [2.7, 0]);
  // 큰 구슬은 띠가 정면에서 보이게 세운다
  [HAIKU, SONNET, OPUS].forEach(function (i, n) { var a = [0.5, -0.42, 0.62][n]; balls[i].q = [0, 0, Math.sin(a / 2), Math.cos(a / 2)]; balls[i].x = balls[i].at[4][0]; balls[i].z = 0; balls[i].x += 14; balls[i].at.forEach(function (p, k) { if (k !== 4 && k !== 5) balls[i].at[k] = [balls[i].x, 0]; }); });
  balls[HAIKU].r = balls[HAIKU].want = rOf(0.1); balls[SONNET].r = balls[SONNET].want = rOf(2); balls[OPUS].r = balls[OPUS].want = big;
  balls[red].at[2] = [1.8, 5.05]; balls[CMD].at = balls[CMD].at.map(function () { return [1.8, 13]; }); balls[CMD].x = 1.8; balls[CMD].z = 13; balls[CMD].r = R;
  var cmd = { on: false, pass: false }, held = null, shown = -1, rested = false;

  var s = 0, want = 0, W = 0, H = 0, scale = Math.min(devicePixelRatio || 1, 1.5), cursor = null, hot = -1;
  var split = false, talk = 1, answer = "", gateNow = 0, openNow = 0;
  function ease(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
  function mix(a, b, t) { return a.map(function (v, i) { return v + (b[i] - v) * t; }); }

  function roll(b, dx, dz) {
    var d = Math.hypot(dx, dz); if (d < 1e-6 || b.r < 0.02) return;
    var h = d / b.r / 2, n = Math.sin(h), ax = dz / d * n, az = -dx / d * n, w = Math.cos(h), q = b.q;
    b.q = [w * q[0] + ax * q[3] - az * q[1], w * q[1] + az * q[0] - ax * q[2], w * q[2] + az * q[3] + ax * q[1], w * q[3] - ax * q[0] - az * q[2]];
    var l = Math.hypot(b.q[0], b.q[1], b.q[2], b.q[3]); for (var i = 0; i < 4; i++) b.q[i] /= l;
  }
  function crumb(b) { return b.i < REQ || b.i > OPUS && b.i < CMD; }
  function target(b) {
    if (b.i === CMD) return b.kick ? [15, -4] : cmd.on && s > 2.5 && s < 3.5 ? cmd.pass ? [1.9, -2.6] : [1.7, 5.7] : [1.8, 13];
    var k = Math.min(5, Math.floor(s)), f = s - k, t = ease((f * 1.35 - b.delay) / 1.0), p = b.at[k], n = b.at[k + 1];
    if (b.i === red && answer === "yes" && s > 1.5 && k < 3) { p = b.at[1]; if (k === 1) n = b.at[1]; }
    if (b.i === red && answer === "no" && s > 1.5 && k < 3) { p = [9, 7]; if (k === 1) n = p; }
    if (split && crumb(b) && s > 3.4 && s < 4.6) return b.shard;
    return [p[0] + (n[0] - p[0]) * t, p[1] + (n[1] - p[1]) * t];
  }
  function step(dt) {
    var energy = 0, sorted = s > 0.55 && s < 2.5;
    balls.forEach(function (b) {
      if (b === held) {
        b.vx = (cursor[0] - b.x) * 16; b.vz = (cursor[1] - b.z) * 16; b.x += b.vx * dt; b.z += b.vz * dt; b.y += (b.r + 0.45 - b.y) * 12 * dt; b.vy = 0;
        roll(b, b.vx * dt, b.vz * dt); energy += 1; return;
      }
      b.free = Math.max(0, (b.free || 0) - dt);
      var t = target(b), loose = b.free > 0 ? 0.04 : 1, pull = (b.i === CMD ? 9 : sorted ? 60 : 22) * loose, drag = Math.exp(-(b.i === CMD ? 2.6 : sorted ? 9 : 5) * (b.free > 0 ? 0.2 : 1) * dt);
      b.want = b.i === CMD ? R : b.i === OPUS ? (s > 4.5 && s < 5.6 ? rNew * Math.cbrt(talk) : split ? 0 : big) : b.i === HAIKU ? (s > 4.5 && s < 5.6 ? rNew : rOf(0.1)) : b.i === SONNET ? rOf(2) : split && s > 3.4 && s < 4.6 ? rOf(0.1) : b.i < REQ ? R : 0;
      var grow = (b.want - b.r) * (1 - Math.exp(-9 * dt)); b.r += grow; energy += Math.abs(grow) * 30;
      b.vx += (t[0] - b.x) * pull * dt; b.vz += (t[1] - b.z) * pull * dt;
      if (cursor && !held && b.i !== hot && b.y < b.r * 2 && !sorted && !(b.free > 0)) {
        var cx = b.x - cursor[0], cz = b.z - cursor[1], d = Math.hypot(cx, cz) || 1, reach = b.r + 0.5;
        if (d < reach) { b.vx += cx / d * (reach - d) * 60 * dt; b.vz += cz / d * (reach - d) * 60 * dt; }
      }
      b.vx *= drag; b.vz *= drag; b.vy -= 22 * dt; b.y += b.vy * dt;
      if (b.y < b.r) { b.y = b.r; b.vy = b.vy < -1.2 ? -b.vy * 0.38 : 0; }
      var dx = b.vx * dt, dz = b.vz * dt; b.x += dx; b.z += dz; roll(b, dx, dz);
      if (b.i === CMD && cmd.on && b.z < 4.63 && !b.kick) {
        b.kind = cmd.pass ? 1 : 2;
        if (!cmd.pass) { b.z = 4.63; b.vz = Math.abs(b.vz) * 0.55; b.vy = 1.6; }
      }
      energy += Math.abs(b.vx) + Math.abs(b.vz) + Math.abs(b.vy);
    });
    // 줄에 다 들어갈 무렵에는 서로 밀지 않아 정확히 맞물린다
    var firm = s > 0.8 && s < 2.4 ? 0 : 1;
    if (firm) for (var i = 0; i < N; i++) for (var j = i + 1; j < N; j++) {
      var a = balls[i], c = balls[j]; if (a.r < 0.05 || c.r < 0.05) continue;
      var ex = c.x - a.x, ey = c.y - a.y, ez = c.z - a.z, sum = a.r + c.r, dd = ex * ex + ey * ey + ez * ez;
      if (dd >= sum * sum || dd < 1e-9) continue;
      var l = Math.hypot(ex, ez) || 1e-3, push = sum - Math.sqrt(dd), ma = a.r * a.r * a.r, mc = c.r * c.r * c.r, wa = a === held ? 0 : c === held ? 1 : mc / (ma + mc), wc = 1 - wa;   // 손에 쥔 구슬은 밀리지 않는다
       ex /= l; ez /= l;
      a.x -= ex * push * wa; a.z -= ez * push * wa; c.x += ex * push * wc; c.z += ez * push * wc;
      var v = (c.vx - a.vx) * ex + (c.vz - a.vz) * ez;
      if (v < 0) { a.vx += ex * v * 1.4 * wa; a.vz += ez * v * 1.4 * wa; c.vx -= ex * v * 1.4 * wc; c.vz -= ez * v * 1.4 * wc; }
    }
    var g = (1 - ease(Math.max(2 - s, s - 3, 0) / 0.42)) ; gateNow += (g - gateNow) * (1 - Math.exp(-8 * dt)); var o = (s > 2.5 ? cmd.on && cmd.pass : answer === "yes") ? 1 : 0; openNow += (o - openNow) * (1 - Math.exp(-7 * dt)); energy += (Math.abs(g - gateNow) + Math.abs(o - openNow)) * 4;
    return energy;
  }

  /* 카메라: 눈, 보는 곳, 배율, 화면 밀기 */
  var WIDE = [
    { eye: [0.1, 3.5, 7.7], look: [0.35, 0.1, 0.35], zoom: 1.35, sx: 0, sy: -0.06 },
    { eye: [-1.2, 9.8, 13.8], look: [0, 0, 2.0], zoom: 1.4, sx: 0.31, sy: 0.02 },
    { eye: [0.3, 1.9, 9.6], look: [0.45, 0.5, 3.6], zoom: 1.3, sx: 0, sy: -0.2 },
    { eye: [0.7, 2.7, 10.4], look: [1.5, 0.4, 3.4], zoom: 1.2, sx: 0.4, sy: 0.12 },
    { eye: [0.9, 2.2, 10.4], look: [0.9, 0.9, 0], zoom: 1.36, sx: 0.05, sy: -0.17 },
    { eye: [0.6, 2.2, 9.6], look: [0.6, 0.9, 0], zoom: 1.4, sx: 0.12, sy: -0.06 },
    { eye: [-0.6, 3.1, 7.6], look: [-0.1, 0.1, 0.2], zoom: 1.35, sx: 0, sy: -0.06 }];
  var TALL = [
    { eye: [1.5, 5.4, 10.6], look: [1.4, 0, 0.9], zoom: 1.5, sx: 0, sy: -0.27 },
    { eye: [0, 13, 16], look: [0, 0, 1.6], zoom: 0.93, sx: 0, sy: -0.13 },
    { eye: [1.8, 2.9, 12.4], look: [1.8, 0.4, 4], zoom: 0.98, sx: 0, sy: -0.2 },
    { eye: [1.8, 2.9, 12.4], look: [1.8, 0.4, 4], zoom: 0.98, sx: 0, sy: -0.3 },
    { eye: [1.65, 3.6, 15], look: [1.65, 0.6, 0], zoom: 0.92, sx: 0, sy: -0.27 },
    { eye: [1.6, 3.4, 13], look: [1.6, 0.7, 0], zoom: 1.0, sx: 0, sy: -0.27 },
    { eye: [1.6, 5.4, 10.6], look: [1.5, 0, 0.9], zoom: 1.5, sx: 0, sy: -0.56 }];
  function norm(v) { var l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  var view = {}, sway = [0, 0];
  function camera() {
    var set = W / H < 0.85 ? TALL : WIDE, k = Math.min(5, Math.floor(s)), t = ease(s - k), a = set[k], b = set[k + 1], n = function (x, y) { return x + (y - x) * t; };
    var eye = mix(a.eye, b.eye, t), look = mix(a.look, b.look, t), fit = set === WIDE ? Math.min(1, W / H / 1.56) : 1;
    eye[0] += sway[0] * 0.35; eye[1] += sway[1] * 0.2;
    var f = norm(look.map(function (v, i) { return v - eye[i]; })), r = norm(cross(f, [0, 1, 0]));
    view = { eye: eye, f: f, r: r, u: cross(r, f), zoom: n(a.zoom, b.zoom) * Math.pow(fit, 1.4), sx: n(a.sx, b.sx) * fit, sy: n(a.sy, b.sy) };
  }
  function project(x, y, z) {
    var d = [x - view.eye[0], y - view.eye[1], z - view.eye[2]], dot = function (a) { return a[0] * d[0] + a[1] * d[1] + a[2] * d[2]; }, w = dot(view.f);
    return [W / 2 + (dot(view.r) / w * view.zoom + view.sx) * H, H / 2 - (dot(view.u) / w * view.zoom + view.sy) * H, w];
  }
  function unproject(px, py) {
    var ux = (px - W / 2) / H - view.sx, uy = (H / 2 - py) / H - view.sy;
    var d = [0, 1, 2].map(function (i) { return view.r[i] * ux + view.u[i] * uy + view.f[i] * view.zoom; });
    if (d[1] > -1e-3) return null;
    var t = (R - view.eye[1]) / d[1]; return [view.eye[0] + d[0] * t, view.eye[2] + d[2] * t];
  }

  var ballU = new Float32Array(N * 4), spinU = new Float32Array(N * 4), kindU = new Float32Array(N);
  function dark() { return ease((s - 2.4) / 0.4) * (1 - ease((s - 3.2) / 0.4)); }
  function render() {
    camera(); var lit = hot >= 0 ? hot : shown;
    balls.forEach(function (b, i) { ballU.set([b.x, b.y, b.z, b.r], i * 4); spinU.set(b.q, i * 4); kindU[i] = b.kind; });
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.res, canvas.width, canvas.height); gl.uniform3fv(U.eye, view.eye);
    gl.uniformMatrix3fv(U.cam, false, [].concat(view.r, view.u, view.f)); gl.uniform1f(U.zoom, view.zoom); gl.uniform2f(U.shift, view.sx, view.sy);
    gl.uniform1f(U.rails, ease((s - 0.35) / 0.4) * (1 - ease((s - 2.1) / 0.5))); gl.uniform2f(U.gate, gateNow, openNow);
    gl.uniform4fv(U.ball, ballU); gl.uniform4fv(U.spin, spinU); gl.uniform1fv(U.kind, kindU); gl.uniform1i(U.hot, lit);
    gl.uniform1f(U.night, dark()); gl.uniform1f(U.ink, ease((s - 0.7) / 0.25) * (1 - ease((s - 1.05) / 0.3))); gl.uniform1i(U.print, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    hooks.frame({ s: s, night: dark(), hot: lit, W: W, H: H, project: project, balls: balls, HAIKU: HAIKU, SONNET: SONNET, OPUS: OPUS });
  }

  var frame = 0, last = 0, calm = 0, slow = 0, covered = false, aim = [0, 0];
  function resize() { canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale); }
  function size() { var box = canvas.getBoundingClientRect(); W = box.width; H = box.height; resize(); scroll(); }
  function tick(now) {
    var gone = Math.max(0, now - last), dt = Math.min(0.033, gone / 1000); last = now;
    // 느린 기기에서는 해상도를 낮춘다
    slow = gone > 26 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 14 && scale > 0.6) { scale = Math.max(0.6, scale * 0.8); slow = 0; resize(); }
    s += (want - s) * (1 - Math.exp(-dt * 10));
    sway[0] += (aim[0] - sway[0]) * (1 - Math.exp(-dt * 4)); sway[1] += (aim[1] - sway[1]) * (1 - Math.exp(-dt * 4));
    if (shown >= 0 && s > 0.15) shown = -1;
    if (split && (s < 3.2 || s > 4.75)) { api.split(false); hooks.merged(); }
    var e = step(dt / 2) + step(dt / 2);
    render();
    if (s > 2.92 && !cmd.on && s < 3.1) hooks.arrived();
    calm = e < 0.15 && Math.abs(want - s) < 0.0005 && Math.abs(aim[0] - sway[0]) < 0.002 ? calm + 1 : 0;
    frame = calm < 20 && !covered ? requestAnimationFrame(tick) : 0;
    if (!frame && !covered) sharpen();
  }
  // 멈추면 한 번 더 또렷하게 그린다
  function sharpen() {
    var full = Math.min(devicePixelRatio || 1, 2); if (full <= scale) return;
    canvas.width = Math.round(W * full); canvas.height = Math.round(H * full); render(); rested = true;
  }
  function wake() {
    if (rested) { rested = false; resize(); }
    calm = 0; if (!W || covered) return;
    if (still) { s = Math.round(want); for (var i = 0; i < 420; i++) step(0.016); if (s === 3 && !cmd.on) hooks.arrived(); render(); return; }
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }
  // 다음 장면이 화면 아래에서 올라오는 동안 카메라가 옮겨 간다
  function scroll() {
    var tops = sections.map(function (el) { return el.getBoundingClientRect().top; }), k = 0;
    while (k < tops.length - 1 && tops[k + 1] <= 0) k++;
    want = k < tops.length - 1 ? k + Math.max(0, Math.min(1, 1 - tops[k + 1] / H)) : k;
    covered = hooks.covered(H);
    wake();
  }
  addEventListener("scroll", scroll, { passive: true });
  function point(e) {
    if (!view.r) return;
    var x = e.clientX, y = e.clientY, best = -1, near = 1;
    balls.forEach(function (b, i) {
      if (i >= REQ || b.kind === 3) return;
      var c = project(b.x, b.y, b.z); if (c[2] < 0.5) return;
      var d = Math.hypot(c[0] - x, c[1] - y) / (b.r / c[2] * view.zoom * H);
      if (d < near) { near = d; best = i; }
    });
    var over = e.target.closest && e.target.closest("a,button,input,details,.block");
    var spot = unproject(x, y); cursor = held ? spot || cursor : over ? null : spot; hot = held ? held.i : over || s > 2.3 && s < 5.6 ? -1 : best; if (hot >= 0) shown = -1;
    document.documentElement.style.cursor = held ? "grabbing" : hot >= 0 && playful() ? "grab" : "";
    if (e.pointerType === "mouse") aim = [x / W - 0.5, 0.5 - y / H];
    wake();
  }
  // 첫 화면과 마지막 화면에서는 잡아서 던질 수 있다
  function playful() { return s < 0.35 || s > 5.7; }
  addEventListener("pointermove", point, { passive: true });
  addEventListener("pointerdown", function (e) {
    point(e); if (hot < 0 || !cursor || !playful() || still || e.button) return;
    held = balls[hot]; held.free = 0; document.documentElement.style.userSelect = "none"; if (e.pointerType === "mouse") e.preventDefault(); wake();
  });
  function release() {
    if (!held) return;
    var v = Math.hypot(held.vx, held.vz), cap = v > 14 ? 14 / v : 1; held.vx *= cap; held.vz *= cap; held.free = v > 1.5 ? 1.5 : 0; held = null; document.documentElement.style.cursor = document.documentElement.style.userSelect = ""; wake();
  }
  addEventListener("pointerup", release); addEventListener("pointercancel", release); addEventListener("blur", release);
  canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); covered = true; cancelAnimationFrame(frame); hooks.lost(); });
  document.addEventListener("pointerleave", function () { if (held) return; cursor = null; hot = -1; aim = [0, 0]; wake(); });
  new ResizeObserver(size).observe(canvas); size();

  var api = {
    answer: function (value) { answer = value; wake(); },
    talk: function (times) { talk = times; wake(); },
    split: function (on) {
      split = on; var o = balls[OPUS], n = 0;
      balls.forEach(function (b) {
        if (!crumb(b)) return;
        if (on) {
          var ring = Math.sqrt(n + 0.5), a = n * 2.39996; n++;
          b.shard = [o.at[4][0] - 0.25 + Math.cos(a) * ring * 0.46, o.at[4][1] - 1.7 + Math.sin(a) * ring * 0.46];
          b.kind = 3; b.r = 0.05; b.x = o.x + Math.cos(a) * ring * 0.14; b.z = o.z + Math.sin(a) * ring * 0.14; b.y = 0.4 + rnd(b.i, 3) * 2.2; b.vx = Math.cos(a) * 4; b.vz = Math.sin(a) * 4; b.vy = 2 + rnd(b.i, 4) * 3;
        } else { b.kind = b.own; b.x = b.at[4][0]; b.z = b.at[4][1]; b.y = R; b.vx = b.vz = b.vy = 0; if (b.i > OPUS) b.r = 0; }
      });
      wake();
    },
    scene: function () { return s; },
    // 명령 구슬이 관문으로 굴러간다
    judge: function (pass) { var b = balls[CMD]; cmd.on = true; cmd.pass = pass; b.kick = false; b.kind = 0; b.x = 1.1; b.z = 9.2; b.y = R; b.vx = 1.2; b.vz = pass ? -9 : -14; b.vy = 0; wake(); },
    kick: function () { if (still) return; var b = balls[CMD]; b.kick = true; b.free = 1.4; b.kind = 2; b.x = -8; b.z = 2.4; b.y = R; b.vx = 19; b.vz = -2.2; wake(); },
    // 커서가 없을 때 소개할 구슬을 차례로 고른다
    show: function (on) {
      if (!on || hot >= 0 || held || !W || !view.r) { if (shown >= 0) { shown = -1; wake(); } return; }
      var list = balls.filter(function (b) { if (b.i >= REQ) return false; var p = project(b.x, b.y, b.z); return p[0] > W * (W > 800 ? 0.5 : 0.15) && p[0] < W * 0.85 && p[1] > H * 0.42 && p[1] < H * 0.86; }).map(function (b) { return b.i; });
      if (!list.length) return; var next = list.find(function (i) { return i > shown; }); shown = next === undefined ? list[0] : next; wake();
    }
  };
  return api;
};
