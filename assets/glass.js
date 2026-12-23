// 유리구슬과 글자를 픽셀마다 광선으로 계산한다. 외부 라이브러리 없음.
// 장면: 0 첫 화면, 1 여덟 줄, 2 허락, 3 명령 검사(불 꺼짐), 4 모델 가격, 5 대화 길이, 6 스킬, 7 설치
// 빠르게 그리는 방법: 바닥의 그림자와 빛은 한 장에 먼저 굽고, 화면에 있는 구슬만 계산하고,
// 평평한 바닥은 한 번, 윤곽만 여러 번 본다. 아무것도 움직이지 않으면 그리지 않는다.
globalThis.KIT_GLASS = function (canvas, data, sections, hooks) {
  "use strict";
  var REQ = data.requests.length, SKILLS = data.skills.flatMap(function (g, n) { return g.items.map(function (item) { return { item: item, group: n }; }); }), SK = SKILLS.length;
  var N = REQ + 16, R = 0.42, LAST = 7, TALLNESS = 0.5, LIGHT = innerWidth < 900 ? 640 : 896;
  var gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!gl) return null;
  // 톤 조정 뒤 정확히 이 색이 되도록 거꾸로 계산한다
  function linear(rgb) { return rgb.map(function (v) { var c = Math.pow(v / 255, 1.12); return c < 0.72 ? c : 0.72 - 0.28 * Math.log(1 - Math.min(0.995, (c - 0.72) / 0.28)); }); }

  var COMMON = `#version 300 es
precision highp float; precision highp sampler2D;
#define N ${N}
uniform int count;
uniform vec4 ball[N];      // 위치, 반지름
uniform vec4 tone[N];      // 유리색, 투명한지
uniform vec4 area;         // 바닥 그림이 덮는 곳
uniform vec4 plate; uniform float tall; uniform sampler2D sdf;   // 글자: 놓인 곳, 두께, 거리장
uniform float rails, night; uniform vec3 alarm; uniform vec2 gate; uniform vec3 GROUND;
out vec4 color;
float letters(vec2 p){ vec2 t = (p - plate.xy)/plate.zw; vec2 o = max(max(-t, t-1.), 0.)*plate.zw; return textureLod(sdf, clamp(t,0.,1.), 0.).r + length(o); }
`;
  // 바닥: 부드러운 그림자와, 유리를 지나며 색이 묻은 빛
  var FLOOR = COMMON + `
uniform vec2 size;
void main(){
  vec2 p = area.xy + gl_FragCoord.xy/size*area.zw; vec3 lit = vec3(1.), glow = vec3(0.);
  if (tall > .01) {
    float sd = letters(p), shade = 0.;
    if (sd < 1.6) { for (int i=1;i<=10;i++) shade = max(shade, smoothstep(.05,-.05, letters(p - vec2(.72,.48)*tall*float(i)*.1))*(1.-.035*float(i))); lit *= mix(vec3(1.), vec3(.42,.43,.52), shade*.86); lit *= 1. - .42*exp(-max(sd,0.)/.11); }
  }
  for (int i=0;i<count;i++){
    vec3 c = ball[i].xyz, g = tone[i].rgb; float R = ball[i].w, r2 = R*R; vec2 d = p - c.xz; float dd = dot(d,d); if (dd > 24.*r2 + c.y*c.y) continue;
    bool clear = tone[i].a > .5; float lift = max(c.y - R, 0.), size = R*(1.+lift*.5);
    float contact = exp(-dd/(r2*.34) - lift*3./(R/.42));
    vec2 s = d - vec2(.72,.48)*c.y;
    float shade = 1. - smoothstep(size*.50, size*1.50, length(s*vec2(.92,1.)));
    vec2 ax = vec2(.832,.555), e = s + R*ax*.10; float al = dot(e,ax), ac = dot(e,vec2(-ax.y,ax.x));
    float focus = exp(-(al*al/(r2*.22) + ac*ac/(r2*.024))) + .20*exp(-dot(e,e)/(r2*.34));
    vec3 tint = mix(g, vec3(1.), clear ? .55 : .12);
    lit *= mix(vec3(1.), mix(vec3(.30,.33,.42), tint, .32), shade*.80*exp(-lift*.5));
    vec3 beam = focus * (clear ? vec3(.50) : g*2.3 + vec3(.05,.08,.10)) * exp(-lift);
    lit += beam; glow += beam * (clear ? vec3(.30,.40,.70) : vec3(.55));
    lit *= 1. - .78*contact;
  }
  if (rails > .01 && abs(p.x)<4.5){ float x = abs(fract(p.x+.5)-.5); lit *= 1. - .42*rails*exp(-x*x/.012)*(1.-smoothstep(3.6,3.95,abs(p.y))); }
  if (gate.x > .01) { vec2 a = p - vec2(.25,4.15), b = p - vec2(3.35,4.15); float bar = p.y-4.15-.30; lit *= 1. - gate.x*(.6*exp(-dot(a,a)/.03) + .6*exp(-dot(b,b)/.03)); lit *= 1. - .16*gate.x*(1.-gate.y)*exp(-bar*bar/.03)*smoothstep(.2,.6,p.x)*(1.-smoothstep(3.2,3.7,p.x)); }
  if (gate.x > .01) { vec2 k = vec2(max(abs(p.x-1.8)-1.55,0.), p.y-4.15); glow += alarm*gate.x*(.85*exp(-dot(k,k)/.10) + .30*exp(-dot(k,k)/1.6)); }
  color = vec4(sqrt((GROUND*lit + night*glow)*.25), 1.);
}`;
  var FRAG = COMMON + `
uniform vec2 res; uniform vec3 eye; uniform mat3 cam; uniform float zoom; uniform vec2 shift;
uniform vec4 vein[N];      // 띠 색, 무늬(가닥*100 + 꼬임*10 + 너비)
uniform vec4 spin[N];      // 회전 (사원수)
uniform int hot; uniform float ink, fine; uniform vec3 paint; uniform sampler2D print, light;
const float IOR = 1.5;
vec3 turn(vec4 q, vec3 v){ vec3 t = 2.*cross(q.xyz, v); return v + q.w*t + cross(q.xyz, t); }

// 스튜디오 조명: 천장 소프트박스, 옆 스트립, 어두운 반사판
float box(vec2 p, vec2 b, float s){ vec2 d = abs(p) - b; return 1. - smoothstep(-s, s, max(d.x, d.y)); }
vec3 env(vec3 d, float soft){
  vec3 c = mix(vec3(.62,.65,.71), vec3(.90,.92,.96), smoothstep(-.1,.7,d.y)) * (1.-.90*night);
  c = mix(GROUND, c, smoothstep(.0,.35,d.y));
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
float near(vec3 o, vec3 d, int skip, out int id){
  float t = 1e5; id = -1;
  for (int i=0;i<count;i++){ if (i==skip) continue; vec3 p = o - ball[i].xyz; float b = dot(p,d); if (b > 0.) continue; vec3 q = p - b*d; float h = ball[i].w*ball[i].w - dot(q,q); if (h<0.) continue; h = -b - sqrt(h); if (h>1e-3 && h<t){ t=h; id=i; } }
  return t;
}
// 끝이 둥근 금속 봉
float capsule(vec3 o, vec3 d, vec3 a, vec3 b, float r, out vec3 n){
  vec3 ba=b-a, oa=o-a; float baba=dot(ba,ba), bard=dot(ba,d), baoa=dot(ba,oa), rdoa=dot(d,oa), oaoa=dot(oa,oa);
  float A=baba-bard*bard, B=baba*rdoa-baoa*bard, C=baba*oaoa-baoa*baoa-r*r*baba, h=B*B-A*C, t=1e5;
  if (h>=0.){ float s=(-B-sqrt(h))/A, y=baoa+s*bard; if (y>0. && y<baba) t=s; else { vec3 oc=y<=0.?oa:o-b; B=dot(d,oc); C=dot(oc,oc)-r*r; h=B*B-C; if (h>0.) t=-B-sqrt(h); } }
  if (t<1e-3) t=1e5; vec3 p=oa+t*d; n=(p-ba*clamp(dot(p,ba)/baba,0.,1.))/r; return t;
}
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
// 두께가 있는 글자. 거리장을 따라 걸어간다
const float SOFT = .045;
float solid(vec3 p){ vec2 q = vec2(letters(p.xz) + SOFT, abs(p.y - tall*.5) - tall*.5 + SOFT); return min(max(q.x,q.y),0.) + length(max(q,0.)) - SOFT; }
float slab(vec3 o, vec3 d, out vec3 n, out bool grazed){
  grazed = false; if (tall < .02) return 1e5;
  vec3 lo = vec3(plate.x,0.,plate.y), hi = vec3(plate.x+plate.z,tall,plate.y+plate.w), a = (lo-o)/d, b = (hi-o)/d, m = min(a,b), M = max(a,b);
  float t = max(max(m.x,m.y),max(m.z,0.)), end = min(M.x,min(M.y,M.z)); if (t > end) return 1e5; grazed = true;
  for (int i=0;i<44;i++){
    vec3 p = o+d*t; float e = solid(p);
    if (e < .0035) { vec2 h = vec2(.024,-.024); n = normalize(h.xyy*solid(p+h.xyy) + h.yyx*solid(p+h.yyx) + h.yxy*solid(p+h.yxy) + h.xxx*solid(p+h.xxx)); return t; }
    t += max(e,.004); if (t > end) return 1e5;
  }
  return 1e5;
}
vec3 floorAt(vec3 p, int skip){
  vec2 t = (p.xz - area.xy)/area.zw; vec3 v = textureLod(light, t, 0.).rgb; v *= v*4.;
  if (skip >= 0) { vec2 d = p.xz - ball[skip].xz; v = mix(v, max(v, GROUND*.92), .62*exp(-dot(d,d)/(ball[skip].w*ball[skip].w*1.7))); }   // 제 그림자를 구슬 속에서 줄인다
  if (ink > .01) { vec2 k = (p.xz - vec2(-4.6,3.72))/vec2(9.2,.5); if (k.x>0. && k.x<1. && k.y>0. && k.y<1.) v *= 1. - .92*ink*textureLod(print, k, max(0., log2(distance(eye,p)*320./(zoom*res.y)))).a; }
  vec2 k = abs(t-.5); return mix(v, GROUND*.93, smoothstep(.34,.49,max(k.x,k.y)));
}
vec3 coat(vec3 p, vec3 n, vec3 d, float soft){   // 글자 겉면
  float f = .045 + .955*pow(1.-max(-dot(n,d),0.),5.), up = .5+.5*n.y; vec3 l = normalize(vec3(-.55,.75,-.40)), body = mix(paint, vec3(1.02,1.0,.97), smoothstep(.80,.93,n.y));
  return body*(.34 + .30*up + .62*max(dot(n,l),0.))*(1.-.72*night) + env(reflect(d,n), mix(soft, .5, smoothstep(.96,.995,n.y)))*f;
}

// 구슬 안의 꼬인 띠. 띠가 있는 기둥 안에서만 걷는다
vec4 ribbon(int id, vec3 a, vec3 d, float len){
  vec4 q = spin[id]; q.xyz = -q.xyz; float R = ball[id].w, code = vein[id].a, wide = fract(code), blades = floor(code/100.), twist = floor(mod(code,100.))*.1;
  vec3 o = turn(q,a)/R, k0 = vein[id].rgb; d = turn(q,d)*len/R; vec4 acc = vec4(0.);
  float A = dot(d.xz,d.xz), B = dot(o.xz,d.xz), C = dot(o.xz,o.xz) - wide*wide, h = B*B - A*C; if (h < 0.) return acc;
  h = sqrt(h); float t0 = max((-B-h)/max(A,1e-4), 0.), t1 = min((-B+h)/max(A,1e-4), 1.); if (t1 <= t0) return acc;
  int n = R > .6 ? 44 : 26; float dt = (t1-t0)/float(n), dens = 1. - exp(-dt*len/R*26.);
  for (int i=0;i<n;i++){
    vec3 p = o + d*(t0 + dt*(float(i)+.5)); float r = length(p.xz), w = p.y*twist, y2 = p.y*p.y;
    float edge = wide*(1.-y2*1.5) + .005; if (r > edge || y2 > .67) continue;
    vec2 v = p.xz; if (blades > 1.5) v = vec2(v.x*v.x-v.y*v.y, 2.*v.x*v.y)/max(r,1e-3); if (blades > 2.5) v = vec2(v.x*p.x-v.y*p.z, v.x*p.z+v.y*p.x)/max(r,1e-3);
    float blade = abs(v.y*cos(w) + v.x*sin(w))/blades;
    float m = (1.-smoothstep(.022,.050,blade)) * (1.-smoothstep(edge-.02,edge,r));
    vec3 k = mix(k0, k0*.55+.45, smoothstep(.2,1.,r/wide)*.6) * (.66 + .5*smoothstep(-.6,.7,p.y)) * (.90 + .10*sin(r*70.+p.y*9.));
    acc += vec4(k,1.)*m*dens*(1.-acc.a); if (acc.a > .97) break;
  }
  return acc;
}
vec3 simple(int id, vec3 p, vec3 d){   // 다른 구슬에 비친 구슬
  vec3 n = (p-ball[id].xyz)/ball[id].w, g = tone[id].rgb; float f = .05+.95*pow(1.-abs(dot(n,d)),5.);
  vec3 through = env(refract(d,n,1./IOR)*vec3(1.,-1.,1.), 0.);
  return g*(.35+.5*min(through,vec3(1.3))) + env(reflect(d,n), 0.)*f;
}
vec3 world(vec3 o, vec3 d, int skip){
  int id; float t = near(o,d,skip,id); vec3 n, m; bool z; float r = rod(o,d,n), g = d.y<-1e-4 ? -o.y/d.y : 1e5, b = slab(o,d,m,z);
  if (b<t && b<r && b<g) return coat(o+d*b,m,d,.35);
  if (r<t && r<g) return env(reflect(d,n),.35)*vec3(.62,.64,.68) + night*(vec3(.16,.19,.36) + alarm);
  if (t<g) return simple(id,o+d*t,d);
  if (g<1e4) return floorAt(o+d*g,skip);
  return env(d, 0.);
}
vec3 marble(int id, vec3 p, vec3 d){
  float R = ball[id].w; bool clear = tone[id].a>.5; vec3 c = ball[id].xyz, n = normalize(p-c), g = tone[id].rgb;
  float cosi = max(-dot(n,d),.035), f = .055 + .945*pow(1.-cosi,5.);
  vec3 refl = world(p+n*.002, reflect(d,n), id);
  vec3 in1 = refract(d,n,1./IOR); float len = -2.*dot(p-c,in1);
  vec3 q = p + in1*len, m = -normalize(q-c), outd = refract(in1,m,IOR);
  vec4 core = ribbon(id,p-c,in1,len);
  vec3 back = core.a > .96 ? vec3(0.) : dot(outd,outd)<.01 ? env(reflect(in1,m), 0.) : world(q-m*.002,outd,id);
  float depth = len/(2.*R);
  vec3 absorb = clear ? exp(-vec3(.20,.10,.06)*depth) : pow(g+.003, vec3(.42+.62*depth));
  vec3 body = min(back,vec3(3.))*absorb;
  float gather = pow(max(dot(-m, normalize(vec3(.75,-1.,.55))),0.),5.);
  body += (clear ? vec3(.10) : g*1.5 + vec3(.04,.08,.12)) * gather + (clear ? vec3(0.) : g*(.10*night + .05)*(1.-depth*.35));
  body = body*(1.-core.a) + core.rgb*mix(vec3(1.), absorb, .22)*1.10;
  return mix(body, min(refl,vec3(12.)), f);
}
vec3 film(vec3 c){ c = max(c,0.); vec3 hi = 1.-exp(-(c-.72)/.28); c = mix(c, .72+.28*hi, step(.72,c)); return pow(c, vec3(1./1.12)); }

// edge: 가장 가까운 윤곽까지의 거리(픽셀). 멀면 한 번만 봐도 된다
vec3 look(vec2 px, out float edge){
  vec2 uv = (px - .5*res)/res.y - shift; vec3 d = normalize(cam*vec3(uv, zoom)); float t = 1e5; int id = -1; edge = 1e5;
  for (int i=0;i<count;i++){ vec3 p = eye - ball[i].xyz; float b = dot(p,d); vec3 q = p - b*d; float l = dot(q,q), w = ball[i].w; edge = min(edge, abs(sqrt(l)-w)/-b); if (l > w*w) continue; float h = -b - sqrt(w*w-l); if (h<t){ t=h; id=i; } }
  edge *= zoom*res.y;
  vec3 n, m; bool grazed; float r = rod(eye,d,n), g = d.y<-1e-4 ? -eye.y/d.y : 1e5, b = slab(eye,d,m,grazed);
  if (grazed || rails > .01 || gate.x > .01) edge = 0.;
  if (b<t && b<r && b<g) {
    vec3 o = eye+d*b, l = reflect(d,m), c = coat(o,m,d,.02); int k; float h = near(o+m*.002,l,-1,k);
    float f = .045 + .955*pow(1.-max(-dot(m,d),0.),5.); if (h<1e4) c = mix(c, simple(k,o+l*h,l), f*2.);
    for (int i=0;i<count;i++){ vec3 v = ball[i].xyz - o; float e = length(v), w = ball[i].w; if (e > w*2.6) continue; c *= 1. - .62*max(dot(v/e,m),0.)*exp(-(e-w)/(w*.35)); }
    return c;
  }
  if (r<t && r<g) {
    vec3 o = eye+d*r+n*.002, l = reflect(d,n); int k; float h = near(o,l,-1,k);
    return (h<1e4 ? mix(simple(k,o+l*h,l), env(l,.35), .35) : l.y<0. ? floorAt(o-l*o.y/l.y,-1) : env(l,.35))*vec3(.72,.74,.78) + night*(alarm*(.55+.75*max(n.y,0.)) + vec3(.27,.31,.60)*(1.-.85*min(1.,alarm.x+alarm.z*.5))*(.45+.55*max(n.y,0.)) + vec3(.5,.55,.8)*pow(max(dot(n,normalize(vec3(-.5,.7,.6))),0.),24.));
  }
  if (t<g) { edge = min(edge, 0.); return marble(id, eye+d*t, d) + (id==hot ? .06 : 0.); }
  if (g<1e4) return floorAt(eye+d*g,-1);
  return GROUND*.93;
}
void main(){
  vec2 px = gl_FragCoord.xy; float e, z; vec3 c = film(look(px, e));
  if (e < 1.2) {
    vec3 b = film(look(px+vec2(.34,.22), z)), v = abs(c-b); c = .5*(c+b);
    if (max(v.x,max(v.y,v.z)) > fine) c = .5*c + .25*(film(look(px+vec2(-.32,.30), z)) + film(look(px+vec2(-.05,-.38), z)));
  }
  color = vec4(c + (fract(sin(dot(px,vec2(12.9898,78.233)))*43758.5453)-.5)/255., 1.);
}`;
  var VERT = "#version 300 es\nvoid main(){ vec2 p = vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.); gl_Position = vec4(p,0.,1.); }";
  function start(frag) {
    var prog = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]].forEach(function (p) { var s = gl.createShader(p[0]); gl.shaderSource(s, p[1]); gl.compileShader(s); gl.attachShader(prog, s); });
    gl.linkProgram(prog); return prog;
  }
  function finish(prog, names) {
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || gl.getAttachedShaders(prog).map(function (s) { return gl.getShaderInfoLog(s); }).join("\n"));
    var u = {}; names.forEach(function (n) { u[n] = gl.getUniformLocation(prog, n); }); return u;
  }
  var SHARED = ["count", "ball", "tone", "area", "plate", "tall", "sdf", "rails", "gate", "night", "alarm", "GROUND"];
  var bake = start(FLOOR), draw = start(FRAG), B, U, parallel = gl.getExtension("KHR_parallel_shader_compile");
  function texture(filter) {
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  var FONT = '"Kit Display", "Kit Sans", Pretendard, "Apple SD Gothic Neo", sans-serif';
  var lightTex = texture(gl.LINEAR), target0 = gl.createFramebuffer();
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGB10_A2, LIGHT, LIGHT); gl.bindFramebuffer(gl.FRAMEBUFFER, target0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, lightTex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  /* 줄 이름은 바닥에 인쇄한다 */
  var printTex = texture(gl.LINEAR_MIPMAP_LINEAR);
  function printFloor() {
    var paper = document.createElement("canvas"), c = paper.getContext("2d"); paper.width = 2944; paper.height = 160; c.textAlign = "center"; c.font = "800 84px " + FONT;
    data.bins.forEach(function (name, i) { c.fillText(name + " " + data.requests.filter(function (r) { return r.bin === i; }).length, (i + 1.1) * 320, 112); });
    gl.bindTexture(gl.TEXTURE_2D, printTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paper); gl.generateMipmap(gl.TEXTURE_2D);
  }

  /* 글자를 거리장으로 바꾼다. 그림과 충돌 계산이 같은 값을 쓴다 */
  function distances(f, w, h) {
    var far = 1e9, n = Math.max(w, h), v = new Int32Array(n), z = new Float64Array(n + 1), row = new Float64Array(n);
    function pass(at, step, len) {
      var k = 0; v[0] = 0; z[0] = -far; z[1] = far; for (var q = 0; q < len; q++) row[q] = f[at + q * step];
      for (q = 1; q < len; q++) { var s; do { var r = v[k]; s = (row[q] + q * q - row[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = far; }
      for (q = 0, k = 0; q < len; q++) { while (z[k + 1] < q) k++; var d = q - v[k]; f[at + q * step] = d * d + row[v[k]]; }
    }
    for (var x = 0; x < w; x++) pass(x, w, h);
    for (var y = 0; y < h; y++) pass(y * w, 1, w);
    return f;
  }
  // width: 글자 폭(세계 단위), cx·cz: 가운데
  function carve(lines, width, cx, cz, paint, leading, lean) {
    var PX = 64, pad = 0.4, c = document.createElement("canvas").getContext("2d"), em = 200;
    c.font = "800 " + em + "px " + FONT; if ("letterSpacing" in c) c.letterSpacing = -em * 0.01 + "px";
    // lean: 비스듬한 시점에서 빗금이 곧게 서 보이지 않도록 더 눕힌다
    var parts = lean ? lines[0].split(/(\/)/) : [], air = 0.14;
    var widest = lean ? parts.reduce(function (sum, t) { return sum + c.measureText(t).width; }, em * air * 2) : Math.max.apply(null, lines.map(function (t) { return c.measureText(t).width; })), size = em * width * PX / widest, pitch = size * (leading || 0.98);
    var w = Math.ceil((width + pad * 2) * PX), h = Math.ceil(pitch * lines.length + pad * 2 * PX), can = c.canvas; can.width = w; can.height = h;
    c.font = "800 " + size + "px " + FONT; if ("letterSpacing" in c) c.letterSpacing = -size * 0.01 + "px";
    if (lean) { var pen = pad * PX, base = pad * PX + size * 0.84; parts.forEach(function (t) { c.save(); c.translate(pen, base); if (t === "/") { c.transform(1, 0, -lean, 1, -lean * size * 0.36, 0); c.transform(1, 0, 0, 0.84, 0, -0.056 * size); } c.fillText(t, 0, 0); c.restore(); pen += c.measureText(t).width + size * air; }); }
    else { c.textAlign = "center"; lines.forEach(function (t, i) { c.fillText(t, w / 2 - size * 0.02, pad * PX + pitch * i + size * 0.84); }); }
    var px = c.getImageData(0, 0, w, h).data, on = new Float64Array(w * h), off = new Float64Array(w * h);
    // 가장자리 픽셀의 흐린 정도로 윤곽의 자리를 한 픽셀보다 잘게 잡는다
    for (var i = 0; i < on.length; i++) { var v = px[i * 4 + 3] / 255; on[i] = v === 1 ? 0 : v === 0 ? 1e9 : Math.pow(Math.max(0, 0.5 - v), 2); off[i] = v === 0 ? 0 : v === 1 ? 1e9 : Math.pow(Math.max(0, v - 0.5), 2); }
    var a = distances(on, w, h), b = distances(off, w, h), d = new Float32Array(w * h), out = new Float32Array(w * h);
    for (i = 0; i < d.length; i++) d[i] = (Math.sqrt(a[i]) - Math.sqrt(b[i])) / PX;
    // 계단을 한 번 다듬는다
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { var s = 0, n = 0; for (var j = -1; j < 2; j++) for (var k = -1; k < 2; k++) if (x + k >= 0 && x + k < w && y + j >= 0 && y + j < h) { s += d[(y + j) * w + x + k]; n++; } out[y * w + x] = s / n; }
    var tex = texture(gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.FLOAT, out);
    return { tex: tex, d: out, w: w, h: h, x: cx - w / PX / 2, z: cz - h / PX / 2, sx: w / PX, sz: h / PX, px: PX, paint: linear(paint) };
  }
  function depth(p, x, z) {
    var u = (x - p.x) * p.px - 0.5, v = (z - p.z) * p.px - 0.5; if (u < 0 || v < 0 || u >= p.w - 1 || v >= p.h - 1) return 1;
    var i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * p.w + i; return (p.d[k] * (1 - a) + p.d[k + 1] * a) * (1 - b) + (p.d[k + p.w] * (1 - a) + p.d[k + p.w + 1] * a) * b;
  }

  /* 유리의 생김새: 유리색, 투명한지, 띠 색, 무늬 */
  function skin(glass, clear, rgb, blades, twist, wide) { return { tone: glass.concat(clear ? 1 : 0), vein: rgb.concat(blades * 100 + Math.round(twist * 10) + wide) }; }
  var CLEAR = [0.94, 0.965, 0.98];
  var LOOK = { "read-only": skin(CLEAR, true, [0.98, 0.98, 1], 1, 2.5, 0.36), "workspace-write": skin([0.012, 0.055, 0.60], false, [0.05, 0.36, 1], 1, 2.5, 0.36), "destructive": skin([0.72, 0.008, 0.030], false, [1, 0.18, 0.10], 1, 2.5, 0.36), model: skin(CLEAR, true, [0.03, 0.13, 0.90], 1, 2.5, 0.36) };
  // 스킬: 유리색은 묶음, 띠의 색과 꼬임은 스킬마다 다르다
  var GLASSES = [[1, 0.25, 0.006], [0.004, 0.36, 0.11], [0.16, 0.015, 0.60], [0.86, 0.03, 0.22], [0.012, 0.055, 0.60]];
  var VEINS = [[1, 0.95, 0.86], [1, 0.80, 0.04], [0.10, 0.45, 1], [1, 0.36, 0.55], [0.20, 0.90, 0.62]], CUTS = [[1, 2.5, 0.5], [2, 1.2, 0.44], [3, 0.6, 0.5], [1, 6, 0.42], [2, 4, 0.52], [3, 3.2, 0.42], [1, 0, 0.56]];
  var SKIN = SKILLS.map(function (k, i) { var v = VEINS[(i * 2 + k.group) % 5], c = CUTS[(i * 3 + k.group) % 7]; return skin(GLASSES[k.group], false, v, c[0], c[1], c[2]); });

  /* 구슬: 앞의 28개는 요청(스킬 장면에서는 스킬), 나머지는 모델 셋, 부스러기 12개, 명령 하나 */
  var seen = data.bins.map(function () { return 0; });
  function rnd(i, k) { var x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }
  var red = data.requests.findIndex(function (r) { return r.effect === "destructive"; });
  var HAIKU = REQ, SONNET = REQ + 1, OPUS = REQ + 2, CMD = N - 1, big = 1.5;
  // 부피가 가격에 비례하도록 반지름은 세제곱근
  var rOf = function (price) { return big * Math.cbrt(price / 4); }, rNew = big * Math.cbrt(data.context.full / data.context.window);
  // 되돌릴 수 없는 요청이 줄 맨 앞에 선다
  var rows = []; data.requests.map(function (_, i) { return i; }).sort(function (a, b) { return (b === red) - (a === red) || a - b; }).forEach(function (i) { rows[i] = seen[data.requests[i].bin]++; });
  var balls = [];
  for (var i = 0; i < N; i++) {
    var a = rnd(i, 6) * 6.28, t = 0.5 + rnd(i, 7) * 2, q = [Math.sin(t / 2) * Math.cos(a), Math.sin(t / 2) * 0.4, Math.sin(t / 2) * Math.sin(a), Math.cos(t / 2)], l = Math.hypot(q[0], q[1], q[2], q[3]);
    var b = { i: i, r: R, vx: 0, vy: 0, vz: 0, x: 0, y: R, z: 0, free: 0, q: q.map(function (v) { return v / l; }), delay: rnd(i, 8) * 0.3 };
    if (i < REQ) {
      var item = data.requests[i], lane = [item.bin - 3.5, 3.1 - rows[i] * (R * 2 + 0.03)], away = [-17 - rnd(i, 11) * 5, -4 + rnd(i, 12) * 9];
      b.look = b.own = LOOK[item.effect]; b.at = [lane, lane, lane, away, away, away, away, away];
    } else { var off = [14 + (i - REQ) * 0.9, 1]; b.look = b.own = LOOK.model; b.x = off[0]; b.z = 1; b.at = [off, off, off, off, off, off, off, off]; if (i > OPUS) b.r = 0; }
    b.want = b.r; balls.push(b);
  }
  // 부피를 눈으로 견주도록 같은 거리(z)에 나란히 놓는다
  function stand(i, price, talk, tilt) { var b = balls[i], off = [b.x + 6, 0]; b.at = b.at.map(function (_, k) { return k === 4 ? price : k === 5 ? talk || off : off; }); b.x = off[0]; b.z = 0; b.q = [0, 0, Math.sin(tilt / 2), Math.cos(tilt / 2)]; }
  stand(HAIKU, [-3.1, 0], [-2.1, 0], 0.5); stand(SONNET, [-0.75, 0], null, -0.42); stand(OPUS, [2.55, 0], [0.1, 0], 0.62);
  balls[HAIKU].r = rOf(0.1); balls[SONNET].r = rOf(2); balls[OPUS].r = big;
  balls[red].at[2] = [1.8, 5.05]; balls[CMD].at = balls[CMD].at.map(function () { return [1.8, 15]; }); balls[CMD].x = 1.8; balls[CMD].z = 15; balls[CMD].r = R;
  var alarm = [0, 0, 0], cmd = { on: false, pass: false, hit: false }, held = null, shown = -1, rested = false, ready = false, rise = still ? 1 : 0, riseV = 0;

  var s = 0, want = 0, W = 0, H = 0, wide = true, planned = "", scale = Math.min(devicePixelRatio || 1, 1.5), cap = scale, cursor = null, hot = -1;
  var split = false, talk = 1, answer = "", gateNow = 0, openNow = 0, chosen = -1, tray = [], sets = {}, slab = null, tallNow = 0;
  function ease(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
  function back(t) { t = Math.max(0, Math.min(1, t)) - 1; return 1 + 2.4 * t * t * t + 1.4 * t * t; }
  function mix(a, b, t) { return a.map(function (v, i) { return v + (b[i] - v) * t; }); }

  // 글자를 피해 구슬 자리를 고른다. free(x, z)가 거짓인 곳은 비워 둔다
  function around(plate, x0, x1, z0, z1, count, free) {
    var spots = [], gap = 1.05;
    for (var t = 0; spots.length < count && t < 6000; t++) {
      if (t % 1500 === 1499) gap -= 0.08; var x = x0 + rnd(t, 31) * (x1 - x0), z = z0 + rnd(t, 32) * (z1 - z0);
      if (depth(plate, x, z) > R * 1.04 && free(x, z) && spots.every(function (p) { return Math.hypot(p[0] - x, p[1] - z) > gap; })) spots.push([x, z]);
    }
    while (spots.length < count) spots.push([x1 + 3, z0 - spots.length]);
    return spots;
  }
  var INK = [24, 22, 34], BLUE = [31, 61, 240], drafts = {}, TEXTS = {
    wide: { hero: [["말은 대충 해도", "일은 제자리로"], 12.6, 0, -0.85, BLUE, 1.1], proof: [["28/28"], 9.1, 0, 6.15, INK, 0.98, 0.5], end: [["이제 당신이", "굴릴 차례"], 9.0, 0.3, -1.2, BLUE, 1.08] },
    tall: { hero: [["말은", "대충 해도", "일은", "제자리로"], 6.0, 0, -1.3, BLUE, 1.08], proof: [["28/28"], 7.4, 0, 5.85, INK, 0.98, 0.02], end: [["이제 당신이", "굴릴 차례"], 6.4, 0, -2.4, BLUE, 1.08] } };
  /* 화면이 넓은지 좁은지에 따라 글자와 자리를 다시 놓는다 */
  function plan() {
    var key = wide ? "wide" : "tall"; if (planned === key) return; planned = key;
    if (!sets[key]) {
      var P = drafts[key] || {}; delete drafts[key]; ["hero", "proof", "end"].forEach(function (n) { if (!P[n]) P[n] = carve.apply(null, TEXTS[key][n]); });
      P.first = wide ? around(P.hero, -7.6, 7.6, -4.6, 4.7, REQ, function (x, z) { return !(x < 0.9 && z > 1.7); }) : around(P.hero, -3.6, 3.6, -5.6, 5.2, REQ, function (x, z) { return z < 2.6; });
      P.last = wide ? around(P.end, -7.4, 7.6, -4.4, 4.7, SK, function (x, z) { return !(x < 1.6 && z > 0.9); }) : around(P.end, -3.6, 3.6, -6.4, 4, SK, function (x, z) { return z < 0; });
      // 빨간 구슬은 눈에 띄는 자리
      var spot = wide ? [4.4, 2.9] : [2.4, 1.9], k = P.first.reduce(function (b, p, i) { return Math.hypot(p[0] - spot[0], p[1] - spot[1]) < Math.hypot(P.first[b][0] - spot[0], P.first[b][1] - spot[1]) ? i : b; }, 0), t = P.first[k]; P.first[k] = P.first[red]; P.first[red] = t;
      // 묶음의 첫 스킬이 크게 서고, 나머지는 같은 열에 맞춘다. [x, z, 반지름, 칸 너비]
      var pitch = wide ? 1.4 : 0.98, deep = wide ? 1.6 : 1.12, small = wide ? 0.47 : 0.41; P.pitch = pitch;
      var cells = [[0.5, 0.5, 2], [2, 0], [3, 0], [4, 0], [5, 0], [2, 1], [3, 1], [4, 1], [5, 1], [6, 0], [6, 1], [0.5, 1.94, 1.12], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [0.5, 3.03, 1.12], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3]];
      P.tray = cells.map(function (c) { return [(c[0] - 3) * pitch, (c[1] - 1.5) * deep, small * (c[2] || 1), c[2] ? 2 : 1]; });
      sets[key] = P;
    }
    var L = sets[key]; tray = L.tray;
    balls.forEach(function (b, i) { if (i >= REQ) return; b.at[0] = L.first[i]; if (i < SK) { b.at[6] = L.tray[i]; b.at[7] = L.last[i]; } if (!ready) { b.x = L.first[i][0] * 0.8 + (rnd(i, 14) - 0.5) * 2; b.z = L.first[i][1] * 0.8 - rnd(i, 15) * 1.2; b.y = still ? R : 5 + rnd(i, 10) * 11; } });
  }

  function roll(b, dx, dz) {
    var d = Math.hypot(dx, dz); if (d < 1e-6 || b.r < 0.02) return;
    var h = d / b.r / 2, n = Math.sin(h), ax = dz / d * n, az = -dx / d * n, w = Math.cos(h), q = b.q;
    b.q = [w * q[0] + ax * q[3] - az * q[1], w * q[1] + az * q[0] - ax * q[2], w * q[2] + az * q[3] + ax * q[1], w * q[3] - ax * q[0] - az * q[2]];
    var l = Math.hypot(b.q[0], b.q[1], b.q[2], b.q[3]); for (var i = 0; i < 4; i++) b.q[i] /= l;
  }
  function crumb(b) { return b.i < REQ || b.i > OPUS && b.i < CMD; }
  function bead(b) { return b.i > OPUS && b.i < CMD; }
  function target(b) {
    if (b.i === CMD) return b.kick ? [15, -4] : cmd.on && s > 2.5 && s < 3.5 ? cmd.pass ? [1.9, -2.6] : [1.7, 5.7] : [1.8, 15];
    var k = Math.min(LAST - 1, Math.floor(s)), f = s - k, t = ease((f * 1.35 - b.delay) / 1.0), p = b.at[k], n = b.at[k + 1];
    if (b.i === red && answer === "yes" && s > 1.5 && k < 3) { p = b.at[1]; if (k === 1) n = b.at[1]; }
    if (b.i === red && answer === "no" && s > 1.5 && k < 3) { p = [9, 7]; if (k === 1) n = p; }
    if (split && crumb(b) && s > 3.4 && s < 4.6) return b.shard;
    if (b.burst) return b.burst;
    return [p[0] + (n[0] - p[0]) * t, p[1] + (n[1] - p[1]) * t];
  }
  // 글자와 부딪힘: 위에 얹히거나, 모서리에서 굴러떨어지거나, 옆면에 튕긴다
  function bump(b) {
    var sd = depth(slab, b.x, b.z); if (sd > b.r) return;
    var h = 0.02, gx = depth(slab, b.x + h, b.z) - depth(slab, b.x - h, b.z), gz = depth(slab, b.x, b.z + h) - depth(slab, b.x, b.z - h), l = Math.hypot(gx, gz) || 1; gx /= l; gz /= l;
    var nx, ny, nz, push;
    if (sd <= 0 && b.y > tallNow * 0.6) { nx = nz = 0; ny = 1; push = tallNow + b.r - b.y; }
    else if (b.y <= tallNow || sd <= 0) { nx = gx; nz = gz; ny = 0; push = Math.min(0.08, b.r - sd); }
    else { var dy = b.y - tallNow, d = Math.hypot(sd, dy); nx = gx * sd / d; nz = gz * sd / d; ny = dy / d; push = b.r - d; }
    if (push <= 0) return;
    b.x += nx * push; b.y += ny * push; b.z += nz * push;
    var v = b.vx * nx + b.vy * ny + b.vz * nz; if (v < 0) { v *= v < -1.2 ? 1.42 : 1; b.vx -= nx * v; b.vy -= ny * v; b.vz -= nz * v; }
  }
  function lookOf(b) {
    if (split && crumb(b) && s > 3.4 && s < 4.6) return LOOK.model;
    if (b.i < SK && s > 5.35) return SKIN[b.i];
    return b.i === CMD || bead(b) ? b.look : b.own;
  }
  function sizeOf(b) {
    if (b.i === CMD) return R;
    if (b.i === OPUS) return s > 4.5 && s < 5.6 ? rNew * Math.cbrt(talk) : split ? 0 : big;
    if (b.i === HAIKU) return s > 4.5 && s < 5.6 ? rNew : rOf(0.1);
    if (b.i === SONNET) return rOf(2);
    if (split && s > 3.4 && s < 4.6) return rOf(0.1);
    if (b.i < SK) return s > 5.4 && s < 6.55 ? b.i === chosen && !b.fly ? 0 : tray[b.i][2] : R;
    if (b.i < REQ) return s > 5.35 ? 0 : R;
    return b.burst && s > 5.7 && s < 6.4 ? b.size : 0;
  }
  var landed = null;
  function step(dt) {
    var energy = 0, sorted = s > 0.55 && s < 2.5, shelf = s > 5.7 && s < 6.4, hero = s < 0.4 || s > 6.6;
    balls.forEach(function (b) {
      b.look = lookOf(b); b.want = sizeOf(b);
      if (b.want === 0 && b.r < 0.01) { b.r = 0; if (!b.burst) { var at = target(b); b.x = at[0]; b.z = at[1]; b.y = R; b.vx = b.vy = b.vz = 0; } return; }
      if (b === held && b.lift) {   // 무거운 구슬일수록 손을 늦게 따라온다
        var heavy = 17 - 9 * b.r / big; b.vx = (cursor[0] + b.grip[0] - b.x) * heavy; b.vy = (Math.min(3.4, Math.max(b.r, cursor[1] + b.grip[1])) - b.y) * heavy; b.x += b.vx * dt; b.y += b.vy * dt; roll(b, b.vx * dt, 0); energy += 1; return;
      }
      if (b === held) {
        b.vx = (cursor[0] - b.x) * 16; b.vz = (cursor[1] - b.z) * 16; b.x += b.vx * dt; b.z += b.vz * dt; b.y += (b.r + 0.45 + (slab && depth(slab, b.x, b.z) < b.r ? tallNow : 0) - b.y) * 14 * dt; b.vy = 0;
        roll(b, b.vx * dt, b.vz * dt); energy += 1; return;
      }
      if (b.fly) {   // 고른 구슬이 포물선으로 날아가 깨진다
        b.fly.t = Math.min(1, b.fly.t + dt / 0.40); var k = b.fly.t, fx = b.fly.from[0] + (b.fly.to[0] - b.fly.from[0]) * k, fz = b.fly.from[1] + (b.fly.to[1] - b.fly.from[1]) * k;
        roll(b, fx - b.x, fz - b.z); b.x = fx; b.z = fz; b.y = R + 4 * k * (1 - k) * 2.1; energy += 5; if (k === 1) shatter(b); return;
      }
      b.free = Math.max(0, b.free - dt);
      var t = target(b), loose = b.free > 0 ? 0.04 : 1, pull = (b.i === CMD ? 9 : b.burst ? 3 : sorted ? 60 : shelf ? 46 : hero ? 12 : 22) * loose, drag = Math.exp(-(b.i === CMD ? 2.6 : sorted ? 9 : shelf ? 8 : 5) * (b.free > 0 ? 0.2 : 1) * dt);
      var grow = (b.want - b.r) * (1 - Math.exp(-(b.want ? 9 : 16) * dt)); b.r += grow; energy += Math.abs(grow) * 30;
      b.vx += (t[0] - b.x) * pull * dt; b.vz += (t[1] - b.z) * pull * dt;
      if (cursor && !held && b.i !== hot && b.y < b.r * 2 && !sorted && !shelf && !(b.free > 0)) {
        var cx = b.x - cursor[0], cz = b.z - cursor[1], d = Math.hypot(cx, cz) || 1, reach = b.r + 0.5;
        if (d < reach) { b.vx += cx / d * (reach - d) * 60 * dt; b.vz += cz / d * (reach - d) * 60 * dt; }
      }
      b.vx *= drag; b.vz *= drag; b.vy -= 22 * dt; b.y += b.vy * dt;
      if (b.y < b.r) { if (b.vy < -2.4 && b.i >= HAIKU && b.i <= OPUS) landed = [b, -b.vy]; b.y = b.r; b.vy = b.vy < -1.2 ? -b.vy * 0.38 : 0; }
      var ox = b.x, oz = b.z; b.x += b.vx * dt; b.z += b.vz * dt;
      if (slab && tallNow > 0.03) bump(b);
      var dx = b.x - ox, dz = b.z - oz; roll(b, dx, dz);
      if (b.i === CMD && cmd.on && b.z < 4.63 && !b.kick) {
        cmd.hit = true;
        b.look = LOOK[cmd.pass ? "workspace-write" : "destructive"];
        if (!cmd.pass) { b.z = 4.63; b.vz = Math.abs(b.vz) * 0.55; b.vy = 1.6; }
      }
      energy += (Math.abs(dx) + Math.abs(dz)) / dt + Math.max(0, Math.abs(b.vy) - 0.4);
    });
    // 줄에 다 들어갈 무렵에는 서로 밀지 않아 정확히 맞물린다
    var firm = s > 0.8 && s < 2.4 ? 0 : 1;
    if (firm) for (var i = 0; i < N; i++) for (var j = i + 1; j < N; j++) {
      var a = balls[i], c = balls[j]; if (a.r < 0.05 || c.r < 0.05 || a.fly || c.fly || Math.abs(a.x) > 11 && Math.abs(c.x) > 11) continue;   // 화면 밖에서는 서로 밀지 않는다
      if (i >= HAIKU && j <= OPUS && a !== held && c !== held && (a.x - c.x) * (target(a)[0] - target(c)[0]) < 0) continue;   // 자리가 뒤바뀐 모델 구슬은 서로 비켜 지나간다
      var ex = c.x - a.x, ey = c.y - a.y, ez = c.z - a.z, sum = a.r + c.r, dd = ex * ex + ey * ey + ez * ez;
      if (dd >= sum * sum || dd < 1e-9) continue;
      var l = Math.hypot(ex, ez) || 1e-3, push = sum - Math.sqrt(dd), ma = a.r * a.r * a.r, mc = c.r * c.r * c.r, wa = a === held ? 0 : c === held ? 1 : mc / (ma + mc), wc = 1 - wa;   // 손에 쥔 구슬은 밀리지 않는다
       ex /= l; ez /= l;
      a.x -= ex * push * wa; a.z -= ez * push * wa; c.x += ex * push * wc; c.z += ez * push * wc;
      var v = (c.vx - a.vx) * ex + (c.vz - a.vz) * ez;
      if (v < 0) { a.vx += ex * v * 1.4 * wa; a.vz += ez * v * 1.4 * wa; c.vx -= ex * v * 1.4 * wc; c.vz -= ez * v * 1.4 * wc; }
    }
    var g = (1 - ease(Math.max(2 - s, s - 3, 0) / 0.42)) ; gateNow += (g - gateNow) * (1 - Math.exp(-8 * dt)); var o = (s > 2.5 ? cmd.on && cmd.pass : answer === "yes") ? 1 : 0; openNow += (o - openNow) * (1 - Math.exp(-7 * dt)); energy += (Math.abs(g - gateNow) + Math.abs(o - openNow)) * 4;
    // 판정이 나면 관문이 그 색으로 켜진다
    var glow = !cmd.hit || s < 2.5 ? [0, 0, 0] : cmd.pass ? [0.10, 0.34, 1.1] : [1.25, 0.06, 0.13]; alarm.forEach(function (v, i) { var d = (glow[i] - v) * (1 - Math.exp(-9 * dt)); alarm[i] += d; energy += Math.abs(d) * 20; });
    // 글자는 바닥에서 솟았다가 장면이 바뀌면 가라앉는다
    riseV += ((1 - rise) * 130 - riseV * 13) * dt; rise += riseV * dt; energy += Math.abs(riseV) * 2;
    return energy;
  }
  function letter() {
    var P = sets[planned]; slab = s < 0.56 ? P.hero : s < 2 ? P.proof : s > 6.3 ? P.end : null;
    var up = !slab ? 0 : slab === P.hero ? (1 - ease((s - 0.2) / 0.32)) * rise : slab === P.proof ? back((s - 0.6) / 0.34) * (1 - ease((s - 1.15) / 0.3)) : back((s - 6.55) / 0.4);
    tallNow = Math.max(0, up) * TALLNESS;
  }
  // 무거운 구슬이 떨어지면 옆 구슬이 튀고, Opus를 높은 데서 놓으면 Haiku로 깨진다
  function thump(b, v) {
    if (b.i === OPUS && v > 5.2 && Math.abs(s - 4) < 0.2 && !split) { hooks.cracked(); return; }
    var push = v * Math.pow(b.r / big, 2); balls.forEach(function (c) { if (c === b || c === held || c.i < HAIKU || c.i > OPUS || c.r < 0.1 || c.y > c.r + 0.02) return; c.vy = Math.min(4, push * 0.55 * Math.min(1.6, 0.6 / c.r)); c.vx += Math.sign(c.x - b.x) * push * 0.35; });
  }
  function shatter(b) {
    b.fly = null; b.r = 0; var n = 0;
    balls.forEach(function (c) {
      if (!bead(c)) return; var a = n * 2.4 + 0.5, v = 1.6 + rnd(c.i, 41) * 3.4; n++;
      c.look = b.look; c.size = 0.09 + rnd(c.i, 42) * 0.12; c.r = c.size; c.x = b.x + Math.cos(a) * 0.18; c.z = b.z + Math.sin(a) * 0.18; c.y = R + rnd(c.i, 43) * 0.4; c.vx = Math.cos(a) * v - 1.6; c.vz = Math.sin(a) * v; c.vy = 2 + rnd(c.i, 44) * 3; c.free = 0.7;
      c.burst = [b.x - 0.35 + Math.cos(a) * (0.5 + rnd(c.i, 45) * 0.8), b.z + Math.sin(a) * (0.5 + rnd(c.i, 45) * 0.9)];
    });
    hooks.burst(b.i);
  }

  /* 카메라: 눈, 보는 곳, 배율, 화면 밀기 */
  var WIDE = [
    { eye: [0, 11.4, 9.0], look: [0, 0, 0.25], zoom: 1.42, sx: 0, sy: 0.03 },
    { eye: [-4.6, 9.6, 14.6], look: [0.1, 0, 2.5], zoom: 1.4, sx: 0.215, sy: 0 },
    { eye: [-0.9, 1.35, 9.3], look: [1.35, 0.55, 3.9], zoom: 1.25, sx: 0.13, sy: -0.13 },
    { eye: [0.7, 2.7, 10.4], look: [1.5, 0.4, 3.4], zoom: 1.55, sx: 0.32, sy: 0.17 },
    { eye: [0, 1.9, 10.4], look: [0, 1.0, 0], zoom: 1.62, sx: 0, sy: -0.17 },
    { eye: [-0.9, 2.6, 9.2], look: [-0.9, 0.9, 0], zoom: 1.6, sx: -0.43, sy: -0.05 },
    { eye: [0, 22, 5], look: [0, 0, 0], zoom: 2.3, sx: -0.27, sy: -0.09 },
    { eye: [0, 11.4, 9.0], look: [0, 0, 0.25], zoom: 1.42, sx: 0, sy: 0.03 }];
  var TALL = [
    { eye: [0, 16.5, 9.5], look: [0, 0, -0.6], zoom: 1.14, sx: 0, sy: 0.03 },
    { eye: [0, 14, 16], look: [0, 0, 2.4], zoom: 0.96, sx: 0, sy: -0.13 },
    { eye: [1.8, 2.6, 12.0], look: [1.8, 0.4, 4], zoom: 1.02, sx: 0, sy: -0.2 },
    { eye: [1.8, 2.9, 12.4], look: [1.8, 0.4, 4], zoom: 0.98, sx: 0, sy: -0.3 },
    { eye: [0.35, 3.6, 15], look: [0.35, 0.6, 0], zoom: 0.84, sx: 0, sy: -0.27 },
    { eye: [-1.0, 3.4, 13], look: [-1.0, 0.7, 0], zoom: 1.0, sx: 0, sy: -0.27 },
    { eye: [0, 15.5, 7], look: [0, 0, 0], zoom: 1.08, sx: 0, sy: 0.17 },
    { eye: [0, 16.5, 9.5], look: [0, 0, -0.6], zoom: 1.14, sx: 0, sy: 0.1 }];
  // 장면마다 방의 색이 바뀐다
  var ROOMS = [[255, 158, 200], [255, 205, 40], [200, 190, 255], [200, 190, 255], [140, 205, 250], [255, 134, 70], [212, 247, 233], [255, 158, 200]];
  function norm(v) { var l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  var view = {}, sway = [0, 0];
  function camera() {
    var set = wide ? WIDE : TALL, k = Math.min(LAST - 1, Math.floor(s)), t = ease(s - k), a = set[k], b = set[k + 1], n = function (x, y) { return x + (y - x) * t; };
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

  var ballU = new Float32Array(N * 4), toneU = new Float32Array(N * 4), veinU = new Float32Array(N * 4), spinU = new Float32Array(N * 4);
  function dark() { return ease((s - 2.4) / 0.4) * (1 - ease((s - 3.2) / 0.4)); }
  function room() { var k = Math.min(LAST - 1, Math.floor(s)); return mix(ROOMS[k], ROOMS[k + 1], ease((s - k - 0.3) / 0.4)); }
  function common(u, n, area, ground) {
    gl.uniform1i(u.count, n); gl.uniform4fv(u.ball, ballU); gl.uniform4fv(u.tone, toneU); gl.uniform4fv(u.area, area); gl.uniform3fv(u.GROUND, ground); gl.uniform1f(u.night, dark());
    gl.uniform1f(u.rails, ease((s - 0.35) / 0.4) * (1 - ease((s - 2.1) / 0.5))); gl.uniform2f(u.gate, gateNow, openNow); gl.uniform3fv(u.alarm, alarm);
    gl.uniform1f(u.tall, slab ? tallNow : 0); gl.uniform1i(u.sdf, 0); if (slab) gl.uniform4f(u.plate, slab.x, slab.z, slab.sx, slab.sz);
  }
  function render() {
    camera(); letter(); var lit = hot >= 0 ? hot : shown, n = 0, mark = -1, colour = room(), ground = mix(linear(colour), linear([11, 16, 48]), dark());
    // 화면 근처에 있는 구슬만 넘긴다
    balls.forEach(function (b) {
      if (b.r < 0.02) return; var p = project(b.x, b.y, b.z), size = b.r * view.zoom * H / Math.max(p[2], 0.3), room = size * 3.2 + 40;
      if (p[2] < 0.2 || p[0] < -room || p[0] > W + room || p[1] < -room || p[1] > H + room) return;
      ballU.set([b.x, b.y, b.z, b.r], n * 4); toneU.set(b.look.tone, n * 4); veinU.set(b.look.vein, n * 4); spinU.set(b.q, n * 4); if (b.i === lit) mark = n; n++;
    });
    var c = view.f[1] < -0.05 ? -view.eye[1] / view.f[1] : 9, span = wide ? 20 : 22, area = [view.eye[0] + view.f[0] * Math.min(c, 14) - span / 2, view.eye[2] + view.f[2] * Math.min(c, 14) - span / 2, span, span];
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, slab ? slab.tex : null);
    gl.useProgram(bake); gl.bindFramebuffer(gl.FRAMEBUFFER, target0); gl.viewport(0, 0, LIGHT, LIGHT); common(B, n, area, ground); gl.uniform2f(B.size, LIGHT, LIGHT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(draw); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); common(U, n, area, ground);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, lightTex); gl.uniform1i(U.light, 1); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, printTex); gl.uniform1i(U.print, 2);
    gl.uniform4fv(U.vein, veinU); gl.uniform4fv(U.spin, spinU); gl.uniform1i(U.hot, mark); gl.uniform1f(U.fine, scale < 1 ? 0.12 : 0.045); if (slab) gl.uniform3fv(U.paint, slab.paint);
    gl.uniform2f(U.res, canvas.width, canvas.height); gl.uniform3fv(U.eye, view.eye); gl.uniformMatrix3fv(U.cam, false, view.r.concat(view.u, view.f)); gl.uniform1f(U.zoom, view.zoom); gl.uniform2f(U.shift, view.sx, view.sy);
    gl.uniform1f(U.ink, ease((s - 0.7) / 0.25) * (1 - ease((s - 1.05) / 0.3)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    hooks.frame({ s: s, night: dark(), room: colour, hot: lit, skills: s > 5.4, W: W, H: H, project: project, balls: balls, tray: tray, pitch: sets[planned].pitch, zoom: view.zoom, HAIKU: HAIKU, SONNET: SONNET, OPUS: OPUS });
  }

  var frame = 0, last = 0, stirred = 0, calm = 0, slow = 0, fast = 0, covered = false, aim = [0, 0], tops = [];
  function resize() { canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale); }
  // 위치는 크기가 바뀔 때만 재고, 스크롤 중에는 계산만 한다
  function size() { var box = canvas.getBoundingClientRect(); W = box.width; H = box.height; if (!W) return; wide = W / H >= 0.85; tops = sections.map(function (el) { return el.getBoundingClientRect().top + scrollY; }); if (ready) { plan(); resize(); }
    // 스킬 상자는 문서를 뺀 왼쪽 자리에 꼭 맞춘다
    if (wide) { var fit = Math.min(1, W / H / 1.56), edge = Math.max(20, Math.min(72, W * 0.046)), room = W - Math.max(330, W * 0.31) - edge * 2 - 32, low = H < 520, unit = Math.min(room / 9.7, (H - (low ? 130 : 300)) / 6.7), v = WIDE[6]; v.zoom = unit * 22.6 / H / Math.pow(fit, 1.4); v.sx = (edge + room / 2 - W / 2) / H / fit; v.sy = -(low ? 42 : 72) / H; }
    scroll(); }
  function tick(now) {
    var gone = Math.max(0, now - last), dt = Math.min(0.033, gone / 1000); last = now;
    // 느린 기기에서는 해상도를 낮추고, 여유가 이어지면 한 번 되돌린다
    slow = gone > 24 ? slow + 1 : Math.max(0, slow - 0.5); fast = gone < 19 ? fast + 1 : 0;
    if (slow > 10 && scale > 0.55) { if (fast === 0) cap = Math.min(cap, scale * 0.95); scale = Math.max(0.55, scale * 0.82); slow = 0; resize(); }
    else if (fast > 240 && scale < cap * 0.99) { scale = Math.min(cap, scale * 1.15); fast = 0; resize(); }
    s += (want - s) * (1 - Math.exp(-dt * 10));
    sway[0] += (aim[0] - sway[0]) * (1 - Math.exp(-dt * 4)); sway[1] += (aim[1] - sway[1]) * (1 - Math.exp(-dt * 4));
    if (shown >= 0 && s > 0.15) shown = -1;
    if (hot >= 0 && (Math.abs(want - s) > 0.02 || s > 2.3 && s < 6.7 && !lifts(hot))) { if (held) release(); hot = -1; cursor = null; }   // 스크롤이 시작되면 놓는다
    if (split && (s < 3.2 || s > 4.75)) { api.split(false); hooks.merged(); }
    letter(); var e = dt > 0 ? step(dt / 2) + step(dt / 2) : 1;
    if (landed) { thump(landed[0], landed[1]); landed = null; }
    render();
    if (s > 2.92 && !cmd.on && s < 3.1) hooks.arrived();
    calm = e < 0.3 && Math.abs(want - s) < 0.0005 && Math.abs(aim[0] - sway[0]) < 0.002 ? calm + 1 : 0;
    if (Math.abs(want - s) < 0.0005 && !held && now - stirred > 6000) calm = 99;   // 남은 떨림이 있어도 6초 뒤에는 쉰다
    frame = calm < 14 && !covered ? requestAnimationFrame(tick) : 0;
    if (!frame && !covered) sharpen();
  }
  // 멈추면 한 번 더 또렷하게 그린다
  function sharpen() {
    var full = Math.min(devicePixelRatio || 1, 2); if (full <= scale) return;
    canvas.width = Math.round(W * full); canvas.height = Math.round(H * full); render(); rested = true;
  }
  function wake() {
    if (!ready || !W) return; if (rested) { rested = false; resize(); }
    calm = 0; stirred = performance.now(); if (covered) return;
    if (still) { s = Math.round(want); letter(); for (var i = 0; i < 420; i++) step(0.016); if (s === 3 && !cmd.on) hooks.arrived(); render(); return; }
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }
  // 다음 장면이 화면 아래에서 올라오는 동안 카메라가 옮겨 간다
  function scroll() {
    var y = scrollY, k = 0; while (k < tops.length - 1 && tops[k + 1] <= y + 1) k++;
    want = k < tops.length - 1 ? k + Math.max(0, Math.min(1, 1 - (tops[k + 1] - y) / H)) : k;
    covered = hooks.covered(y, H); wake();
  }
  addEventListener("scroll", scroll, { passive: true });
  function point(e) {
    if (!view.r) return;
    var x = e.clientX, y = e.clientY, best = -1, near = 1;
    balls.forEach(function (b, i) {
      if (i > OPUS || b.r < 0.1 || split) return;
      var c = project(b.x, b.y, b.z); if (c[2] < 0.5) return;
      var d = Math.hypot(c[0] - x, c[1] - y) / (b.r / c[2] * view.zoom * H);
      if (d < near) { near = d; best = i; }
    });
    var over = e.target.closest && e.target.closest("a,button,input,pre,details,.block,.sheet");
    hot = held ? held.i : over || best >= REQ && !lifts(best) || s > 2.3 && s < 6.7 && !lifts(best) ? -1 : best; if (hot >= 0) shown = -1;
    var spot = held && held.lift || hot >= 0 && !playful() && lifts(hot) ? held ? raise(x, y, held.z) : null : unproject(x, y); cursor = held ? spot || cursor : over ? null : spot;
    document.documentElement.style.cursor = held ? "grabbing" : grabs(hot) ? "grab" : "";
    if (e.pointerType === "mouse") aim = [x / W - 0.5, 0.5 - y / H];
    wake();
  }
  // 첫 화면과 마지막 화면에서는 굴려 던지고, 허락·가격·대화 장면에서는 들어 올렸다 놓는다
  function playful() { return s < 0.35 || s > 6.7; }
  function lifts(i) { return Math.abs(s - 2) < 0.2 ? i === red && !answer : Math.abs(s - 4) < 0.2 ? i >= HAIKU && i <= OPUS && !split : Math.abs(s - 5) < 0.2 && (i === HAIKU || i === OPUS); }
  function grabs(i) { return i >= 0 && (playful() ? i < REQ : lifts(i)); }
  function raise(px, py, z) {
    var ux = (px - W / 2) / H - view.sx, uy = (H / 2 - py) / H - view.sy, d = [0, 1, 2].map(function (i) { return view.r[i] * ux + view.u[i] * uy + view.f[i] * view.zoom; }), t = (z - view.eye[2]) / d[2];
    return [view.eye[0] + d[0] * t, view.eye[1] + d[1] * t];
  }
  addEventListener("pointermove", point, { passive: true });
  addEventListener("pointerdown", function (e) {
    point(e); if (!grabs(hot) || still || e.button || playful() && !cursor) return;
    held = balls[hot]; held.lift = !playful(); if (held.lift) { if (e.pointerType !== "mouse") { held = null; return; } held.grip = raise(e.clientX, e.clientY, held.z); held.grip = [held.x - held.grip[0], held.y - held.grip[1]]; cursor = raise(e.clientX, e.clientY, held.z); } held.free = 0; document.documentElement.style.userSelect = "none"; if (e.pointerType === "mouse") e.preventDefault(); wake();
  });
  function release() {
    if (!held) return;
    if (held.lift) {
      var h = held, high = h.y; h.lift = false; h.free = h.i === red ? 0 : 0.8; h.vx *= 0.4; h.vy = Math.max(-9, Math.min(4, h.vy)); held = null; document.documentElement.style.cursor = document.documentElement.style.userSelect = "";
      if (h.i === red) { if (high > 1.2) hooks.judged("yes"); else if (Math.abs(h.x - h.at[2][0]) > 1.1) hooks.judged("no"); }
      wake(); return;
    }
    var v = Math.hypot(held.vx, held.vz), cap = v > 14 ? 14 / v : 1; held.vx *= cap; held.vz *= cap; held.free = v > 1.5 ? 1.5 : 0; held = null; document.documentElement.style.cursor = document.documentElement.style.userSelect = ""; wake();
  }
  addEventListener("pointerup", release); addEventListener("pointercancel", release); addEventListener("blur", release);
  canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); covered = true; cancelAnimationFrame(frame); hooks.lost(); });
  document.addEventListener("pointerleave", function () { if (held) return; cursor = null; hot = -1; aim = [0, 0]; wake(); });
  var api = {
    answer: function (value) { answer = value; wake(); },
    talk: function (times) { var b = balls[OPUS]; if (ready && !still && Math.floor(times) > Math.floor(talk) && Math.abs(s - 5) < 0.2 && b.y < b.r + 0.05 && b !== held) b.vy = 2.9; talk = times; wake(); },
    split: function (on) {
      split = on; var o = balls[OPUS], n = 0;
      balls.forEach(function (b) {
        if (!crumb(b)) return;
        if (on) {
          var ring = Math.sqrt(n + 0.5), a = n * 2.39996; n++;
          b.shard = [o.at[4][0] + 0.1 + Math.cos(a) * ring * 0.46, o.at[4][1] - 1.7 + Math.sin(a) * ring * 0.46];
          b.r = 0.05; b.burst = null; b.x = o.x + Math.cos(a) * ring * 0.14; b.z = o.z + Math.sin(a) * ring * 0.14; b.y = 0.4 + rnd(b.i, 3) * 2.2; b.vx = Math.cos(a) * 4; b.vz = Math.sin(a) * 4; b.vy = 2 + rnd(b.i, 4) * 3;
        } else { b.x = b.at[4][0]; b.z = b.at[4][1]; b.y = R; b.vx = b.vz = b.vy = 0; if (b.i > OPUS) b.r = 0; }
      });
      wake();
    },
    scene: function () { return s; },
    jump: function () { scroll(); s = want; wake(); },
    // 스킬을 고른다. quick이면 움직임 없이 바로 연다
    pick: function (i, quick) {
      if (i === chosen && !quick) return; balls.forEach(function (b) { b.fly = null; if (bead(b)) b.burst = null; });
      if (chosen >= 0 && chosen !== i) { var o = balls[chosen]; o.r = 0.05; o.x = tray[chosen] ? tray[chosen][0] : 0; o.z = tray[chosen] ? tray[chosen][1] : 0; o.y = R + 0.6; o.vx = o.vy = o.vz = 0; }
      chosen = i; var b = balls[i];
      if (quick || still || !ready || Math.abs(s - 6) > 0.3) { hooks.burst(i); wake(); return; }
      b.r = tray[i][2]; b.fly = { t: 0, from: [b.x, b.z], to: wide ? [5.35, Math.max(-1.6, Math.min(1.6, tray[i][1]))] : [Math.max(-2, Math.min(2, tray[i][0])), 3.2] }; wake();
    },
    hop: function (i) { var b = balls[i]; if (still || i === chosen || !ready || b.y > R + 0.05) return; b.vy = 3.4; wake(); },
    // 명령 구슬이 관문으로 굴러간다
    judge: function (pass) { var b = balls[CMD]; cmd.on = true; cmd.pass = pass; cmd.hit = false; b.kick = false; b.look = LOOK["read-only"]; b.x = 1.1; b.z = 9.2; b.y = R; b.vx = 1.2; b.vz = pass ? -9 : -14; b.vy = 0; wake(); },
    kick: function () { if (still) return; var b = balls[CMD]; b.kick = true; b.free = 1.4; b.look = LOOK.destructive; b.x = -9; b.z = 2.4; b.y = R; b.vx = 21; b.vz = -2.2; wake(); },
    // 커서가 없을 때 소개할 구슬을 차례로 고른다
    show: function (on) {
      if (!on || H < (wide ? 520 : 700) || hot >= 0 || held || !W || !view.r) { if (shown >= 0) { shown = -1; wake(); } return; }
      var list = balls.filter(function (b) { if (b.i >= REQ) return false; var p = project(b.x, b.y, b.z); return p[0] > W * 0.12 && p[0] < W * 0.88 && p[1] > H * (wide ? 0.2 : 0.21) && p[1] < H * (wide ? 0.9 : 0.33); }).map(function (b) { return b.i; });
      if (!list.length) return; var next = list.find(function (i) { return i > shown; }); shown = next === undefined ? list[0] : next; wake();
    }
  };

  // 셰이더는 뒤에서 컴파일하고, 글꼴이 오면 글자를 새긴다. 그동안 화면은 멈추지 않는다
  var asked = performance.now();
  function begin() {
    if (gl.isContextLost() || performance.now() - asked > 8000) return hooks.lost();   // 준비가 끝나지 않으면 빈 화면 대신 정지 화면
    if (parallel && !(gl.getProgramParameter(bake, parallel.COMPLETION_STATUS_KHR) && gl.getProgramParameter(draw, parallel.COMPLETION_STATUS_KHR))) return setTimeout(begin, 24);
    try { B = finish(bake, SHARED.concat("size")); U = finish(draw, SHARED.concat(["res", "eye", "cam", "zoom", "shift", "vein", "spin", "hot", "ink", "fine", "paint", "print", "light"])); } catch (e) { console.warn(e); return hooks.lost(); }
    gl.bindVertexArray(gl.createVertexArray());
    var box = canvas.getBoundingClientRect(); W = box.width; H = box.height; wide = W / H >= 0.85;
    // 글자 새기기를 나눠서 화면이 멈칫하지 않게 한다
    var key = wide ? "wide" : "tall", jobs = ["hero", "proof", "end"].map(function (n) { return function () { (drafts[key] = drafts[key] || {})[n] = carve.apply(null, TEXTS[key][n]); }; }).concat(printFloor, plan, function () { ready = true; resize(); size(); hooks.ready(); });
    (function next() { jobs.shift()(); if (jobs.length) setTimeout(next, 0); })();
  }
  var fonts = document.fonts ? Promise.all([document.fonts.load('800 100px "Kit Display"', "말은28문서")]).catch(function () {}) : Promise.resolve();
  Promise.race([fonts, new Promise(function (r) { setTimeout(r, 2500); })]).then(begin);
  new ResizeObserver(size).observe(canvas); new ResizeObserver(size).observe(document.body);
  return api;
};
