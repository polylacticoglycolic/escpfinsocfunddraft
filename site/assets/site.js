// ESCP Finance Society, Global Markets Multi-Asset Fund. The site's only script. It reads window.FUND
// (site/data/site-data.js, written by pipeline/build.py) and draws each page. It fetches nothing and
// sends nothing. Every animation is skipped for people whose system asks for reduced motion.
(function () {
  "use strict";
  var F = window.FUND;
  var body = document.body;
  var PAGE = body.getAttribute("data-page");
  var ROOT = body.getAttribute("data-root") || "./";
  var MINUS = "−";
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var CALM = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var ARROW = "&rarr;";

  // ---- formatting ---------------------------------------------------------------------------
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function sign(v) { return v > 0 ? "+" : v < 0 ? MINUS : ""; }
  function usd(v, signed) {
    if (v == null) return "n/a";
    var s = "$" + Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 0 });
    return (signed ? sign(Math.round(v)) : (v < 0 ? MINUS : "")) + s;
  }
  function usdShort(v, signed) {
    var a = Math.abs(v), s;
    if (a >= 1e6) s = "$" + (a / 1e6).toFixed(2).replace(/\.?0+$/, "") + "m";
    else if (a >= 1e3) s = "$" + (a / 1e3).toFixed(1).replace(/\.0$/, "") + "k";
    else s = "$" + a.toFixed(0);
    return (signed ? sign(v) : (v < 0 ? MINUS : "")) + s;
  }
  function pct(v, dp) { if (v == null) return "n/a"; dp = dp == null ? 2 : dp; return sign(v) + Math.abs(v * 100).toFixed(dp) + "%"; }
  function pctAxis(v) { if (v === 0) return "0%"; return sign(v) + (Math.abs(v * 100).toFixed(2).replace(/0+$/, "").replace(/\.$/, "")) + "%"; }
  function x2(v) { return v == null ? "n/a" : Math.abs(v).toFixed(2) + "x"; }
  function xs(v) { return v == null ? "n/a" : sign(v) + Math.abs(v).toFixed(2) + "x"; }
  function cls(v) { return v > 0 ? "pos" : v < 0 ? "neg" : ""; }
  function date(d, withYear) {
    if (!d) return "";
    var p = d.split("-");
    return parseInt(p[2], 10) + " " + MONTHS[parseInt(p[1], 10) - 1] + (withYear === false ? "" : " " + p[0]);
  }
  function needs(st) { return '<span class="na">needs ' + st.needs + " sessions, has " + st.sessions + "</span>"; }
  function bookById(id) { for (var i = 0; i < F.books.length; i++) if (F.books[i].id === id) return F.books[i]; return null; }
  function deskName(book, desk) {
    var b = bookById(book); if (!b) return desk || "";
    for (var i = 0; i < b.desks.length; i++) if (b.desks[i].id === desk) return b.desks[i].name;
    return desk || "";
  }
  function $(sel) { return document.querySelector(sel); }
  function $$(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  function set(sel, html) { var n = $(sel); if (n) n.innerHTML = html; }
  function colored(text, v) { return '<span class="' + cls(v) + '">' + text + "</span>"; }

  // ---- reveal on scroll ---------------------------------------------------------------------
  var revealHooks = [];
  var io = ("IntersectionObserver" in window) ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      io.unobserve(e.target);
      revealHooks.forEach(function (h) { if (h.el === e.target) h.fn(); });
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }) : null;
  function watch(el, fn) {
    if (fn) revealHooks.push({ el: el, fn: fn });
    if (!io || CALM) { el.classList.add("in"); if (fn) fn(); return; }
    io.observe(el);
  }
  function watchAll() { $$(".rv, .prev").forEach(function (el) { if (!el.classList.contains("in")) watch(el); }); }

  // ---- count-up numbers ---------------------------------------------------------------------
  function countUp(el, to, fmt, ms) {
    if (CALM) { el.innerHTML = fmt(to); return; }
    var t0 = null; ms = ms || 1400;
    function step(t) {
      if (t0 == null) t0 = t;
      var k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      el.innerHTML = fmt(to * e);
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // ---- shell: nav, footer, sample note, search bar ------------------------------------------
  var NAV = [["index.html", "Overview", "overview"], ["performance/index.html", "Performance", "performance"], ["research/index.html", "Research", "research"], ["library/index.html", "Library", "library"]];
  function shell() {
    document.getElementById("header").innerHTML =
      '<header class="topnav"><div class="bar"><a class="brand" href="' + ROOT + 'index.html"><img src="' + ROOT + 'assets/logo-white.png" alt="' + esc(F.fund.society) + '" width="139" height="34">' +
      '<span class="sub">' + esc(F.fund.short_name) + '</span></a>' +
      '<button class="menu-btn" type="button" aria-label="Menu" aria-expanded="false"><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="#fff" stroke-width="1.6"><path d="M2 5h14M2 9h14M2 13h14"/></svg></button>' +
      '<nav class="links">' + NAV.map(function (n) { return '<a href="' + ROOT + n[0] + '"' + (PAGE === n[2] ? ' aria-current="page"' : "") + ">" + n[1] + "</a>"; }).join("") +
      '<a class="cta" href="' + ROOT + 'index.html#contact">Contact</a></nav></div></header>';
    var nav = $(".topnav"), mb = $(".menu-btn");
    mb.addEventListener("click", function () { var o = nav.classList.toggle("open"); mb.setAttribute("aria-expanded", o ? "true" : "false"); });
    var onScroll = function () { nav.classList.toggle("scrolled", window.scrollY > 30); };
    window.addEventListener("scroll", onScroll, { passive: true }); onScroll();

    if (F.synthetic) set("#sample-slot", '<span class="sample">Sample data. These figures are made up to preview the site and are not the fund\'s results.</span>');
    if ($("#head-meta")) $("#head-meta").textContent = "Interactive Brokers paper account. Data to the close of " + date(F.latest.date) + ", from inception on " + date(F.latest.first) + ".";

    var c = F.fund.contact;
    document.getElementById("footer").innerHTML =
      '<footer class="site-footer"><div class="wrap"><div class="cols3">' +
      '<div><img class="flogo" src="' + ROOT + 'assets/logo-white.png" alt="' + esc(F.fund.society) + '" width="188" height="46"><p>' + esc(F.fund.tagline) + "</p></div>" +
      "<div><h4>Site</h4><ul>" + NAV.map(function (n) { return '<li><a href="' + ROOT + n[0] + '">' + n[1] + "</a></li>"; }).join("") + "</ul></div>" +
      "<div><h4>Contact</h4><p>" + esc(c.name) + ", " + esc(c.title) + '<br><a href="mailto:' + esc(c.email) + '">' + esc(c.email) + "</a></p></div>" +
      '</div><div class="legal">' + esc(F.fund.disclaimer) + (F.synthetic ? " The figures currently shown are sample data." : "") +
      "<br>Data to " + date(F.latest.date) + ". Page built " + date(F.generated_at.slice(0, 10)) + ". © " + F.generated_at.slice(0, 4) + " " + esc(F.fund.society) + ".</div></div></footer>";
    commandBar();
  }

  // The floating search bar: types example questions, and searches pages, teams, desks, ideas and the library.
  function commandBar() {
    var host = document.getElementById("cmd"); if (!host) return;
    host.className = "cmd";
    host.innerHTML = '<div class="results" hidden></div><div class="bar">' +
      '<span class="lab"><svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="#fff" stroke-width="1.7"><circle cx="7" cy="7" r="5"/><path d="M11 11l3.5 3.5"/></svg><span>Search the fund</span></span>' +
      '<input type="search" aria-label="Search the fund" autocomplete="off">' +
      '<a class="touch" href="' + ROOT + 'index.html#contact"><span>Get in touch</span><svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="#fff" stroke-width="1.6"><path d="M2 4h12v8H2z"/><path d="M2 4l6 5 6-5"/></svg></a></div>';
    var input = host.querySelector("input"), out = host.querySelector(".results");

    var idx = [];
    function add(t, s, href, words) { idx.push({ t: t, s: s, href: ROOT + href, k: (t + " " + s + " " + (words || "")).toLowerCase() }); }
    add("Live performance", "Page", "performance/index.html", "returns nav aum p&l pnl sharpe drawdown chart results");
    add("Risk and drawdown", "Performance", "performance/index.html#risk", "volatility sharpe sortino correlation risk");
    add("Exposure by team", "Performance", "performance/index.html#positioning", "positions gross net leverage long short exposure");
    add("P&L by desk", "Performance", "performance/index.html#desks", "attribution desk best worst made most");
    add("Research ledger", "Page", "research/index.html", "ideas trades memos pitches live");
    add("Library", "Page", "library/index.html", "books papers reading sources");
    add("Contact the team", "Overview", "index.html#contact", "email join contact");
    F.books.forEach(function (b) {
      var s = F.stats.books[b.id] || {};
      add(b.name, "Team, " + pct(s.twr) + " since first trade", "performance/index.html#returns", "team return " + b.desks.map(function (d) { return d.name; }).join(" "));
      b.desks.forEach(function (d) { add(d.name + " desk", b.name, "performance/index.html#desks", "desk"); });
    });
    F.ideas.forEach(function (i) { add(i.title, "Idea " + i.id + ", " + i.status, "research/index.html#ideas", i.instrument + " " + i.direction + " " + deskName(i.book, i.desk) + " idea"); });
    F.library.forEach(function (g) { g.items.forEach(function (it) { add(it.title, "Library, " + g.name, "library/index.html", it.authors + " " + g.name); }); });

    var sel = 0, hits = [];
    function render() {
      var words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
      if (!words.length) { out.hidden = true; return; }
      hits = idx.map(function (e) { var sc = 0; words.forEach(function (w) { if (e.k.indexOf(w) >= 0) sc += e.t.toLowerCase().indexOf(w) >= 0 ? 2 : 1; }); return { e: e, sc: sc }; })
        .filter(function (h) { return h.sc > 0; }).sort(function (a, b) { return b.sc - a.sc; }).slice(0, 7).map(function (h) { return h.e; });
      sel = 0;
      out.innerHTML = hits.length ? hits.map(function (h, i) { return '<a href="' + esc(h.href) + '"' + (i === 0 ? ' class="sel"' : "") + "><span>" + esc(h.t) + "</span><small>" + esc(h.s) + "</small></a>"; }).join("")
        : '<div class="none">Nothing matches. Try a team, a desk or an instrument.</div>';
      out.hidden = false;
    }
    input.addEventListener("input", render);
    input.addEventListener("keydown", function (e) {
      var links = out.querySelectorAll("a");
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!links.length) return; e.preventDefault();
        sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length;
        links.forEach(function (a, i) { a.classList.toggle("sel", i === sel); });
      } else if (e.key === "Enter" && hits[sel]) { window.location.href = hits[sel].href; }
      else if (e.key === "Escape") { input.value = ""; out.hidden = true; input.blur(); }
    });
    document.addEventListener("click", function (e) { if (!host.contains(e.target)) out.hidden = true; });

    // typewriter placeholder
    var Qs = ["What is the FICC Division's return?", "Which desk made the most?", "Show live trade ideas", "Search the library for credit", "How big is the fund?"];
    if (CALM) { input.placeholder = Qs[0]; return; }
    var qi = 0, ci = 0, del = false;
    (function type() {
      if (document.activeElement === input || input.value) { input.placeholder = "Search teams, desks, ideas and books"; setTimeout(type, 600); return; }
      var q = Qs[qi];
      ci += del ? -1 : 1;
      input.placeholder = q.slice(0, ci);
      var wait = del ? 28 : 55;
      if (!del && ci >= q.length) { del = true; wait = 1700; }
      else if (del && ci <= 0) { del = false; qi = (qi + 1) % Qs.length; wait = 350; }
      setTimeout(type, wait);
    })();
  }

  // ---- the globe: a dotted planet with trade arcs, over a star field ------------------------
  function sky(canvas, opts) {
    if (!canvas || !canvas.getContext) return;
    opts = opts || {};
    var ctx = canvas.getContext("2d"), dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    var W = 0, H = 0, R, cx, cy, stars = [], dots = [], arcs = [], rot = 0, running = true, last = 0;
    var TILT = -0.28, ct = Math.cos(TILT), st = Math.sin(TILT);
    // points spread evenly over the sphere (a Fibonacci lattice), clustered a little so it reads as land
    var N = 3200, GA = Math.PI * (3 - Math.sqrt(5));
    for (var q = 0; q < N; q++) {
      var yy = 1 - (q + 0.5) * 2 / N, lat = Math.asin(yy), lon = (q * GA) % (Math.PI * 2);
      var land = 0.5 + 0.5 * Math.sin(lon * 3 + Math.sin(lat * 4) * 2) * Math.cos(lat * 3 - lon);
      if (land < 0.35 && Math.random() < 0.75) continue;
      dots.push([lat, lon, 0.35 + 0.65 * land]);
    }
    function size() {
      var r = canvas.getBoundingClientRect(); W = r.width; H = r.height;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // the planet rises from below: its rim sits at opts.rim of the height, so text above stays on open sky
      R = Math.max(W * (opts.scale || 0.62), 420); cx = W / 2; cy = H * (opts.rim || 0.8) + R;
      stars = []; for (var i = 0; i < Math.round(W * H / 9000); i++) stars.push([Math.random() * W, Math.random() * H, Math.random() * 1.2 + 0.2, Math.random() * 6.28]);
    }
    function proj(lat, lon) {
      var x = Math.cos(lat) * Math.sin(lon + rot), y = Math.sin(lat), z = Math.cos(lat) * Math.cos(lon + rot);
      var y2 = y * ct - z * st, z2 = y * st + z * ct;
      return [cx + R * x, cy + R * y2, z2];
    }
    function newArc() {
      var a = dots[(Math.random() * dots.length) | 0], b = dots[(Math.random() * dots.length) | 0];
      arcs.push({ a: a, b: b, t: 0 });
    }
    function frame(now) {
      if (!running) return;
      var dt = last ? Math.min(50, now - last) : 16; last = now;
      if (!CALM) rot += dt * 0.000035;
      ctx.clearRect(0, 0, W, H);
      // stars
      for (var i = 0; i < stars.length; i++) {
        var s = stars[i], tw = CALM ? 0.6 : 0.45 + 0.35 * Math.sin(now * 0.0012 + s[3]);
        ctx.fillStyle = "rgba(200,215,255," + (tw * 0.55).toFixed(3) + ")";
        ctx.fillRect(s[0], s[1], s[2], s[2]);
      }
      // planet body and atmosphere
      var g = ctx.createRadialGradient(cx, cy - R * 0.35, R * 0.2, cx, cy, R);
      g.addColorStop(0, "#0a3260"); g.addColorStop(1, "#04182f");
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
      var at = ctx.createRadialGradient(cx, cy, R * 0.94, cx, cy, R * 1.12);
      at.addColorStop(0, "rgba(90,150,255,0)"); at.addColorStop(0.45, "rgba(90,150,255,0.35)"); at.addColorStop(1, "rgba(90,150,255,0)");
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.12, 0, Math.PI * 2); ctx.fillStyle = at; ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.strokeStyle = "rgba(150,190,255,0.55)"; ctx.lineWidth = 1.2; ctx.stroke();
      // lit dots
      for (var j = 0; j < dots.length; j++) {
        var d = dots[j], p = proj(d[0], d[1]);
        if (p[2] <= 0.02 || p[1] < -2 || p[1] > H + 2) continue;
        ctx.fillStyle = "rgba(170,205,255," + Math.min(0.95, 0.12 + p[2] * 1.1 * d[2]).toFixed(3) + ")";
        var sz = 0.9 + p[2] * 1.5;
        ctx.fillRect(p[0], p[1], sz, sz);
      }
      // trade arcs
      if (!CALM && arcs.length < 4 && Math.random() < 0.02) newArc();
      for (var k = arcs.length - 1; k >= 0; k--) {
        var A = arcs[k]; A.t += dt / 2600;
        var pa = proj(A.a[0], A.a[1]), pb = proj(A.b[0], A.b[1]);
        if (pa[2] < 0.15 || pb[2] < 0.15 || A.t > 1.6) { arcs.splice(k, 1); continue; }
        var mx = (pa[0] + pb[0]) / 2, my = (pa[1] + pb[1]) / 2, dx = pb[0] - pa[0], dy = pb[1] - pa[1];
        var ox = mx - cx, oy = my - cy, ol = Math.sqrt(ox * ox + oy * oy) || 1, len = Math.sqrt(dx * dx + dy * dy);
        var qx = mx + ox / ol * len * 0.35, qy = my + oy / ol * len * 0.35;
        var head = Math.min(1, A.t), tail = Math.max(0, A.t - 0.6), alpha = A.t > 1 ? Math.max(0, 1.6 - A.t) / 0.6 : 1;
        ctx.beginPath();
        for (var u = tail; u <= head + 1e-6; u += 0.02) {
          var x = (1 - u) * (1 - u) * pa[0] + 2 * (1 - u) * u * qx + u * u * pb[0], y = (1 - u) * (1 - u) * pa[1] + 2 * (1 - u) * u * qy + u * u * pb[1];
          if (u === tail) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = "rgba(121,166,255," + (0.85 * alpha).toFixed(3) + ")"; ctx.lineWidth = 1.4; ctx.shadowColor = "rgba(63,125,255,0.9)"; ctx.shadowBlur = 8; ctx.stroke(); ctx.shadowBlur = 0;
        [pa, pb].forEach(function (p, i) { if (i === 1 && A.t < 1) return; ctx.beginPath(); ctx.arc(p[0], p[1], 2.2, 0, 6.3); ctx.fillStyle = "rgba(200,220,255," + alpha.toFixed(3) + ")"; ctx.fill(); });
      }
      if (!CALM) requestAnimationFrame(frame);
    }
    size(); window.addEventListener("resize", function () { size(); if (CALM) frame(performance.now()); });
    if (CALM) { frame(0); return; }
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) {
      var vis = es[0].isIntersecting;
      if (vis && !running) { running = true; last = 0; requestAnimationFrame(frame); }
      running = vis;
    }).observe(canvas);
    requestAnimationFrame(frame);
  }

  // ---- charts -------------------------------------------------------------------------------
  var W = 960, H = 320, PL = 70, PR = 14, PT = 14, PB = 34;
  function ticks(lo, hi, n) {
    if (hi <= lo) hi = lo + 1;
    var raw = (hi - lo) / (n || 5), mag = Math.pow(10, Math.floor(Math.log10(raw))), step = mag * 10;
    [1, 2, 2.5, 5, 10].some(function (m) { if (m * mag >= raw) { step = m * mag; return true; } return false; });
    var out = [], t = Math.floor(lo / step) * step;
    while (t <= hi + step * 0.5) { out.push(Math.round(t * 1e10) / 1e10); t += step; }
    return out;
  }
  function frameOf(dates, lo, hi, fmt) {
    var tk = ticks(lo, hi, 5); lo = tk[0]; hi = tk[tk.length - 1];
    var n = dates.length;
    var x = function (i) { return PL + (n <= 1 ? 0 : i * (W - PL - PR) / (n - 1)); };
    var y = function (v) { return PT + (hi - v) / (hi - lo) * (H - PT - PB); };
    var g = tk.map(function (t) {
      return '<line class="' + (t === 0 ? "zero" : "grid-line") + '" x1="' + PL + '" x2="' + (W - PR) + '" y1="' + y(t) + '" y2="' + y(t) + '"/>' +
        '<text class="axis" x="' + (PL - 10) + '" y="' + (y(t) + 4) + '" text-anchor="end">' + fmt(t) + "</text>";
    }).join("");
    var seen = null, lastX = -1e9;
    dates.forEach(function (d, i) {
      if (d.slice(0, 7) !== seen && x(i) - lastX >= 70) { seen = d.slice(0, 7); lastX = x(i); g += '<text class="axis" x="' + x(i) + '" y="' + (H - 10) + '">' + date(d, false) + "</text>"; }
    });
    return { x: x, y: y, grid: g, lo: lo };
  }
  function chartBox(target, svg, data) {
    var box = document.createElement("div");
    box.className = "chart";
    box.innerHTML = svg + '<div class="tip"></div>';
    target.appendChild(box);
    var s = box.querySelector("svg"), tip = box.querySelector(".tip"), hair = box.querySelector(".hair");
    function show(evt) {
      var pt = s.createSVGPoint(); pt.x = evt.clientX; pt.y = evt.clientY;
      var loc = pt.matrixTransform(s.getScreenCTM().inverse()), best = 0, bd = Infinity;
      data.px.forEach(function (px, i) { var d = Math.abs(px - loc.x); if (d < bd) { bd = d; best = i; } });
      hair.setAttribute("x1", data.px[best]); hair.setAttribute("x2", data.px[best]); hair.style.visibility = "visible";
      var html = "<b>" + date(data.dates[best]) + "</b>";
      data.series.forEach(function (se) { var v = se.v[best]; html += '<div><span class="sw" style="background:' + se.color + '"></span>' + esc(se.name) + " " + (v == null ? "no data" : data.fmt(v)) + "</div>"; });
      tip.innerHTML = html; tip.style.visibility = "visible";
      var r = box.getBoundingClientRect(), left = evt.clientX - r.left + 14;
      if (left + tip.offsetWidth > r.width) left = evt.clientX - r.left - tip.offsetWidth - 14;
      tip.style.left = Math.max(0, left) + "px"; tip.style.top = Math.max(0, evt.clientY - r.top - tip.offsetHeight - 10) + "px";
    }
    s.addEventListener("pointermove", show);
    s.addEventListener("pointerleave", function () { hair.style.visibility = "hidden"; tip.style.visibility = "hidden"; });
    return box;
  }
  function drawIn(box) {
    var paths = Array.prototype.slice.call(box.querySelectorAll("path.series"));
    if (CALM) { box.classList.add("in"); return; }
    paths.forEach(function (p) { var L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; p.classList.add("draw"); });
    var areas = Array.prototype.slice.call(box.querySelectorAll(".area"));
    areas.forEach(function (a) { a.style.opacity = 0; a.style.transition = "opacity 1.4s ease .5s"; });
    watch(box, function () {
      requestAnimationFrame(function () { paths.forEach(function (p) { p.style.strokeDashoffset = 0; }); areas.forEach(function (a) { a.style.opacity = 0.9; }); });
    });
  }
  function lineChart(target, dates, series, fmt, axisFmt, gid) {
    var vals = [0];
    series.forEach(function (s) { s.v.forEach(function (v) { if (v != null) vals.push(v); }); });
    var f = frameOf(dates, Math.min.apply(null, vals), Math.max.apply(null, vals), axisFmt);
    var defs = "", area = "";
    var paths = series.map(function (s) {
      var d = "", pen = false, pts = [];
      s.v.forEach(function (v, i) { if (v == null) { pen = false; return; } d += (pen ? "L" : "M") + f.x(i).toFixed(1) + " " + f.y(v).toFixed(1); pen = true; pts.push([f.x(i), f.y(v)]); });
      if (s.fill && pts.length > 1) {
        defs += '<linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + s.fillColor + '" stop-opacity="0.35"/><stop offset="1" stop-color="' + s.fillColor + '" stop-opacity="0"/></linearGradient>';
        var base = f.y(Math.max(f.lo, Math.min(0, f.lo)));
        area = '<path class="area" d="' + d + "L" + pts[pts.length - 1][0].toFixed(1) + " " + (H - PB) + "L" + pts[0][0].toFixed(1) + " " + (H - PB) + 'Z" fill="url(#' + gid + ')"/>';
      }
      return '<path class="series" d="' + d + '" stroke="' + s.color + '"' + (s.width ? ' style="stroke-width:' + s.width + '"' : "") + "/>";
    }).join("");
    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="line chart"><defs>' + defs + "</defs>" + f.grid + area + paths +
      '<line class="hair" x1="0" x2="0" y1="' + PT + '" y2="' + (H - PB) + '"/></svg>';
    var box = chartBox(target, svg, { px: dates.map(function (_, i) { return f.x(i); }), dates: dates, series: series, fmt: fmt });
    var lg = document.createElement("div"); lg.className = "legend";
    lg.innerHTML = series.map(function (s) { return '<span><span class="sw" style="background:' + s.color + '"></span>' + esc(s.name) + "</span>"; }).join("");
    target.appendChild(lg);
    drawIn(box);
    return box;
  }
  function barChart(target, dates, values, name) {
    var vals = [0].concat(values.filter(function (v) { return v != null; }));
    var f = frameOf(dates, Math.min.apply(null, vals), Math.max.apply(null, vals), function (v) { return usdShort(v); });
    var n = dates.length, bw = Math.max(2, (W - PL - PR) / Math.max(n, 1) * 0.6);
    var bars = values.map(function (v, i) {
      if (v == null) return "";
      var y0 = f.y(0), y1 = f.y(v);
      return '<rect class="bar ' + (v >= 0 ? "up" : "down") + '" style="transition-delay:' + (i * 18) + 'ms" rx="2" x="' + (f.x(i) - bw / 2).toFixed(1) + '" y="' + Math.min(y0, y1).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1, Math.abs(y1 - y0)).toFixed(1) + '" fill="' + (v >= 0 ? "#3ddc97" : "#ff7a7a") + '" opacity="0.88"/>';
    }).join("");
    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="bar chart">' + f.grid + bars + '<line class="hair" x1="0" x2="0" y1="' + PT + '" y2="' + (H - PB) + '"/></svg>';
    var box = chartBox(target, svg, { px: dates.map(function (_, i) { return f.x(i); }), dates: dates, series: [{ name: name, color: "#8b9bb2", v: values }], fmt: function (v) { return usd(v, true); } });
    watch(box);
  }

  // small SVG pieces for the preview cards
  function spark(vals, color, w, h, gid) {
    var lo = Math.min.apply(null, vals.concat([0])), hi = Math.max.apply(null, vals.concat([0])), n = vals.length;
    var x = function (i) { return i * w / (n - 1); }, y = function (v) { return 6 + (hi - v) / ((hi - lo) || 1) * (h - 12); };
    var d = vals.map(function (v, i) { return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1); }).join("");
    return '<svg viewBox="0 0 ' + w + " " + h + '" aria-hidden="true"><defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + color + '" stop-opacity="0.4"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
      '<line x1="0" x2="' + w + '" y1="' + y(0).toFixed(1) + '" y2="' + y(0).toFixed(1) + '" stroke="rgba(255,255,255,0.15)" stroke-dasharray="3 4"/>' +
      '<path d="' + d + "L" + w + " " + h + "L0 " + h + 'Z" fill="url(#' + gid + ')"/><path class="series" d="' + d + '" fill="none" stroke="' + color + '" stroke-width="2" stroke-linejoin="round"/></svg>';
  }
  function donut(parts, size) {
    var r = size / 2 - 12, c = 2 * Math.PI * r, off = 0;
    var arcs = parts.map(function (p) {
      var len = p.f * c, s = '<circle class="seg-arc" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + p.color + '" stroke-width="16" stroke-dasharray="' + Math.max(0, len - 3) + " " + (c - Math.max(0, len - 3)) +
        '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 ' + size / 2 + " " + size / 2 + ')" style="transition:stroke-dasharray 1.2s cubic-bezier(.2,.7,.1,1)"/>';
      off += len; return s;
    }).join("");
    return '<svg viewBox="0 0 ' + size + " " + size + '" aria-hidden="true" style="max-width:' + size + 'px;margin:0 auto">' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="16"/>' + arcs +
      '<text x="50%" y="47%" text-anchor="middle" fill="#fff" style="font:700 22px Inter Variable,sans-serif">' + usdShort(F.fund.starting_capital) + '</text><text x="50%" y="60%" text-anchor="middle" fill="#8b9bb2" style="font:12px Inter Variable,sans-serif">allocated</text></svg>';
  }
  var ICONS = {
    ficc: '<svg viewBox="0 0 24 24" fill="none" stroke="#79a6ff" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18"/></svg>',
    equities: '<svg viewBox="0 0 24 24" fill="none" stroke="#a9bad3" stroke-width="1.6"><path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/></svg>',
    hft: '<svg viewBox="0 0 24 24" fill="none" stroke="#2dd4bf" stroke-width="1.6"><path d="M2 12h4l3-7 4 14 3-9 2 2h4"/></svg>'
  };

  // ---- overview -----------------------------------------------------------------------------
  function overview() {
    sky($(".hero canvas"), { scale: 0.7, rim: 0.74 });
    var st = F.stats.portfolio, S = F.series;
    set("#hero-lede", esc(F.fund.tagline) + " Every position trades in an " + esc(F.fund.broker) + " paper account, and the results update each trading day.");

    // tilted live previews
    var last = S.portfolio.growth[S.portfolio.growth.length - 1];
    var top = F.desks.slice().sort(function (a, b) { return b.pnl - a.pnl; });
    var best = top.slice(0, 4);
    set("#previews",
      '<a class="prev glass" href="performance/index.html"><div class="ph"><b>Net asset value</b><span>' + date(F.latest.date, false) + "</span></div>" +
      '<div class="big num">' + usd(F.latest.aum) + "</div>" + spark(S.portfolio.growth, "#79a6ff", 320, 110, "sp1") +
      '<div class="foot"><span class="' + cls(F.latest.pnl_day) + '">' + usd(F.latest.pnl_day, true) + ' today</span><span class="muted">View ' + ARROW + "</span></div></a>" +
      '<a class="prev glass" href="performance/index.html#returns"><div class="ph"><b>Growth by team</b><span>since ' + date(F.latest.first, false) + "</span></div>" + teamLines() +
      '<div class="foot"><span>' + F.books.map(function (b) { return '<span class="dot" style="background:' + b.colour + '"></span>' + esc(b.name.replace(" Division", "")); }).join("&nbsp;&nbsp;") + '</span><span class="muted">' + ARROW + "</span></div></a>" +
      '<a class="prev glass" href="performance/index.html#desks"><div class="ph"><b>Allocation</b><span>60 / 20 / 20</span></div>' +
      donut(F.books.map(function (b) { return { f: b.capital / F.fund.starting_capital, color: b.colour }; }), 170) +
      '<div class="foot"><span>Top desk ' + esc(best[0].name) + ' <span class="pos">' + usdShort(best[0].pnl, true) + '</span></span><span class="muted">' + ARROW + "</span></div></a>");
    $$(".prev").forEach(function (p) { watch(p); });
    function teamLines() {
      var w = 420, h = 150, all = [0];
      F.books.forEach(function (b) { S.books[b.id].growth.forEach(function (v) { if (v != null) all.push(v); }); });
      var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), n = S.dates.length;
      var x = function (i) { return i * w / (n - 1); }, y = function (v) { return 8 + (hi - v) / ((hi - lo) || 1) * (h - 16); };
      var lines = F.books.map(function (b) {
        var d = "", pen = false;
        S.books[b.id].growth.forEach(function (v, i) { if (v == null) { pen = false; return; } d += (pen ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1); pen = true; });
        return '<path class="series" d="' + d + '" fill="none" stroke="' + b.colour + '" stroke-width="2.2" stroke-linejoin="round"/>';
      }).join("");
      return '<svg viewBox="0 0 ' + w + " " + h + '" aria-hidden="true"><line x1="0" x2="' + w + '" y1="' + y(0) + '" y2="' + y(0) + '" stroke="rgba(255,255,255,0.15)" stroke-dasharray="3 4"/>' + lines + "</svg>";
    }
    // draw the preview lines in when the cards arrive
    $$(".prev").forEach(function (card) { if (!CALM) drawPaths(card); });

    // ticker
    var items = F.books.map(function (b) { var s = F.stats.books[b.id] || {}; return '<div class="item"><span class="dot" style="background:' + b.colour + '"></span><b>' + esc(b.name) + '</b><span class="' + cls(s.twr) + '">' + pct(s.twr) + '</span><span class="muted">today</span><span class="' + cls(F.latest.books_day[b.id]) + '">' + usd(F.latest.books_day[b.id], true) + "</span></div>"; });
    items.unshift('<div class="item"><b>Fund NAV</b><span>' + usd(F.latest.aum) + '</span><span class="' + cls(st.twr) + '">' + pct(st.twr) + "</span></div>");
    F.desks.forEach(function (d) { var b = bookById(d.book); items.push('<div class="item"><span class="dot" style="background:' + b.colour + '"></span><b>' + esc(d.name) + '</b><span class="' + cls(d.pnl) + '">' + usd(d.pnl, true) + "</span></div>"); });
    set("#ticker", items.join("") + items.join(""));

    // stats with count-up
    var live = F.ideas.filter(function (i) { return i.status === "live"; }).length;
    var nDesks = F.books.reduce(function (a, b) { return a + b.desks.length; }, 0);
    var S5 = [[F.latest.aum, function (v) { return usd(v); }, "Net asset value"],
      [st.twr, function (v) { return pct(v); }, "Return since " + date(F.latest.first, false)],
      [st.sessions, function (v) { return Math.round(v); }, "Trading sessions"],
      [live, function (v) { return Math.round(v); }, "Live trade ideas"],
      [nDesks, function (v) { return Math.round(v); }, "Desks across " + F.books.length + " teams"]];
    set("#stats", S5.map(function (s, i) { return '<div class="stat glass rv d' + Math.min(i, 4) + '"><div class="n" data-i="' + i + '">' + s[1](0) + '</div><div class="l">' + esc(s[2]) + "</div></div>"; }).join(""));
    $$("#stats .stat").forEach(function (el, i) { watch(el, function () { var n = el.querySelector(".n"); countUp(n, S5[i][0], S5[i][1]); if (i === 1) n.classList.add(cls(st.twr) || "x"); }); });

    // team carousel
    set("#teams", F.books.map(function (b, i) {
      var s = F.stats.books[b.id] || {};
      return '<article class="tcard glass rv d' + i + '"><div class="top"><div class="ico">' + (ICONS[b.id] || ICONS.ficc) + '</div><div><h3>' + esc(b.name) + '</h3><div class="alloc">' + Math.round(b.capital / F.fund.starting_capital * 100) + "% of capital, " + usdShort(b.capital) + "</div></div></div>" +
        "<p>" + esc(b.summary) + '</p><div class="kpis"><div><b class="' + cls(s.twr) + '">' + pct(s.twr) + '</b><span>return</span></div><div><b class="' + cls(s.pnl) + '">' + usdShort(s.pnl || 0, true) + '</b><span>P&amp;L</span></div><div><b>' + (s.sharpe == null ? "n/a" : s.sharpe.toFixed(2)) + "</b><span>Sharpe</span></div></div>" +
        '<a class="row" href="performance/index.html#returns">Performance <span class="ar">' + ARROW + '</span></a><a class="row" href="performance/index.html#desks">Desk P&amp;L <span class="ar">' + ARROW + '</span></a><a class="row" href="research/index.html#ideas">Trade ideas <span class="ar">' + ARROW + "</span></a>" +
        '<div class="chips">' + b.desks.map(function (d) { return '<span class="chip">' + esc(d.name) + "</span>"; }).join("") + "</div></article>";
    }).join(""));
    var car = $("#teams");
    function slide(dir) { var card = car.querySelector(".tcard"); car.scrollBy({ left: dir * (card ? card.offsetWidth + 18 : 320), behavior: CALM ? "auto" : "smooth" }); }
    $("#car-prev").addEventListener("click", function () { slide(-1); });
    $("#car-next").addEventListener("click", function () { slide(1); });

    timeline();

    set("#team", F.team.map(function (g) {
      return '<div class="team-group"><h3>' + esc(g.name) + '</h3><div class="people">' + g.members.map(function (m, i) {
        var ini = m.name.split(/\s+/).map(function (w) { return w[0]; }).join("").slice(0, 2);
        return '<div class="person glass rv d' + Math.min(i, 4) + (m.placeholder ? " placeholder" : "") + '"><div class="ph">' + (m.photo ? '<img src="' + ROOT + esc(m.photo.replace(/^\//, "")) + '" alt="">' : esc(ini)) + "</div><b>" + esc(m.name) + "</b><span>" + esc(m.title) + "</span>" +
          (m.linkedin ? '<a href="' + esc(m.linkedin) + '" rel="noopener">LinkedIn</a>' : "") + "</div>";
      }).join("") + "</div></div>";
    }).join(""));
    var c = F.fund.contact;
    set("#contact-body", '<p class="lede">For questions about the fund, the teams or joining the society, contact ' + esc(c.name) + ", " + esc(c.title) + '.</p><div class="buttons"><a class="btn primary" href="mailto:' + esc(c.email) + '">' + esc(c.email) + ' <span class="ar">' + ARROW + '</span></a><a class="btn ghost" href="performance/index.html">See the results</a></div>');
  }
  function drawPaths(el) {
    var paths = Array.prototype.slice.call(el.querySelectorAll("path.series"));
    var rings = Array.prototype.slice.call(el.querySelectorAll(".seg-arc"));
    paths.forEach(function (p) { var L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; p.style.transition = "stroke-dashoffset 2s cubic-bezier(.3,.6,.1,1) .4s"; });
    var full = rings.map(function (r) { var d = r.getAttribute("stroke-dasharray"); r.setAttribute("stroke-dasharray", "0 9999"); return d; });
    watch(el, function () { setTimeout(function () { paths.forEach(function (p) { p.style.strokeDashoffset = 0; }); rings.forEach(function (r, i) { r.setAttribute("stroke-dasharray", full[i]); }); }, 60); });
  }

  // process steps with a rail that fills as you scroll
  function timeline() {
    var tl = $("#process"); if (!tl) return;
    tl.insertAdjacentHTML("beforeend", F.fund.process.map(function (p, i) { return '<div class="step glass rv"><div class="k">0' + (i + 1) + "</div><h3>" + esc(p[0]) + "</h3><p>" + esc(p[1]) + "</p></div>"; }).join(""));
    var fill = tl.querySelector(".rail i"), steps = Array.prototype.slice.call(tl.querySelectorAll(".step"));
    function upd() {
      var r = tl.getBoundingClientRect(), vh = window.innerHeight, mark = vh * 0.62;
      var k = Math.max(0, Math.min(1, (mark - r.top) / r.height));
      fill.style.height = (CALM ? 100 : k * 100) + "%";
      steps.forEach(function (s) { var sr = s.getBoundingClientRect(); s.classList.toggle("on", CALM || sr.top + 22 < mark); });
    }
    window.addEventListener("scroll", upd, { passive: true }); window.addEventListener("resize", upd); upd();
  }

  // ---- performance --------------------------------------------------------------------------
  function fig(n, l, c, s, i) { return '<div class="fig glass rv d' + Math.min(i || 0, 4) + '"><div class="n ' + (c || "") + '">' + n + '</div><div class="l">' + l + "</div>" + (s ? '<div class="s">' + s + "</div>" : "") + "</div>"; }
  function performance() {
    sky($(".page-head canvas"), { scale: 0.62, rim: 0.78 });
    var st = F.stats.portfolio, S = F.series, dates = S.dates;
    set("#kf",
      fig(usd(F.latest.aum), "Net asset value", "", "", 0) +
      fig(pct(st.twr), "Return, time-weighted", cls(st.twr), "", 1) +
      fig(usd(st.pnl, true), "Total P&amp;L", cls(st.pnl), "", 2) +
      fig(st.sharpe == null ? "n/a" : st.sharpe.toFixed(2), "Sharpe ratio", "", st.sharpe == null ? "needs " + st.needs + " sessions" : st.sessions + " sessions", 3) +
      fig(pct(st.max_dd), "Maximum drawdown", cls(st.max_dd), st.max_dd_date ? date(st.max_dd_date) : "", 4) +
      fig(usd(F.latest.pnl_day, true), "Latest session", cls(F.latest.pnl_day), date(F.latest.date), 4));

    var pf = { name: "Portfolio", color: "#ffffff", width: 2.4 };
    var view = "portfolio";
    function seriesFor(key, fill) {
      var out = [Object.assign({}, pf, { v: S.portfolio[key] }, fill && view === "portfolio" ? { fill: true, fillColor: "#79a6ff" } : {})];
      if (view === "books") F.books.forEach(function (b) { out.push({ name: b.name, color: b.colour, v: S.books[b.id][key] }); });
      return out;
    }
    function drawCharts() {
      $("#chart-growth").innerHTML = ""; $("#chart-dd").innerHTML = "";
      lineChart($("#chart-growth"), dates, seriesFor("growth", true), function (v) { return pct(v); }, pctAxis, "g1");
      lineChart($("#chart-dd"), dates, seriesFor("dd", false), function (v) { return pct(v); }, pctAxis, "g2");
      $$(".seg button").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-view") === view ? "true" : "false"); });
    }
    $$(".seg button").forEach(function (b) { b.addEventListener("click", function () { view = b.getAttribute("data-view"); drawCharts(); }); });
    drawCharts();
    barChart($("#chart-pnl"), dates, S.portfolio.pnl, "Portfolio P&L");

    var cols = [["Portfolio", st]].concat(F.books.map(function (b) { return [b.name, F.stats.books[b.id]]; }));
    var rowsDef = [
      ["Sessions", function (s) { return s.sessions; }],
      ["Return, time-weighted", function (s) { return colored(pct(s.twr), s.twr); }],
      ["P&amp;L", function (s) { return colored(usd(s.pnl, true), s.pnl); }],
      ["Return, annualised", function (s) { return s.ann_return == null ? needs(s) : colored(pct(s.ann_return), s.ann_return); }],
      ["Volatility, annualised", function (s) { return s.vol == null ? needs(s) : pct(s.vol).replace("+", ""); }],
      ["Sharpe ratio", function (s) { return s.sharpe == null ? needs(s) : s.sharpe.toFixed(2); }],
      ["Sortino ratio", function (s) { return s.sortino == null ? needs(s) : s.sortino.toFixed(2); }],
      ["Sessions with a gain", function (s) { return s.hit_rate == null ? "n/a" : Math.round(s.hit_rate * 100) + "%"; }],
      ["Best session", function (s) { return colored(usd(s.best_day, true), s.best_day); }],
      ["Worst session", function (s) { return colored(usd(s.worst_day, true), s.worst_day); }],
      ["Maximum drawdown", function (s) { return colored(pct(s.max_dd), s.max_dd) + (s.max_dd_date ? ' <span class="na">' + date(s.max_dd_date, false) + "</span>" : ""); }],
      ["Current drawdown", function (s) { return colored(pct(s.current_dd), s.current_dd); }]
    ];
    set("#tbl-stats", "<table><thead><tr><th>Measure</th>" + cols.map(function (c, i) { return '<th class="r">' + (i ? '<span class="dot" style="background:' + F.books[i - 1].colour + '"></span>' : "") + esc(c[0]) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rowsDef.map(function (r) { return "<tr><td>" + r[0] + "</td>" + cols.map(function (c) { return '<td class="r">' + (c[1] && c[1].sessions ? r[1](c[1]) : '<span class="na">not measured</span>') + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>");
    var cs = (F.correlation || []).filter(function (c) { return c.value != null; });
    if (cs.length) set("#corr", "Correlation of daily returns between the teams, over " + cs[0].sessions + " sessions. " +
      cs.map(function (c) { return esc(bookById(c.a).name) + " and " + esc(bookById(c.b).name) + " " + c.value.toFixed(2); }).join(", ") + ". On a short record these move a lot, so read them as a rough guide.");
    else if (F.correlation && F.correlation.length) set("#corr", "Correlations between the teams need " + st.needs + " shared sessions.");

    var P = F.positioning;
    set("#pos-meta", P.date ? "After the close of " + date(P.date) + ". Holdings are shown as counts and exposure only. Gross and net are multiples of each team's equity." : "No positions report yet.");
    var prow = function (name, r, dot) {
      return "<tr><td>" + (dot ? '<span class="dot" style="background:' + dot + '"></span>' : "") + esc(name) + '</td><td class="r">' + usd(r.equity) + '</td><td class="r">' + (r.n_long + r.n_short) + ' <span class="na">' + r.n_long + "L / " + r.n_short + 'S</span></td><td class="r">' + usd(r.long) + '</td><td class="r">' + usd(r.short) + '</td><td class="r">' + x2(r.gross) + '</td><td class="r">' + xs(r.net) + "</td></tr>";
    };
    var u = P.unallocated;
    set("#tbl-pos", '<table><thead><tr><th>Team</th><th class="r">Equity</th><th class="r">Positions</th><th class="r">Long</th><th class="r">Short</th><th class="r">Gross</th><th class="r">Net</th></tr></thead><tbody>' +
      P.rows.map(function (r) { var b = bookById(r.book); return prow(b.name, r, b.colour); }).join("") +
      (u.n_long + u.n_short ? '<tr><td>Unallocated</td><td class="r">n/a</td><td class="r">' + (u.n_long + u.n_short) + '</td><td class="r">' + usd(u.long) + '</td><td class="r">' + usd(u.short) + '</td><td class="r">n/a</td><td class="r">n/a</td></tr>' : "") +
      prow("Portfolio", P.total).replace("<tr>", '<tr class="total">') + "</tbody></table>");

    var items = F.desks.map(function (d) { var b = bookById(d.book); return { label: d.name, sub: b.name + (d.names ? ", " + d.names + (d.names === 1 ? " name" : " names") : ""), v: d.pnl, color: b.colour }; });
    items.sort(function (a, b) { return b.v - a.v; });
    if (Math.abs(F.unallocated_pnl) >= 1) items.push({ label: "Unallocated", sub: F.unallocated_symbols + " instruments not in the allocations file", v: F.unallocated_pnl, color: "#8b9bb2" });
    items.push({ label: "Cash, interest and fees", sub: "fund level, not a desk", v: F.residual_pnl, color: "#8b9bb2" });
    var mx = Math.max.apply(null, items.map(function (i) { return Math.abs(i.v); }).concat([1]));
    set("#desk-bars", items.map(function (i, k) {
      var w = Math.abs(i.v) / mx * 50;
      return '<div class="hbar"><div class="lbl">' + esc(i.label) + "<small>" + esc(i.sub) + '</small></div><div class="track"><span class="mid"></span><span class="fill" data-w="' + w.toFixed(2) + '" style="background:' + i.color + ";" + (i.v >= 0 ? "left:50%" : "right:50%") + ";transition-delay:" + (k * 60) + 'ms"></span></div><div class="v ' + cls(i.v) + '">' + usd(i.v, true) + "</div></div>";
    }).join(""));
    watch($("#desk-bars"), function () { $$("#desk-bars .fill").forEach(function (f) { f.style.width = f.getAttribute("data-w") + "%"; }); });
    var sum = items.reduce(function (a, i) { return a + i.v; }, 0);
    set("#desk-note", "Since inception. The rows add up to the portfolio's total P&amp;L of " + usd(sum, true) + ". Each instrument is credited to the desk that owns it in the allocations file for the days it was held.");
  }

  // ---- research -----------------------------------------------------------------------------
  function research() {
    sky($(".page-head canvas"), { scale: 0.62, rim: 0.78 });
    var I = F.ideas;
    var count = function (s) { return I.filter(function (i) { return i.status === s; }).length; };
    var closed = I.filter(function (i) { return i.status === "closed" && i.pnl != null; });
    set("#kf", fig(I.length, "Ideas logged", "", "", 0) + fig(count("live"), "Live in the book", "", "", 1) + fig(count("memo") + count("review"), "In memo or review", "", "", 2) + fig(count("closed"), "Closed", "", "", 3) +
      fig(closed.length ? Math.round(closed.filter(function (i) { return i.pnl > 0; }).length / closed.length * 100) + "%" : "n/a", "Closed ideas that made money", "", "", 4));
    timeline();

    var state = { book: "", status: "" };
    function seg(id, opts, key) {
      set(id, opts.map(function (o) { return '<button type="button" data-v="' + esc(o[0]) + '" aria-pressed="' + (o[0] === state[key]) + '">' + esc(o[1]) + "</button>"; }).join(""));
      $$(id + " button").forEach(function (b) { b.addEventListener("click", function () { state[key] = b.getAttribute("data-v"); $$(id + " button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); }); draw(); }); });
    }
    seg("#f-book", [["", "All teams"]].concat(F.books.map(function (b) { return [b.id, b.name.replace(" Division", "")]; })), "book");
    seg("#f-status", [["", "All stages"], ["live", "Live"], ["review", "Review"], ["memo", "Memo"], ["idea", "Idea"], ["closed", "Closed"]], "status");
    var order = { live: 0, review: 1, memo: 2, idea: 3, closed: 4, rejected: 5 };
    function draw() {
      var rows = I.filter(function (i) { return (!state.book || i.book === state.book) && (!state.status || i.status === state.status); })
        .sort(function (a, b) { return (order[a.status] - order[b.status]) || (a.id < b.id ? -1 : 1); });
      set("#tbl-ideas", '<table><thead><tr><th>ID</th><th>Idea</th><th>Desk</th><th>Direction</th><th>Stage</th><th>Opened</th><th class="r">P&amp;L</th></tr></thead><tbody>' +
        (rows.length ? rows.map(function (i) {
          var b = bookById(i.book);
          return "<tr><td>" + esc(i.id) + '</td><td class="wrapc"><b style="color:#fff">' + esc(i.title) + '</b><br><span class="na">' + esc(i.instrument) + ". " + esc(i.thesis) + "</span>" +
            (i.memo_url ? '<br><a href="' + esc(i.memo_url) + '">Read the memo</a>' : "") + "</td><td>" + (b ? '<span class="dot" style="background:' + b.colour + '"></span>' : "") + esc(deskName(i.book, i.desk)) + "</td><td>" + esc(i.direction) +
            '</td><td><span class="status ' + esc(i.status) + '">' + esc(i.status) + "</span></td><td>" + (i.opened ? date(i.opened) : "") + '</td><td class="r">' + (i.pnl == null ? "" : colored(usd(i.pnl, true), i.pnl)) + "</td></tr>";
        }).join("") : '<tr><td colspan="7" class="na">No ideas at this stage yet.</td></tr>') + "</tbody></table>");
    }
    draw();
  }

  // ---- library ------------------------------------------------------------------------------
  function library() {
    sky($(".page-head canvas"), { scale: 0.62, rim: 0.78 });
    var total = 0;
    set("#lib", F.library.map(function (g, gi) {
      return '<div class="lib-group glass rv d' + Math.min(gi, 4) + '"><h3>' + esc(g.name) + "</h3>" + g.items.map(function (it) {
        total++;
        var text = [it.title, it.authors, it.year, it.why, g.name].join(" ").toLowerCase();
        return '<div class="lib-row" data-text="' + esc(text) + '"><div><b>' + (it.url ? '<a href="' + esc(it.url) + '" rel="noopener">' + esc(it.title) + "</a>" : esc(it.title)) + '</b>, <span class="muted">' + esc(it.authors) + '</span><div class="why">' + esc(it.why) + '</div></div><div class="yr">' + esc(it.year) + "</div></div>";
      }).join("") + "</div>";
    }).join(""));
    var q = $("#lib-search"), cnt = $("#lib-count");
    cnt.textContent = total + " sources";
    q.addEventListener("input", function () {
      var words = q.value.toLowerCase().split(/\s+/).filter(Boolean), shown = 0;
      $$(".lib-row").forEach(function (r) { var hit = words.every(function (w) { return r.getAttribute("data-text").indexOf(w) >= 0; }); r.hidden = !hit; if (hit) shown++; });
      $$(".lib-group").forEach(function (g) { g.hidden = !g.querySelector(".lib-row:not([hidden])"); });
      cnt.textContent = words.length ? shown + " of " + total + " sources" : total + " sources";
    });
  }

  if (!F) { document.body.insertAdjacentHTML("afterbegin", '<p style="padding:40px">site-data.js is missing. Run python3 -m pipeline.build.</p>'); return; }
  shell();
  ({ overview: overview, performance: performance, research: research, library: library })[PAGE]();
  watchAll();
})();
