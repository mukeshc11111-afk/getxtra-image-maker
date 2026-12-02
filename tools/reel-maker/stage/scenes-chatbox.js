/* ChatBox visuals for reels/chatbox-*.json. Each visual(layer, g) builds its DOM once and returns
   { update(ctx), cursor?(t), clicks?, measure?() }. ctx.t is the time inside the visual's group of scenes;
   ctx.S(i, f) is the moment a share f of scene i's spoken line is reached. Labels match the real ChatBox panel
   (lang/en.php: nav.keywords, keywords.*, r4.keywords.*) and its Guide example (bakery, keyword "price"). */
(function () {
  "use strict";
  const { tw, kf, typed, prog, E, el, centerIn, css, show, lerp, clamp } = window.RK;
  const MARK = "../brand/chatbox-mark.svg";
  const V = (window.VISUALS = window.VISUALS || {});

  const moon = '<svg width="12" height="12" viewBox="0 0 24 24"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" fill="#cfe0da"/></svg>';
  const tick = '<svg width="12" height="12" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#08100e" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const clock = '<svg width="12" height="12" viewBox="0 0 24 24"><circle cx="12" cy="13" r="8" fill="none" stroke="#43e2c0" stroke-width="2.4"/><path d="M12 9v4l3 2M9 2h6" stroke="#43e2c0" stroke-width="2.4" stroke-linecap="round" fill="none"/></svg>';

  function phoneShell(x, y, scale = 1) {
    const p = el("div", "phone");
    css(p, { left: x + "px", top: y + "px", transform: `scale(${scale})` });
    p.appendChild(el("div", "notch"));
    p.appendChild(el("div", "sb", "<span>2:14</span><span>5G &#9646;</span>"));
    return p;
  }
  function chatPhone(x, y) {
    const p = phoneShell(x, y);
    p.appendChild(el("div", "chat-h", '<div class="av">SB</div><div><b>Sharma Bakery</b><span>online</span></div>'));
    const body = el("div", "chat-b"); p.appendChild(body);
    const input = el("div", "chat-in", '<span class="ph">Message</span>'); p.appendChild(input);
    return { p, body, input };
  }

  // ---------------- 1. hook: lock screen at 2 AM ----------------
  V.hook = (layer, g) => {
    const wrap = el("div", "layer"); layer.appendChild(wrap);
    const p = phoneShell(145, 150);
    const lock = el("div", "lock", '<div class="time">2:14</div><div class="date">Wednesday</div>');
    p.appendChild(lock);
    const n1 = el("div", "notif", '<div class="nh"><span>WHATSAPP</span><span>now</span></div><b>Rohit</b><p>Bhaiya, cake ka price kya hai?</p>');
    const n2 = el("div", "notif", '<div class="nh"><span>WHATSAPP</span><span>now</span></div><b>Rohit</b><p>Hello? Koi hai? Kal birthday hai.</p>');
    p.append(n1, n2); wrap.appendChild(p);
    const pm = el("div", "pill", moon + " 2:14 AM"); css(pm, { left: "52px", top: "205px" });
    const pw = el("div", "pill warn", "<i></i> No reply"); css(pw, { left: "350px", top: "430px" });
    const pz = el("div", "pill warn", "<i></i> Customer gone"); css(pz, { left: "330px", top: "478px" });
    wrap.append(pm, pw, pz);
    return {
      update({ t, S, dur }) {
        css(wrap, { transform: `scale(${tw(t, 0, dur, 1, 1.06, E.lin)})`, transformOrigin: "50% 45%" });
        const a = S(0, 0.05), b = S(0, 0.5);
        show(n1, E.out(prog(t, a, a + 0.35)), `translateY(${tw(t, a, a + 0.45, -60, 0, E.back)}px)`); n1.style.top = "190px";
        show(n2, E.out(prog(t, b, b + 0.35)), `translateY(${tw(t, b, b + 0.45, -60, 0, E.back)}px)`); n2.style.top = "262px";
        show(pm, E.out(prog(t, 0.1, 0.5)), `translateX(${tw(t, 0.1, 0.6, -20, 0, E.out)}px)`);
        const c = S(0, 0.72);
        show(pw, E.out(prog(t, c, c + 0.3)), `scale(${tw(t, c, c + 0.35, 0.6, 1, E.back)})`);
        const d = S(0, 0.9);
        show(pz, E.out(prog(t, d, d + 0.3)), `scale(${tw(t, d, d + 0.35, 0.6, 1, E.back)})`);
      },
    };
  };

  // ---------------- 2. burst: ChatBox mark with rays ----------------
  V.burst = (layer) => {
    const rays = el("div", "rays");
    css(rays, { left: "70px", top: "130px", width: "400px", height: "400px",
      background: "repeating-conic-gradient(from 0deg, rgba(67,226,192,.32) 0deg 2deg, rgba(0,0,0,0) 2deg 12deg)",
      WebkitMaskImage: "radial-gradient(circle, #000 18%, transparent 68%)", maskImage: "radial-gradient(circle, #000 18%, transparent 68%)" });
    const glow = el("div", "rays");
    css(glow, { left: "120px", top: "180px", width: "300px", height: "300px", background: "radial-gradient(circle, rgba(67,226,192,.55), rgba(67,226,192,0) 65%)" });
    const ring = el("div", "rays");
    css(ring, { left: "170px", top: "230px", width: "200px", height: "200px", border: "2px solid #43e2c0" });
    const mark = el("img", "big-mark"); mark.src = MARK; css(mark, { left: "195px", top: "255px" });
    const name = el("div", "brandname", "Chat<em>Box</em>"); css(name, { top: "470px" });
    const sub = el("div", "brandname"); css(sub, { top: "524px", font: "700 11px var(--mono)", letterSpacing: ".3em", color: "#8fa59d" }); sub.textContent = "WHATSAPP BOT SAAS";
    const pills = [["<i></i> Auto reply", 40, 200], ["<i></i> 24x7", 400, 190], ["<i></i> Hinglish + typos", 30, 430], ["<i></i> Team inbox", 380, 420]].map(([h, x, y]) => {
      const p = el("div", "pill", h); css(p, { left: x + "px", top: y + "px" }); return p;
    });
    layer.append(glow, rays, ring, mark, name, sub, ...pills);
    return {
      update({ t, S }) {
        css(rays, { transform: `rotate(${t * 18}deg) scale(${tw(t, 0, 0.6, 0.4, 1, E.out)})`, opacity: tw(t, 0, 0.5, 0, 1).toFixed(3) });
        glow.style.opacity = (0.75 + 0.25 * Math.sin(t * 3)).toFixed(3);
        const rk = prog(t, 0.05, 0.9);
        css(ring, { transform: `scale(${lerp(0.6, 2.2, E.out(rk))})`, opacity: (1 - rk).toFixed(3) });
        mark.style.transform = `scale(${tw(t, 0, 0.55, 0.3, 1, E.back)}) translateY(${Math.sin(t * 2) * 3}px)`;
        show(name, E.out(prog(t, 0.25, 0.6)), `translateY(${tw(t, 0.25, 0.7, 18, 0, E.out)}px)`);
        show(sub, E.out(prog(t, 0.45, 0.8)));
        pills.forEach((p, i) => {
          const a = S(0, 0.2 + i * 0.14);
          show(p, E.out(prog(t, a, a + 0.3)), `scale(${tw(t, a, a + 0.35, 0.5, 1, E.back)}) translateY(${Math.sin(t * 1.6 + i) * 4}px)`);
        });
      },
    };
  };

  // ---------------- 3. panel: Keyword replies, step by step ----------------
  V.panel = (layer, g) => {
    const WX = 30, WY = 135, WW = 480, VH = 410; // window and its view (below the 26px bar)
    const win = el("div", "win"); css(win, { left: WX + "px", top: WY + "px", width: WW + "px", height: VH + 26 + "px" });
    win.appendChild(el("div", "bar", '<i style="left:12px;background:#ff5f57"></i><i style="left:25px;background:#febc2e"></i><i style="left:38px;background:#28c840"></i><div class="url">&#128274; app.sharmabakery.in/app/keywords.php</div>'));
    const view = el("div", "view"); win.appendChild(view);
    const scr = el("div", "screen"); view.appendChild(scr);

    // sidebar
    const side = el("div", "side"); scr.appendChild(side);
    side.appendChild(el("div", "logo", `<img src="${MARK}" alt="">ChatBox`));
    const items = {};
    const nav = [["sec", "MAIN"], ["Dashboard"], ["Inbox"], ["Live chat"], ["sec", "BOT"], ["Welcome message"], ["Keyword replies"], ["Chat flows"], ["AI replies"], ["sec", "AUDIENCE"], ["Contacts"], ["Broadcasts"], ["Festival calendar"]];
    for (const n of nav) {
      if (n[0] === "sec") { side.appendChild(el("div", "sec", n[1])); continue; }
      const it = el("div", "it", `<span class="dot"></span>${n[0]}`); side.appendChild(it); items[n[0]] = it;
    }
    const main = el("div", "main"); scr.appendChild(main);
    // dashboard page
    const dash = el("div", "page", `<h1>Good evening, Sharma Bakery</h1><div class="sub">Here is today on your WhatsApp numbers.</div>
      <div class="stats"><div class="stat"><b>184</b><span>Messages today</span></div><div class="stat"><b>37</b><span>New contacts</span></div><div class="stat"><b>12</b><span>Unanswered</span></div></div>
      <div class="chart"><svg viewBox="0 0 686 230" width="686" height="380" preserveAspectRatio="none"><path d="M0 190 C80 170 120 120 190 130 S300 80 360 100 S480 40 540 70 S640 30 686 40" fill="none" stroke="#0b8475" stroke-width="3"/><path d="M0 190 C80 170 120 120 190 130 S300 80 360 100 S480 40 540 70 S640 30 686 40 V230 H0z" fill="rgba(67,226,192,.14)"/></svg></div>`);
    main.appendChild(dash);
    // keyword page
    const kwp = el("div", "page");
    kwp.innerHTML = `<h1>Keyword replies</h1><div class="sub">Reply automatically when a message matches a keyword.</div>`;
    const newBtn = el("div", "btn newbtn", "+ New keyword"); kwp.appendChild(newBtn);
    const table = el("div", "table");
    table.innerHTML = `<div class="tr"><div class="c1">KEYWORD</div><div class="c2">REPLY</div><div class="c3">MATCH</div><div class="c4">HITS</div></div>`;
    const newRow = el("div", "tr new", `<div class="c1"><span class="kw">price</span></div><div class="c2">Our cakes start at &#8377;450 for 500 g. Send MENU for the full list.</div><div class="c3"><span class="badge f">Fuzzy 80%</span></div><div class="c4">0</div>`);
    table.appendChild(newRow);
    for (const [k, r, m, h] of [["menu", "Here is our menu: cakes, pastries, cookies and more.", "Contains", 128], ["timing", "We are open 9 AM to 10 PM, every day.", "Exact", 64], ["location", "Shop 4, MG Road. Map: maps.app/sharma", "Contains", 41], ["order", "Send ORDER and the item number to order.", "Starts with", 33], ["delivery", "Free delivery within 5 km, above \u20b9500.", "Fuzzy", 29], ["birthday", "Birthday cakes: 1 day notice, photo cakes too.", "Contains", 18], ["offer", "This week: 10% off on all pastries.", "Contains", 12]]) {
      table.appendChild(el("div", "tr", `<div class="c1"><span class="kw">${k}</span></div><div class="c2">${r}</div><div class="c3"><span class="badge">${m}</span></div><div class="c4">${h}</div>`));
    }
    kwp.appendChild(table); main.appendChild(kwp);
    // modal
    const shade = el("div", "shade"); scr.appendChild(shade);
    const modal = el("div", "modal"); scr.appendChild(modal);
    modal.appendChild(el("h2", "", "New keyword"));
    modal.appendChild(el("div", "fl", "Keyword"));
    const inKw = el("div", "in"); modal.appendChild(inKw);
    modal.appendChild(el("div", "fl", "Also match"));
    const inAl = el("div", "in chips"); modal.appendChild(inAl);
    modal.appendChild(el("div", "fl", "Match"));
    const inMa = el("div", "in sel"); modal.appendChild(inMa);
    const maVal = el("span", "", "Contains"); inMa.append(maVal, el("span", "", "&#9662;"));
    const opts = el("div", "opts"); inMa.appendChild(opts);
    const optEls = ["Exact", "Contains", "Starts with", "Regex", "Fuzzy (allows typos)"].map((o) => { const e = el("div", "opt", o); opts.appendChild(e); return e; });
    modal.appendChild(el("div", "fl", "Reply"));
    const inRe = el("div", "in ta"); modal.appendChild(inRe);
    const foot = el("div", "mfoot"); const cancel = el("div", "btn ghost", "Cancel"); const save = el("div", "btn", "Save"); foot.append(cancel, save); modal.appendChild(foot);
    const toast = el("div", "toast", `<i></i>Saved`); scr.appendChild(toast);
    layer.appendChild(win);

    const REPLY = "Our cakes start at \u20b9450 for 500 g. Send MENU for the full list.";
    let P = {}, CAM = [], CUR = [], clicks = [];
    const S = g.S;
    const T = {
      kwClick: S(0, 0.62), newClick: S(1, 0.3), kwFocus: S(1, 0.5), kwType: [S(1, 0.56), S(1, 0.86)],
      alFocus: S(2, 0.12), al1: [S(2, 0.25), S(2, 0.42)], al2: [S(2, 0.58), S(2, 0.76)],
      maOpen: S(3, 0.16), fuzzyClick: S(3, 0.5), reFocus: S(4, 0.05), reType: [S(4, 0.12), S(4, 0.58)], saveClick: S(4, 0.74),
    };
    const sc = g.scenes;
    const end = (i) => sc[i].start + sc[i].dur;

    function measure() {
      // modal and options must have layout while measuring
      const keep = [modal.style.opacity, opts.style.opacity];
      const m = (e) => centerIn(e, scr);
      P = { kw: m(items["Keyword replies"]), newBtn: m(newBtn), inKw: m(inKw), inAl: m(inAl), inMa: m(inMa), fuzzy: m(optEls[4]), inRe: m(inRe), save: m(save), modal: m(modal) };
      modal.style.opacity = keep[0]; opts.style.opacity = keep[1];
      const full = { s: 0.5, cx: 480, cy: 410 };
      CAM = [
        [0, full], [S(0, 0.3), full], [S(0, 0.58), { s: 0.95, cx: 250, cy: P.kw.y }], [T.kwClick + 0.35, { s: 0.95, cx: 250, cy: P.kw.y }],
        [end(0) - 0.05, { s: 0.66, cx: 600, cy: 230 }],
        [T.newClick - 0.05, { s: 0.85, cx: 700, cy: 150 }], [T.newClick + 0.5, { s: 0.85, cx: P.modal.x, cy: P.inKw.y + 40 }],
        [T.kwType[1], { s: 0.95, cx: P.modal.x, cy: P.inKw.y + 30 }],
        [T.alFocus + 0.3, { s: 0.95, cx: P.modal.x, cy: P.inAl.y + 10 }], [T.al2[1], { s: 0.98, cx: P.modal.x, cy: P.inAl.y + 10 }],
        [T.maOpen + 0.3, { s: 0.9, cx: P.modal.x, cy: P.inMa.y + 80 }], [T.fuzzyClick + 0.3, { s: 0.9, cx: P.modal.x, cy: P.inMa.y + 80 }],
        [T.reFocus + 0.4, { s: 0.92, cx: P.modal.x, cy: P.inRe.y + 20 }], [T.reType[1], { s: 0.92, cx: P.modal.x, cy: P.inRe.y + 30 }],
        [T.saveClick + 0.35, { s: 0.75, cx: 600, cy: 300 }], [T.saveClick + 1.1, full], [g.dur, { s: 0.54, cx: 560, cy: 250 }],
      ];
      CUR = [
        [S(0, 0.05), { x: 820, y: 600, o: 0 }], [S(0, 0.15), { x: 760, y: 520, o: 1 }], [S(0, 0.56), { x: P.kw.x - 10, y: P.kw.y, o: 1 }],
        [T.kwClick + 0.3, { x: P.kw.x - 10, y: P.kw.y, o: 1 }], [T.newClick - 0.06, { x: P.newBtn.x, y: P.newBtn.y, o: 1 }],
        [T.kwFocus - 0.05, { x: P.inKw.x + 60, y: P.inKw.y, o: 1 }], [T.alFocus - 0.05, { x: P.inAl.x + 60, y: P.inAl.y, o: 1 }],
        [T.maOpen - 0.05, { x: P.inMa.x + 60, y: P.inMa.y, o: 1 }], [T.fuzzyClick - 0.08, { x: P.fuzzy.x, y: P.fuzzy.y, o: 1 }],
        [T.reFocus - 0.05, { x: P.inRe.x + 60, y: P.inRe.y, o: 1 }], [T.reType[1], { x: P.inRe.x + 80, y: P.inRe.y + 10, o: 1 }],
        [T.saveClick - 0.06, { x: P.save.x, y: P.save.y, o: 1 }], [T.saveClick + 0.7, { x: P.save.x + 30, y: P.save.y + 120, o: 1 }],
        [T.saveClick + 1.2, { x: P.save.x + 30, y: P.save.y + 120, o: 0 }],
      ];
      clicks = [T.kwClick, T.newClick, T.kwFocus, T.alFocus, T.maOpen, T.fuzzyClick, T.reFocus, T.saveClick];
      api.clicks = clicks;
    }

    function cam(t) { return kf(CAM, t); }
    function toStage(p, c) {
      return { x: WX + WW / 2 + (p.x - c.cx) * c.s, y: WY + 26 + VH / 2 + (p.y - c.cy) * c.s };
    }

    const api = {
      measure,
      clicks,
      cursor(t) {
        if (!CUR.length || t < CUR[0][0]) return null;
        const p = kf(CUR, t);
        const s = toStage(p, cam(t));
        return { x: s.x, y: s.y, o: p.o };
      },
      update({ t }) {
        const c = cam(t);
        scr.style.transform = `translate(${WW / 2 - c.cx * c.s}px, ${VH / 2 - c.cy * c.s}px) scale(${c.s})`;
        const onKw = t >= T.kwClick + 0.06;
        items["Dashboard"].classList.toggle("on", !onKw);
        items["Keyword replies"].classList.toggle("on", onKw);
        show(dash, onKw ? 0 : 1); show(kwp, onKw ? E.out(prog(t, T.kwClick + 0.06, T.kwClick + 0.3)) : 0);
        // modal
        const mo = E.out(prog(t, T.newClick + 0.04, T.newClick + 0.3)) * (1 - E.inOut(prog(t, T.saveClick + 0.1, T.saveClick + 0.35)));
        show(shade, mo); show(modal, mo, `scale(${lerp(0.92, 1, mo)})`);
        const kwTxt = typed("price", t, ...T.kwType);
        const caret = (on) => (on && Math.floor(t * 2.5) % 2 === 0 ? '<span class="caret"></span>' : "");
        const fKw = t >= T.kwFocus && t < T.alFocus, fAl = t >= T.alFocus && t < T.maOpen, fMa = t >= T.maOpen && t < T.reFocus, fRe = t >= T.reFocus && t < T.saveClick;
        inKw.innerHTML = (kwTxt || (fKw ? "" : '<span style="color:#9aa8a2">price, fee, timing...</span>')) + caret(fKw);
        inKw.classList.toggle("focus", fKw);
        // also match chips
        const a1 = typed("rate", t, ...T.al1), a2 = typed("kitna", t, ...T.al2);
        let h = "";
        if (t >= T.al1[1] + 0.05) h += '<span class="chip">rate &#215;</span>'; else if (a1) h += `<span>${a1}</span>`;
        if (t >= T.al2[1] + 0.05) h += '<span class="chip">kitna &#215;</span>'; else if (a2) h += `<span>${a2}</span>`;
        inAl.innerHTML = (h || (fAl ? "" : '<span style="color:#9aa8a2">More words for the same reply</span>')) + caret(fAl);
        inAl.classList.toggle("focus", fAl);
        // match select
        const open = t >= T.maOpen && t < T.fuzzyClick + 0.15;
        const ok = E.out(prog(t, T.maOpen, T.maOpen + 0.2)) * (1 - prog(t, T.fuzzyClick + 0.05, T.fuzzyClick + 0.15));
        show(opts, open ? ok : 0, `scaleY(${lerp(0.85, 1, ok)})`);
        optEls.forEach((o, i) => o.classList.toggle("on", i === 4 ? t >= T.fuzzyClick - 0.25 : i === 1 && t < T.fuzzyClick - 0.25));
        maVal.innerHTML = t >= T.fuzzyClick + 0.05 ? 'Fuzzy (allows typos) <span class="badge f">80%</span>' : "Contains";
        inMa.classList.toggle("focus", fMa);
        // reply
        inRe.innerHTML = (typed(REPLY, t, ...T.reType) || (fRe ? "" : '<span style="color:#9aa8a2">What the bot sends back</span>')) + caret(fRe);
        inRe.classList.toggle("focus", fRe);
        save.style.transform = `scale(${1 - 0.08 * clamp(1 - Math.abs(t - T.saveClick) / 0.12)})`;
        newBtn.style.transform = `scale(${1 - 0.08 * clamp(1 - Math.abs(t - T.newClick) / 0.12)})`;
        // saved: new row and toast
        const nr = E.out(prog(t, T.saveClick + 0.3, T.saveClick + 0.6));
        newRow.style.display = t >= T.saveClick + 0.3 ? "flex" : "none";
        newRow.style.opacity = nr.toFixed(3);
        newRow.style.background = `linear-gradient(90deg, rgba(67,226,192,${0.25 * (0.6 + 0.4 * Math.sin(t * 5))}), rgba(67,226,192,0))`;
        const to = E.out(prog(t, T.saveClick + 0.35, T.saveClick + 0.6));
        show(toast, to, `translateY(${(1 - to) * 20}px)`);
      },
    };
    return api;
  };

  // ---------------- 4. phone: the customer side ----------------
  V.phone = (layer, g) => {
    const A = chatPhone(145, 150), B = chatPhone(145, 150);
    const m1 = el("div", "bub me", 'cake ka <span class="typo">prise</span> kitna hai?<small>2:14 &#10003;&#10003;</small>');
    const ty = el("div", "typing", "<i></i><i></i><i></i>");
    const r1 = el("div", "bub bot", "Our cakes start at &#8377;450 for 500 g. Send MENU for the full list.<small>2:14</small>");
    A.body.append(m1, ty, r1);
    const m2 = el("div", "bub me", "Hi<small>9:41 &#10003;&#10003;</small>");
    const r2 = el("div", "bub bot", "Namaste! Sharma Bakery mein aapka swagat hai. Menu ke liye MENU likhiye.<small>9:41</small>");
    B.body.append(m2, r2);
    B.p.querySelector(".sb span").textContent = "9:41";
    layer.append(A.p, B.p);
    const pTime = el("div", "pill", moon + " 2:14 AM"); css(pTime, { left: "36px", top: "190px" });
    const pTypo = el("div", "pill warn", "<i></i> typo? OK"); css(pTypo, { left: "14px", top: "262px" });
    const pSec = el("div", "pill", clock + " 0.8 sec reply"); css(pSec, { left: "18px", top: "330px" });
    const stamp = el("div", "stamp", "AUTO REPLY"); css(stamp, { left: "150px", top: "555px" });
    const pNew = el("div", "pill", "<i></i> New customer"); css(pNew, { left: "330px", top: "190px" });
    const pWel = el("div", "pill", `<span style="display:grid;place-items:center;width:16px;height:16px;border-radius:50%;background:#43e2c0">${tick}</span> Welcome message`); css(pWel, { left: "300px", top: "470px" });
    layer.append(pTime, pTypo, pSec, stamp, pNew, pWel);
    const MSG = "cake ka prise kitna hai?";
    return {
      update({ t, S, scenes }) {
        const s1 = scenes[1].start, s2 = scenes[2].start;
        // phone A types and sends
        const tA = [S(0, 0.45), S(0, 0.9)], send = S(0, 0.95);
        const txt = typed(MSG, t, ...tA);
        A.input.innerHTML = t < send ? (txt ? txt.replace("prise", '<span class="typo">prise</span>') + (Math.floor(t * 2.5) % 2 ? "" : "|") : '<span class="ph">Message</span>') : '<span class="ph">Message</span>';
        show(m1, t >= send ? E.out(prog(t, send, send + 0.25)) : 0, `scale(${tw(t, send, send + 0.3, 0.6, 1, E.back)})`);
        m1.style.display = t >= send ? "block" : "none";
        const tyOn = t >= s1 && t < S(1, 0.22);
        ty.style.display = tyOn ? "flex" : "none";
        [...ty.children].forEach((d, i) => { d.style.transform = `translateY(${Math.sin(t * 10 - i) * 2}px)`; });
        const rr = S(1, 0.22);
        r1.style.display = t >= rr ? "block" : "none";
        show(r1, E.out(prog(t, rr, rr + 0.25)), `scale(${tw(t, rr, rr + 0.3, 0.6, 1, E.back)})`);
        // move A aside when B arrives
        const kb = E.inOut(prog(t, s2 - 0.1, s2 + 0.45));
        css(A.p, { transform: `translateX(${lerp(0, -105, kb)}px) scale(${lerp(1, 0.78, kb)})`, opacity: lerp(1, 0.45, kb).toFixed(3) });
        css(B.p, { transform: `translateX(${lerp(330, 85, kb)}px) scale(${lerp(0.8, 0.92, kb)})`, opacity: kb.toFixed(3), visibility: kb > 0 ? "visible" : "hidden" });
        const b1 = S(2, 0.15), b2 = S(2, 0.4);
        m2.style.display = t >= b1 ? "block" : "none"; show(m2, E.out(prog(t, b1, b1 + 0.25)));
        r2.style.display = t >= b2 ? "block" : "none"; show(r2, E.out(prog(t, b2, b2 + 0.25)), `scale(${tw(t, b2, b2 + 0.3, 0.6, 1, E.back)})`);
        // pills
        const gone = 1 - kb;
        show(pTime, E.out(prog(t, 0.2, 0.6)) * gone);
        const ty1 = S(0, 0.98);
        show(pTypo, E.out(prog(t, ty1, ty1 + 0.3)) * gone, `scale(${tw(t, ty1, ty1 + 0.35, 0.6, 1, E.back)})`);
        const ps = S(1, 0.3);
        show(pSec, E.out(prog(t, ps, ps + 0.3)) * gone, `scale(${tw(t, ps, ps + 0.35, 0.6, 1, E.back)})`);
        const st = S(1, 0.55);
        const sk = prog(t, st, st + 0.3);
        show(stamp, E.out(sk) * gone, `rotate(-7deg) scale(${lerp(1.9, 1, E.out(sk))})`);
        show(pNew, E.out(prog(t, b1, b1 + 0.3)));
        const pw = S(2, 0.6);
        show(pWel, E.out(prog(t, pw, pw + 0.3)), `scale(${tw(t, pw, pw + 0.35, 0.6, 1, E.back)})`);
      },
    };
  };

  // ---------------- 5. cta: GetXtra live demo ----------------
  V.cta = (layer, g) => {
    const logo = el("div", "logo-card", '<img src="../brand/getxtra-logo.png" alt="GetXtra">'); css(logo, { top: "150px" });
    const win = el("div", "win"); css(win, { left: "60px", top: "260px", width: "420px", height: "300px" });
    const bar = el("div", "bar", '<i style="left:12px;background:#ff5f57"></i><i style="left:25px;background:#febc2e"></i><i style="left:38px;background:#28c840"></i>');
    const url = el("div", "url"); url.style.width = "64%"; bar.appendChild(url); win.appendChild(bar);
    const body = el("div", "view"); body.style.background = "#0e1c19"; win.appendChild(body);
    const mk = el("img"); mk.src = MARK; css(mk, { position: "absolute", left: "175px", top: "34px", width: "70px", height: "70px" });
    const h = el("div", "", "ChatBox"); css(h, { position: "absolute", left: 0, right: 0, top: "116px", textAlign: "center", font: "800 30px var(--head)", color: "#fff" });
    const s = el("div", "", "WhatsApp bot SaaS: inbox, auto reply, AI, broadcast"); css(s, { position: "absolute", left: 0, right: 0, top: "156px", textAlign: "center", font: "500 11px var(--ui)", color: "#9fb5ad" });
    const btn = el("div", "btn", "&#9654;&nbsp; Live demo"); css(btn, { position: "absolute", left: "145px", top: "196px", width: "130px", justifyContent: "center", background: "#43e2c0", color: "#08100e", boxShadow: "0 0 30px rgba(67,226,192,.5)" });
    body.append(mk, h, s, btn);
    const big = el("div", "url-big", "WWW.<em>GETXTRA</em>.IN"); css(big, { top: "596px" });
    layer.append(logo, win, big);
    const BX = 60 + 210, BY = 260 + 26 + 196 + 20;
    const api = {
      clicks: [],
      cursor(t) {
        const c0 = g.S(0, 0.55);
        if (t < c0 - 0.8) return null;
        const p = kf([[c0 - 0.8, { x: 450, y: 580, o: 0 }], [c0 - 0.6, { x: 430, y: 560, o: 1 }], [c0, { x: BX + 8, y: BY + 2, o: 1 }], [g.dur, { x: BX + 12, y: BY + 6, o: 1 }]], t);
        return p;
      },
      update({ t, S }) {
        api.clicks = [S(0, 0.6)];
        show(logo, E.out(prog(t, 0.05, 0.4)), `translateX(-50%) scale(${tw(t, 0.05, 0.45, 0.7, 1, E.back)})`);
        show(win, E.out(prog(t, 0.1, 0.45)), `translateY(${tw(t, 0.1, 0.5, 30, 0, E.out)}px)`);
        const u = typed("www.getxtra.in", t, S(0, 0.05), S(0, 0.45));
        url.innerHTML = `&#128274; ${u}${u.length < 14 && Math.floor(t * 2.5) % 2 === 0 ? "|" : ""}`;
        const pg = E.out(prog(t, S(0, 0.45), S(0, 0.6)));
        [mk, h, s, btn].forEach((e2, i) => { e2.style.opacity = E.out(prog(t, S(0, 0.45) + i * 0.08, S(0, 0.6) + i * 0.08)).toFixed(3); });
        const pulse = t > S(0, 0.6) ? 1 + 0.04 * Math.sin((t - S(0, 0.6)) * 8) : 1 - 0.08 * clamp(1 - Math.abs(t - S(0, 0.6)) / 0.12);
        btn.style.transform = `scale(${pulse})`;
        show(big, E.out(prog(t, S(0, 0.7), S(0, 0.95))), `translateY(${tw(t, S(0, 0.7), S(0, 1), 16, 0, E.out)}px)`);
        void pg;
      },
    };
    return api;
  };
})();
