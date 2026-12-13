// ESCP Finance Society Fund: the site's only script. It reads window.FUND (site/data/site-data.js,
// written by pipeline/build.py) and draws each page. It fetches nothing and sends nothing.
(function () {
  "use strict";
  var F = window.FUND;
  var body = document.body;
  var PAGE = body.getAttribute("data-page");
  var ROOT = body.getAttribute("data-root") || "./";
  var MINUS = "−";
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // ---- formatting ---------------------------------------------------------------------------
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function sign(v) { return v > 0 ? "+" : v < 0 ? MINUS : ""; }
  function usd(v, signed) {
    if (v == null) return "n/a";
    var a = Math.abs(v), s;
    s = "$" + a.toLocaleString("en-US", { maximumFractionDigits: 0 });
    return (signed ? sign(Math.round(v)) : (v < 0 ? MINUS : "")) + s;
  }
  function usdShort(v) {
    var a = Math.abs(v), s;
    if (a >= 1e6) s = "$" + (a / 1e6).toFixed(2).replace(/\.?0+$/, "") + "m";
    else if (a >= 1e3) s = "$" + (a / 1e3).toFixed(1).replace(/\.0$/, "") + "k";
    else s = "$" + a.toFixed(0);
    return (v < 0 ? MINUS : "") + s;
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
  function set(sel, html) { var n = $(sel); if (n) n.innerHTML = html; }

  // ---- shell --------------------------------------------------------------------------------
  function shell() {
    var nav = [["index.html", "Overview", "overview"], ["performance/index.html", "Performance", "performance"], ["research/index.html", "Research", "research"], ["library/index.html", "Library", "library"]];
    var head = (F.synthetic ? '<div class="sample">Sample data. These figures are made up to preview the site and are not the fund\'s results.</div>' : "") +
      '<header class="site-header"><div class="wrap"><a class="brand" href="' + ROOT + 'index.html"><img src="' + ROOT + 'assets/logo-white.png" alt="' + esc(F.fund.society) + '" width="164" height="40">' +
      '<span class="sub">' + esc(F.fund.short_name) + '</span></a><nav class="nav">' +
      nav.map(function (n) { return '<a href="' + ROOT + n[0] + '"' + (PAGE === n[2] ? ' aria-current="page"' : "") + ">" + n[1] + "</a>"; }).join("") +
      '<a class="nav-cta" href="' + ROOT + 'index.html#contact">Contact</a></nav></div></header>';
    document.getElementById("header").innerHTML = head;
    var c = F.fund.contact;
    document.getElementById("footer").innerHTML =
      '<footer class="site-footer"><div class="wrap"><div class="cols3">' +
      "<div><img class=\"flogo\" src=\"" + ROOT + "assets/logo-white.png\" alt=\"" + esc(F.fund.society) + "\" width=\"196\" height=\"48\"><p>" + esc(F.fund.tagline) + "</p></div>" +
      "<div><h4>Site</h4><ul>" + nav.map(function (n) { return '<li><a href="' + ROOT + n[0] + '">' + n[1] + "</a></li>"; }).join("") + "</ul></div>" +
      "<div><h4>Contact</h4><p>" + esc(c.name) + ", " + esc(c.title) + '<br><a href="mailto:' + esc(c.email) + '">' + esc(c.email) + "</a></p></div>" +
      '</div><div class="legal">' + esc(F.fund.disclaimer) + "<br>Data to " + date(F.latest.date) + ". Page built " + date(F.generated_at.slice(0, 10)) + ". © " + F.generated_at.slice(0, 4) + " " + esc(F.fund.society) + ".</div></div></footer>";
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

  function frame(dates, lo, hi, fmt) {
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
      if (d.slice(0, 7) !== seen && x(i) - lastX >= 70) {
        seen = d.slice(0, 7); lastX = x(i);
        g += '<text class="axis" x="' + x(i) + '" y="' + (H - 10) + '" text-anchor="start">' + date(d, false) + "</text>";
      }
    });
    return { x: x, y: y, grid: g };
  }

  function chartBox(target, svg, data) {
    var box = document.createElement("div");
    box.className = "chart";
    box.innerHTML = svg + '<div class="tip"></div>';
    target.appendChild(box);
    var s = box.querySelector("svg"), tip = box.querySelector(".tip"), hair = box.querySelector(".hair");
    function show(evt) {
      var pt = s.createSVGPoint(); pt.x = evt.clientX; pt.y = evt.clientY;
      var loc = pt.matrixTransform(s.getScreenCTM().inverse());
      var best = 0, bd = Infinity;
      data.px.forEach(function (px, i) { var d = Math.abs(px - loc.x); if (d < bd) { bd = d; best = i; } });
      hair.setAttribute("x1", data.px[best]); hair.setAttribute("x2", data.px[best]); hair.style.visibility = "visible";
      var html = "<b>" + date(data.dates[best]) + "</b>";
      data.series.forEach(function (se) {
        if (se.hidden && se.hidden()) return;
        var v = se.v[best];
        html += '<div><span class="sw" style="background:' + se.color + '"></span>' + esc(se.name) + " " + (v == null ? "no data" : data.fmt(v)) + "</div>";
      });
      tip.innerHTML = html; tip.style.visibility = "visible";
      var r = box.getBoundingClientRect(), left = evt.clientX - r.left + 14;
      if (left + tip.offsetWidth > r.width) left = evt.clientX - r.left - tip.offsetWidth - 14;
      tip.style.left = Math.max(0, left) + "px";
      tip.style.top = Math.max(0, evt.clientY - r.top - tip.offsetHeight - 10) + "px";
    }
    s.addEventListener("pointermove", show);
    s.addEventListener("pointerleave", function () { hair.style.visibility = "hidden"; tip.style.visibility = "hidden"; });
    return box;
  }

  function lineChart(target, dates, series, fmt, axisFmt) {
    var vals = [0];
    series.forEach(function (s) { s.v.forEach(function (v) { if (v != null) vals.push(v); }); });
    var f = frame(dates, Math.min.apply(null, vals), Math.max.apply(null, vals), axisFmt);
    var paths = series.map(function (s, k) {
      var d = "", pen = false;
      s.v.forEach(function (v, i) {
        if (v == null) { pen = false; return; }
        d += (pen ? "L" : "M") + f.x(i).toFixed(1) + " " + f.y(v).toFixed(1); pen = true;
      });
      return '<path class="series s' + k + (s.cls ? " " + s.cls : "") + '" d="' + d + '" stroke="' + s.color + '"' + (s.width ? ' style="stroke-width:' + s.width + '"' : "") + "/>";
    }).join("");
    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="line chart">' + f.grid + paths +
      '<line class="hair" x1="0" x2="0" y1="' + PT + '" y2="' + (H - PB) + '"/></svg>';
    var box = chartBox(target, svg, { px: dates.map(function (_, i) { return f.x(i); }), dates: dates, series: series, fmt: fmt });
    var lg = document.createElement("div"); lg.className = "legend";
    lg.innerHTML = series.map(function (s, k) { return '<span class="lg s' + k + (s.cls ? " " + s.cls : "") + '"><span class="sw" style="background:' + s.color + '"></span>' + esc(s.name) + "</span>"; }).join("");
    target.appendChild(lg);
    return box;
  }

  function barChart(target, dates, values, name) {
    var vals = [0].concat(values.filter(function (v) { return v != null; }));
    var f = frame(dates, Math.min.apply(null, vals), Math.max.apply(null, vals), usdShort);
    var n = dates.length, bw = Math.max(2, (W - PL - PR) / Math.max(n, 1) * 0.62);
    var bars = values.map(function (v, i) {
      if (v == null) return "";
      var y0 = f.y(0), y1 = f.y(v);
      return '<rect x="' + (f.x(i) - bw / 2).toFixed(1) + '" y="' + Math.min(y0, y1).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1, Math.abs(y1 - y0)).toFixed(1) + '" fill="' + (v >= 0 ? "#0b7a4b" : "#b3261e") + '" opacity="0.85"/>';
    }).join("");
    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="bar chart">' + f.grid + bars +
      '<line class="hair" x1="0" x2="0" y1="' + PT + '" y2="' + (H - PB) + '"/></svg>';
    chartBox(target, svg, { px: dates.map(function (_, i) { return f.x(i); }), dates: dates, series: [{ name: name, color: "#6b7380", v: values }], fmt: function (v) { return usd(v, true); } });
  }

  // A faint line of the fund's growth behind the page head
  function headBackground(el) {
    var g = F.series.portfolio.growth, n = g.length; if (n < 2) return;
    var lo = Math.min.apply(null, g.concat([0])), hi = Math.max.apply(null, g.concat([0]));
    var w = 1600, h = 600, pad = 0.18;
    var x = function (i) { return i * w / (n - 1); };
    var y = function (v) { return h * (1 - pad) - (v - lo) / ((hi - lo) || 1) * h * (1 - 2 * pad); };
    var d = "M" + x(0) + " " + y(g[0]);
    for (var i = 1; i < n; i++) d += "L" + x(i).toFixed(1) + " " + y(g[i]).toFixed(1);
    var area = d + "L" + x(n - 1) + " " + h + "L" + x(0) + " " + h + "Z";
    var grid = "";
    for (var k = 1; k < 8; k++) grid += '<line x1="0" x2="' + w + '" y1="' + (k * h / 8) + '" y2="' + (k * h / 8) + '" stroke="rgba(255,255,255,0.05)"/>';
    var svg = '<svg class="bg" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs><linearGradient id="hg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.12"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="hf" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.45" stop-color="#fff" stop-opacity="0.35"/><stop offset="1" stop-color="#fff" stop-opacity="1"/></linearGradient>' +
      '<mask id="hm"><rect width="' + w + '" height="' + h + '" fill="url(#hf)"/></mask></defs>' +
      grid + '<g mask="url(#hm)"><path d="' + area + '" fill="url(#hg)"/><path d="' + d + '" fill="none" stroke="#ffffff" stroke-opacity="0.5" stroke-width="2"/></g></svg>';
    el.insertAdjacentHTML("afterbegin", svg);
  }

  // ---- overview -----------------------------------------------------------------------------
  function overview() {
    var st = F.stats.portfolio, live = F.ideas.filter(function (i) { return i.status === "live"; }).length;
    headBackground($(".hero"));
    set("#hero-eyebrow", esc(F.fund.society));
    set("#hero-title", esc(F.fund.short_name));
    set("#hero-lede", esc(F.fund.tagline) + " Every position trades in an " + esc(F.fund.broker) + " paper account and the results below update each trading day.");
    set("#hero-figs",
      "<div><b>" + usdShort(F.latest.aum) + "</b><span>Net asset value</span></div>" +
      '<div><b class="' + cls(st.twr) + '">' + pct(st.twr) + "</b><span>Return since " + date(F.latest.first, true) + "</span></div>" +
      "<div><b>" + st.sessions + "</b><span>Trading sessions</span></div>" +
      "<div><b>" + live + "</b><span>Live trade ideas</span></div>");

    set("#books", F.books.map(function (b, i) {
      var s = F.stats.books[b.id] || {};
      return '<div class="row"><div class="num">0' + (i + 1) + "</div><div><h3>" + '<span class="dot" style="background:' + b.colour + '"></span>' + esc(b.name) + "</h3><p>" + esc(b.summary) + '</p><div class="desks">' +
        b.desks.map(function (d) { return '<span class="chip">' + esc(d.name) + "</span>"; }).join("") + "</div></div>" +
        '<div class="stat"><b class="' + cls(s.twr) + '">' + pct(s.twr) + "</b><span>since first trade</span><b>" + usdShort(b.capital) + '</b><span>allocated capital</span><a href="' + ROOT + 'performance/index.html">Performance</a></div></div>';
    }).join(""));

    set("#process", F.fund.process.map(function (p, i) {
      return '<div class="row slim"><div class="num">0' + (i + 1) + "</div><div><h3>" + esc(p[0]) + "</h3><p>" + esc(p[1]) + "</p></div></div>";
    }).join(""));

    set("#team", F.team.map(function (g) {
      return '<div class="team-group"><h3>' + esc(g.name) + '</h3><div class="people">' + g.members.map(function (m) {
        var ini = m.name.split(/\s+/).map(function (w) { return w[0]; }).join("").slice(0, 2);
        return '<div class="person' + (m.placeholder ? " placeholder" : "") + '"><div class="ph">' + (m.photo ? '<img src="' + ROOT + esc(m.photo.replace(/^\//, "")) + '" alt="">' : esc(ini)) + "</div><b>" + esc(m.name) + "</b><span>" + esc(m.title) + "</span>" +
          (m.linkedin ? '<a href="' + esc(m.linkedin) + '" rel="noopener">LinkedIn</a>' : "") + "</div>";
      }).join("") + "</div></div>";
    }).join(""));

    var c = F.fund.contact;
    set("#contact-body", '<p class="lede">For questions about the fund, the desks or joining the society, contact ' + esc(c.name) + ", " + esc(c.title) + '.</p><div class="buttons"><a class="btn primary" href="mailto:' + esc(c.email) + '">' + esc(c.email) + "</a></div>");
  }

  // ---- performance --------------------------------------------------------------------------
  function performance() {
    headBackground($(".page-head"));
    var st = F.stats.portfolio, S = F.series, dates = S.dates;
    set("#head-meta", "Interactive Brokers paper account. Data to the close of " + date(F.latest.date) + ", from inception on " + date(F.latest.first) + ".");
    set("#kf",
      fig(usd(F.latest.aum), "Net asset value") +
      fig(pct(st.twr), "Return, time-weighted", cls(st.twr)) +
      fig(usd(st.pnl, true), "Total P&L", cls(st.pnl)) +
      fig(st.sharpe == null ? "n/a" : st.sharpe.toFixed(2), "Sharpe ratio", "", st.sharpe == null ? "needs " + st.needs + " sessions" : st.sessions + " sessions") +
      fig(pct(st.max_dd), "Maximum drawdown", cls(st.max_dd), st.max_dd_date ? date(st.max_dd_date) : "") +
      fig(usd(F.latest.pnl_day, true), "Latest session", cls(F.latest.pnl_day), date(F.latest.date)));

    var pf = { name: "Portfolio", color: "#07294a", width: 2.4 };
    var view = "portfolio";
    function seriesFor(key) {
      var out = [Object.assign({}, pf, { v: S.portfolio[key] })];
      if (view === "books") F.books.forEach(function (b) { out.push({ name: b.name, color: b.colour, v: S.books[b.id][key] }); });
      return out;
    }
    function drawCharts() {
      ["#chart-growth", "#chart-dd"].forEach(function (id) { $(id).innerHTML = ""; });
      lineChart($("#chart-growth"), dates, seriesFor("growth"), function (v) { return pct(v); }, pctAxis);
      lineChart($("#chart-dd"), dates, seriesFor("dd"), function (v) { return pct(v); }, pctAxis);
      document.querySelectorAll(".view-switch button").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-view") === view ? "true" : "false"); });
    }
    document.querySelectorAll(".view-switch button").forEach(function (b) { b.addEventListener("click", function () { view = b.getAttribute("data-view"); drawCharts(); }); });
    drawCharts();
    barChart($("#chart-pnl"), dates, S.portfolio.pnl, "Portfolio P&L");

    // key figures table
    var cols = [["Portfolio", st]].concat(F.books.map(function (b) { return [b.name, F.stats.books[b.id]]; }));
    var rowsDef = [
      ["Sessions", function (s) { return s.sessions; }],
      ["Return, time-weighted", function (s) { return colored(pct(s.twr), s.twr); }],
      ["P&L", function (s) { return colored(usd(s.pnl, true), s.pnl); }],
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
    set("#tbl-stats", "<table><thead><tr><th>Measure</th>" + cols.map(function (c) { return '<th class="r">' + esc(c[0]) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rowsDef.map(function (r) { return "<tr><td>" + r[0] + "</td>" + cols.map(function (c) { return '<td class="r">' + (c[1] && c[1].sessions ? r[1](c[1]) : '<span class="na">not measured</span>') + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>");
    var cs = (F.correlation || []).filter(function (c) { return c.value != null; });
    if (cs.length) set("#corr", "Correlation of daily returns between the teams, over " + cs[0].sessions + " sessions. " +
      cs.map(function (c) { return esc(bookById(c.a).name) + " and " + esc(bookById(c.b).name) + " " + c.value.toFixed(2); }).join(", ") +
      ". On a short record these move a lot, so read them as a rough guide.");
    else if (F.correlation && F.correlation.length) set("#corr", "Correlations between the teams need " + st.needs + " shared sessions.");

    // positioning
    var P = F.positioning;
    set("#pos-meta", P.date ? "After the close of " + date(P.date) + ". Holdings are shown as counts and exposure only. Gross and net are multiples of each book's equity." : "No positions report yet.");
    var prow = function (name, r, dot) {
      return "<tr><td>" + (dot ? '<span class="dot" style="background:' + dot + '"></span>' : "") + esc(name) + '</td><td class="r">' + usd(r.equity) + '</td><td class="r">' + (r.n_long + r.n_short) + ' <span class="na">' + r.n_long + "L / " + r.n_short + 'S</span></td><td class="r">' + usd(r.long) + '</td><td class="r">' + usd(r.short) + '</td><td class="r">' + x2(r.gross) + '</td><td class="r">' + xs(r.net) + "</td></tr>";
    };
    var u = P.unallocated;
    set("#tbl-pos", "<table><thead><tr><th>Book</th><th class=\"r\">Equity</th><th class=\"r\">Positions</th><th class=\"r\">Long</th><th class=\"r\">Short</th><th class=\"r\">Gross</th><th class=\"r\">Net</th></tr></thead><tbody>" +
      P.rows.map(function (r) { var b = bookById(r.book); return prow(b.name, r, b.colour); }).join("") +
      (u.n_long + u.n_short ? "<tr><td>Unallocated</td><td class=\"r\">n/a</td><td class=\"r\">" + (u.n_long + u.n_short) + '</td><td class="r">' + usd(u.long) + '</td><td class="r">' + usd(u.short) + '</td><td class="r">n/a</td><td class="r">n/a</td></tr>' : "") +
      prow("Portfolio", P.total).replace("<tr>", '<tr class="total">') + "</tbody></table>");

    // attribution by desk
    var items = F.desks.map(function (d) { return { label: d.name, sub: bookById(d.book).name + (d.names ? ", " + d.names + (d.names === 1 ? " name" : " names") : ""), v: d.pnl, color: bookById(d.book).colour }; });
    items.sort(function (a, b) { return b.v - a.v; });
    if (Math.abs(F.unallocated_pnl) >= 1) items.push({ label: "Unallocated", sub: F.unallocated_symbols + " instruments not in the allocations file", v: F.unallocated_pnl, color: "#9aa1a9" });
    items.push({ label: "Cash, interest and fees", sub: "fund level, not a desk", v: F.residual_pnl, color: "#9aa1a9" });
    var mx = Math.max.apply(null, items.map(function (i) { return Math.abs(i.v); }).concat([1]));
    set("#desk-bars", items.map(function (i) {
      var w = Math.abs(i.v) / mx * 50;
      return '<div class="hbar"><div class="lbl">' + esc(i.label) + "<small>" + esc(i.sub) + '</small></div><div class="track"><span class="mid"></span><span class="bar" style="background:' + i.color + ";" + (i.v >= 0 ? "left:50%" : "right:50%") + ";width:" + w.toFixed(2) + '%"></span></div><div class="v ' + cls(i.v) + '">' + usd(i.v, true) + "</div></div>";
    }).join(""));
    var sum = items.reduce(function (a, i) { return a + i.v; }, 0);
    set("#desk-note", "Since inception. The rows add up to the portfolio's total P&L of " + usd(sum, true) + ". Each instrument is credited to the desk that owns it in the allocations file for the days it was held.");
  }
  function fig(n, l, c, s) { return '<div class="fig"><div class="n ' + (c || "") + '">' + n + '</div><div class="l">' + l + "</div>" + (s ? '<div class="s">' + s + "</div>" : "") + "</div>"; }
  function colored(text, v) { return '<span class="' + cls(v) + '">' + text + "</span>"; }

  // ---- research -----------------------------------------------------------------------------
  function research() {
    headBackground($(".page-head"));
    var I = F.ideas;
    var count = function (s) { return I.filter(function (i) { return i.status === s; }).length; };
    var closed = I.filter(function (i) { return i.status === "closed" && i.pnl != null; });
    set("#kf", fig(I.length, "Ideas logged") + fig(count("live"), "Live in the book") + fig(count("memo") + count("review"), "In memo or review") + fig(count("closed"), "Closed") +
      fig(closed.length ? Math.round(closed.filter(function (i) { return i.pnl > 0; }).length / closed.length * 100) + "%" : "n/a", "Closed ideas that made money"));
    set("#process", F.fund.process.map(function (p, i) { return '<div class="row slim"><div class="num">0' + (i + 1) + "</div><div><h3>" + esc(p[0]) + "</h3><p>" + esc(p[1]) + "</p></div></div>"; }).join(""));

    var fb = $("#f-book"), fs = $("#f-status");
    fb.innerHTML = '<option value="">All books</option>' + F.books.map(function (b) { return '<option value="' + b.id + '">' + esc(b.name) + "</option>"; }).join("");
    var statuses = ["live", "review", "memo", "idea", "closed", "rejected"];
    fs.innerHTML = '<option value="">All stages</option>' + statuses.map(function (s) { return '<option value="' + s + '">' + s[0].toUpperCase() + s.slice(1) + "</option>"; }).join("");
    var order = { live: 0, review: 1, memo: 2, idea: 3, closed: 4, rejected: 5 };
    function draw() {
      var rows = I.filter(function (i) { return (!fb.value || i.book === fb.value) && (!fs.value || i.status === fs.value); })
        .sort(function (a, b) { return (order[a.status] - order[b.status]) || (a.id < b.id ? -1 : 1); });
      set("#tbl-ideas", "<table><thead><tr><th>ID</th><th>Idea</th><th>Desk</th><th>Direction</th><th>Stage</th><th>Opened</th><th class=\"r\">P&amp;L</th></tr></thead><tbody>" +
        rows.map(function (i) {
          var b = bookById(i.book);
          return "<tr><td>" + esc(i.id) + '</td><td class="wrapc"><b style="color:var(--navy)">' + esc(i.title) + "</b><br><span class=\"na\">" + esc(i.instrument) + ". " + esc(i.thesis) + "</span>" +
            (i.memo_url ? '<br><a href="' + esc(i.memo_url) + '">Read the memo</a>' : "") + "</td><td>" + (b ? '<span class="dot" style="background:' + b.colour + '"></span>' : "") + esc(deskName(i.book, i.desk)) + "</td><td>" + esc(i.direction) +
            '</td><td><span class="status ' + esc(i.status) + '">' + esc(i.status) + "</span></td><td>" + (i.opened ? date(i.opened) : "") + '</td><td class="r">' + (i.pnl == null ? "" : colored(usd(i.pnl, true), i.pnl)) + "</td></tr>";
        }).join("") + "</tbody></table>");
    }
    fb.addEventListener("change", draw); fs.addEventListener("change", draw); draw();
  }

  // ---- library ------------------------------------------------------------------------------
  function library() {
    headBackground($(".page-head"));
    var total = 0;
    set("#lib", F.library.map(function (g) {
      return '<div class="lib-group"><h3>' + esc(g.name) + "</h3>" + g.items.map(function (it) {
        total++;
        var text = [it.title, it.authors, it.year, it.why, g.name].join(" ").toLowerCase();
        return '<div class="lib-row" data-text="' + esc(text) + '"><div><b>' + (it.url ? '<a href="' + esc(it.url) + '" rel="noopener">' + esc(it.title) + "</a>" : esc(it.title)) + "</b>, " + esc(it.authors) + '<div class="why">' + esc(it.why) + '</div></div><div class="yr">' + esc(it.year) + "</div></div>";
      }).join("") + "</div>";
    }).join(""));
    var q = $("#lib-search"), cnt = $("#lib-count");
    cnt.textContent = total + " sources";
    q.addEventListener("input", function () {
      var words = q.value.toLowerCase().split(/\s+/).filter(Boolean), shown = 0;
      document.querySelectorAll(".lib-row").forEach(function (r) { var hit = words.every(function (w) { return r.getAttribute("data-text").indexOf(w) >= 0; }); r.hidden = !hit; if (hit) shown++; });
      document.querySelectorAll(".lib-group").forEach(function (g) { g.hidden = !g.querySelector(".lib-row:not([hidden])"); });
      cnt.textContent = words.length ? shown + " of " + total + " sources" : total + " sources";
    });
  }

  if (!F) { document.body.insertAdjacentHTML("afterbegin", "<p style=\"padding:40px\">site-data.js is missing. Run python3 -m pipeline.build.</p>"); return; }
  shell();
  ({ overview: overview, performance: performance, research: research, library: library })[PAGE]();
  document.title = document.title.replace("{fund}", F.fund.short_name);
})();
