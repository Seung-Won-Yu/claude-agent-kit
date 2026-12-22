// 요청 구슬 분류 기계. 어디로 갈지는 실측 답(data.requests)이 정하고,
// 물리는 가는 길만 정한다.
(function () {
  var INK = "#16123a", COLORS = { "read-only": "#ffffff", "workspace-write": "#2b3ff2", "external-write": "#ff8fc2", "destructive": "#e8233f" };
  var RAW = "#b9a878";
  var TONES = { "#ffffff": ["#ffffff", "#f7f5ff", "#cfc8ee"], "#2b3ff2": ["#8f9bff", "#3a4df5", "#1a28b4"], "#e8233f": ["#ff8a98", "#ec2f4a", "#a30f28"], "#ff8fc2": ["#ffd3e6", "#ff8fc2", "#d4568f"] };
  TONES[RAW] = ["#efe3bb", "#b9a878", "#8a7a4c"];
  var GRAVITY = 1500, STEP = 1 / 120;

  globalThis.KIT_MACHINE = function (canvas, data, hooks) {
    var ctx = canvas.getContext("2d");
    var W = 0, H = 0, R = 12, pegs = [], pegR = 4, balls = [], queue = [];
    var effectY, confirmY, shelfX, binTop, binW, wall;
    var trapOpen = 0, selected = -1, pointer = null, hovered = null, held = null, down = null, counted = "", scan = { x: 0, color: "#fff", life: 0 };
    var frame = 0, last = 0, spare = 0, quiet = 0, visible = true, paused = false;
    var still = matchMedia("(prefers-reduced-motion: reduce)").matches;

    function layout() {
      var box = canvas.getBoundingClientRect();
      if (!box.width) return;
      var ratio = Math.min(devicePixelRatio || 1, 2);
      var oldW = W, oldH = H;
      W = box.width; H = box.height;
      canvas.width = W * ratio; canvas.height = H * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      binW = W / data.bins.length;
      wall = binW < 60 ? 1.5 : 3;
      R = Math.max(8, Math.min(19, binW * 0.2));
      pegR = Math.max(3, R * 0.32);
      effectY = H * 0.13;
      confirmY = H * 0.36;
      shelfX = W * (W < 480 ? 0.56 : 0.68);
      binTop = H * 0.74;
      pegs = [];
      var gap = Math.max(R * 3.5, W / 13), row = 0;
      for (var y = H * 0.21; y < binTop - R * 2.2; y += gap * 0.72, row++) {
        for (var x = row % 2 ? gap / 2 : gap; x < W - R; x += gap) {
          var nearShelf = x > shelfX - gap * 0.7 && y > confirmY - R * 6 && y < confirmY + R * 5.5;
          if (!nearShelf) pegs.push({ x: x, y: y, hit: 0 });
        }
      }
      if (oldW) balls.forEach(function (b) { b.x *= W / oldW; b.y *= H / oldH; });
      wake();
    }

    function targetX(b) {
      if (b.state === "fall" && b.confirm && !b.allowed) return shelfX + (W - shelfX) * (b.seed * 0.4 + 0.3);
      if (!b.allowed && b.y < confirmY + R * 2) return Math.min(b.home, shelfX - R * 2.5);
      return b.home;
    }

    function add(index) {
      var item = data.requests[index];
      balls = balls.filter(function (b) { return b.index !== index; });
      var seed = ((index * 37) % 100) / 100;
      balls.push({
        index: index, seed: seed, x: W * (0.3 + 0.35 * seed), y: -R * 2, vx: (seed - 0.5) * 160, vy: 60,
        confirm: item.confirm, bin: item.bin, home: (item.bin + 0.5) * binW, color: RAW, target: COLORS[item.effect],
        colored: false, allowed: false, state: "fall", stall: 0, ghost: 0, squash: 0, scolded: 0, hop: false
      });
      hooks.pass(index, "request");
      wake();
    }

    function bounce(b, nx, ny, keep) {
      var into = b.vx * nx + b.vy * ny;
      if (into >= 0) return;
      b.vx -= (1 + keep) * into * nx;
      b.vy -= (1 + keep) * into * ny;
      b.squash = Math.max(b.squash, Math.min(0.55, -into / 900));
    }

    function stepBall(b, dt) {
      if (b.state === "leave") {
        b.vy -= 2600 * dt; b.y += b.vy * dt;
        if (b.y < -R * 3) b.state = "gone";
        return;
      }
      b.home = (b.bin + 0.5) * binW;
      b.squash *= Math.exp(-11 * dt); b.scolded = Math.max(0, b.scolded - dt);
      if (b.state === "drag") {
        b.vx = (pointer.x - b.x) * 22; b.vy = (pointer.y - b.y) * 22;
        b.x = Math.max(R, Math.min(W - R, b.x + b.vx * dt)); b.y = Math.max(R, Math.min(H - R - 3, b.y + b.vy * dt));
        return;
      }
      if (b.state === "return") {
        // 허락 없이는 관문을 넘을 수 없다: 선반 위로 돌아간다
        var tx = shelfX + (W - shelfX) * 0.45 - b.x, ty = confirmY - R * 2.2 - b.y;
        b.vx = tx * 9; b.vy = ty * 9; b.x += b.vx * dt; b.y += b.vy * dt;
        if (Math.hypot(tx, ty) < 6) { b.state = "fall"; b.vx = 0; b.vy = 40; }
        return;
      }
      if (b.hop && b.vy > 0) b.hop = false;
      b.vy += GRAVITY * dt;
      if (b.state === "fall") {
        var near = Math.min(1, Math.max(0, b.y / binTop));
        var pull = 6 + 34 * near * near;
        b.vx += ((targetX(b) - b.x) * pull - b.vx * (1.5 + 5 * near)) * dt;
        b.vy = Math.min(b.vy, 620);
      } else {
        b.vx *= 1 - 3 * dt;
      }
      b.x += b.vx * dt; b.y += b.vy * dt;

      if (!b.colored && b.y > effectY) {
        b.colored = true; b.color = b.target;
        scan = { x: b.x, color: b.color, life: 1 };
        hooks.pass(b.index, "effect");
      }

      if (b.ghost > 0) b.ghost -= dt;
      else if (b.state === "fall") {
        for (var i = 0; i < pegs.length; i++) {
          var p = pegs[i], dx = b.x - p.x, dy = b.y - p.y, min = R + pegR, d2 = dx * dx + dy * dy;
          if (d2 < min * min && d2 > 0) {
            var d = Math.sqrt(d2);
            b.x = p.x + dx / d * min; b.y = p.y + dy / d * min;
            bounce(b, dx / d, dy / d, 0.42);
            if (p.hit < 0.4) hooks.hit(p.x / W, p.y / H);
            p.hit = 1;
          }
        }
      }

      // 확인 관문의 선반
      if (b.confirm && !b.allowed && b.y > confirmY - R) {
        b.squash = Math.max(b.squash, Math.min(0.5, b.vy / 1000)); b.y = confirmY - R; b.vy *= -0.3;
        b.x = Math.max(shelfX + R, Math.min(W - R, b.x));
        if (b.state === "fall" && Math.abs(b.vy) < 45) {
          b.state = "wait"; b.vx = 0;
          hooks.pass(b.index, "wait");
        }
      }
      if (!b.confirm && !b.checked && b.y > confirmY) {
        b.checked = true;
        hooks.pass(b.index, "confirm");
      }

      // 칸
      if (b.y > binTop && !b.hop) {
        if (b.state === "fall") { b.state = "land"; hooks.pass(b.index, "land"); }
      }
      if (b.state === "land" || b.state === "rest") {
        var left = b.bin * binW + R + wall * 2, right = (b.bin + 1) * binW - R - wall * 2;
        if (b.x < left) { b.x += (left - b.x) * 0.5; b.vx = Math.abs(b.vx) * 0.4; }
        if (b.x > right) { b.x += (right - b.x) * 0.5; b.vx = -Math.abs(b.vx) * 0.4; }
        if (b.y > H - R - 3) { b.y = H - R - 3; if (b.vy > 60) b.squash = Math.max(b.squash, Math.min(0.5, b.vy / 1100)); b.vy = b.vy > 60 ? -b.vy * 0.35 : 0; b.vx *= 0.9; }
      } else {
        if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx) * 0.5; }
        if (b.x > W - R) { b.x = W - R; b.vx = -Math.abs(b.vx) * 0.5; }
      }

      // 핀 위에 멈추면 잠깐 통과시킨다
      if (b.state === "fall") {
        b.stall = Math.abs(b.vy) < 70 ? b.stall + dt : 0;
        if (b.stall > 0.35) { b.ghost = 0.18; b.stall = 0; }
      }
    }

    function collide() {
      for (var i = 0; i < balls.length; i++) for (var j = i + 1; j < balls.length; j++) {
        var a = balls[i], b = balls[j];
        if (a.state === "leave" || b.state === "leave" || a.state === "return" || b.state === "return") continue;
        var dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, min = R * 2;
        if (d2 >= min * min || d2 === 0) continue;
        var d = Math.sqrt(d2), nx = dx / d, ny = dy / d, push = (min - d) / 2;
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
        var speed = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (speed < 0) {
          var j2 = -speed * 0.6;
          a.vx -= nx * j2; a.vy -= ny * j2; b.vx += nx * j2; b.vy += ny * j2;
        }
      }
    }

    function step(dt) {
      if (queue.length && (queue[0].in -= dt) <= 0) add(queue.shift().index);
      for (var i = 0; i < balls.length; i++) stepBall(balls[i], dt);
      balls = balls.filter(function (b) { return b.state !== "gone"; });
      collide();
      // 서로 밀려도 칸 벽은 넘지 않는다
      balls.forEach(function (b) {
        if (b.state === "land") b.x = Math.max(b.bin * binW + R + wall, Math.min((b.bin + 1) * binW - R - wall, b.x));
      });
      trapOpen = Math.max(0, trapOpen - dt * 1.6);
      scan.life = Math.max(0, scan.life - dt * 2.2);
    }

    function shade(b) {
      var tone = TONES[b.color], g = ctx.createRadialGradient(-R * 0.35, -R * 0.42, R * 0.08, 0, 0, R * 1.05);
      g.addColorStop(0, tone[0]); g.addColorStop(0.5, tone[1]); g.addColorStop(1, tone[2]);
      return g;
    }

    function face(b) {
      var asleep = b.state === "land" && Math.abs(b.vy) + Math.abs(b.vx) < 40 && b.index !== selected && b !== hovered;
      var light = b.color === "#ffffff" || b.color === RAW, ink = light ? INK : "#ffffff";
      var lookX = 0, lookY = b.vy > 60 ? 0.2 : 0;
      if (b.state === "wait") { lookX = -0.05; lookY = 0.12; }
      else if (pointer && b.state !== "drag") {
        var dx = pointer.x - b.x, dy = pointer.y - b.y, d = Math.hypot(dx, dy) || 1;
        lookX = dx / d * 0.2; lookY = dy / d * 0.2;
      }
      ctx.save();
      ctx.translate(lookX * R, lookY * R - R * 0.06);
      ctx.strokeStyle = ctx.fillStyle = ink;
      ctx.lineWidth = Math.max(1.3, R * 0.12); ctx.lineCap = "round";
      [-1, 1].forEach(function (side) {
        var x = side * R * 0.34;
        ctx.beginPath();
        if (asleep) { ctx.arc(x, -R * 0.04, R * 0.15, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke(); }
        else if (b.state === "drag") { ctx.arc(x, 0, R * 0.2, 0, 7); ctx.stroke(); }
        else { ctx.ellipse(x, 0, R * 0.12, R * 0.19, 0, 0, 7); ctx.fill(); }
        // 볼
        ctx.globalAlpha = light ? 0.75 : 0.5; ctx.fillStyle = "#ff8fc2";
        ctx.beginPath(); ctx.ellipse(side * R * 0.6, R * 0.3, R * 0.14, R * 0.09, 0, 0, 7); ctx.fill();
        ctx.globalAlpha = 1; ctx.fillStyle = ink;
      });
      ctx.beginPath();
      if (b.state === "drag" || (b.state === "fall" && b.vy > 300)) { ctx.ellipse(0, R * 0.4, R * 0.12, R * 0.16, 0, 0, 7); ctx.fill(); }
      else if (b.state === "wait") { ctx.arc(0, R * 0.56, R * 0.16, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke(); }
      else if (!asleep) { ctx.arc(0, R * 0.22, R * 0.17, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
      ctx.restore();
    }

    function drawBall(b) {
      // 속도 방향으로 늘어나고, 부딪히면 눌린다
      var speed = Math.hypot(b.vx, b.vy), long = b.state === "land" || b.state === "wait" ? 0 : Math.min(0.14, speed / 5200);
      var angle = Math.atan2(b.vy, b.vx);
      if (long > 0.05) {
        ctx.globalAlpha = 0.16; ctx.fillStyle = b.color === "#ffffff" ? "#ffffff" : b.color;
        for (var i = 1; i < 4; i++) { ctx.beginPath(); ctx.arc(b.x - b.vx * 0.016 * i, b.y - b.vy * 0.016 * i, R * (1 - i * 0.2), 0, 7); ctx.fill(); }
        ctx.globalAlpha = 1;
      }
      ctx.save();
      ctx.translate(b.x, b.y + b.squash * R * 0.3);
      ctx.scale(1 + b.squash * 0.35, 1 - b.squash * 0.35);
      ctx.save();
      ctx.rotate(angle); ctx.scale(1 + long, 1 - long); ctx.rotate(-angle);
      ctx.beginPath(); ctx.arc(0, 0, R - 1, 0, 7);
      ctx.fillStyle = shade(b); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
      // 유리구슬 윤기
      ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = Math.max(1.6, R * 0.13); ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(0, 0, R * 0.7, 1.12 * Math.PI, 1.36 * Math.PI); ctx.stroke();
      ctx.restore();
      face(b);
      ctx.restore();
      if (b.index === selected) {
        ctx.beginPath(); ctx.arc(b.x, b.y, R + 4.5, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
      }
    }

    function plate(x, y, w, h, r, fill) {
      ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);

      // 허용 범위 스캐너: 지나간 구슬의 색으로 잠깐 켜진다
      plate(0, effectY - 14, W, 28, 14, INK);
      var lamps = Math.floor((W - 130) / 26);
      for (var l = 0; l < lamps; l++) {
        var lx = 118 + l * 26, near = scan.life > 0 ? Math.max(0, 1 - Math.abs(lx - scan.x) / 90) * scan.life : 0;
        ctx.beginPath(); ctx.arc(lx, effectY, 4 + near * 3, 0, 7);
        ctx.fillStyle = near > 0.05 ? scan.color : "#453d7d"; ctx.fill();
      }

      pegs.forEach(function (p) {
        var r = pegR * (1 + p.hit * 0.9);
        ctx.beginPath(); ctx.arc(p.x, p.y + 2.5, r, 0, 7); ctx.fillStyle = "rgba(120,72,0,.3)"; ctx.fill();
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fillStyle = p.hit > 0.05 ? "#ffffff" : INK; ctx.fill();
        if (p.hit > 0.05) { ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); }
        else { ctx.beginPath(); ctx.arc(p.x - r * 0.3, p.y - r * 0.35, r * 0.3, 0, 7); ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.fill(); }
        p.hit *= 0.88;
      });

      // 확인 관문: 경첩이 달린 빗금 선반
      var thick = Math.max(12, R * 0.8), length = W - shelfX;
      ctx.save();
      ctx.translate(W, confirmY + thick / 2); ctx.rotate(-Math.min(1, trapOpen * 2) * 1.15);
      ctx.beginPath(); ctx.roundRect(-length, -thick / 2, length, thick, thick / 2); ctx.fillStyle = "#e8233f"; ctx.fill();
      ctx.save(); ctx.clip(); ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 7;
      for (var s = -length - 10; s < 10; s += 24) { ctx.beginPath(); ctx.moveTo(s, thick); ctx.lineTo(s + thick * 1.6, -thick); ctx.stroke(); }
      ctx.restore();
      ctx.beginPath(); ctx.roundRect(-length, -thick / 2, length, thick, thick / 2);
      ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.arc(-thick / 2 - 1, 0, thick * 0.3, 0, 7); ctx.fillStyle = INK; ctx.fill();
      ctx.restore();

      // 칸: 안쪽이 어두운 통
      for (var i = 0; i < data.bins.length; i++) {
        ctx.beginPath(); ctx.roundRect(i * binW + wall, binTop, binW - wall * 2, H - binTop, [6, 6, 14, 14]);
        ctx.fillStyle = "rgba(150,92,0,.2)"; ctx.fill();
      }
      balls.forEach(drawBall);
      ctx.lineWidth = wall + 1; ctx.lineCap = "round"; ctx.strokeStyle = INK;
      for (var k = 0; k < data.bins.length; k++) {
        var x0 = k * binW + wall, x1 = (k + 1) * binW - wall;
        ctx.beginPath(); ctx.moveTo(x0, binTop); ctx.lineTo(x0, H - 16); ctx.quadraticCurveTo(x0, H - 2, x0 + 14, H - 2);
        ctx.lineTo(x1 - 14, H - 2); ctx.quadraticCurveTo(x1, H - 2, x1, H - 16); ctx.lineTo(x1, binTop); ctx.stroke();
      }

      var counts = data.bins.map(function (_, n) { return balls.filter(function (b) { return b.state === "land" && b.bin === n; }).length; });
      if (String(counts) !== counted) { counted = String(counts); hooks.counts(counts); }
      var talker = held || hovered || balls.find(function (b) { return b.index === selected; });
      hooks.speak(talker && balls.indexOf(talker) >= 0 ? { index: talker.index, state: talker.state, x: talker.x, y: talker.y - R, scolded: talker.scolded > 0, hover: talker === hovered } : null, W);
    }

    function moving() {
      return queue.length || trapOpen > 0 || scan.life > 0 || pegs.some(function (p) { return p.hit > 0.05; }) || balls.some(function (b) {
        return b.state === "fall" || b.state === "leave" || b.state === "drag" || b.state === "return" || b.squash > 0.02 || b.scolded > 0 || Math.abs(b.vx) + Math.abs(b.vy) > 30;
      });
    }

    function tick(now) {
      // 도는 동안 frame을 비우지 않아야 구슬을 넣을 때 재생이 겹치지 않는다
      var passed = Math.min(0.05, Math.max(0, now - last) / 1000);
      last = now;
      if (!paused) {
        spare += passed;
        while (spare >= STEP) { step(STEP); spare -= STEP; }
      }
      draw();
      quiet = moving() ? 0 : quiet + 1;
      frame = visible && !paused && quiet < 40 ? requestAnimationFrame(tick) : 0;
    }

    function wake() {
      quiet = 0;
      if (still) {
        for (var i = 0; i < 6000 && (i < 60 || moving()); i++) step(STEP);
        draw();
        return;
      }
      if (!frame && visible && !paused) { last = performance.now(); frame = requestAnimationFrame(tick); }
    }

    function local(event) {
      var box = canvas.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    }

    function nearest(p) {
      var best = null, range = R + 8;
      balls.forEach(function (b) {
        var d = Math.hypot(b.x - p.x, b.y - p.y);
        if (d < range) { range = d; best = b; }
      });
      return best;
    }

    function grab(e) {
      if (held || e.button > 0) return;
      pointer = local(e);
      var b = nearest(pointer);
      down = { x: pointer.x, y: pointer.y, moved: false, ball: b };
      if (b && !still && b.state !== "leave") { canvas.setPointerCapture(e.pointerId); }
    }

    function move(e) {
      pointer = local(e);
      if (down && down.ball && !still && !paused && !down.moved && Math.hypot(pointer.x - down.x, pointer.y - down.y) > 6) {
        down.moved = true; held = down.ball; held.from = held.state; held.state = "drag"; hovered = null;
      }
      if (!held) {
        var over = e.pointerType === "mouse" ? nearest(pointer) : null;
        if (over !== hovered) { hovered = over; if (!frame) draw(); }
      }
      canvas.style.cursor = held ? "grabbing" : hovered ? "grab" : "";
      if (held) wake(); else if (!frame) draw();
    }

    function drop() {
      if (!down) return;
      var was = down; down = null;
      if (held) {
        var b = held; held = null;
        b.vx = Math.max(-1100, Math.min(1100, b.vx)); b.vy = Math.max(-1100, Math.min(1100, b.vy));
        if (b.confirm && !b.allowed) { b.state = "return"; b.scolded = 2.4; }
        else {
          b.state = "fall"; b.ghost = 0.1;
          // 칸 안에서 놓으면 칸막이 위로 튀어 제 칸을 찾아간다
          if (b.y > binTop - R) { b.hop = true; b.vy = -Math.sqrt(2 * GRAVITY * (b.y - binTop + R * 5)); }
        }
        hooks.thrown(b.index); wake();
        return;
      }
      if (was.ball) { hooks.pick(was.ball.index); return; }
      // 빈 곳을 치면 근처 구슬이 튄다
      balls.forEach(function (o) {
        var d = Math.hypot(o.x - was.x, o.y - was.y);
        if (d < 150 && o.state === "land") { o.vy = -(620 - d * 2.6); o.vx = (o.x - was.x) * 2; }
      });
      wake();
    }

    canvas.addEventListener("pointerdown", grab);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", drop);
    canvas.addEventListener("pointercancel", drop);
    canvas.addEventListener("pointerleave", function () { if (!held) { pointer = null; hovered = null; if (!frame) draw(); } });
    // 구슬을 잡았을 때만 화면 스크롤을 막는다
    canvas.addEventListener("touchstart", function (e) { if (nearest(local(e.touches[0]))) e.preventDefault(); }, { passive: false });

    new ResizeObserver(layout).observe(canvas);
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) wake();
    }).observe(canvas);
    layout();

    return {
      drop: function (index) { queue = queue.filter(function (q) { return q.index !== index; }); add(index); },
      pour: function (order) {
        balls = [];
        queue = order.map(function (index, i) { return { index: index, in: i ? 0.13 : 0 }; });
        wake();
      },
      select: function (index) { selected = index; if (!frame) draw(); },
      stateOf: function (index) {
        var b = balls.find(function (x) { return x.index === index; });
        return b ? b.state : null;
      },
      waiting: function () { return balls.filter(function (b) { return b.state === "wait"; }).map(function (b) { return b.index; }); },
      allow: function (index) {
        balls.forEach(function (b) { if (b.index === index) { b.allowed = true; b.state = "fall"; b.vy = 40; } });
        trapOpen = 1; wake();
      },
      refuse: function (index) {
        balls.forEach(function (b) { if (b.index === index) { b.state = "leave"; b.vy = -200; } });
        wake();
      },
      pause: function (value) { paused = value; if (!paused) wake(); }
    };
  };
})();
