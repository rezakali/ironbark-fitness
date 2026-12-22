/* Ironbark Fitness — concept site by Ember Codes. */
(function () {
  "use strict";
  var d = document, root = d.documentElement;
  root.classList.remove("no-js"); root.classList.add("js");
  function q(s, c) { return (c || d).querySelector(s); }
  function qa(s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); }
  function data(id) { var e = d.getElementById(id); return e ? JSON.parse(e.textContent) : null; }
  function inr(n) { return "₹" + Math.round(n).toLocaleString("en-IN"); }
  var DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  var now = new Date(), wd = (now.getDay() + 6) % 7, mins = now.getHours() * 60 + now.getMinutes();

  var y = q("#year"); if (y) y.textContent = now.getFullYear();
  var toastEl;
  function toast(m) { if (!toastEl) { toastEl = d.createElement("div"); toastEl.className = "toast"; toastEl.setAttribute("role", "status"); d.body.appendChild(toastEl); } toastEl.textContent = m; toastEl.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(function () { toastEl.classList.remove("on"); }, 2400); }

  var mb = q(".menu-btn"), nav = q("#nav");
  if (mb) {
    mb.addEventListener("click", function () { var o = nav.classList.toggle("open"); mb.setAttribute("aria-expanded", o); mb.textContent = o ? "Close" : "Menu"; });
    d.addEventListener("keydown", function (e) { if (e.key === "Escape" && nav.classList.contains("open")) { nav.classList.remove("open"); mb.setAttribute("aria-expanded", "false"); mb.textContent = "Menu"; mb.focus(); } });
  }
  var rv = qa(".rv");
  if ("IntersectionObserver" in window) { var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }); }, { rootMargin: "0px 0px -6% 0px" }); rv.forEach(function (e) { io.observe(e); }); }
  else rv.forEach(function (e) { e.classList.add("in"); });

  /* ---------- occupancy model ---------- */
  function open(day, h) { return day === 6 ? h >= 7 && h < 14 : h >= 5.5 && h < 23; }
  function occ(day, h) {
    if (!open(day, h)) return 0;
    var am = Math.exp(-Math.pow((h - 7) / 1.3, 2)) * 78, pm = Math.exp(-Math.pow((h - 19) / 1.7, 2)) * 92, mid = 22 + Math.exp(-Math.pow((h - 13) / 2, 2)) * 14;
    var v = Math.max(am, pm, mid); if (day === 5) v *= .85; if (day === 6) v = 35 + Math.exp(-Math.pow((h - 9.5) / 1.6, 2)) * 45; if (day === 0) v *= 1.08;
    return Math.min(97, Math.round(v));
  }
  function word(v) { return v === 0 ? "Closed" : v < 35 ? "Quiet" : v < 60 ? "Steady" : v < 80 ? "Busy" : "Packed"; }
  var curH = now.getHours() + now.getMinutes() / 60, curOcc = occ(wd, curH);
  var so = q("[data-occ-strip]");
  if (so) so.innerHTML = '<span class="occ-dot" aria-hidden="true"></span>' + (curOcc ? "Floor right now: " + curOcc + "% full · " + word(curOcc) : "Closed now · Opens " + (wd === 5 ? "Sun 7:00" : wd === 6 ? "Mon 5:30" : "5:30 tomorrow"));
  var om = q("#occ");
  if (om) {
    q("b", om).textContent = curOcc ? curOcc + "%" : "—";
    q(".occ-top span", om).textContent = word(curOcc) + " right now";
    var bars = "";
    for (var h = 5; h < 23; h++) { var v = occ(wd, h + .5), isNow = h === now.getHours(); bars += '<i class="' + (isNow ? "now" : "") + (v ? "" : " closed") + '" style="height:' + Math.max(v, 4) + '%" title="' + h + ':00 · ' + (v ? v + "%" : "closed") + '"></i>'; }
    q(".occ-bars", om).innerHTML = bars;
    q("#occ-desc").textContent = "Today's expected crowd by hour: quietest around 2 pm, busiest around 7 pm.";
  }

  /* ---------- classes (shared) ---------- */
  var CLASSES = data("classes-data") || [];
  function spots(c) { var h = 0, s = c.id; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997; return Math.max(0, c.cap - (h % (c.cap + 3))); }
  function toMin(t) { var p = t.split(":"); return +p[0] * 60 + +p[1]; }
  var KEY = "ib-bookings", mine = [];
  try { mine = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { mine = []; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch (e) { /* private mode */ } }

  var tl = q("#today-list");
  if (tl) {
    var list = CLASSES.filter(function (c) { return c.day === wd; });
    tl.innerHTML = list.length ? list.map(function (c) {
      var past = toMin(c.time) + c.dur < mins, s = spots(c);
      return '<li class="' + (past ? "past" : "") + '"><span class="t">' + c.time + "</span><h3>" + c.name + '</h3><span class="c">' + c.coach + " · " + c.dur + ' min</span><span class="left">' + (past ? "Done" : s ? s + " spots left" : "Full · waitlist") + "</span></li>";
    }).join("") : '<li><span class="t">—</span><h3>No classes today</h3><span class="c">Open gym 7:00–14:00</span><span class="left"></span></li>';
  }

  var wk = q("#week");
  if (wk) {
    var F = { type: "all", coach: "all", tod: "all" };
    var draw = function () {
      var html = "";
      for (var dd = 0; dd < 7; dd++) {
        var items = CLASSES.filter(function (c) {
          var m = toMin(c.time);
          return c.day === dd && (F.type === "all" || c.type === F.type) && (F.coach === "all" || c.coach === F.coach) && (F.tod === "all" || (F.tod === "am" && m < 720) || (F.tod === "mid" && m >= 720 && m < 1020) || (F.tod === "pm" && m >= 1020));
        });
        html += '<section class="day' + (dd === wd ? " today-col" : "") + '"><h2>' + DAYS[dd] + (dd === wd ? " <small>TODAY</small>" : "") + '</h2><div class="list">' + (items.length ? items.map(function (c) {
          var s = spots(c), booked = mine.indexOf(c.id) > -1, left = s - (booked ? 1 : 0), full = s === 0 && !booked;
          var pct = Math.round((c.cap - left) / c.cap * 100);
          return '<div class="cls k-' + c.type + (full ? " full" : "") + '"><div class="tm">' + c.time + " · " + c.dur + "′</div><h3>" + c.name + '</h3><div class="who">' + c.coach + '</div><div class="meter" aria-hidden="true"><i style="width:' + pct + '%"></i></div><div class="sp"><span>' + (full ? "FULL" : left + "/" + c.cap + " left") + '</span><button type="button" data-book="' + c.id + '" aria-pressed="' + booked + '"' + (full ? " disabled" : "") + ' aria-label="' + (booked ? "Cancel " : "Book ") + c.name + ", " + DAYS[dd] + " " + c.time + '">' + (booked ? "Booked ✓" : full ? "Full" : "Book") + "</button></div></div>";
        }).join("") : '<p class="empty-day">Nothing matches</p>') + "</div></section>";
      }
      wk.innerHTML = html;
      q("#mine-n").textContent = mine.length;
    };
    wk.addEventListener("click", function (e) {
      var b = e.target.closest("[data-book]"); if (!b || b.disabled) return;
      var id = b.getAttribute("data-book"), i = mine.indexOf(id), c = CLASSES.filter(function (x) { return x.id === id; })[0];
      if (i > -1) { mine.splice(i, 1); toast("Cancelled: " + c.name); } else { mine.push(id); toast("Booked: " + c.name + " · " + DAYS[c.day] + " " + c.time); }
      save(); draw(); var nb = q('[data-book="' + id + '"]', wk); if (nb) nb.focus();
    });
    q("#f-type").addEventListener("change", function (e) { F.type = e.target.value; draw(); });
    q("#f-coach").addEventListener("change", function (e) { F.coach = e.target.value; draw(); });
    qa("[data-tod]").forEach(function (b) { b.addEventListener("click", function () { F.tod = b.getAttribute("data-tod"); qa("[data-tod]").forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); draw(); }); });
    draw();
  }

  /* ---------- membership builder ---------- */
  var mf = q("#builder form");
  if (mf) {
    var P = data("plans-data");
    var calc = function () {
      var plan = P[mf.elements.plan.value], months = plan.months, pt = +q("#pt").value, lock = mf.elements.locker.checked, nut = mf.elements.nutrition.checked, towel = mf.elements.towel.checked;
      var rows = [[plan.name + " membership", plan.price]];
      if (pt) rows.push([pt + " personal training sessions", pt * 850]);
      if (lock) rows.push(["Personal locker × " + months + " mo", 300 * months]);
      if (towel) rows.push(["Towel service × " + months + " mo", 199 * months]);
      if (nut) rows.push(["Nutrition plan with check-ins", 1499]);
      var join = plan.months >= 6 ? 0 : 999; rows.push(["Joining fee", join]);
      var tot = rows.reduce(function (a, r) { return a + r[1]; }, 0);
      q("#r-lines").innerHTML = rows.map(function (r) { return "<dt>" + r[0] + "</dt><dd>" + (r[1] ? inr(r[1]) : "Waived") + "</dd>"; }).join("");
      q("#r-tot").textContent = inr(tot);
      q("#r-sub").textContent = "Works out at " + inr(tot / months) + " a month · incl. GST";
      var sv = q("#r-save"), saving = P.monthly.price * months - plan.price + (join ? 0 : 999);
      sv.hidden = saving <= 0; sv.textContent = "You save " + inr(saving) + " vs paying monthly";
      q("#r-go").href = "trial.html?plan=" + mf.elements.plan.value;
    };
    qa(".step button", mf).forEach(function (b) { b.addEventListener("click", function () { var o = q("#pt"); o.value = Math.max(0, Math.min(24, +o.value + +b.getAttribute("data-d"))); o.textContent = o.value; calc(); }); });
    mf.addEventListener("change", calc);
    qa("[data-pick]").forEach(function (a) { a.addEventListener("click", function () { var r = q('input[name="plan"][value="' + a.getAttribute("data-pick") + '"]', mf); if (r) { r.checked = true; calc(); } }); });
    calc();
  }

  /* ---------- tools ---------- */
  var orm = q("#orm");
  if (orm) {
    var oc = function () {
      var w = +orm.elements.w.value, r = Math.round(+orm.elements.r.value), u = orm.elements.u.value;
      var ok = w > 0 && r >= 1 && r <= 12;
      q("#orm-err").textContent = ok ? "" : "Use a weight above 0 and 1 to 12 reps (beyond 12 the formulas get unreliable).";
      if (!ok) return;
      var ep = r === 1 ? w : w * (1 + r / 30), br = r === 1 ? w : w * 36 / (37 - r), one = (ep + br) / 2;
      q("#orm-out").textContent = (Math.round(one * 2) / 2) + " " + u;
      q("#orm-sub").textContent = "Epley " + ep.toFixed(1) + " · Brzycki " + br.toFixed(1);
      var reps = { 100: 1, 95: 2, 90: 4, 85: 6, 80: 8, 75: 10, 70: 12, 65: 15, 60: 18, 50: 25 };
      q("#orm-pct").innerHTML = [100, 95, 90, 85, 80, 75, 70, 65, 60, 50].map(function (p) { var v = Math.round(one * p / 100 / 2.5) * 2.5; return '<div class="' + (p === 80 ? "hl" : "") + '"><small>' + p + "% · ~" + reps[p] + " reps</small><b>" + v + "</b></div>"; }).join("");
    };
    orm.addEventListener("input", oc); orm.addEventListener("change", oc); orm.addEventListener("submit", function (e) { e.preventDefault(); }); oc();
  }
  var pl = q("#plates");
  if (pl) {
    var PL = [[25, "#E0261B", 92], [20, "#2323FF", 88], [15, "#E8C21A", 80], [10, "#1E8E3E", 70], [5, "#F2F2F2", 56], [2.5, "#111", 46], [1.25, "#9A968C", 38]];
    var pc = function () {
      var target = +pl.elements.t.value, bar = +pl.elements.bar.value, coll = pl.elements.coll.checked ? 2.5 : 0;
      var per = (target - bar - coll * 2) / 2, list = [], left = per;
      if (!(target > 0) || per < 0) { q("#pl-err").textContent = "That's lighter than the bar" + (coll ? " plus collars" : "") + " (" + (bar + coll * 2) + " kg)."; q("#pl-svg").innerHTML = ""; q("#pl-list").innerHTML = ""; q("#pl-out").textContent = "—"; return; }
      PL.forEach(function (p) { while (left >= p[0] - 1e-9) { list.push(p); left -= p[0]; } left = Math.round(left * 100) / 100; });
      var actual = bar + coll * 2 + 2 * list.reduce(function (a, p) { return a + p[0]; }, 0);
      q("#pl-err").textContent = left > 0 ? "Can't make exactly " + target + " kg with these plates; closest below is " + actual + " kg." : "";
      q("#pl-out").textContent = actual + " kg";
      var W = 760, H = 220, cx = W / 2, x = 0, svg = '<rect x="20" y="102" width="' + (W - 40) + '" height="16" fill="#8A867C"/><rect x="' + (cx - 160) + '" y="96" width="320" height="28" fill="#5C5952"/>';
      var side = function (dir) {
        var pos = cx + dir * 175, s = "";
        list.forEach(function (p) { var w = p[0] >= 10 ? 22 : p[0] >= 2.5 ? 16 : 12; var xx = dir > 0 ? pos : pos - w; s += '<rect x="' + xx + '" y="' + (110 - p[2]) + '" width="' + w + '" height="' + (p[2] * 2) + '" fill="' + p[1] + '" stroke="#0B0B0B" stroke-width="3"/>'; pos += dir * (w + 2); });
        if (coll) { var xc = dir > 0 ? pos : pos - 12; s += '<rect x="' + xc + '" y="92" width="12" height="36" fill="#0B0B0B"/>'; }
        return s;
      };
      x = svg + side(1) + side(-1);
      q("#pl-svg").innerHTML = x;
      var counts = {}; list.forEach(function (p) { counts[p[0]] = (counts[p[0]] || 0) + 1; });
      q("#pl-list").innerHTML = list.length ? Object.keys(counts).sort(function (a, b) { return b - a; }).map(function (k) { return "<span>" + counts[k] + " × " + k + " kg</span>"; }).join("") + "<span>per side</span>" : "<span>Just the bar" + (coll ? " and collars" : "") + "</span>";
    };
    pl.addEventListener("input", pc); pl.addEventListener("change", pc); pl.addEventListener("submit", function (e) { e.preventDefault(); }); pc();
  }
  var td = q("#tdee");
  if (td) {
    var tc = function () {
      var w = +td.elements.w.value, h = +td.elements.h.value, a = +td.elements.a.value, sx = td.elements.sx.value, act = +td.elements.act.value;
      var ok = w >= 30 && w <= 250 && h >= 120 && h <= 230 && a >= 15 && a <= 90;
      q("#td-err").textContent = ok ? "" : "Enter weight 30–250 kg, height 120–230 cm and age 15–90.";
      if (!ok) return;
      var bmr = 10 * w + 6.25 * h - 5 * a + (sx === "m" ? 5 : -161), m = bmr * act;
      q("#td-out").textContent = Math.round(m / 10) * 10;
      q("#td-pct").innerHTML = [["Lose fat (−15%)", m * .85], ["Maintain", m], ["Build muscle (+10%)", m * 1.1], ["BMR (at rest)", bmr], ["Protein, low", w * 1.6], ["Protein, high", w * 2.2]].map(function (r, i) { return '<div class="' + (i === 1 ? "hl" : "") + '"><small>' + r[0] + "</small><b>" + Math.round(r[1] / (i > 3 ? 1 : 10)) * (i > 3 ? 1 : 10) + (i > 3 ? " g" : "") + "</b></div>"; }).join("");
    };
    td.addEventListener("input", tc); td.addEventListener("change", tc); td.addEventListener("submit", function (e) { e.preventDefault(); }); tc();
  }

  /* ---------- coaches filter ---------- */
  var cf = qa("[data-spec]");
  cf.forEach(function (b) { b.addEventListener("click", function () { var s = b.getAttribute("data-spec"); cf.forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); qa(".coach").forEach(function (c) { c.hidden = s !== "all" && c.getAttribute("data-specs").split(" ").indexOf(s) < 0; }); }); });

  /* ---------- trial pass ---------- */
  var tf = q("#trial");
  if (tf) {
    var days = q("#t-day"), out = [], dt = new Date(now); dt.setHours(0, 0, 0, 0);
    for (var i = 0; i < 10; i++) { dt.setDate(dt.getDate() + (i ? 1 : 0)); out.push('<option value="' + dt.toDateString() + '">' + (i === 0 ? "Today, " : i === 1 ? "Tomorrow, " : "") + dt.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }) + "</option>"); }
    days.innerHTML = out.join("");
    var plan = new URLSearchParams(location.search).get("plan"); if (plan && tf.elements.goal) { var gn = q("#plan-note"); gn.hidden = false; q("b", gn).textContent = plan; }
    tf.addEventListener("submit", function (e) {
      e.preventDefault(); var ok = true;
      [["name", function (v) { return v.trim().length > 1; }, "Tell us your name."], ["phone", function (v) { return v.replace(/\D/g, "").length === 10; }, "Enter a 10-digit mobile number."]].forEach(function (r) {
        var f = tf.elements[r[0]], bad = !r[1](f.value); f.setAttribute("aria-invalid", bad); q("#" + r[0] + "-err").textContent = bad ? r[2] : ""; if (bad) ok = false;
      });
      if (!tf.elements.agree.checked) { q("#agree-err").textContent = "Please confirm the health note."; ok = false; } else q("#agree-err").textContent = "";
      if (!ok) { var f1 = q('[aria-invalid="true"]', tf) || tf.elements.agree; f1.focus(); return; }
      var seed = 0, s = tf.elements.name.value + tf.elements.phone.value + days.value; for (var k = 0; k < s.length; k++) seed = (seed * 33 + s.charCodeAt(k)) % 1000003;
      var code = "IB-" + (seed % 9000 + 1000) + "-" + "ABCDEFGHJKLMNPQRSTUVWXYZ"[seed % 24];
      var g = ""; for (var c = 0; c < 169; c++) { var r = Math.floor(c / 13), cc = c % 13, corner = (r < 4 && cc < 4) || (r < 4 && cc > 8) || (r > 8 && cc < 4); var on = corner ? !((r % 12 === 1 || r % 12 === 2 || r === 10 || r === 11) && (cc % 12 === 1 || cc % 12 === 2 || cc === 10 || cc === 11)) && !(r === 3 || r === 9 || cc === 3 || cc === 9) : ((seed >> (c % 19)) ^ c * 7) % 3 === 0; g += "<i" + (on ? "" : ' class="o"') + "></i>"; }
      q("#p-name").textContent = tf.elements.name.value.trim(); q("#p-code").textContent = code; q("#p-when").textContent = days.options[days.selectedIndex].text + " · " + tf.elements.time.value; q("#p-grid").innerHTML = g;
      tf.hidden = true; var p = q("#pass"); p.hidden = false; p.focus();
    });
  }
})();
