/* Reel engine: everything on screen is a pure function of the time t (seconds), so render(t) can be called
   frame by frame by render.mjs. Scenes come from reels/<id>.json, their lengths from timeline.json (tts.py).
   Visuals are registered in window.VISUALS by the scene files (scenes-*.js). */
(function () {
  "use strict";
  const W = 540, H = 960;

  // ---------- math helpers ----------
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const prog = (t, a, b) => (b <= a ? (t >= b ? 1 : 0) : clamp((t - a) / (b - a)));
  const E = {
    lin: (k) => k,
    out: (k) => 1 - Math.pow(1 - k, 3),
    inOut: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
    back: (k) => { const c = 1.70158, c3 = c + 1; return 1 + c3 * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); },
    expo: (k) => (k >= 1 ? 1 : 1 - Math.pow(2, -10 * k)),
  };
  /** ease from a to b between times t0 and t1 */
  const tw = (t, t0, t1, a, b, ease = E.inOut) => lerp(a, b, ease(prog(t, t0, t1)));
  /** keyframes: [[time, {k: v}], ...]; holds before the first and after the last, eases between */
  function kf(keys, t, ease = E.inOut) {
    if (!keys.length) return {};
    if (t <= keys[0][0]) return { ...keys[0][1] };
    for (let i = 1; i < keys.length; i++) {
      const [t1, v1] = keys[i];
      if (t <= t1) {
        const [t0, v0] = keys[i - 1];
        const k = ease(prog(t, t0, t1));
        const o = {};
        for (const key in v1) o[key] = typeof v1[key] === "number" ? lerp(v0[key] ?? v1[key], v1[key], k) : v1[key];
        return o;
      }
    }
    return { ...keys[keys.length - 1][1] };
  }
  /** typed text between t0 and t1 */
  const typed = (s, t, t0, t1) => s.slice(0, Math.round(s.length * prog(t, t0, t1)));
  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  /** position of an element's centre relative to an ancestor, ignoring transforms (offset chain) */
  function centerIn(node, root) {
    let x = node.offsetWidth / 2, y = node.offsetHeight / 2, n = node;
    while (n && n !== root) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { x, y, w: node.offsetWidth, h: node.offsetHeight };
  }
  const css = (e, o) => { for (const k in o) e.style[k] = o[k]; };
  const show = (e, o, extra = "") => { e.style.opacity = o.toFixed(3); e.style.visibility = o <= 0.001 ? "hidden" : "visible"; if (extra) e.style.transform = extra; };

  window.RK = { W, H, clamp, lerp, prog, E, tw, kf, typed, rng, el, centerIn, css, show };

  // ---------- state ----------
  let reel, tl, groups = [], stage, bg, bgx, fx, fxx, cap, hud, section, cursor, ripple;
  const capCache = new Map();
  const R = rng(7);
  const dots = Array.from({ length: 46 }, () => ({ x: R() * W, y: R() * H, r: 0.6 + R() * 1.6, s: 6 + R() * 18, p: R() * 6.28 }));

  function parseCap(s) {
    // "[a b] c" -> [{t:"a b", hl:true}, {t:"c"}]
    const out = [];
    const re = /\[([^\]]+)\]|(\S+)/g; let m;
    while ((m = re.exec(s))) out.push(m[1] ? { t: m[1], hl: true } : { t: m[2], hl: false });
    // glue trailing punctuation that follows a highlight: "[price]." -> pill + "."
    return out;
  }

  function buildCaption(scene) {
    const box = el("div");
    const tag = el("div", "tag", scene.tag || "");
    const txt = el("div", "txt");
    const words = parseCap(scene.cap || "").map((w) => {
      const s = el("span", "w" + (w.hl ? " hl" : ""));
      s.textContent = w.t;
      txt.appendChild(s); txt.appendChild(document.createTextNode(" "));
      return { e: s, len: w.t.length + 2 };
    });
    box.append(tag, txt);
    return { box, tag, words };
  }

  function drawBg(t) {
    const c = bgx;
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#060b0a"); g.addColorStop(0.55, "#071311"); g.addColorStop(1, "#040807");
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // fine grid
    c.strokeStyle = "rgba(120,220,195,0.035)"; c.lineWidth = 1;
    for (let x = 0; x <= W; x += 45) { c.beginPath(); c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, H); c.stroke(); }
    for (let y = 0; y <= H; y += 45) { c.beginPath(); c.moveTo(0, y + 0.5); c.lineTo(W, y + 0.5); c.stroke(); }
    // glows
    const pulse = 0.85 + 0.15 * Math.sin(t * 1.3);
    let rg = c.createRadialGradient(270, 360, 10, 270, 360, 430);
    rg.addColorStop(0, `rgba(67,226,192,${0.2 * pulse})`); rg.addColorStop(0.5, "rgba(20,120,100,0.07)"); rg.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = rg; c.fillRect(0, 0, W, H);
    rg = c.createRadialGradient(270, 980, 10, 270, 980, 420);
    rg.addColorStop(0, "rgba(67,226,192,0.10)"); rg.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = rg; c.fillRect(0, 0, W, H);
    // perspective floor
    const hy = 600, vx = 270;
    c.save();
    for (let i = -14; i <= 14; i++) {
      const bx = vx + i * 70;
      const a = 0.11 * (1 - Math.abs(i) / 15);
      const lg = c.createLinearGradient(0, hy, 0, H);
      lg.addColorStop(0, "rgba(67,226,192,0)"); lg.addColorStop(1, `rgba(67,226,192,${a})`);
      c.strokeStyle = lg; c.beginPath(); c.moveTo(vx + i * 6, hy); c.lineTo(bx, H); c.stroke();
    }
    const off = (t * 0.22) % 1;
    for (let k = 0; k < 9; k++) {
      const z = (k + off) / 9; const y = hy + (H - hy) * z * z;
      c.strokeStyle = `rgba(67,226,192,${0.11 * z})`; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
    }
    c.restore();
    // particles
    for (const d of dots) {
      const y = ((d.y - t * d.s) % H + H) % H;
      const a = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2 + d.p));
      c.fillStyle = `rgba(140,240,215,${a * 0.55})`;
      c.beginPath(); c.arc(d.x + Math.sin(t * 0.6 + d.p) * 6, y, d.r, 0, 6.283); c.fill();
    }
    // vignette
    rg = c.createRadialGradient(270, 480, 260, 270, 480, 680);
    rg.addColorStop(0, "rgba(0,0,0,0)"); rg.addColorStop(1, "rgba(0,0,0,0.6)");
    c.fillStyle = rg; c.fillRect(0, 0, W, H);
  }

  function cursorSvg() {
    return '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 2.5l15 8.6-6.6 1.6 3.9 6.9-2.6 1.5-3.9-6.9L5 19z" fill="#fff" stroke="#0e1c19" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  }

  function drawFx(t, g, gt) {
    const c = fxx; c.clearRect(0, 0, W, H);
    cursor.style.visibility = "hidden"; ripple.style.visibility = "hidden";
    if (!g || !g.v.cursor) return;
    const cur = g.v.cursor(gt);
    if (!cur || cur.o <= 0.01) return;
    // trail: sample the path over the last 0.3 s
    const pts = [];
    for (let i = 0; i <= 18; i++) { const p = g.v.cursor(gt - i * 0.017); if (p) pts.push(p); }
    let moving = 0;
    for (let i = 1; i < pts.length; i++) moving += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (moving > 6) {
      c.lineCap = "round"; c.lineJoin = "round";
      for (let i = 1; i < pts.length; i++) {
        const k = 1 - i / pts.length;
        c.strokeStyle = `rgba(67,226,192,${0.85 * k * cur.o})`;
        c.lineWidth = 1 + 5 * k; c.shadowColor = "rgba(67,226,192,0.9)"; c.shadowBlur = 12;
        c.beginPath(); c.moveTo(pts[i - 1].x, pts[i - 1].y); c.lineTo(pts[i].x, pts[i].y); c.stroke();
      }
      c.shadowBlur = 0;
    }
    const press = (g.v.clicks || []).reduce((m, ct) => Math.max(m, 1 - Math.abs(gt - ct) / 0.12), 0);
    css(cursor, { visibility: "visible", opacity: cur.o.toFixed(3), transform: `translate(${cur.x - 4}px, ${cur.y - 2}px) scale(${1 - 0.18 * clamp(press)})` });
    for (const ct of g.v.clicks || []) {
      const k = prog(gt, ct, ct + 0.5);
      if (gt >= ct && k < 1) {
        const p = g.v.cursor(ct);
        const s = 0.3 + 1.4 * E.out(k);
        css(ripple, { visibility: "visible", opacity: (1 - k).toFixed(3), transform: `translate(${p.x - 20}px, ${p.y - 20}px) scale(${s})` });
      }
    }
  }

  function renderCaption(t) {
    let si = tl.scenes.findIndex((s) => t >= s.start && t < s.start + s.dur);
    if (si < 0) si = tl.scenes.length - 1;
    const sc = reel.scenes[si], st = tl.scenes[si];
    if (!capCache.has(si)) capCache.set(si, buildCaption(sc));
    const c = capCache.get(si);
    if (cap.firstChild !== c.box) { cap.innerHTML = ""; cap.appendChild(c.box); }
    const lt = t - st.start;
    const v0 = st.voice_at, vd = Math.max(0.6, st.voice * 0.9);
    const total = c.words.reduce((a, w) => a + w.len, 0);
    let acc = 0;
    const out = 1 - prog(lt, st.dur - 0.12, st.dur);
    c.tag.style.opacity = (Math.min(prog(lt, 0, 0.25), out) * 0.95).toFixed(3);
    for (const w of c.words) {
      const at = v0 + (acc / total) * vd - 0.05; acc += w.len;
      const k = E.out(prog(lt, at, at + 0.2));
      const o = k * out;
      w.e.style.opacity = o.toFixed(3);
      const sc2 = w.e.classList.contains("hl") ? 0.75 + 0.25 * E.back(prog(lt, at, at + 0.28)) : 1;
      w.e.style.transform = `translateY(${(1 - k) * 10}px) scale(${sc2})`;
      w.e.style.filter = k < 1 ? `blur(${(1 - k) * 4}px)` : "none";
    }
    // HUD + section title
    const hudOn = sc.step ? 1 : 0;
    hud.style.opacity = (hudOn * Math.min(1, prog(lt, 0, 0.3) + (si > 0 && reel.scenes[si - 1].step ? 1 : 0))).toFixed(3);
    if (sc.step) {
      hud.querySelector(".l").textContent = `STEP ${sc.step}/${sc.steps}`;
      hud.querySelector(".r").textContent = sc.right || "";
      const bars = hud.querySelector(".bars");
      if (bars.children.length !== sc.steps) { bars.innerHTML = ""; for (let i = 0; i < sc.steps; i++) bars.appendChild(el("i", "", "<b></b>")); }
      [...bars.children].forEach((b, i) => {
        const f = i + 1 < sc.step ? 1 : i + 1 > sc.step ? 0 : E.inOut(prog(lt, 0, st.dur));
        b.firstChild.style.transform = `scaleX(${f})`;
      });
    }
    const secTxt = sc.section || "";
    if (section.dataset.t !== secTxt) { section.dataset.t = secTxt; section.innerHTML = secTxt ? `<span>${secTxt}</span>` : ""; }
    const sk = E.out(prog(lt, 0.05, 0.4));
    section.style.opacity = (sk * out).toFixed(3);
    section.style.letterSpacing = `${0.3 + (1 - sk) * 0.3}em`;
  }

  function renderGroups(t) {
    let active = null, agt = 0;
    groups.forEach((g, gi) => {
      const a = g.start, b = g.start + g.dur;
      const inD = gi === 0 ? 0 : 0.38, outD = gi === groups.length - 1 ? 0 : 0.3;
      if (t < a - 0.001 || t > b + 0.001) { g.layer.style.display = "none"; return; }
      g.layer.style.display = "block";
      const gt = t - a;
      const kin = inD ? E.out(prog(t, a, a + inD)) : 1;
      const kout = outD ? E.inOut(prog(t, b - outD, b)) : 0;
      const o = kin * (1 - kout);
      const s = lerp(0.94, 1, kin) * lerp(1, 1.05, kout);
      const blur = (1 - kin) * 10 + kout * 10;
      css(g.layer, { opacity: o.toFixed(3), transform: `scale(${s})`, filter: blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "none" });
      g.v.update(g.ctx(gt));
      if (o > 0.5) { active = g; agt = gt; }
    });
    return [active, agt];
  }

  async function init(reelIn, tlIn) {
    reel = reelIn; tl = tlIn;
    stage = document.getElementById("stage");
    bg = document.getElementById("bg"); bgx = bg.getContext("2d"); bgx.scale(2, 2);
    fx = document.getElementById("fxc"); fxx = fx.getContext("2d"); fxx.scale(2, 2);
    cap = document.getElementById("cap"); hud = document.getElementById("hud"); section = document.getElementById("section");
    cursor = document.getElementById("cursor"); cursor.innerHTML = cursorSvg(); ripple = document.getElementById("ripple");
    await document.fonts.ready;
    // group consecutive scenes with the same visual
    tl.scenes.forEach((st, i) => {
      const sc = reel.scenes[i];
      const last = groups[groups.length - 1];
      if (last && last.visual === sc.visual) { last.idx.push(i); last.dur = st.start + st.dur - last.start; }
      else groups.push({ visual: sc.visual, idx: [i], start: st.start, dur: st.dur });
    });
    const host = document.getElementById("groups");
    for (const g of groups) {
      g.layer = el("div", "layer"); host.appendChild(g.layer);
      const scenes = g.idx.map((i) => ({ ...reel.scenes[i], start: tl.scenes[i].start - g.start, dur: tl.scenes[i].dur, voice_at: tl.scenes[i].voice_at, voice: tl.scenes[i].voice }));
      const S = (i, f) => scenes[i].start + scenes[i].voice_at + f * scenes[i].voice;   // f = share of the spoken line
      const make = window.VISUALS[g.visual];
      if (!make) throw new Error("no visual " + g.visual);
      g.v = make(g.layer, { scenes, S, dur: g.dur, reel });
      g.ctx = (gt) => ({ t: gt, scenes, S, dur: g.dur });
    }
    // measure after layout
    for (const g of groups) if (g.v.measure) { g.layer.style.display = "block"; g.v.measure(); }
    return { groups: groups.length, total: tl.total };
  }

  function render(t) {
    drawBg(t);
    const [g, gt] = renderGroups(t);
    renderCaption(t);
    drawFx(t, g, gt);
    return true;
  }

  window.REEL = { init, render };
})();
