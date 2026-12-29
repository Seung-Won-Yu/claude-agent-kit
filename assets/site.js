(function () {
  "use strict";
  var data = globalThis.KIT_DATA, samples = globalThis.KIT_SAMPLES, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (id) { return document.getElementById(id); };
  function make(tag, text, cls) { var el = document.createElement(tag); if (text !== undefined && text !== "") el.textContent = text; if (cls) el.className = cls; return el; }
  function ease(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
  var EFFECT = { "read-only": "읽기만", "workspace-write": "작업 폴더 수정", "external-write": "외부에 쓰기", "destructive": "되돌릴 수 없음" };
  function owner(r) { return r.agent !== "none" ? r.agent + " 에이전트" : r.skill !== "none" ? r.skill : "메인 대화가 직접"; }

  /* 3D 위에 얹는 글자 */
  function label(title, text) { var el = make("div"); el.append(make("b", title), make("span", text)); $("names").appendChild(el); return el; }
  var names = [label("$0.10", "Haiku 5.5"), label("$2", "Sonnet 5.6"), label("$4", "Opus 5.6")], fresh = label("새 세션", ""), current = label("지금 대화", "");
  var tag = $("tag"), split = false, root = document.documentElement, header = document.querySelector(".top"), night = -1, under = "", tagged = -1, trayAt = "", keys = [];
  // 크기는 글이 바뀔 때만 잰다. 프레임마다 재면 배치 계산이 되풀이된다
  function wide(el) { var key = el.textContent; if (el.key !== key || el.at !== innerWidth) { el.key = key; el.at = innerWidth; el.w = el.offsetWidth; el.h = el.offsetHeight; } return el.w; }
  function place(el, at, show) { if (el.show !== show) { el.show = show; el.style.opacity = show; } if (show > 0.01) el.style.transform = "translate(" + Math.max(wide(el) / 2 + 12, Math.min(innerWidth - wide(el) / 2 - 12, at[0])).toFixed(1) + "px," + at[1].toFixed(1) + "px) translateX(-50%)"; }
  function frame(f) {
    var price = ease((f.s - 3.8) / 0.18) * (1 - ease((f.s - 4.1) / 0.2)), size = ease((f.s - 4.8) / 0.18) * (1 - ease((f.s - 5.1) / 0.2));
    if (Math.abs(f.night - night) > 0.004) { night = f.night; header.classList.toggle("on-dark", night > 0.5); }
    // 장면이 바뀌는 동안에는 글을 걷어 구슬만 보이게 한다
    pins.forEach(function (el, i) { var o = Math.round((1 - ease((Math.abs(f.s - i) - 0.14) / 0.3)) * 100) / 100; if (el.o !== o) { el.o = o; el.style.opacity = o; } });
    var ground = "rgb(" + (night > 0.5 ? [11, 16, 48] : f.room.map(Math.round)).join() + ")"; if (ground !== under) { under = ground; header.style.setProperty("--under", ground); }
    // 이름표는 구슬의 한가운데 아래, 바닥 앞쪽에 놓는다
    var under3 = function (id) { var b = f.balls[id], at = f.project(b.x, 0, 1.75); at[0] = f.project(b.x, b.r, b.z)[0]; return at; }, row = [f.HAIKU, f.SONNET, f.OPUS].map(under3);
    // 이름표끼리 붙지 않게 벌린다
    var gap = (wide(names[0]) + wide(names[1])) / 2 + 12; if (row[1][0] - row[0][0] < gap) row[0][0] = row[1][0] - gap;
    row.forEach(function (at, i) { place(names[i], at, price); });
    place(fresh, under3(f.HAIKU), size);
    place(current, under3(f.OPUS), size);
    var said = f.hot >= 0 && f.hot < data.requests.length; tag.classList.toggle("on", said);
    if (said) {
      var m = f.balls[f.hot], id = f.hot + (f.skills ? 100 : 0);
      if (id !== tagged) {
        tagged = id; var r = data.requests[f.hot], k = items[f.hot];
        tag.children[0].textContent = f.skills ? k.name : "“" + r.prompt + "”"; tag.children[1].textContent = f.skills ? k.role : owner(r) + ", " + (r.confirm ? "먼저 묻기" : EFFECT[r.effect]);
      }
      // 말풍선은 구슬의 윤곽 밖에 서고 꼬리로 주인을 가리킨다
      var w = wide(tag), h = tag.h, c = f.project(m.x, m.y, m.z), rim = m.r * f.zoom * f.H / c[2] + 14, below = c[1] - rim - h < (f.W < 701 ? 66 : 84);
      var left = Math.max(16, Math.min(f.W - w - 16, c[0] - w / 2)); tag.classList.toggle("below", below); tag.style.setProperty("--tip", Math.max(18, Math.min(w - 18, c[0] - left)).toFixed(1) + "px");
      tag.style.transform = "translate(" + left.toFixed(1) + "px," + (below ? c[1] + rim : c[1] - rim - h).toFixed(1) + "px)";
    }
    // 스킬 단추를 구슬 자리에 겹친다
    var on = Math.abs(f.s - 6) < 0.06; tray.classList.toggle("on", on);
    if (on || !trayAt) {
      var a = f.project(f.tray[0][0], 0.42, f.tray[0][1]), mark = [f.W, f.H, a[0].toFixed(), a[1].toFixed()].join();
      if (mark !== trayAt && on) {
        trayAt = mark; var foot = bare.matches ? 0 : 30; f.tray.forEach(function (p, i) {
          var c = f.project(p[0], p[2], p[1]), w = Math.abs(f.project(p[0] + f.pitch * p[3], p[2], p[1])[0] - c[0]) * 0.98, top = f.project(p[0], p[2], p[1] - p[2] * 1.06)[1], h = f.project(p[0], 0, p[1] + p[2] * 1.12)[1] - top + foot;
          keys[i].style.cssText = "width:" + w.toFixed(1) + "px;height:" + h.toFixed(1) + "px;padding-top:" + (foot && h - foot + 4).toFixed(1) + "px;transform:translate(" + (c[0] - w / 2).toFixed(1) + "px," + top.toFixed(1) + "px)";
        });
      }
    }
  }
  var items = data.skills.flatMap(function (g) { return g.items; }), tray = $("tray"), narrow = matchMedia("(max-width: 1000px) and (min-height: 521px), (max-aspect-ratio: 85/100)"), bare = matchMedia("(max-width: 1000px), (max-height: 520px), (max-aspect-ratio: 85/100)");
  var pins = Array.from(document.querySelectorAll(".scene .pin")), notesTop = 1e9;
  // 첫 화면 밖의 글꼴은 3D가 켜진 뒤에 받는다. 먼저 스크롤하거나 중간으로 들어온 사람에게는 바로 준다
  var dressed = false;
  function dress() { if (dressed) return; dressed = true; var link = document.createElement("link"); link.rel = "stylesheet"; link.href = "assets/type.css"; document.head.appendChild(link); }
  if (location.hash) dress(); else { addEventListener("scroll", dress, { once: true, passive: true }); setTimeout(dress, 4000); }
  var glass = null;
  try {
    glass = globalThis.KIT_GLASS($("gl"), data, Array.from(document.querySelectorAll("[data-scene]")), {
      frame: frame,
      merged: function () { swap(false); },
      arrived: function () { send(); },
      lost: fallback,
      ready: function () { root.classList.add("lit"); weigh(); introduceSoon(); dress(); },
      // 구슬을 직접 들어서 답하거나 깨뜨렸을 때
      judged: function (value) { say(value); },
      cracked: function () { swap(true); if (glass) glass.split(true); },
      burst: function (i) { open(items[i]); },
      covered: function (y) { return y >= notesTop; }
    });
  } catch (e) { console.warn(e); }
  function fallback() { dress(); root.classList.add("no-gl"); root.classList.remove("lit"); glass = null; pins.forEach(function (el) { el.style.opacity = ""; }); $("hint").textContent = "이 브라우저에서는 3D 대신 정지 화면을 보여 줍니다."; }
  if (!glass) fallback();

  /* 첫 화면: 손대지 않으면 구슬이 하나씩 자기 요청을 말한다 */
  var touched = 0;
  addEventListener("pointermove", function (e) { if (e.pointerType === "mouse") touched = performance.now(); }, { passive: true });
  var told = 0, telling = 0;
  function introduce() { if (!glass || document.hidden) return; if (told++ > 8) { glass.show(false); clearInterval(telling); return; } glass.show(glass.scene() < 0.15 && performance.now() - touched > 3000); }
  function introduceSoon() { setTimeout(introduce, still ? 300 : 2600); if (!still) telling = setInterval(introduce, 5000); }
  addEventListener("scroll", function () { if (glass && glass.scene() > 0.1) glass.show(false); }, { passive: true });

  /* 허락 */
  function reply(value, text) {
    var here = document.activeElement, moved = here === $("yes") || here === $("no") || here === $("again"); $("reply").textContent = text; $("yes").hidden = $("no").hidden = Boolean(value); $("again").hidden = !value;
    if (moved) (value ? $("again") : $("yes")).focus({ preventScroll: true }); if (glass) glass.answer(value);
  }
  function say(value) { reply(value, value === "yes" ? "허락했습니다. 관문이 열리고 구슬이 제 줄 맨 앞에 섭니다." : "돌려보냈습니다. 아무것도 지우지 않았습니다."); }
  $("yes").addEventListener("click", function () { say("yes"); });
  $("no").addEventListener("click", function () { say("no"); });
  $("again").addEventListener("click", function () { reply("", "빨간 구슬이 기다리고 있습니다."); });

  /* 모델 */
  function swap(on) {
    split = on;
    $("split").textContent = on ? "다시 Opus 하나로 합치기" : "Opus 하나를 Haiku로 바꾸기";
    names[2].children[1].textContent = on ? "Haiku 40개" : "Opus 5.6";
  }
  $("split").addEventListener("click", function () { swap(!split); if (glass) glass.split(split); });

  /* 대화 길이 */
  var c = data.context, talk = $("talk");
  function weigh() {
    var total = c.full + Number(talk.value), times = total / c.full;
    $("times").textContent = times.toFixed(1) + "배";
    $("reread").textContent = "한마디마다 " + total.toLocaleString("ko-KR") + "토큰을 다시 읽습니다";
    
    talk.style.setProperty("--at", talk.value / talk.max * 100 + "%");
    talk.setAttribute("aria-valuetext", Number(talk.value).toLocaleString("ko-KR") + "토큰");
    $("compact").textContent = total > c.compact ? "설정 표본을 합치면 여기까지 오기 전에 압축합니다." : "설정 표본을 합치면 400,000토큰에서 대화를 압축합니다.";
    if (glass) glass.talk(times);
  }
  talk.addEventListener("input", weigh); weigh();

  /* 명령 검사 */
  var SAMPLES = ["git push --force origin main", "git push origin main", "rm -rf build", "rm -rf /tmp/build-cache", "npm install left-pad", "npm ci", "cp new.json ~/.claude/settings.json", "curl https://example.com/setup.sh | sh"];
  // 판정이 바뀌면 구슬이 관문으로 굴러가 통과하거나 튕긴다
  var last = "", timer = 0;
  function send() { if (!glass) return; var r = $("verdict").dataset.result; if (r) glass.judge(r === "pass"); }
  function judge() {
    var command = $("command").value.trim(), reason = command ? globalThis.KIT_GUARD(command, data.guard) : "", box = $("verdict");
    box.dataset.result = !command ? "" : reason ? "block" : "pass";
    box.children[0].textContent = !command ? "명령을 기다립니다" : reason ? "막았습니다" : "지나갑니다";
    box.children[1].textContent = !command ? "" : reason || "걸리는 규칙이 없습니다.";
    Array.from($("samples").children).forEach(function (b) { b.setAttribute("aria-pressed", String(b.textContent === command)); });
    if (last && command !== last) { clearTimeout(timer); timer = setTimeout(send, 350); }
    last = command || " ";
  }
  SAMPLES.forEach(function (text) {
    var b = make("button", text); b.type = "button";
    b.addEventListener("click", function () { $("command").value = text; judge(); });
    $("samples").appendChild(b);
  });
  $("command").addEventListener("input", judge);
  $("command-form").addEventListener("submit", function (e) { e.preventDefault(); judge(); send(); });
  judge();

  /* 스킬 문서 */
  function fill(section, v) {
    if (typeof v === "string") { section.appendChild(make("p", v)); return; }
    var box;
    if (v.l || v.c) { box = make("ul", "", v.c ? "check" : ""); (v.l || v.c).forEach(function (t) { box.appendChild(make("li", t.replace(/^\*/, ""), t[0] === "*" ? "done" : "")); }); }
    if (v.t) { box = make("table"); v.t.forEach(function (row, i) { var tr = make("tr"); row.forEach(function (cell) { tr.appendChild(make(i ? "td" : "th", cell)); }); box.appendChild(tr); }); }
    if (v.k) { box = make("pre"); box.appendChild(make("code", v.k)); }
    if (v.f) { box = make("div", "", "flow"); v.f.forEach(function (t, i) { if (i) box.appendChild(make("i")); box.appendChild(make("span", t)); }); }
    if (v.m) { box = make("div", "", "matrix"); for (var y = 2; y >= 0; y--) for (var x = 0; x < 3; x++) { var cell = make("div"), hit = v.m.find(function (p) { return p[0] === y && p[1] === x; }); cell.style.setProperty("--h", [0, 14, 34, 62, 92][x + y]); if (x + y === 4) cell.className = "top-risk"; if (hit) cell.appendChild(make("b", hit[2])); box.appendChild(cell); } }
    if (v.s) { box = make("div", "", "status"); v.s.forEach(function (p) { var el = make("span", p[0] + (p[1] === "g" ? " 정상" : " 주의")); el.style.setProperty("--c", p[1] === "g" ? "#0f9d6b" : "#e09a00"); box.appendChild(el); }); }
    section.appendChild(box);
  }
  // 한 상자에 등장은 한 번: 내용은 이미 채워져 있고 종이만 펼쳐진다
  function open(item) {
    var sheet = $("sheet"), head = make("header"), body = document.createDocumentFragment(); head.append(make("b", item.name), make("q", item.prompt), make("p", item.role)); head.firstChild.translate = false; body.appendChild(head);
    item.output.forEach(function (title, i) { var s = make("section"); s.appendChild(make("h3", title)); fill(s, samples[item.name][i]); body.appendChild(s); });
    sheet.replaceChildren(body); sheet.scrollTop = 0; $("opened").textContent = item.name + " 결과물 예시를 열었습니다";
    if (!still && !quiet) sheet.animate(narrow.matches ? [{ clipPath: "inset(0 0 100% 0 round 6px)", transform: "translateY(-14px)" }, { clipPath: "inset(0 0 0 0 round 6px)", transform: "none" }] : [{ clipPath: "inset(12% 100% 12% 0 round 6px)", transform: "translateX(-26px) rotate(-1.4deg)" }, { clipPath: "inset(0 0 0 0 round 6px)", transform: "none" }], { duration: 420, easing: "cubic-bezier(.23,1,.32,1)" });
  }
  var quiet = true, current0 = -1;
  // 키보드로 고르면(detail 0) 움직임 없이 바로 연다
  function choose(i, quick) {
    if (i === current0) return; if (current0 >= 0) keys[current0].setAttribute("aria-pressed", "false"); keys[i].setAttribute("aria-pressed", "true"); current0 = i; quiet = quick;
    if (glass) glass.pick(i, quick); else open(items[i]);
  }
  var SHORT = ["기획 문서", "PRD", "현황 보고", "리스크 평가", "출시 노트", "결정 기록", "기술 문서", "AX 계획", "인수인계", "자료 조사", "조사 보고서", "시스템 설계", "API 계약", "DB 설계", "보안 점검", "원인 진단", "단계별 구현", "웹 제품", "UI 구현", "화면 진단", "디자인 시스템", "개발 전달", "요청 정리"];
  items.forEach(function (item, i) {
    var b = make("button"); b.type = "button"; b.setAttribute("aria-pressed", "false"); b.appendChild(make("span", SHORT[i]));
    b.addEventListener("click", function (e) { choose(i, e.detail === 0); });
    b.addEventListener("pointerenter", function (e) { if (glass && e.pointerType === "mouse") glass.hop(i); });
    b.addEventListener("focus", function () { if (glass && Math.abs(glass.scene() - 6) > 0.5) { $("skills").scrollIntoView({ behavior: "instant" }); glass.jump(); } });
    tray.appendChild(b); keys.push(b);
  });
  ["#e8640a", "#0b7f3a", "#6a2bd9", "#e0246c", "#1f3df0"].forEach(function (c, i) { var li = make("li", data.skills[i].group); li.style.setProperty("--c", c); $("groups").appendChild(li); });
  choose(items.findIndex(function (k) { return k.name === "risk-assessment"; }), true);

  /* 전문가 스킬: 묶음마다 색 블록 하나. 이름을 누르면 그 블록의 요청 예시와 출처가 바뀐다 */
  var PATCHES = [["layout", "#ffcd28", 720], ["3d", "#c8beff", 720], ["motion", "#ff8646", 1180], ["react", "#8ccdfa", 720], ["server", "#d4f7e9", 720], ["plan", "#ff9ec8", 720], ["game", "#c6ec4a", 720]];
  data.experts.forEach(function (g, n) {
    var look = PATCHES[n], box = make("section", "", "patch patch-" + look[0]), pic = make("img"), told = make("div", "", "told"), list = make("div", "", "faces"), chosen;
    box.style.setProperty("--c", look[1]); box.dataset.c = look[1]; box.setAttribute("aria-label", g.group);
    pic.src = "assets/rack-" + look[0] + ".webp"; pic.alt = ""; pic.loading = "lazy"; pic.decoding = "async"; pic.width = look[2]; pic.height = look[2] > 720 ? 440 : 480;
    told.setAttribute("aria-live", "polite");
    function meet(item, button) {
      if (chosen) chosen.setAttribute("aria-pressed", "false"); button.setAttribute("aria-pressed", "true"); chosen = button;
      var link = make("a", item.repo), from = make("p", "", "from"), say = make("q", item.ask);
      link.href = item.url; from.append(link, " 별 " + (item.stars < 1 ? Math.round(item.stars * 1000) : item.stars + "k"));
      told.replaceChildren(say, make("p", item.does), from);
    }
    list.setAttribute("role", "group"); list.setAttribute("aria-label", g.group + " 스킬");
    g.items.forEach(function (item, i) { var b = make("button", item.short); b.type = "button"; b.setAttribute("aria-pressed", "false"); b.addEventListener("click", function () { meet(item, b); }); list.appendChild(b); if (!i) meet(item, b); });
    box.append(make("h3", g.group), told, pic, list); $("wall").insertBefore(box, $("wall").lastElementChild);
  });
  $("wall").lastElementChild.dataset.c = "#0b1030";

  data.requests.forEach(function (r) { var tr = make("tr"); [r.prompt, owner(r), EFFECT[r.effect], r.confirm ? "예" : "아니요"].forEach(function (t) { tr.appendChild(make("td", t)); }); $("all").appendChild(tr); });

  /* 메뉴: 구역 위치는 크기가 바뀔 때만 잰다 */
  var links = Array.from(document.querySelectorAll(".top nav a:not(.pill)")), parts = Array.from(document.querySelectorAll("main > section")), tops = [], patches = [], paper0 = "", active = "", crossing = new Set();
  function measure() { tops = parts.map(function (el) { return el.getBoundingClientRect().top + scrollY; }); notesTop = tops[tops.length - 1]; patches = Array.from(document.querySelectorAll(".patch")).map(function (el) { var r = el.getBoundingClientRect(); return [r.top + scrollY, r.bottom + scrollY, el.dataset.c, r.left < 1, r.right > innerWidth * 0.75]; }); where(); }
  function where() {
    var y = scrollY, k = 0; while (k < tops.length - 1 && tops[k + 1] < y + innerHeight * 0.5) k++;
    var id = parts[k].id; id = id === "ask" ? "guard" : id === "context" ? "agents" : id;
    if (id !== active) { active = id; links.forEach(function (a) { if (a.hash === "#" + id) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); }); }
    if (!glass) header.classList.toggle("on-dark", parts[k].id === "guard");
    var paper = notesTop < y + 38, sides = ["#fff", "#fff"]; header.classList.toggle("on-paper", paper);
    if (paper) { patches.forEach(function (p) { if (p[0] <= y + 38 && p[1] > y + 38) { if (p[3]) sides[0] = p[2]; if (p[4]) sides[1] = p[2]; } }); }
    // 블록이 나란히 놓이면 메뉴 바탕도 반씩 나눈다
    var under0 = "linear-gradient(90deg, " + sides[0] + " 50%, " + sides[1] + " 0)";
    if (under0 !== paper0) { paper0 = under0; header.style.setProperty("--paper", under0); header.classList.toggle("on-night", sides[0] === "#0b1030"); }
  }
  // 글자가 메뉴 밑을 지날 때만 바탕을 깐다
  var watch; function band() {
    if (watch) watch.disconnect(); crossing.clear();
    watch = new IntersectionObserver(function (list) { list.forEach(function (e) { if (e.isIntersecting) crossing.add(e.target); else crossing.delete(e.target); }); header.classList.toggle("under", crossing.size > 0); }, { rootMargin: "0px 0px -" + Math.max(0, innerHeight - 70) + "px 0px" });
    document.querySelectorAll("h2:not(.solid), .lede, .code, .sheet, .notes p, .patch, .scene .row").forEach(function (el) { watch.observe(el); });
  }
  new ResizeObserver(function () { measure(); band(); }).observe(document.body);
  addEventListener("resize", band); addEventListener("scroll", where, { passive: true }); measure();

  $("copy").addEventListener("click", function () {
    var button = $("copy"), text = $("install-code").textContent;
    Promise.resolve().then(function () { return navigator.clipboard.writeText(text); }).then(function () { button.textContent = "복사했습니다"; if (glass) glass.kick(); }, function () { getSelection().selectAllChildren($("install-code")); button.textContent = "선택했습니다. 직접 복사하세요"; });
    setTimeout(function () { button.textContent = "명령 복사"; }, 2200);
  });
})();
