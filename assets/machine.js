// 요청 구슬 분류 기계. 어디로 갈지는 실측 답(data.requests)이 정하고,
// 물리는 가는 길만 정한다.
(function () {
  var INK = "#16123a", COLORS = { "read-only": "#ffffff", "workspace-write": "#2b3ff2", "external-write": "#ff8fc2", "destructive": "#e8233f" };
  var RAW = "#a89a6a";
  var GRAVITY = 1500, STEP = 1 / 120;

  globalThis.KIT_MACHINE = function (canvas, data, hooks) {
    var ctx = canvas.getContext("2d");
    var W = 0, H = 0, R = 12, pegs = [], pegR = 4, balls = [], queue = [];
    var effectY, confirmY, shelfX, binTop, binW;
    var trapOpen = 0, selected = -1, pointer = null;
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
      R = Math.max(8, Math.min(16, binW * 0.17));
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
        colored: false, allowed: false, state: "fall", stall: 0, ghost: 0, blink: seed * 5
      });
      hooks.pass(index, "request");
      wake();
    }

    function bounce(b, nx, ny, keep) {
      var into = b.vx * nx + b.vy * ny;
      if (into >= 0) return;
      b.vx -= (1 + keep) * into * nx;
      b.vy -= (1 + keep) * into * ny;
    }

    function stepBall(b, dt) {
      if (b.state === "leave") {
        b.vy -= 2600 * dt; b.y += b.vy * dt;
        if (b.y < -R * 3) b.state = "gone";
        return;
      }
      b.home = (b.bin + 0.5) * binW;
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
            p.hit = 1;
          }
        }
      }

      // 확인 관문의 선반
      if (b.confirm && !b.allowed && b.y > confirmY - R) {
        b.y = confirmY - R; b.vy *= -0.3;
        b.x = Math.max(shelfX + R, Math.min(W - R, b.x));
        if (b.state === "fall" && Math.abs(b.vy) < 40) {
          b.state = "wait"; b.vx = 0;
          hooks.pass(b.index, "wait");
        }
      }
      if (!b.confirm && !b.checked && b.y > confirmY) {
        b.checked = true;
        hooks.pass(b.index, "confirm");
      }

      // 칸
      if (b.y > binTop) {
        if (b.state === "fall") { b.state = "land"; hooks.pass(b.index, "land"); }
      }
      if (b.state === "land" || b.state === "rest") {
        var left = b.bin * binW + R + 2, right = (b.bin + 1) * binW - R - 2;
        if (b.x < left) { b.x += (left - b.x) * 0.5; b.vx = Math.abs(b.vx) * 0.4; }
        if (b.x > right) { b.x += (right - b.x) * 0.5; b.vx = -Math.abs(b.vx) * 0.4; }
        if (b.y > H - R - 3) { b.y = H - R - 3; b.vy = b.vy > 60 ? -b.vy * 0.35 : 0; b.vx *= 0.9; }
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
        if (a.state === "leave" || b.state === "leave") continue;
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
      trapOpen = Math.max(0, trapOpen - dt * 1.6);
    }

    function eyes(b) {
      var asleep = b.state === "land" && Math.abs(b.vy) + Math.abs(b.vx) < 40 && b.index !== selected;
      var ink = b.color === "#ffffff" || b.color === RAW ? INK : "#ffffff";
      var gap = R * 0.36, ey = b.y - R * 0.12, lookX = 0, lookY = 0;
      if (b.state === "wait") { lookX = -0.02; lookY = 0.3; }
      else if (pointer) {
        var dx = pointer.x - b.x, dy = pointer.y - b.y, d = Math.hypot(dx, dy) || 1;
        lookX = dx / d * 0.22; lookY = dy / d * 0.22;
      } else { lookY = b.vy > 60 ? 0.22 : 0; }
      ctx.strokeStyle = ctx.fillStyle = ink;
      ctx.lineWidth = Math.max(1.4, R * 0.13);
      ctx.lineCap = "round";
      [-1, 1].forEach(function (side) {
        var x = b.x + side * gap + lookX * R, y = ey + lookY * R;
        ctx.beginPath();
        if (asleep) { ctx.arc(x, y, R * 0.17, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
        else { ctx.ellipse(x, y, R * 0.13, R * (b.state === "wait" ? 0.26 : 0.19), 0, 0, 7); ctx.fill(); }
      });
      if (b.state === "wait") {
        ctx.beginPath(); ctx.arc(b.x, b.y + R * 0.56, R * 0.13, 0, 7); ctx.stroke();
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      // 허용 범위 관문: 지나면 색이 정해진다
      ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.setLineDash([2, 9]); ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(4, effectY); ctx.lineTo(W - 4, effectY); ctx.stroke();
      ctx.setLineDash([]);

      pegs.forEach(function (p) {
        ctx.fillStyle = p.hit > 0.05 ? "#ffffff" : INK;
        ctx.beginPath(); ctx.arc(p.x, p.y, pegR + p.hit * pegR * 0.7, 0, 7); ctx.fill();
        if (p.hit > 0.05) { ctx.lineWidth = 2; ctx.stroke(); }
        p.hit *= 0.88;
      });

      // 확인 관문 선반
      ctx.lineWidth = Math.max(6, R * 0.55); ctx.strokeStyle = "#e8233f";
      ctx.save(); ctx.translate(W, confirmY + ctx.lineWidth / 2); ctx.rotate(-Math.min(1, trapOpen * 2) * 1.2);
      ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(shelfX - W + 3, 0); ctx.stroke(); ctx.restore();

      // 칸막이
      ctx.lineWidth = 4; ctx.strokeStyle = INK;
      for (var i = 0; i <= data.bins.length; i++) {
        var x = Math.max(2, Math.min(W - 2, i * binW));
        ctx.beginPath(); ctx.moveTo(x, binTop); ctx.lineTo(x, H - 2); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(2, H - 2); ctx.lineTo(W - 2, H - 2); ctx.stroke();

      balls.forEach(function (b) {
        ctx.beginPath(); ctx.arc(b.x, b.y, R - 1.2, 0, 7);
        ctx.fillStyle = b.color; ctx.fill();
        ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
        if (b.index === selected) {
          ctx.beginPath(); ctx.arc(b.x, b.y, R + 4, 0, 7); ctx.lineWidth = 3; ctx.stroke();
        }
        eyes(b);
      });
    }

    function moving() {
      return queue.length || trapOpen > 0 || pegs.some(function (p) { return p.hit > 0.05; }) || balls.some(function (b) {
        return b.state === "fall" || b.state === "leave" || Math.abs(b.vx) + Math.abs(b.vy) > 30;
      });
    }

    function tick(now) {
      frame = 0;
      var passed = Math.min(0.05, (now - last) / 1000 || STEP);
      last = now;
      if (!paused) {
        spare += passed;
        while (spare >= STEP) { step(STEP); spare -= STEP; }
      }
      draw();
      quiet = moving() ? 0 : quiet + 1;
      if (visible && !paused && quiet < 40) frame = requestAnimationFrame(tick);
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

    canvas.addEventListener("pointermove", function (e) {
      pointer = local(e);
      canvas.style.cursor = nearest(pointer) ? "pointer" : "";
      if (!frame) draw();
    });
    canvas.addEventListener("pointerleave", function () { pointer = null; if (!frame) draw(); });
    canvas.addEventListener("click", function (e) {
      var p = local(e), b = nearest(p);
      if (b) { hooks.pick(b.index); return; }
      // 빈 곳을 치면 근처 구슬이 튄다
      balls.forEach(function (other) {
        var d = Math.hypot(other.x - p.x, other.y - p.y);
        if (d < 150 && other.state === "land") { other.vy = -(620 - d * 2.6); other.vx = (other.x - p.x) * 2; }
      });
      wake();
    });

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
