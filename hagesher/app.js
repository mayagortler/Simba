(function () {
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem("hg:" + k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem("hg:" + k, JSON.stringify(v)); } catch (e) {} }
  };

  // ---------- landscape seen from high up, kept quiet so the bridge leads ----------
  const svgAdd = (svg, tag, a) => { const n = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const k in a) n.setAttribute(k, a[k]); svg.appendChild(n); };
  (function land() {
    const add = (tag, a) => svgAdd($("land"), tag, a);
    add("rect", { width: 400, height: 900, fill: "#cfeaf0" });
    add("path", { d: "M0 0H70C35 140 90 270 45 420S10 650 55 780S30 870 45 900H0Z", fill: "#cbe3c4" });
    add("path", { d: "M400 0H350C375 160 325 290 365 440S395 660 345 770S370 850 355 900H400Z", fill: "#cbe3c4" });
    for (let i = 0; i < 16; i++) add("circle", { cx: i % 2 ? 6 + (i * 13) % 26 : 394 - (i * 17) % 26, cy: 30 + (i * 173) % 860, r: 9 + (i * 5) % 9, fill: "#a9cfa6" });
    for (let i = 0; i < 9; i++) add("path", { d: `M${80 + (i * 97) % 220} ${90 + i * 95}h26`, stroke: "#fff", "stroke-width": 3, "stroke-linecap": "round" });
  })();

  // ---------- the rope bridge: a sagging diagonal deck, drawn to fit its planks ----------
  function draw() {
    const box = $("bridge"), svg = $("deck"), W = box.clientWidth, H = box.clientHeight;
    if (!W || !H) return;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.textContent = "";
    const top = 56, bottom = H - 22, half = W * .32, tilt = 30, rail = 42, lean = 15;
    const cx = y => { const t = Math.min(1, Math.max(0, (y - top) / (bottom - top))); return W / 2 + W * .13 * (1 - 2 * t) - 24 * Math.sin(Math.PI * t); };
    box.querySelectorAll(".plank, #mid").forEach(e => {
      const y = (e.offsetParent === box ? 0 : e.parentElement.offsetTop) + e.offsetTop + e.offsetHeight / 2;
      e.style.translate = `${cx(y) - W / 2}px 0`;
    });
    const edge = (y, side) => [cx(y) + side * half, y - side * tilt / 2];
    const add = (tag, a) => svgAdd(svg, tag, a);
    const pts = a => a.map(p => p.join(",")).join(" ");
    for (let y = top; y <= bottom - 10; y += 15) {
      const l = edge(y, -1), r = edge(y, 1);
      add("polygon", { points: pts([[l[0], l[1] + 11], [r[0], r[1] + 11], [r[0], r[1] + 16], [l[0], l[1] + 16]]), fill: "#7a5230" });
      add("polygon", { points: pts([l, r, [r[0], r[1] + 11], [l[0], l[1] + 11]]), fill: "#b9834f" });
    }
    for (const side of [-1, 1]) {
      const line = [];
      for (let y = top; y <= bottom; y += 6) line.push(edge(y, side));
      line.push(edge(bottom, side));
      const out = i => side * lean * (.6 + .4 * Math.sin(Math.PI * i / (line.length - 1)));
      const hand = line.map(([x, y], i) => [x + out(i), y - rail + 16 * Math.sin(Math.PI * i / (line.length - 1))]);
      const cord = (tag, a, width) => { for (const [stroke, w] of [["#8d93ad", width + 2], ["#fff", width]]) add(tag, { ...a, stroke, "stroke-width": w, fill: "none", "stroke-linecap": "round" }); };
      for (let i = 4; i < line.length - 2; i += 5) cord("path", { d: `M${line[i]}L${hand[i]}` }, 1.5);
      cord("polyline", { points: pts(hand) }, 3);
      for (const y of [top, bottom]) {
        const [ex, ey] = edge(y, side), x = ex + side * lean * .6;
        add("rect", { x: x - 6, y: ey - rail - 8, width: 12, height: rail + 24, rx: 3, fill: "#8a5c36" });
        add("ellipse", { cx: x, cy: ey - rail - 8, rx: 6, ry: 3, fill: "#c4925f" });
      }
    }
  }
  addEventListener("resize", draw);
  document.fonts?.ready.then(draw);

  // ---------- platform ----------
  let db = null, room = null, me = null, ready = false;
  async function connect() {
    const use = async n => { try { return window.claude ? await window.claude.use(n) : null; } catch (e) { return null; } };
    const [d, s, u, r] = await Promise.all([use("db"), use("sample"), use("user"), use("room")]);
    db = d; room = r;
    try { me = u && await u.id(); } catch (e) {}
    const signedIn = !!me;
    if (!me) { me = store.get("pid") || "p" + Math.random().toString(36).slice(2, 10); store.set("pid", me); }
    Judge.init(s, db);
    ready = true;
    if (!s) notice("השופט לא זמין בתצוגה הזו, ולכן אי אפשר להגיש מילים. פתחו את הדף ב־claude.ai כשאתם מחוברים.");
    await loadDaily(signedIn);
    if (room) room.onPeers(c => { peers = c.peers; if (mode === "coop") render(); }, () => {});
    render();
  }
  function notice(t) { $("notice").textContent = t || ""; $("notice").hidden = !t; }

  // ---------- dates and the daily pair ----------
  const israelDate = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(d);
  const dayNumber = date => Math.round(Date.parse(date + "T00:00:00Z") / 864e5);
  const gcd = (a, b) => b ? gcd(b, a % b) : a;
  function dailyId(date) {
    const n = PAIRS.length; let step = 17; while (gcd(step, n) !== 1) step++;
    return (dayNumber(date) * step) % n;
  }

  // ---------- state ----------
  const blank = pair => ({ pair, top: [], bottom: [], closer: null, status: "play", rejected: [], rejects: 0, hints: 0, tried: false });
  const fresh = date => ({ date, ...blank(dailyId(date)) });
  let daily = fresh(israelDate()), stats = { played: 0, solved: 0, streak: 0, best: 0, links: 0, last: null };
  let mode = "daily", busy = false, coop = null, code = null, peers = [], unsub = null, shown = new Set(), end = null;

  const userDoc = id => db.collection("data/users/" + me).doc(id);
  let canSave = false;
  async function loadDaily(signedIn) {
    const date = israelDate();
    let saved = store.get("daily");
    stats = store.get("stats") || stats;
    if (db && signedIn) try {
      const [a, b] = await Promise.all([userDoc("daily-" + date).get(), userDoc("stats").get()]);
      canSave = true;
      if (a.exists) saved = JSON.parse(a.data().json);
      if (b.exists) stats = JSON.parse(b.data().json);
    } catch (e) {}
    daily = saved && saved.date === date ? saved : fresh(date);
  }
  let saving = Promise.resolve();
  function saveDaily() {
    store.set("daily", daily); store.set("stats", stats);
    if (!canSave) return;
    const d = JSON.stringify(daily), s = JSON.stringify(stats), date = daily.date;
    saving = saving.then(() => userDoc("daily-" + date).set({ json: d })).then(() => userDoc("stats").set({ json: s })).catch(() => {});
  }

  const state = () => mode === "daily" ? daily : coop;
  const pairOf = s => PAIRS[s.pair];
  const ends = s => {
    const p = pairOf(s);
    return [s.top.length ? s.top[s.top.length - 1].w : p[0], s.bottom.length ? s.bottom[s.bottom.length - 1].w : p[p.length - 1]];
  };
  const chainOf = s => {
    const p = pairOf(s);
    return [p[0], ...s.top.map(l => l.w), ...(s.closer ? [s.closer.w] : []), ...s.bottom.map(l => l.w).reverse(), p[p.length - 1]];
  };
  const count = (n, one, many) => n === 1 ? one : `${n} ${many}`;
  const links = n => count(n, "חוליה אחת", "חוליות");
  const linkCount = s => s.top.length + s.bottom.length + (s.closer ? 1 : 0);
  function score(s, isBest) {
    if (s.status !== "closed") return 0;
    return Math.max(100, 1000 - 90 * (linkCount(s) - 1) - 30 * s.rejects - 150 * s.hints) + (isBest ? 200 : 0);
  }

  // ---------- rendering ----------
  const nameOf = id => coop?.players?.[id]?.name || "שחקן";
  function plank(word, cls, by) {
    const p = el("div", "plank " + cls, word);
    if (by && mode === "coop") p.appendChild(el("small", "", by.map(nameOf).join(" ו")));
    if (cls !== "end" && !shown.has(word)) { p.classList.add("new"); shown.add(word); }
    return p;
  }
  function render() {
    const s = state();
    $("tab-daily").setAttribute("aria-pressed", mode === "daily");
    $("tab-coop").setAttribute("aria-pressed", mode === "coop");
    $("lobby").hidden = !(mode === "coop" && !coop);
    $("game").hidden = !s;
    if (!s) return;
    const p = pairOf(s), up = $("upper"), low = $("lower");
    up.textContent = low.textContent = "";
    up.appendChild(plank(p[0], "end"));
    s.top.forEach(l => up.appendChild(plank(l.w, "", l.by)));
    if (s.closer) up.appendChild(plank(s.closer.w, "", s.closer.by));
    [...s.bottom].reverse().forEach(l => low.appendChild(plank(l.w, "", l.by)));
    low.appendChild(plank(p[p.length - 1], "end"));

    const [a, z] = ends(s), playing = s.status === "play";
    const waiting = mode === "coop" && Object.keys(s.players).length < 2;
    $("form").hidden = !playing;
    $("actions").hidden = !playing;
    $("mid").hidden = !playing && $("msg").hidden;
    $("ask").textContent = waiting ? "מחכים לעוד שחקן. שתפו את קוד החדר." : busy ? "בודקים…" : `קשורה ל„${a}” או ל„${z}”`;
    $("word").disabled = $("send").disabled = busy || !ready || waiting;
    $("hint").disabled = $("giveup").disabled = busy || !ready || waiting;
    const rej = $("rejected"); rej.textContent = "";
    s.rejected.slice(-5).reverse().forEach(r => rej.appendChild(el("li", "", `${r.w}: ${r.why}`)));
    $("history").hidden = !s.rejected.length;
    $("history").querySelector("summary").textContent = `ניסיונות שנדחו (${s.rejected.length})`;
    if (mode === "coop") renderRoom();
    else $("roombar").hidden = true;
    renderEnd(s);
    draw();
  }
  function say(t) { $("msg").textContent = t || ""; $("msg").hidden = !t; if (t) $("mid").hidden = false; draw(); }

  // ---------- end screen, with the shortest bridge ----------
  function chips(words, missing) {
    const ul = el("ul", "chips");
    words.forEach((w, i) => ul.appendChild(el("li", missing && i === words.length - 2 ? "miss" : "", w)));
    return ul;
  }
  const endKey = s => [mode, code, s.round || 0, s.date || "", s.pair, s.status].join("|");
  function renderEnd(s) {
    const box = $("end");
    box.hidden = s.status === "play";
    if (box.hidden) { end = null; return; }
    const k = endKey(s);
    if (!end || end.key !== k) { end = { key: k, best: null, error: null, loading: false }; loadShortest(s, end); }
    const solved = s.status === "closed", best = end.best;
    const found = solved && best && linkCount(s) <= best.chain.length - 2;
    box.textContent = "";
    box.appendChild(el("h2", "", solved ? "הגשר הושלם!" : "הגשר נשאר פתוח"));
    const mine = el("div", "compare");
    mine.appendChild(el("h3", "", (mode === "coop" ? "הגשר של החדר" : "הגשר שלך") + `: ${links(linkCount(s))}${solved ? "" : ", לא נסגר"}`));
    const words = chainOf(s);
    if (!solved) words.splice(s.top.length + 1, 0, "?");
    mine.appendChild(chips(words));
    box.appendChild(mine);
    const short = el("div", "compare");
    if (best) {
      short.appendChild(el("h3", "", `הגשר הקצר ביותר: ${links(best.chain.length - 2)}`));
      short.appendChild(chips(best.chain));
      if (best.more) short.appendChild(el("p", "", "יש עוד דרכים באותו אורך."));
    } else {
      short.appendChild(el("h3", "", "הגשר הקצר ביותר"));
      short.appendChild(el("p", "", end.loading ? "השופט בודק את הדרך הקצרה…" : end.error || "לא נמצאה דרך שעברה את הבדיקה."));
      if (!end.loading) { const r = el("button", "go", "לבדוק שוב"); r.onclick = () => { end = null; render(); }; short.appendChild(r); }
    }
    box.appendChild(short);
    if (found) box.appendChild(el("p", "best", "מצאת את הגשר הקצר ביותר! בונוס 200 נקודות"));
    box.appendChild(el("p", "score", `ניקוד: ${score(s, found)}`));
    if (mode === "daily") {
      box.appendChild(el("p", "", `רצף: ${count(liveStreak(), "יום אחד", "ימים")}. אתגר חדש מחר.`));
      const share = el("button", "go", "שיתוף התוצאה");
      share.onclick = async () => {
        const text = `הגשר ${daily.date}\n${solved ? "🟨".repeat(linkCount(s)) + " " + linkCount(s) + " חוליות" : "לא נסגר"}${found ? " ⭐" : ""}\nניקוד ${score(s, found)} · רצף ${liveStreak()}`;
        try { await navigator.clipboard.writeText(text); share.textContent = "הועתק"; }
        catch (e) { const t = el("textarea"); t.rows = 3; t.value = text; share.replaceWith(t); t.select(); }
      };
      box.appendChild(share);
    } else {
      const personal = Object.keys(s.players).map(id => `${nameOf(id)}: ${[...s.top, ...s.bottom, ...(s.closer ? [s.closer] : [])].filter(l => l.by.includes(id)).length}`);
      box.appendChild(el("p", "", "קרשים לכל שחקן · " + personal.join(" · ")));
      const again = el("button", "go", "סבב חדש");
      again.onclick = newRound;
      box.appendChild(again);
    }
  }
  async function loadShortest(s, job) {
    job.loading = true;
    try {
      job.best = await Judge.shortest(s.pair, pairOf(s), s.status === "closed" ? chainOf(s) : null);
    } catch (e) { job.error = errorText(e); }
    job.loading = false;
    if (end === job) render();
  }

  function errorText(e) {
    if (e?.code === "not_granted") return "כדי לבדוק מילים צריך לאשר לדף להשתמש ב־Claude. טענו את הדף מחדש ואשרו.";
    if (e?.code === "rate_limited") return "יותר מדי בדיקות כרגע. חכו קצת ושלחו שוב. הניסיון לא נספר.";
    if (e?.code === "no_sample") return "השופט לא זמין בתצוגה הזו.";
    if (e?.code === "busy") return "החדר עסוק. שלחו שוב.";
    if (e?.code === "invalid_argument") return "אין לך הרשאת כתיבה בדף. בעלת הדף צריכה לתת הרשאת Contributor.";
    return "הבדיקה נכשלה טכנית. הניסיון לא נספר, שלחו שוב.";
  }

  // ---------- stats ----------
  const yesterday = date => new Date((dayNumber(date) - 1) * 864e5).toISOString().slice(0, 10);
  const liveStreak = () => stats.last === israelDate() || stats.last === yesterday(israelDate()) ? stats.streak : 0;
  function markPlayed() { if (!daily.tried) { daily.tried = true; stats.played++; } }
  function markSolved() {
    stats.streak = stats.last === yesterday(daily.date) ? stats.streak + 1 : 1;
    stats.last = daily.date; stats.solved++; stats.links += linkCount(daily);
    stats.best = Math.max(stats.best, stats.streak);
  }

  // ---------- playing ----------
  function place(s, word, res, by) {
    const link = { w: word, by: [by], at: Date.now() };
    if (res.outcome === "close") { s.closer = link; s.status = "closed"; }
    else if (res.outcome === "top") s.top.push(link);
    else s.bottom.push(link);
  }
  const praise = res => res.outcome === "close" ? "הגשר נסגר!" : res.outcome === "top" ? "קרש נוסף מלמעלה." : "קרש נוסף מלמטה.";

  async function submit(ev) {
    ev.preventDefault();
    if (busy || !ready) return;
    if (mode === "daily" && daily.date !== israelDate()) { daily = fresh(israelDate()); shown.clear(); say("התחלף יום. הנה הזוג החדש."); render(); return; }
    const s = state(), { w, error } = Judge.localCheck($("word").value, chainOf(s));
    if (error) { say(error); return; }
    busy = true; say(""); render();
    try {
      if (mode === "daily") await playDaily(w); else await playCoop(w);
      $("word").value = "";
    } catch (e) { say(errorText(e)); }
    busy = false; render(); $("word").focus();
  }
  async function playDaily(w) {
    const [a, z] = ends(daily);
    const res = await Judge.evaluate(w, a, z, chainOf(daily));
    markPlayed();
    if (res.outcome === "reject") { daily.rejects++; daily.rejected.push({ w, why: res.reason }); say(res.reason); }
    else { place(daily, w, res, me); say(res.outcome === "close" ? "" : praise(res)); if (daily.status === "closed") markSolved(); }
    saveDaily();
  }
  async function hint() {
    const s = state();
    busy = true; say("מחפשים רמז…"); render();
    try {
      const [a, z] = ends(s);
      const h = await Judge.hint(a, z, chainOf(s), pairOf(s).slice(1, -1));
      if (!h) say("לא נמצא רמז שעובר את הבדיקה. נסו שוב.");
      else {
        if (mode === "daily") { markPlayed(); daily.hints++; saveDaily(); }
        else await withRoom(code, r => { r.hints++; });
        say(`רמז: נסו את „${h.word}”, ליד „${h.near}”.`);
      }
    } catch (e) { say(errorText(e)); }
    busy = false; render();
  }
  let armed = 0;
  async function giveUp() {
    if (Date.now() - armed > 4000) { armed = Date.now(); say(mode === "daily" ? "ויתור קוטע את הרצף. לחצו שוב על „ויתור” לאישור." : "לחצו שוב על „ויתור” כדי להצביע בעד ויתור."); return; }
    armed = 0; say("");
    if (mode === "daily") { markPlayed(); daily.status = "gaveup"; stats.streak = 0; saveDaily(); render(); return; }
    try {
      await withRoom(code, r => {
        if (r.status !== "play") return false;
        if (!r.votes.includes(me)) r.votes.push(me);
        const on = online(r), yes = r.votes.filter(id => on.includes(id)).length;
        if (yes * 2 > on.length) r.status = "gaveup";
      });
    } catch (e) { say(errorText(e)); }
  }

  // ---------- rooms ----------
  const online = r => {
    if (!room) return Object.keys(r.players);
    const here = new Set(peers.filter(p => p.presence?.code === code).map(p => p.presence.pid));
    here.add(me);
    return Object.keys(r.players).filter(id => here.has(id));
  };
  // Read-modify-write under a short lease, so simultaneous submissions don't overwrite each other.
  let queue = Promise.resolve();
  function withRoom(c, fn) {
    const job = queue.then(async () => {
      const lock = db.doc("locks/" + c);
      for (let i = 0; i < 20; i++) {
        if ((await lock.acquire({ holder: me, ttlMs: 1500 })).acquired) {
          const snap = await db.doc("rooms/" + c).get();
          if (!snap.exists) throw { code: "missing" };
          const r = JSON.parse(snap.data().json);
          if (fn(r) !== false) await db.doc("rooms/" + c).set({ json: JSON.stringify(r) });
          return r;
        }
        await sleep(300 + Math.random() * 300);
      }
      throw { code: "busy" };
    });
    queue = job.catch(() => {});
    return job;
  }
  async function playCoop(w) {
    const started = Date.now(), round = coop.round;
    for (let attempt = 0; attempt < 3; attempt++) {
      const s = coop;
      const all = [...s.top, ...s.bottom, ...(s.closer ? [s.closer] : [])];
      const twin = all.find(l => l.w === w);
      if (twin && twin.at >= started) {
        await withRoom(code, r => { const l = [...r.top, ...r.bottom, r.closer].find(l => l && l.w === w); if (l && !l.by.includes(me)) l.by.push(me); });
        say("שניכם הגשתם את אותה מילה. הקרדיט משותף."); return;
      }
      if (s.round !== round || s.status !== "play") { say("הסבב כבר הסתיים."); return; }
      const [a, z] = ends(s);
      const res = await Judge.evaluate(w, a, z, chainOf(s));
      let stale = false;
      await withRoom(code, r => {
        const [a2, z2] = ends(r);
        const l = [...r.top, ...r.bottom, r.closer].find(l => l && l.w === w);
        if (l) { if (l.at >= started && !l.by.includes(me)) l.by.push(me); else return false; }
        else if (r.round !== round || r.status !== "play") return false;
        else if (a2 !== a || z2 !== z) { stale = true; coop = r; return false; }
        else if (res.outcome === "reject") { r.rejects++; r.rejected = [...r.rejected, { w, why: res.reason }].slice(-12); }
        else place(r, w, res, me);
      });
      if (!stale) { say(res.outcome === "reject" ? res.reason : res.outcome === "close" ? "" : praise(res)); return; }
    }
    say("הגשר השתנה תוך כדי בדיקה. שלחו שוב.");
  }
  function renderRoom() {
    const bar = $("roombar"); bar.hidden = false; bar.textContent = "";
    const head = el("div", "row");
    head.appendChild(el("h2", "", "חדר " + code));
    const copy = el("button", "", "העתקת הקוד");
    copy.onclick = async () => { try { await navigator.clipboard.writeText(code); copy.textContent = "הועתק"; } catch (e) { copy.textContent = code; } };
    const leave = el("button", "", "יציאה"); leave.onclick = leaveRoom;
    head.append(copy, leave);
    const on = online(coop);
    bar.append(head, el("div", "", Object.keys(coop.players).map(id => (on.includes(id) ? "🟢 " : "⚪ ") + nameOf(id)).join("  ")));
    if (coop.status === "play" && coop.votes.length) bar.appendChild(el("div", "", `בעד ויתור: ${coop.votes.length} מתוך ${on.length}`));
  }
  function randomPair(used) {
    let pool = PAIRS.map((_, i) => i).filter(i => !used.includes(i) && i !== dailyId(israelDate()));
    if (!pool.length) pool = PAIRS.map((_, i) => i).filter(i => i !== dailyId(israelDate()));
    return pool[Math.floor(Math.random() * pool.length)];
  }
  const newBoard = (pair) => ({ ...blank(pair), votes: [] });
  async function newRound() {
    try {
      await withRoom(code, r => {
        if (r.status === "play") return false;
        const pair = randomPair(r.used);
        Object.assign(r, newBoard(pair), { round: r.round + 1, used: [...r.used, pair] });
      });
      shown.clear(); say("");
    } catch (e) { say(errorText(e)); }
  }
  function myName() {
    const n = $("name").value.trim();
    if (!n) { notice("כתבו שם תצוגה כדי להיכנס לחדר."); return null; }
    if (!db) { notice("המצב השיתופי צריך חיבור ל־claude.ai. בתצוגה הזו הוא לא זמין."); return null; }
    store.set("name", n); notice(""); return n;
  }
  async function createRoom() {
    const name = myName(); if (!name) return;
    const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const c = Array.from({ length: 5 }, () => abc[Math.floor(Math.random() * abc.length)]).join("");
    const pair = randomPair([]);
    try {
      await db.doc("rooms/" + c).set({ json: JSON.stringify({ round: 1, used: [pair], players: { [me]: { name } }, ...newBoard(pair) }) });
      enter(c);
    } catch (e) { notice(errorText(e)); }
  }
  async function joinRoom() {
    const name = myName(); if (!name) return;
    const c = $("code").value.trim().toUpperCase();
    if (!/^[A-Z0-9]{5}$/.test(c)) { notice("קוד חדר הוא 5 אותיות ומספרים."); return; }
    try { await withRoom(c, r => { r.players[me] = { name }; }); enter(c); }
    catch (e) { notice(e.code === "missing" ? "לא נמצא חדר עם הקוד הזה." : errorText(e)); }
  }
  function enter(c) {
    code = c; shown.clear(); say(""); store.set("room", c);
    if (room) room.presence({ code: c, pid: me }).catch(() => {});
    unsub = db.doc("rooms/" + c).onSnapshot(snap => {
      if (!snap.exists) return;
      coop = JSON.parse(snap.data().json);
      if (mode === "coop") render();
    }, () => notice("החיבור לחדר נותק. צאו והצטרפו שוב."));
  }
  function leaveRoom() {
    if (unsub) unsub();
    unsub = null; coop = null; code = null; shown.clear(); say("");
    if (room) room.presence({ code: null }).catch(() => {});
    render();
  }

  // ---------- dialogs ----------
  function dialog(title, lines) {
    const b = $("dlg-body"); b.textContent = "";
    b.appendChild(el("h2", "", title));
    lines.forEach(l => b.appendChild(el("p", "", l)));
    $("dlg").showModal();
  }
  const help = () => dialog("איך משחקים", [
    "מחברים בין המילה העליונה לתחתונה. כל קרש הוא מילה אחת שקשורה לקצה העליון או לקצה התחתון. מילה שקשורה לשניהם סוגרת את הגשר.",
    "דוגמה: כלב קשור לקולר, אבל קולר לא קשור למנורה. לכן „קולר” יתווסף ליד „כלב” ולא יסגור את הגשר.",
    "הקרבה נמדדת בקפדנות. קשר רופף או אסוציאציה רחוקה לא מספיקים, ומילה עם הרבה משמעויות היא פחות קרובה ממה שנדמה.",
    "המילה חייבת להיות קיימת בעברית, בכתיב תקין, וקשורה. בלי שמות פרטיים, ביטויים או ראשי תיבות, ובלי חזרה על מילה שכבר על הגשר.",
    "פחות קרשים, פחות דחיות ובלי רמזים: יותר נקודות. בסיום תראו גם את הגשר הקצר ביותר."
  ]);
  const showStats = () => dialog("הנתונים שלי", [
    `ימים שהושלמו: ${stats.solved}`, `רצף נוכחי: ${liveStreak()}`, `רצף שיא: ${stats.best}`,
    `ממוצע חוליות: ${stats.solved ? (stats.links / stats.solved).toFixed(1) : "-"}`,
    `אחוז השלמה: ${stats.played ? Math.round(100 * stats.solved / stats.played) + "%" : "-"}`
  ]);

  $("form").addEventListener("submit", submit);
  $("hint").onclick = hint;
  $("giveup").onclick = giveUp;
  $("tab-daily").onclick = () => { mode = "daily"; shown.clear(); say(""); render(); };
  $("tab-coop").onclick = () => { mode = "coop"; shown.clear(); say(""); render(); };
  $("create").onclick = createRoom;
  $("join").onclick = joinRoom;
  $("btn-help").onclick = help;
  $("btn-stats").onclick = showStats;
  $("name").value = store.get("name") || "";
  $("code").value = store.get("room") || "";

  window.claude?.hot?.snapshot(() => ({ mode, draft: $("word").value, code }));
  const boot = d => {
    render();
    connect().then(() => {
      if (d.mode) mode = d.mode;
      if (d.draft) $("word").value = d.draft;
      if (d.code && db) enter(d.code);
      render();
    });
  };
  window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});
})();
