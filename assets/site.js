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
  var names = [label("$0.10", "Haiku 5.5"), label("$2", "Sonnet 5.6"), label("$4", "Opus 5.6")], fresh = label("", "새 세션"), current = label("", "지금 대화");
  var tag = $("tag"), split = false, root = document.documentElement, header = document.querySelector(".top"), night = -1;
  function place(el, at, show) { el.style.opacity = show; if (show > 0.01) el.style.transform = "translate(" + Math.max(el.offsetWidth / 2 + 12, Math.min(innerWidth - el.offsetWidth / 2 - 12, at[0])).toFixed(1) + "px," + at[1].toFixed(1) + "px) translateX(-50%)"; }
  function frame(f) {
    var price = ease((f.s - 3.8) / 0.18) * (1 - ease((f.s - 4.1) / 0.2)), size = ease((f.s - 4.8) / 0.18) * (1 - ease((f.s - 5.1) / 0.2));
    if (Math.abs(f.night - night) > 0.004) { night = f.night; root.style.setProperty("--night-on", night.toFixed(3)); header.classList.toggle("on-dark", night > 0.5); }
    var row = [f.HAIKU, f.SONNET, f.OPUS].map(function (id) { return f.project(f.balls[id].x, 0, 1.75); });
    // 이름표끼리 붙지 않게 벌린다
    var gap = (names[0].offsetWidth + names[1].offsetWidth) / 2 + 12; if (row[1][0] - row[0][0] < gap) row[0][0] = row[1][0] - gap;
    row.forEach(function (at, i) { place(names[i], at, price); });
    place(fresh, f.project(f.balls[f.HAIKU].x, 0, 1.75), size);
    place(current, f.project(f.balls[f.OPUS].x, 0, 1.75), size);
    tag.classList.toggle("on", f.hot >= 0);
    if (f.hot >= 0) {
      var m = f.balls[f.hot], r = data.requests[f.hot], at = f.project(m.x, m.y + m.r, m.z);
      tag.children[0].textContent = "“" + r.prompt + "”"; tag.children[1].textContent = owner(r) + ", " + (r.confirm ? "먼저 묻기" : EFFECT[r.effect]);
      var w = tag.offsetWidth, h = tag.offsetHeight; tag.style.transform = "translate(" + Math.max(16, Math.min(f.W - w - 16, at[0] - w / 2)).toFixed(1) + "px," + Math.max(80, at[1] - h - 12).toFixed(1) + "px)";
    }
  }
  var blocks = Array.from(document.querySelectorAll(".block"));
  var glass = null;
  try {
    glass = globalThis.KIT_GLASS($("gl"), data, Array.from(document.querySelectorAll("[data-scene]")), {
      frame: frame,
      merged: function () { swap(false); },
      arrived: function () { send(); },
      lost: fallback,
      covered: function (H) { return blocks.some(function (el) { var b = el.getBoundingClientRect(); return b.top <= 0 && b.bottom >= H; }); }
    });
  } catch (e) { console.warn(e); }
  function fallback() { root.classList.add("no-gl"); root.classList.remove("lit"); $("hint").textContent = "이 브라우저에서는 3D 대신 정지 화면을 보여 줍니다."; }
  if (glass) root.classList.add("lit"); else fallback();

  /* 첫 화면: 손대지 않으면 구슬이 하나씩 자기 요청을 말한다 */
  var touched = 0;
  addEventListener("pointermove", function (e) { if (e.pointerType === "mouse") touched = performance.now(); }, { passive: true });
  function introduce() { if (!glass || document.hidden) return; glass.show(glass.scene() < 0.15 && performance.now() - touched > 3000); }
  setTimeout(introduce, still ? 300 : 2400); if (!still) setInterval(introduce, 3200);
  addEventListener("scroll", function () { if (glass && glass.scene() > 0.1) glass.show(false); }, { passive: true });

  /* 허락 */
  function reply(value, text) {
    $("reply").textContent = text; $("yes").hidden = $("no").hidden = Boolean(value); $("again").hidden = !value;
    (value ? $("again") : $("yes")).focus({ preventScroll: true }); if (glass) glass.answer(value);
  }
  $("yes").addEventListener("click", function () { reply("yes", "허락했습니다. 관문이 열리고 구슬이 제 줄 맨 앞에 섭니다."); });
  $("no").addEventListener("click", function () { reply("no", "돌려보냈습니다. 아무것도 지우지 않았습니다."); });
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
    current.children[0].textContent = times.toFixed(1) + "배"; fresh.children[0].textContent = "1배";
    talk.style.setProperty("--at", talk.value / talk.max * 100 + "%");
    talk.setAttribute("aria-valuetext", Number(talk.value).toLocaleString("ko-KR") + "토큰");
    $("compact").textContent = total > c.compact ? "이 설정은 여기까지 오기 전에 대화를 압축합니다." : "이 설정은 400,000토큰에서 대화를 압축합니다.";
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
  var holder = document.querySelector(".sheet-wrap"), desk = document.querySelector(".desk"), narrow = matchMedia("(max-width: 1000px)"), chosen = null;
  function dock() { if (narrow.matches && chosen) chosen.closest("li").appendChild(holder); else desk.appendChild(holder); }
  function open(item, button) {
    if (chosen) chosen.setAttribute("aria-pressed", "false");
    chosen = button; button.setAttribute("aria-pressed", "true");
    var sheet = $("sheet"), head = make("header"); head.append(make("q", item.prompt), make("p", item.role)); sheet.replaceChildren(head);
    item.output.forEach(function (title, i) { var s = make("section"); s.appendChild(make("h4", title)); fill(s, samples[item.name][i]); sheet.appendChild(s); });
    sheet.scrollTop = 0; dock(); $("opened").textContent = item.name + " 결과물 예시를 열었습니다";
    if (!still) Array.from(sheet.children).forEach(function (el, i) { el.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: i * 35, easing: "cubic-bezier(.23,1,.32,1)", fill: "backwards" }); });
  }
  var start;
  data.skills.forEach(function (group) {
    var box = make("section"), list = make("ul"); box.append(make("h3", group.group), list);
    group.items.forEach(function (item) {
      var li = make("li"), b = make("button"); b.appendChild(make("span", item.name)); b.type = "button"; b.setAttribute("aria-pressed", "false"); b.translate = false;
      b.addEventListener("click", function () { open(item, b); }); li.appendChild(b); list.appendChild(li);
      if (item.name === "risk-assessment") start = function () { open(item, b); };
    });
    $("index").appendChild(box);
  });
  start(); narrow.addEventListener("change", dock);

  data.requests.forEach(function (r) { var tr = make("tr"); [r.prompt, owner(r), EFFECT[r.effect], r.confirm ? "예" : "아니요"].forEach(function (t) { tr.appendChild(make("td", t)); }); $("all").appendChild(tr); });

  /* 메뉴 */
  var links = Array.from(document.querySelectorAll(".top nav a:not(.pill)")), parts = Array.from(document.querySelectorAll("main > section")), under = [];
  function where() {
    var now = parts.filter(function (el) { return el.getBoundingClientRect().top < innerHeight * 0.5; }).pop(), id = now.id === "ask" ? "guard" : now.id === "context" ? "agents" : now.id;
    links.forEach(function (a) { if (a.hash === "#" + id) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
    if (!glass) { var dark = $("guard").getBoundingClientRect(); header.classList.toggle("on-dark", dark.top < 38 && dark.bottom > 38); }
    var paper = $("skills").getBoundingClientRect(), notes = $("notes").getBoundingClientRect(); header.classList.toggle("on-paper", paper.top < 38 && paper.bottom > 38 || notes.top < 38);
    // 글자가 메뉴 밑을 지날 때만 바탕을 깐다
    header.classList.toggle("under", !header.classList.contains("on-dark") && under.some(function (el) { var b = el.getBoundingClientRect(); return b.top < 70 && b.bottom > 0; }));
  }
  under = Array.from(document.querySelectorAll("h1, h2, .lede, .code, .index, .sheet, .notes p, .scene .row"));
  addEventListener("scroll", where, { passive: true }); where();

  $("copy").addEventListener("click", function () {
    var button = $("copy"), text = $("install-code").textContent;
    Promise.resolve().then(function () { return navigator.clipboard.writeText(text); }).then(function () { button.textContent = "복사했습니다"; if (glass) glass.kick(); }, function () { getSelection().selectAllChildren($("install-code")); button.textContent = "선택했습니다. 직접 복사하세요"; });
    setTimeout(function () { button.textContent = "명령 복사"; }, 2200);
  });
})();
