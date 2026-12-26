(function () {
  "use strict";

  const SUBJECT_DEFS = [
    { id: "geo", label: "🌍 地理", badge: "地理" },
    { id: "his", label: "🏛️ 歷史", badge: "歷史" }
  ];

  const BOOK_DEFS = [
    { id: "b1", label: "國一上（第 1 冊）", badge: "國一上", desc: { geo: "臺灣自然地理：位置地圖、地形、海域、氣候與水文。", his: "臺灣史（上）：史前文化、大航海時代與清帝國時期。" }, enabled: true },
    { id: "b2", label: "國一下（第 2 冊）", badge: "國一下", desc: { geo: "臺灣人文地理：人口、多元文化、一二三級產業、聚落交通與區域差異。", his: "臺灣史（下）：日治時期統治經濟文化、戰後政治外交與經濟社會變遷。" }, enabled: true },
    { id: "b3", label: "國二上（第 3 冊）", badge: "國二上", desc: { geo: "中國與東北亞：中國自然人文產業與日本、朝鮮半島。", his: "中國史（上）：商周至隋唐、宋元、明清帝國與晚清變革。" }, enabled: true },
    { id: "b4", label: "國二下（第 4 冊）", badge: "國二下", desc: { geo: "亞洲與非洲：東南亞、南亞、西亞北非與漠南非洲。", his: "中國與東亞史（下）：中華民國早期、抗戰內戰、中共發展與當代東亞。" }, enabled: true },
    { id: "b5", label: "國三上（第 5 冊）", badge: "國三上", desc: { geo: "世界地理（上）：歐洲、俄羅斯、北美洲、中南美洲、大洋洲、兩極與全球氣候變遷。", his: "世界史（上）：亞非古文明、希臘羅馬、普世宗教、文藝復興與宗改、大航海、科學啟蒙與工業革命。" }, enabled: true },
    { id: "b6", label: "國三下（第 6 冊）", badge: "國三下", desc: { geo: "臺灣在地特色：臺灣地名文化與農業食品安全。", his: "現代世界史：美國獨立、法國大革命、一戰、戰間期與二戰、冷戰與多元世局。" }, enabled: true }
  ];

  const STORAGE_KEY = "soc_shuati_9a_v1";
  const ACTIVE_SUBJ_KEY = "soc_shuati_active_subj";
  const ACTIVE_BOOK_KEY = "soc_shuati_active_book";
  const API_KEY_STORAGE = "shuati_gemini_api_key";

  /* ===== 會員帳號 + 雲端同步（與英文學習網同一組帳號） ===== */
  const SUPABASE_URL = "https://cpjkraxbvdhnvjggophz.supabase.co";
  const SUPABASE_ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNwamtyYXhidmRobnZqZ2dvcGh6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIxMjkzMjcsImV4cCI6MjA5NzcwNTMyN30.M2NXDpSLT29uIChIDtAVbpL8o5oGJK3BpGgr9L8Vp1s";
  const CLOUD = !!(SUPABASE_URL && SUPABASE_ANON && SUPABASE_URL.indexOf("http") === 0);
  const APPID = "shuati_social";
  const SKEY = "eg_session_v1";
  let SESSION = loadSession();
  let cloudSyncTimer = null;
  let acctStatusMsg = "";
  let acctStatusKind = "";
  let syncingCloud = false;

  function loadSession() {
    try { return JSON.parse(localStorage.getItem(SKEY) || "null"); } catch (_) { return null; }
  }
  function saveSession(s) {
    SESSION = s;
    try {
      if (s) localStorage.setItem(SKEY, JSON.stringify(s));
      else localStorage.removeItem(SKEY);
    } catch (_) {}
    updateTopAcctBtn();
  }
  function loggedIn() { return !!(SESSION && SESSION.user); }
  function userEmail() { return loggedIn() ? SESSION.user.email : ""; }
  function toEmail(a) { a = (a || "").trim(); return a.indexOf("@") >= 0 ? a : a + "@class.app"; }
  function acctName() { return userEmail().replace("@class.app", ""); }
  function escHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
  }

  async function sb(path, opts) {
    opts = opts || {};
    const h = Object.assign({ apikey: SUPABASE_ANON, "Content-Type": "application/json" }, opts.headers || {});
    if (SESSION && SESSION.access_token && !opts.noauth) h.Authorization = "Bearer " + SESSION.access_token;
    const r = await fetch(SUPABASE_URL + path, Object.assign({}, opts, { headers: h }));
    const t = await r.text();
    let j = null;
    try { j = t ? JSON.parse(t) : null; } catch (_) {}
    if (!r.ok) throw new Error((j && (j.msg || j.error_description || j.error || j.message)) || ("HTTP " + r.status));
    return j;
  }
  function setAuth(j) {
    if (j && j.access_token) {
      saveSession({
        access_token: j.access_token,
        refresh_token: j.refresh_token,
        expires_at: Date.now() + ((j.expires_in || 3600) * 1000),
        user: j.user
      });
    }
  }
  async function doSignUp(e, p) {
    const j = await sb("/auth/v1/signup", { method: "POST", noauth: true, body: JSON.stringify({ email: toEmail(e), password: p }) });
    setAuth(j);
    return j;
  }
  async function doSignIn(e, p) {
    const j = await sb("/auth/v1/token?grant_type=password", { method: "POST", noauth: true, body: JSON.stringify({ email: toEmail(e), password: p }) });
    setAuth(j);
    return j;
  }
  async function doRefresh() {
    if (!SESSION || !SESSION.refresh_token) return false;
    try {
      const j = await sb("/auth/v1/token?grant_type=refresh_token", { method: "POST", noauth: true, body: JSON.stringify({ refresh_token: SESSION.refresh_token }) });
      setAuth(j);
      return true;
    } catch (_) {
      saveSession(null);
      return false;
    }
  }
  async function authOK() {
    if (!SESSION) return false;
    if (SESSION.expires_at - Date.now() < 60000) {
      if (!(await doRefresh())) return false;
    }
    return loggedIn();
  }
  async function cloudLoad() {
    if (!(await authOK())) return null;
    const j = await sb("/rest/v1/mistakes?select=data&user_id=eq." + SESSION.user.id + "&app=eq." + APPID);
    return (j && j[0] && j[0].data) || null;
  }
  async function cloudSave(data) {
    if (!(await authOK())) return;
    await sb("/rest/v1/mistakes?on_conflict=user_id,app", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ user_id: SESSION.user.id, app: APPID, data, updated_at: new Date().toISOString() })
    });
  }

  function mergeCloudState(local, remote) {
    if (!remote || typeof remote !== "object" || Array.isArray(remote)) return local;
    const mergedRecords = Object.assign({}, remote.records || {});
    for (const [id, rec] of Object.entries(local.records || {})) {
      const rRec = mergedRecords[id];
      if (!rRec || (rec.ts || 0) >= (rRec.ts || 0)) mergedRecords[id] = rec;
    }
    const wSet = new Set([...(local.wrongIds || []), ...(remote.wrongIds || [])]);
    const wrongIds = [...wSet].filter((id) => mergedRecords[id]?.c !== 1);
    const bookmarkIds = [...new Set([...(local.bookmarkIds || []), ...(remote.bookmarkIds || [])])];
    return {
      records: mergedRecords,
      wrongIds,
      bookmarkIds,
      streak: Math.max(Number(local.streak) || 0, Number(remote.streak) || 0),
      persona: PERSONAS[local.persona] ? local.persona : (PERSONAS[remote.persona] ? remote.persona : "humorous")
    };
  }

  function scheduleCloudSync() {
    if (!CLOUD || !loggedIn()) return;
    clearTimeout(cloudSyncTimer);
    cloudSyncTimer = setTimeout(() => {
      cloudSave(state).catch(() => {});
    }, 1200);
  }

  async function syncDown(showFeedback = false) {
    if (!CLOUD || !loggedIn()) return;
    syncingCloud = true;
    if (showFeedback) { acctStatusMsg = "雲端同步中…"; acctStatusKind = ""; render(); }
    try {
      const remote = await cloudLoad();
      if (remote) {
        state = mergeCloudState(state, remote);
        saveStateLocal();
      }
      await cloudSave(state);
      if (showFeedback) {
        acctStatusMsg = "已與雲端同步完成！";
        acctStatusKind = "ok";
      }
    } catch (e) {
      if (showFeedback) {
        acctStatusMsg = "同步失敗：" + e.message;
        acctStatusKind = "bad";
      }
    } finally {
      syncingCloud = false;
      updateTopAcctBtn();
      render();
    }
  }

  function updateTopAcctBtn() {
    const btn = document.getElementById("acct-top-btn");
    if (!btn) return;
    if (!CLOUD) { btn.hidden = true; return; }
    btn.hidden = false;
    btn.textContent = loggedIn() ? `👤 ${acctName()} ✓` : "👤 登入雲端";
  }

  const PERSONAS = {
    humorous: {
      label: "😎 幽默熱血名師",
      promptStyle: "你是一位幽默、熱血、很懂台灣國中學生的社會科（地理歷史）王牌家教老師，說話生動親切、擅長用因果故事與口訣幫助記憶。"
    },
    warm: {
      label: "🥰 溫柔暖心助教",
      promptStyle: "你是一位溫柔、超有耐心的社會科暖心學姊助教，會一步一步帶著學生釐清地圖線索、時間軸與史料關鍵字。"
    },
    coach: {
      label: "🔥 會考速攻教練",
      promptStyle: "你是一位精準俐落的國中會考社會科速攻總教練，直指核心考點、題幹關鍵字與消去法破題。"
    }
  };

  window.SOC_MANIFESTS = window.SOC_MANIFESTS || {};
  window.SOC_BANKS = window.SOC_BANKS || {};
  if (window.SOC_MANIFESTS.geo && !window.SOC_MANIFESTS.b5_geo) window.SOC_MANIFESTS.b5_geo = window.SOC_MANIFESTS.geo;
  if (window.SOC_MANIFESTS.his && !window.SOC_MANIFESTS.b5_his) window.SOC_MANIFESTS.b5_his = window.SOC_MANIFESTS.his;
  window.SOC_BANKS.geo = window.SOC_BANKS.geo || {};
  window.SOC_BANKS.his = window.SOC_BANKS.his || {};
  window.SOC_BANKS.b5_geo = window.SOC_BANKS.geo;
  window.SOC_BANKS.b5_his = window.SOC_BANKS.his;

  const Q_MAP = new Map();
  const loadingPromises = new Map();
  const manifestPromises = new Map();
  const sessionAns = new Map();
  const chatHist = new Map();

  let activeSubj = (() => {
    try {
      const s = localStorage.getItem(ACTIVE_SUBJ_KEY);
      if (s === "geo" || s === "his") return s;
    } catch (_) {}
    return "geo";
  })();

  let activeBook = (() => {
    try {
      const b = localStorage.getItem(ACTIVE_BOOK_KEY);
      if (BOOK_DEFS.some((x) => x.id === b && x.enabled)) return b;
    } catch (_) {}
    return "b5";
  })();

  let state = loadState();
  let subView = "lobby"; // lobby | quiz | review
  let reviewMode = "wrong"; // wrong | bookmark | diag

  /* 章節診斷：方塊卡片＋可選冊別（2026-12-21） */
  let diagBook = null, diagSubj = null;
  function diagRender(host, o) {
    if (!document.getElementById("diag-css")) {
      const st = document.createElement("style"); st.id = "diag-css";
      st.textContent = `.dgrow{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 4px;align-items:center}
.dglab{font-size:.84rem;font-weight:800;color:var(--muted,#64748b);margin-right:2px}
.dgchip{font:inherit;font-size:.86rem;font-weight:800;padding:6px 12px;border-radius:99px;border:1.5px solid var(--line,#cbd5e1);background:var(--card,#fff);color:var(--ink,#0f172a);cursor:pointer}
.dgchip small{font-weight:700;color:var(--muted,#64748b);margin-left:3px}
.dgchip.on{background:var(--brand,#2563eb);border-color:var(--brand,#2563eb);color:#fff}.dgchip.on small{color:rgba(255,255,255,.85)}
.dgsum{font-size:.85rem;color:var(--muted,#64748b);margin:6px 0 8px}
.dgcards{display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:10px;margin:6px 0 10px}
.dgcard{text-align:left;font:inherit;color:var(--ink,#0f172a);background:var(--card,#fff);border:2px solid var(--line,#cbd5e1);border-radius:16px;padding:12px 13px;cursor:pointer;display:flex;flex-direction:column;gap:7px;transition:transform .15s,border-color .15s}
.dgcard:hover{transform:translateY(-1px);border-color:var(--brand,#2563eb)}
.dgcard .dgt{display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:.8rem;font-weight:800;color:var(--muted,#64748b)}
.dgcard .dgti{font-size:1rem;font-weight:900;line-height:1.35}
.dgs{padding:2px 8px;border-radius:99px;white-space:nowrap;background:var(--surface-muted,rgba(148,163,184,.18))}
.dgcard.lv3{border-color:color-mix(in srgb,#16a34a 55%,var(--line,#cbd5e1))}.dgcard.lv3 .dgs{background:rgba(22,163,74,.16);color:#16a34a}
.dgcard.lv2{border-color:color-mix(in srgb,#d97706 55%,var(--line,#cbd5e1))}.dgcard.lv2 .dgs{background:rgba(217,119,6,.16);color:#d97706}
.dgcard.lv1{border-color:color-mix(in srgb,#dc2626 55%,var(--line,#cbd5e1))}.dgcard.lv1 .dgs{background:rgba(220,38,38,.14);color:#dc2626}
.dgbar{display:flex;height:9px;border-radius:99px;overflow:hidden;background:var(--line,#e2e8f0)}
.dgbar i{display:block;height:100%;background:#94a3b8}.lv3 .dgbar i{background:#22c55e}.lv2 .dgbar i{background:#f59e0b}.lv1 .dgbar i{background:#ef4444}
.dgn{display:flex;justify-content:space-between;font-size:.82rem;font-weight:700;color:var(--muted,#64748b)}
@media (prefers-color-scheme:dark){.dgcard.lv3 .dgs{color:#4ade80}.dgcard.lv2 .dgs{color:#fbbf24}.dgcard.lv1 .dgs{color:#f87171}}
:root[data-theme=dark] .dgcard.lv3 .dgs,html.dark .dgcard.lv3 .dgs{color:#4ade80}`;
      document.head.appendChild(st);
    }
    const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    const row = (lab, items, fn) => {
      const r = document.createElement("div"); r.className = "dgrow";
      r.innerHTML = `<span class="dglab">${lab}</span>` + items.map((b) => `<button type="button" class="dgchip${b.on ? " on" : ""}" data-id="${b.id}">${esc(b.label)}${b.n ? `<small>${b.n}</small>` : ""}</button>`).join("");
      r.querySelectorAll(".dgchip").forEach((c) => c.addEventListener("click", () => fn(c.dataset.id)));
      host.appendChild(r);
    };
    if (o.subjs) row("科目", o.subjs, o.onSubj);
    row("冊別", o.books, o.onBook);
    let td = 0, tr = 0;
    o.chapters.forEach((ch) => { td += o.done[ch.id] || 0; tr += o.right[ch.id] || 0; });
    const sum = document.createElement("p"); sum.className = "dgsum";
    sum.textContent = td ? `這一冊已刷 ${td} 題，答對率 ${Math.round((tr / td) * 100)}%｜🟢 80% 以上已掌握　🟡 60～79% 可再加強　🔴 未滿 60% 優先複習｜點卡片直接加強練習那一章` : "這一冊還沒刷過題目｜點卡片就能開始練那一章";
    host.appendChild(sum);
    if (!o.chapters.length) { const p = document.createElement("p"); p.className = "dgsum"; p.textContent = "這一冊沒有章節資料。"; host.appendChild(p); return; }
    const grid = document.createElement("div"); grid.className = "dgcards";
    for (const ch of o.chapters) {
      const d = o.done[ch.id] || 0, ok = o.right[ch.id] || 0, acc = d ? Math.round((ok / d) * 100) : null;
      const lv = acc === null ? 0 : acc >= 80 ? 3 : acc >= 60 ? 2 : 1;
      const stt = ["⚪ 尚未作答", "🔴 優先複習", "🟡 可再加強", "🟢 已掌握"][lv];
      const prog = ch.total ? Math.min(100, (d / ch.total) * 100) : 0;
      const c = document.createElement("button"); c.type = "button"; c.className = "dgcard lv" + lv; c.title = "點一下加強練習這一章";
      c.innerHTML = `<div class="dgt"><span>${esc(ch.icon || "")} ${esc(ch.code || "")}</span><span class="dgs">${stt}</span></div><div class="dgti">${esc(ch.title || "")}</div><span class="dgbar"><i style="width:${prog.toFixed(1)}%"></i></span><div class="dgn"><span>已刷 ${d} / ${ch.total ?? "?"}</span><span>${acc === null ? "" : "答對率 " + acc + "%"}</span></div>`;
      c.addEventListener("click", () => o.onStart(ch));
      grid.appendChild(c);
    }
    host.appendChild(grid);
  }
  let queue = [];
  let queueTitle = "";
  let curIdx = 0;

  let filterSources = new Set(getCategories(activeBook, activeSubj).map((c) => c.id));
  let filterDiffs = new Set(["易", "中", "難"]);
  let filterLimit = 20;
  let filterUnseenFirst = true;

  let searchQuery = "";
  let searchScope = "book"; // book | all
  let searchResults = [];
  let searchLoading = false;
  let searchDone = false;

  function keyOf(bookId = activeBook, subjId = activeSubj) {
    return `${bookId}_${subjId}`;
  }
  function getSubjDef(id = activeSubj) {
    return SUBJECT_DEFS.find((s) => s.id === id) || SUBJECT_DEFS[0];
  }
  function getBookDef(id = activeBook) {
    return BOOK_DEFS.find((b) => b.id === id) || BOOK_DEFS[4];
  }
  function getManifest(bookId = activeBook, subjId = activeSubj) {
    const k = keyOf(bookId, subjId);
    return window.SOC_MANIFESTS[k] || (bookId === "b5" ? window.SOC_MANIFESTS[subjId] : null) || { chapters: [], categories: [], subtopicKB: {}, totalQuestions: 0 };
  }
  function getChapters(bookId = activeBook, subjId = activeSubj) {
    return getManifest(bookId, subjId).chapters || [];
  }
  function getCategories(bookId = activeBook, subjId = activeSubj) {
    return getManifest(bookId, subjId).categories || [];
  }
  function getBank(bookId = activeBook, subjId = activeSubj) {
    const k = keyOf(bookId, subjId);
    if (bookId === "b5") {
      window.SOC_BANKS[subjId] = window.SOC_BANKS[subjId] || {};
      window.SOC_BANKS[k] = window.SOC_BANKS[subjId];
      return window.SOC_BANKS[subjId];
    }
    window.SOC_BANKS[k] = window.SOC_BANKS[k] || {};
    return window.SOC_BANKS[k];
  }
  function getSubtopicKB(bookId, subjId, subCode) {
    return getManifest(bookId, subjId).subtopicKB?.[subCode] || null;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return {
          records: p.records || {},
          wrongIds: Array.isArray(p.wrongIds) ? p.wrongIds : [],
          bookmarkIds: Array.isArray(p.bookmarkIds) ? p.bookmarkIds : [],
          streak: Number(p.streak) || 0,
          persona: PERSONAS[p.persona] ? p.persona : "humorous"
        };
      }
    } catch (_) {}
    return { records: {}, wrongIds: [], bookmarkIds: [], streak: 0, persona: "humorous" };
  }

  function saveStateLocal() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
  }

  function saveState() {
    saveStateLocal();
    scheduleCloudSync();
  }

  function getApiKey() {
    try { return (localStorage.getItem(API_KEY_STORAGE) || "").trim(); } catch (_) { return ""; }
  }

  function ensureManifestLoaded(bookId, subjId) {
    const k = keyOf(bookId, subjId);
    if (window.SOC_MANIFESTS[k] || (bookId === "b5" && window.SOC_MANIFESTS[subjId])) {
      return Promise.resolve(getManifest(bookId, subjId));
    }
    if (manifestPromises.has(k)) return manifestPromises.get(k);
    const p = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = bookId === "b5" ? `./data/${subjId}_manifest.js` : `./data/${k}_manifest.js`;
      s.onload = () => {
        if (bookId === "b5" && window.SOC_MANIFESTS[subjId]) window.SOC_MANIFESTS[k] = window.SOC_MANIFESTS[subjId];
        resolve(getManifest(bookId, subjId));
      };
      s.onerror = () => reject(new Error(`${k} 目錄載入失敗`));
      document.head.appendChild(s);
    });
    manifestPromises.set(k, p);
    return p;
  }

  function preloadEnabledManifests() {
    const jobs = [];
    for (const b of BOOK_DEFS) {
      if (!b.enabled) continue;
      for (const s of SUBJECT_DEFS) jobs.push(ensureManifestLoaded(b.id, s.id).catch(() => null));
    }
    Promise.all(jobs).then(() => {
      const cats = getCategories(activeBook, activeSubj);
      if (filterSources.size === 0 && cats.length) filterSources = new Set(cats.map((c) => c.id));
      if (subView === "lobby") render();
    });
  }

  function ensureChapterLoaded(bookId, subjId, chId) {
    const bank = getBank(bookId, subjId);
    if (bank[chId]) {
      for (const q of bank[chId]) {
        if (!q.bookId) q.bookId = bookId;
        Q_MAP.set(q.id, q);
      }
      return Promise.resolve(bank[chId]);
    }
    const loadKey = `${bookId}:${subjId}:${chId}`;
    if (loadingPromises.has(loadKey)) return loadingPromises.get(loadKey);
    const p = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = bookId === "b5" ? `./data/${subjId}_${chId}.js` : `./data/${bookId}_${subjId}_${chId}.js`;
      s.onload = () => {
        const arr = getBank(bookId, subjId)[chId] || [];
        for (const q of arr) {
          if (!q.bookId) q.bookId = bookId;
          Q_MAP.set(q.id, q);
        }
        resolve(arr);
      };
      s.onerror = () => reject(new Error("題庫載入失敗"));
      document.head.appendChild(s);
    });
    loadingPromises.set(loadKey, p);
    return p;
  }

  async function switchSubject(subjId) {
    if (subjId === activeSubj) return;
    await ensureManifestLoaded(activeBook, subjId).catch(() => null);
    activeSubj = subjId;
    try { localStorage.setItem(ACTIVE_SUBJ_KEY, subjId); } catch (_) {}
    filterSources = new Set(getCategories(activeBook, subjId).map((c) => c.id));
    subView = "lobby";
    render();
  }

  async function switchBook(bookId) {
    const def = BOOK_DEFS.find((b) => b.id === bookId && b.enabled);
    if (!def || bookId === activeBook) return;
    await ensureManifestLoaded(bookId, activeSubj).catch(() => null);
    activeBook = bookId;
    try { localStorage.setItem(ACTIVE_BOOK_KEY, bookId); } catch (_) {}
    filterSources = new Set(getCategories(bookId, activeSubj).map((c) => c.id));
    subView = "lobby";
    render();
  }

  function estimateMatchCount() {
    const m = getManifest(activeBook, activeSubj);
    const cats = getCategories(activeBook, activeSubj);
    const chs = getChapters(activeBook, activeSubj);
    const bank = getBank(activeBook, activeSubj);
    if (!filterSources.size || !filterDiffs.size) return 0;
    if (filterSources.size === cats.length && filterDiffs.size === 3) return m.totalQuestions || 0;
    let sum = 0;
    for (const ch of chs) {
      if (bank[ch.id]) {
        sum += bank[ch.id].filter((q) => filterSources.has(q.sourceType) && filterDiffs.has(q.diff)).length;
      } else {
        const sCnt = Object.entries(ch.sources || {}).filter(([k]) => filterSources.has(k)).reduce((a, [, v]) => a + v, 0);
        const dRatio = Object.entries(ch.diffs || {}).filter(([k]) => filterDiffs.has(k)).reduce((a, [, v]) => a + v, 0) / Math.max(1, ch.total);
        sum += Math.round(sCnt * dRatio);
      }
    }
    return sum;
  }

  function packSessionQuestions(pool, limit, unseenFirst) {
    const units = [];
    const gMap = new Map();
    for (const q of pool) {
      if (q.isGroup && q.groupId) {
        if (!gMap.has(q.groupId)) {
          const u = { items: [], unseen: false };
          gMap.set(q.groupId, u);
          units.push(u);
        }
        const u = gMap.get(q.groupId);
        u.items.push(q);
        if (!state.records[q.id]) u.unseen = true;
      } else {
        units.push({ items: [q], unseen: !state.records[q.id] });
      }
    }
    const shuf = (a) => {
      const c = [...a];
      for (let i = c.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [c[i], c[j]] = [c[j], c[i]];
      }
      return c;
    };
    const ord = unseenFirst
      ? [...shuf(units.filter((u) => u.unseen)), ...shuf(units.filter((u) => !u.unseen))]
      : shuf(units);
    const out = [];
    for (const u of ord) {
      if (out.length >= limit) break;
      for (const it of u.items) out.push(it);
    }
    return out;
  }

  async function startFilteredQuiz({ bookId = activeBook, subjId = activeSubj, chIds, subCode = null, forceSource = null, titlePrefix }) {
    const effSrc = forceSource ? new Set([forceSource]) : filterSources;
    if (!effSrc.size || !filterDiffs.size) {
      alert("請先勾選至少一種「題本來源」與「難易度」！");
      return;
    }
    await ensureManifestLoaded(bookId, subjId);
    await Promise.all(chIds.map((id) => ensureChapterLoaded(bookId, subjId, id)));
    const bank = getBank(bookId, subjId);
    const pool = [];
    for (const cid of chIds) {
      for (const q of bank[cid] || []) {
        if (subCode && q.subCode !== subCode) continue;
        if (!effSrc.has(q.sourceType)) continue;
        if (!filterDiffs.has(q.diff)) continue;
        pool.push(q);
      }
    }
    if (!pool.length) {
      alert("此篩選範圍內沒有對應題目，請放寬題源或難度條件！");
      return;
    }
    queue = packSessionQuestions(pool, filterLimit, filterUnseenFirst);
    queueTitle = `${titlePrefix}（共 ${queue.length} 題）`;
    curIdx = 0;
    sessionAns.clear();
    subView = "quiz";
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function render() {
    const root = document.getElementById("app-root");
    if (!root) return;
    root.replaceChildren();

    const subnav = document.createElement("div");
    subnav.className = "subnav";
    const wrongCnt = state.wrongIds.length;
    const totalAllBooks = BOOK_DEFS.filter((b) => b.enabled).reduce((acc, b) => {
      const g = getManifest(b.id, "geo").totalQuestions || 0;
      const h = getManifest(b.id, "his").totalQuestions || 0;
      return acc + g + h;
    }, 0);
    subnav.innerHTML = `
      <div class="tabs">
        <button type="button" class="tab-btn ${subView === "lobby" ? "active" : ""}" data-view="lobby">🏠 題本大廳</button>
        <button type="button" class="tab-btn ${subView === "quiz" ? "active" : ""}" data-view="quiz">✍️ 作答練習</button>
        <button type="button" class="tab-btn ${subView === "review" ? "active" : ""}" data-view="review">
          📕 錯題本與診斷${wrongCnt ? `<span class="badge-cnt">${wrongCnt}</span>` : ""}
        </button>
      </div>
      <span style="font-size:0.8rem;color:var(--muted)">已匯入題庫總計：${totalAllBooks.toLocaleString()} 題</span>
    `;
    subnav.querySelectorAll("[data-view]").forEach((b) => {
      b.addEventListener("click", async () => {
        subView = b.dataset.view;
        if (subView === "quiz" && queue.length === 0) {
          const firstCh = getChapters(activeBook, activeSubj)[0];
          if (firstCh) {
            await startFilteredQuiz({ chIds: [firstCh.id], titlePrefix: `${firstCh.code}｜${firstCh.title}` });
            return;
          }
        }
        render();
      });
    });
    root.appendChild(subnav);

    if (subView === "lobby") renderLobby(root);
    else if (subView === "quiz") renderQuiz(root);
    else renderReview(root);
  }

  function renderAcctCard() {
    if (!CLOUD) return null;
    const card = document.createElement("section");
    card.className = "acct-card";
    card.id = "acct-card";
    if (loggedIn()) {
      card.innerHTML = `
        <div class="acct-bar">
          <span>👤 已登入：<b>${escHtml(acctName())}</b>　<span style="color:var(--green);font-weight:700">${syncingCloud ? "☁️ 同步中…" : "☁️ 雲端同步中（與英文學習網同一組帳號）"}</span></span>
          <div class="acct-btns">
            <button type="button" class="btn-outline btn-sm" id="acct-sync-btn">↻ 從雲端同步</button>
            <button type="button" class="btn-outline btn-sm" id="acct-logout-btn">登出</button>
          </div>
        </div>
        ${acctStatusMsg ? `<div class="acct-msg ${acctStatusKind}">${escHtml(acctStatusMsg)}</div>` : ""}
      `;
      card.querySelector("#acct-sync-btn").addEventListener("click", () => syncDown(true));
      card.querySelector("#acct-logout-btn").addEventListener("click", () => {
        saveSession(null);
        acctStatusMsg = "";
        acctStatusKind = "";
        render();
      });
      return card;
    }

    card.innerHTML = `
      <div class="acct-title">👤 會員登入：登入後，錯題與紀錄會存到雲端，換裝置也看得到（與英文學習網同一組帳號）</div>
      <form class="acct-form" id="acct-login-form">
        <label class="visually-hidden" for="aem">Account or e-mail</label>
        <input id="aem" name="username" type="text" placeholder="Account or e-mail" autocomplete="username" spellcheck="false" autocapitalize="off" autocorrect="off" required>
        <label class="visually-hidden" for="apw">password</label>
        <input id="apw" name="password" type="password" placeholder="password" autocomplete="current-password" required>
        <div class="acct-btns">
          <button type="submit" class="btn-primary btn-sm">登入</button>
          <button type="button" class="btn-outline btn-sm" id="acct-reg-btn">註冊新帳號</button>
        </div>
      </form>
      <div id="amsg" class="acct-msg ${acctStatusKind}">${escHtml(acctStatusMsg)}</div>
    `;
    const form = card.querySelector("#acct-login-form");
    const emInp = card.querySelector("#aem");
    const pwInp = card.querySelector("#apw");
    const regBtn = card.querySelector("#acct-reg-btn");
    const setMsg = (t, k = "") => {
      acctStatusMsg = t;
      acctStatusKind = k;
      const m = card.querySelector("#amsg");
      if (m) { m.textContent = t; m.className = "acct-msg" + (k ? " " + k : ""); }
    };
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const em = emInp.value.trim(), pw = pwInp.value;
      if (!em || !pw) return setMsg("請輸入帳號與密碼", "bad");
      setMsg("登入中…");
      try {
        await doSignIn(em, pw);
        acctStatusMsg = "已登入並同步雲端紀錄！";
        acctStatusKind = "ok";
        await syncDown(false);
      } catch (err) {
        setMsg("登入失敗：" + err.message, "bad");
      }
    });
    regBtn.addEventListener("click", async () => {
      const em = emInp.value.trim(), pw = pwInp.value;
      if (!em || pw.length < 6) return setMsg("請輸入帳號，密碼至少 6 碼", "bad");
      setMsg("註冊中…");
      try {
        await doSignUp(em, pw);
        if (loggedIn()) {
          acctStatusMsg = "註冊成功並已登入！";
          acctStatusKind = "ok";
          await syncDown(false);
        } else {
          setMsg("已送出註冊，請完成驗證後登入", "ok");
        }
      } catch (err) {
        setMsg("註冊失敗：" + err.message, "bad");
      }
    });
    return card;
  }

  function stripHtmlText(h) {
    return String(h || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  }

  function highlightText(txt, kw) {
    const safe = escHtml(txt);
    if (!kw) return safe;
    const escRe = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return safe.replace(new RegExp(escRe, "gi"), (m) => `<span class="search-hl">${m}</span>`);
  }

  async function runSearch(queryText) {
    const qStr = (queryText || "").trim();
    searchQuery = qStr;
    if (!qStr) {
      searchResults = [];
      searchDone = false;
      render();
      return;
    }
    searchLoading = true;
    searchDone = false;
    render();
    try {
      const booksToSearch = searchScope === "all"
        ? BOOK_DEFS.filter((b) => b.enabled).map((b) => b.id)
        : [activeBook];
      const jobs = [];
      for (const bk of booksToSearch) {
        await ensureManifestLoaded(bk, activeSubj).catch(() => null);
        for (const ch of getChapters(bk, activeSubj)) {
          jobs.push(ensureChapterLoaded(bk, activeSubj, ch.id).catch(() => []));
        }
      }
      await Promise.all(jobs);
      const kw = qStr.toLowerCase();
      const hits = [];
      for (const bk of booksToSearch) {
        const bank = getBank(bk, activeSubj);
        for (const ch of getChapters(bk, activeSubj)) {
          for (const item of bank[ch.id] || []) {
            const hay = [
              item.qid,
              item.subTopic,
              stripHtmlText(item.stemHtml),
              stripHtmlText(item.groupHtml),
              stripHtmlText(item.optionsHtml?.A),
              stripHtmlText(item.optionsHtml?.B),
              stripHtmlText(item.optionsHtml?.C),
              stripHtmlText(item.optionsHtml?.D),
              stripHtmlText(item.expHtml)
            ].join(" ").toLowerCase();
            if (hay.includes(kw)) hits.push(item);
          }
        }
      }
      searchResults = hits;
      searchDone = true;
    } finally {
      searchLoading = false;
      render();
    }
  }

  function renderSearchCard() {
    const card = document.createElement("section");
    card.className = "search-card";
    const subjLabel = getSubjDef(activeSubj).badge;
    const bookLabel = getBookDef(activeBook).badge;
    card.innerHTML = `
      <form class="search-form" id="soc-search-form">
        <label class="visually-hidden" for="soc-search-input">搜尋題目關鍵字</label>
        <input id="soc-search-input" type="search" enterkeyhint="search" placeholder="🔍 搜尋${escHtml(subjLabel)}題庫關鍵字（如：地形、季風、鄭成功、工業革命、題號…）" value="${escHtml(searchQuery)}" autocomplete="off">
        <select id="soc-search-scope" aria-label="搜尋範圍">
          <option value="book"${searchScope === "book" ? " selected" : ""}>僅搜 ${escHtml(bookLabel)}</option>
          <option value="all"${searchScope === "all" ? " selected" : ""}>搜 ${escHtml(subjLabel)}全 6 冊</option>
        </select>
        <button type="submit" class="btn-primary btn-sm">${searchLoading ? "搜尋中…" : "搜尋"}</button>
        ${searchQuery ? `<button type="button" class="btn-outline btn-sm" id="soc-search-clear">✕ 清除</button>` : ""}
      </form>
    `;
    const form = card.querySelector("#soc-search-form");
    const inp = card.querySelector("#soc-search-input");
    const scopeSel = card.querySelector("#soc-search-scope");
    scopeSel.addEventListener("change", () => {
      searchScope = scopeSel.value;
      if (searchQuery.trim()) runSearch(searchQuery);
    });
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.isComposing || e.keyCode === 229)) e.preventDefault();
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      runSearch(inp.value);
    });
    const clr = card.querySelector("#soc-search-clear");
    if (clr) {
      clr.addEventListener("click", () => {
        searchQuery = "";
        searchResults = [];
        searchDone = false;
        render();
      });
    }

    if (searchLoading) {
      const msg = document.createElement("div");
      msg.className = "search-results";
      msg.textContent = "正在載入題庫並搜尋中…";
      card.appendChild(msg);
    } else if (searchDone) {
      const box = document.createElement("div");
      box.className = "search-results";
      const head = document.createElement("div");
      head.className = "search-res-head";
      head.innerHTML = `<span>找到 <b>${searchResults.length}</b> 題符合「${escHtml(searchQuery)}」${searchResults.length > 50 ? "（顯示前 50 題）" : ""}</span>`;
      if (searchResults.length) {
        const goBtn = document.createElement("button");
        goBtn.type = "button";
        goBtn.className = "btn-primary btn-sm";
        goBtn.textContent = `📝 練習搜尋結果（${Math.min(searchResults.length, 50)} 題）`;
        goBtn.addEventListener("click", () => {
          queue = searchResults.slice(0, 50);
          queueTitle = `搜尋「${searchQuery}」（${queue.length} 題）`;
          curIdx = 0;
          sessionAns.clear();
          subView = "quiz";
          render();
          window.scrollTo({ top: 0, behavior: "smooth" });
        });
        head.appendChild(goBtn);
      }
      box.appendChild(head);

      const list = document.createElement("div");
      list.className = "review-list";
      for (const q of searchResults.slice(0, 50)) {
        const qBk = q.bookId || activeBook;
        const kb = getSubtopicKB(qBk, q.subjectId, q.subCode);
        const badge = `${getBookDef(qBk).badge}・${getSubjDef(q.subjectId).badge}`;
        const item = document.createElement("article");
        item.className = "wrec";
        const stemPlain = stripHtmlText(q.stemHtml);
        item.innerHTML = `
          <div class="wtop">
            <span>[${escHtml(badge)}] ${escHtml(kb?.name || q.subTopic || "")}</span>
            <span>${escHtml(q.sourceBadge || "")} #${escHtml(q.qid || "")}・${escHtml(q.diff || "")}</span>
          </div>
          <div>${highlightText(stemPlain.slice(0, 180) + (stemPlain.length > 180 ? "…" : ""), searchQuery)}</div>
          <div class="wa">
            <span>正解 (${escHtml(q.answer)})</span>
            <button type="button" class="btn-outline btn-sm">單題練習 →</button>
          </div>
        `;
        item.querySelector("button").addEventListener("click", () => {
          queue = [q];
          queueTitle = `搜尋單題：${kb?.name || ""}`;
          curIdx = 0;
          sessionAns.clear();
          subView = "quiz";
          render();
          window.scrollTo({ top: 0, behavior: "smooth" });
        });
        list.appendChild(item);
      }
      box.appendChild(list);
      card.appendChild(box);
    }
    return card;
  }

  function renderLobby(root) {
    const acctCard = renderAcctCard();
    if (acctCard) root.appendChild(acctCard);
    root.appendChild(renderSearchCard());
    const subjBar = document.createElement("div");
    subjBar.className = "subj-bar";
    for (const s of SUBJECT_DEFS) {
      const m = getManifest(activeBook, s.id);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `subj-pill ${s.id === activeSubj ? `on-${s.id}` : ""}`;
      btn.textContent = `${s.label}（${(m.totalQuestions || 0).toLocaleString()} 題）`;
      btn.addEventListener("click", () => switchSubject(s.id));
      subjBar.appendChild(btn);
    }
    root.appendChild(subjBar);

    const bookBar = document.createElement("div");
    bookBar.className = "book-bar";
    for (const b of BOOK_DEFS) {
      const m = getManifest(b.id, activeSubj);
      const pill = document.createElement("button");
      pill.type = "button";
      if (b.enabled) {
        const cntTxt = m.totalQuestions ? `・${m.totalQuestions.toLocaleString()} 題` : "";
        pill.className = `book-pill ${b.id === activeBook ? "on" : ""}`;
        pill.textContent = `${b.id === activeBook ? "📘 " : "📗 "}${b.label}${cntTxt} ✓`;
        pill.addEventListener("click", () => switchBook(b.id));
      } else {
        pill.className = "book-pill todo";
        pill.disabled = true;
        pill.textContent = `${b.label}（待匯入）`;
      }
      bookBar.appendChild(pill);
    }
    root.appendChild(bookBar);

    const def = getSubjDef(activeSubj);
    const bDef = getBookDef(activeBook);
    const manifest = getManifest(activeBook, activeSubj);
    const chapters = manifest.chapters || [];
    const categories = manifest.categories || [];

    const recs = Object.values(state.records).filter((r) => (r.bk || "b5") === activeBook && r.sb === activeSubj);
    const doneCnt = recs.length;
    const okCnt = recs.filter((r) => r.c === 1).length;
    const acc = doneCnt ? `${Math.round((okCnt / doneCnt) * 100)}%` : "—";

    const hero = document.createElement("section");
    hero.className = `hero ${activeSubj}`;
    hero.innerHTML = `
      <div>
        <h2>${def.label.split(" ")[0]} ${bDef.badge}${def.badge}｜全題本 ${(manifest.totalQuestions || 0).toLocaleString()} 題 × AI 家教</h2>
        <p>${bDef.desc[activeSubj]}</p>
        <div class="hero-btns">
          <button type="button" class="btn-white" id="go-all-btn">⚡ 全冊隨機抽考</button>
          <button type="button" class="btn-glass" id="go-lit-btn">📖 素養題組特訓</button>
        </div>
      </div>
      <div class="stats-box">
        <div><div class="stat-v">${doneCnt}/${manifest.totalQuestions || 0}</div><div class="stat-l">已刷題數</div></div>
        <div><div class="stat-v">${acc}</div><div class="stat-l">本冊正確率</div></div>
        <div><div class="stat-v">${state.streak} 🔥</div><div class="stat-l">連續答對</div></div>
      </div>
    `;
    hero.querySelector("#go-all-btn").addEventListener("click", () =>
      startFilteredQuiz({ chIds: chapters.map((c) => c.id), titlePrefix: `${bDef.badge}${def.badge}全冊抽考` })
    );
    hero.querySelector("#go-lit-btn").addEventListener("click", () =>
      startFilteredQuiz({ chIds: chapters.map((c) => c.id), forceSource: "literacy", titlePrefix: `${bDef.badge}${def.badge}素養題組特訓` })
    );
    root.appendChild(hero);

    const fCard = document.createElement("section");
    fCard.className = "filter-card";
    const matchPill = document.createElement("span");
    matchPill.className = "match-pill";
    const refreshMatch = () => {
      const m = estimateMatchCount();
      matchPill.textContent = m > 0 ? `符合題數：約 ${m.toLocaleString()} 題` : "請至少勾選 1 種題源與難度";
    };
    refreshMatch();

    const fHead = document.createElement("div");
    fHead.className = "filter-head";
    fHead.innerHTML = `<strong>🎯 刷題篩選條件</strong>`;
    fHead.appendChild(matchPill);
    fCard.appendChild(fHead);

    const rowSrc = document.createElement("div");
    rowSrc.className = "filter-row";
    rowSrc.innerHTML = `<span class="filter-lbl">📂 題本來源</span>`;
    for (const cat of categories) {
      const lbl = document.createElement("label");
      lbl.className = "check-chip";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = filterSources.has(cat.id);
      cb.addEventListener("change", () => {
        if (cb.checked) filterSources.add(cat.id);
        else filterSources.delete(cat.id);
        refreshMatch();
      });
      lbl.append(cb, document.createTextNode(cat.name));
      rowSrc.appendChild(lbl);
    }
    fCard.appendChild(rowSrc);

    const rowDiff = document.createElement("div");
    rowDiff.className = "filter-row";
    rowDiff.innerHTML = `<span class="filter-lbl">📊 難易度與題數</span>`;
    for (const d of ["易", "中", "難"]) {
      const lbl = document.createElement("label");
      lbl.className = "check-chip";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = filterDiffs.has(d);
      cb.addEventListener("change", () => {
        if (cb.checked) filterDiffs.add(d);
        else filterDiffs.delete(d);
        refreshMatch();
      });
      lbl.append(cb, document.createTextNode(d));
      rowDiff.appendChild(lbl);
    }
    const selLimit = document.createElement("select");
    for (const n of [10, 20, 30, 50]) {
      const opt = document.createElement("option");
      opt.value = n;
      opt.textContent = `每次 ${n} 題`;
      if (filterLimit === n) opt.selected = true;
      selLimit.appendChild(opt);
    }
    selLimit.addEventListener("change", () => { filterLimit = Number(selLimit.value); });
    rowDiff.appendChild(selLimit);

    const unseenLbl = document.createElement("label");
    unseenLbl.className = "check-chip";
    const unseenCb = document.createElement("input");
    unseenCb.type = "checkbox";
    unseenCb.checked = filterUnseenFirst;
    unseenCb.addEventListener("change", () => { filterUnseenFirst = unseenCb.checked; });
    unseenLbl.append(unseenCb, document.createTextNode("優先抽未寫過的題目"));
    rowDiff.appendChild(unseenLbl);

    fCard.appendChild(rowDiff);
    root.appendChild(fCard);

    const chDone = {}, chRight = {};
    for (const r of recs) {
      if (r.ch) {
        chDone[r.ch] = (chDone[r.ch] || 0) + 1;
        if (r.c === 1) chRight[r.ch] = (chRight[r.ch] || 0) + 1;
      }
    }

    const grid = document.createElement("section");
    grid.className = "ch-grid";
    for (const ch of chapters) {
      const d = chDone[ch.id] || 0;
      const ok = chRight[ch.id] || 0;
      const pct = ch.total ? Math.round((d / ch.total) * 100) : 0;
      const accTxt = d ? `答對率 ${Math.round((ok / d) * 100)}%` : "尚未作答";
      const capCount = (ch.sources && ch.sources.cap) || 0;

      const card = document.createElement("article");
      card.className = "ch-card";
      card.innerHTML = `
        <div class="ch-top">
          <span class="ch-code">${ch.code} · ${ch.total} 題</span>
          <span style="font-size:0.78rem;color:var(--muted)">${bDef.badge}・${def.badge}</span>
        </div>
        <div class="ch-title">${ch.icon} ${ch.title}</div>
        ${capCount ? `<div class="ch-cap-row"><button type="button" class="ch-cap${capCount >= 10 ? " hot" : ""}" title="點擊只刷本章歷屆會考題">會考 ${capCount} 題</button></div>` : ""}
        <div class="subsec-wrap"></div>
        <div class="bar"><i style="width:${pct}%"></i></div>
        <div class="ch-foot">
          <span>已刷 ${d}/${ch.total} · ${accTxt}</span>
          <button type="button" class="btn-primary btn-sm">刷本章 →</button>
        </div>
      `;
      const capBtn = card.querySelector(".ch-cap");
      if (capBtn) {
        capBtn.addEventListener("click", () =>
          startFilteredQuiz({ chIds: [ch.id], forceSource: "cap", titlePrefix: `${ch.code}｜${ch.title}（歷屆會考）` })
        );
      }
      const subWrap = card.querySelector(".subsec-wrap");
      for (const s of ch.subSections || []) {
        const sb = document.createElement("button");
        sb.type = "button";
        sb.className = "subsec-btn";
        sb.textContent = `${s.name} (${s.count})`;
        sb.addEventListener("click", () =>
          startFilteredQuiz({ chIds: [ch.id], subCode: s.code, titlePrefix: s.name })
        );
        subWrap.appendChild(sb);
      }
      card.querySelector(".btn-primary").addEventListener("click", () =>
        startFilteredQuiz({ chIds: [ch.id], titlePrefix: `${ch.code}｜${ch.title}` })
      );
      grid.appendChild(card);
    }
    root.appendChild(grid);
  }

  function renderQuiz(root) {
    const q = queue[curIdx];
    if (!q) return;
    const qBook = q.bookId || activeBook;
    const kb = getSubtopicKB(qBook, q.subjectId, q.subCode) || {
      name: q.subTopic || q.subCode,
      hint: "先抓出題幹中的時代背景、地理條件或關鍵人物，再逐一消去錯誤選項！",
      core: "掌握本節課本核心概念與因果關係。",
      tip: "看清題幹問的是「正確」還是「錯誤／不包括」！"
    };

    const head = document.createElement("div");
    head.className = "quiz-head";
    head.innerHTML = `<strong>${queueTitle}</strong><span style="font-size:0.86rem;color:var(--muted)">第 ${curIdx + 1} / ${queue.length} 題</span>`;
    root.appendChild(head);

    const pills = document.createElement("div");
    pills.className = "q-pills";
    queue.forEach((it, idx) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "qpill";
      b.textContent = `Q${idx + 1}`;
      const a = sessionAns.get(it.id);
      if (idx === curIdx) b.classList.add("cur");
      if (a) b.classList.add(a.correct ? "ok" : "ng");
      b.addEventListener("click", () => { curIdx = idx; render(); });
      pills.appendChild(b);
    });
    root.appendChild(pills);

    const ans = sessionAns.get(q.id);
    const saved = state.bookmarkIds.includes(q.id);
    const card = document.createElement("article");
    card.className = "qcard";

    const meta = document.createElement("div");
    meta.className = "qmeta";
    meta.innerHTML = `
      <div class="qtags">
        <span class="qtag">${getBookDef(qBook).badge}</span>
        <span class="qtag">${kb.name}</span>
        <span class="qtag">${q.sourceBadge} #${q.qid}</span>
        <span class="qtag">難度：${q.diff}</span>
      </div>
    `;
    const metaBtns = document.createElement("div");
    metaBtns.style.cssText = "display:flex;gap:6px";
    const hintBtn = document.createElement("button");
    hintBtn.type = "button";
    hintBtn.className = "btn-outline btn-sm";
    hintBtn.textContent = "💡 思路導航";
    const bmBtn = document.createElement("button");
    bmBtn.type = "button";
    bmBtn.className = "btn-outline btn-sm";
    bmBtn.textContent = saved ? "⭐ 已收藏" : "☆ 收藏";
    bmBtn.addEventListener("click", () => {
      if (state.bookmarkIds.includes(q.id)) state.bookmarkIds = state.bookmarkIds.filter((x) => x !== q.id);
      else state.bookmarkIds.push(q.id);
      saveState();
      render();
    });
    metaBtns.append(hintBtn, bmBtn);
    meta.appendChild(metaBtns);
    card.appendChild(meta);

    if (q.isGroup && q.groupHtml) {
      const gb = document.createElement("div");
      gb.className = "group-box";
      gb.innerHTML = `<b>${q.groupTitle || "📖 題組閱讀"}</b><br>${q.groupHtml.replace(/\n/g, "<br>")}`;
      card.appendChild(gb);
    }

    const stem = document.createElement("div");
    stem.className = "qstem";
    stem.innerHTML = `${curIdx + 1}. ${q.stemHtml.replace(/\n/g, "<br>")}`;
    card.appendChild(stem);

    const opts = document.createElement("div");
    opts.className = "opts";
    for (const k of ["A", "B", "C", "D"]) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "opt-btn";
      if (ans) {
        b.disabled = true;
        if (k === q.answer) b.classList.add("correct");
        else if (k === ans.selected && !ans.correct) b.classList.add("wrong");
      }
      b.innerHTML = `<span class="opt-key">${k}</span><span>${(q.optionsHtml[k] || "").replace(/\n/g, "<br>")}</span>`;
      if (!ans) b.addEventListener("click", () => chooseOption(q, k));
      opts.appendChild(b);
    }
    card.appendChild(opts);

    const hintBox = document.createElement("div");
    hintBox.className = "hint-box";
    hintBox.hidden = true;
    hintBox.innerHTML = `<b>💡 思路導航：</b>${kb.hint}`;
    hintBtn.addEventListener("click", () => { hintBox.hidden = !hintBox.hidden; });
    card.appendChild(hintBox);

    if (ans) {
      const banner = document.createElement("div");
      banner.className = `res-banner ${ans.correct ? "correct" : "wrong"}`;
      banner.innerHTML = `
        <div>
          <h4>${ans.correct ? "🎉 恭喜答對！" : `❌ 差一點點！你選 (${ans.selected}) ｜ 正確答案 (${q.answer})`}</h4>
          <p>${ans.correct ? "觀念清楚，繼續保持連勝！" : "別灰心，把這題的關鍵線索記下來就賺到了！"}</p>
        </div>
      `;
      card.appendChild(banner);

      const tutor = document.createElement("div");
      tutor.className = "tutor-card";
      // 版面比照國文語文天地：左邊老師頭像，右邊講解，口訣做成重點框
      const wrongHook = !ans.correct && q.wrongHooks?.[ans.selected] ? `<p><b>選項 (${ans.selected}) 誘答盲點：</b>${q.wrongHooks[ans.selected]}</p>` : "";
      const expBlock = q.expHtml ? `<p><b>原題詳解：</b>${q.expHtml.replace(/\n/g, "<br>")}</p>` : "";
      const pLabel = PERSONAS[state.persona].label;
      const pEmo = (pLabel.match(/^\S+/) || ["🤖"])[0];
      const pName = pLabel.replace(/^\S+\s*/, "");
      // 核心重點與口訣：有金鑰就請 AI 針對這題現寫（存起來，同一題不重問），沒金鑰或失敗用本節內建的
      const aiT = aiTipGet(q.id);
      const aiWait = !aiT && !!getApiKey() && !aiTipFailed.has(q.id);
      const aiCoreHtml = aiT ? escHtml(aiT.core) + ' <span class="tt-ai">✨AI</span>' : aiWait ? '<span class="tt-wait">老師正在看這題…</span>' : kb.core;
      const aiTipHtml = aiT ? escHtml(aiT.tip) : aiWait ? '<span class="tt-wait">老師正在針對這題想口訣…</span>' : kb.tip;
      const intro = ans.correct
        ? `答對了！你選 (${ans.selected})，觀念很清楚，老師幫你把重點再收一次：`
        : `差一點點！你選了 (${ans.selected})，正確答案是 (${q.answer})，老師帶你把關鍵線索順一遍：`;
      tutor.dataset.qid = q.id;
      if (aiWait) aiTipFetch(q, kb);
      tutor.innerHTML = `
        <div class="tt-grid">
          <div class="tt-av"><div class="tt-face" aria-hidden="true">${pEmo}</div><span class="tt-role">AI 專屬家教</span><span class="tt-name">${pName}</span></div>
          <div class="tt-speech">
            <p>${intro}</p>
            ${wrongHook}
            ${expBlock}
            <p><b>核心重點：</b><span class="tt-core">${aiCoreHtml}</span></p>
            <div class="tt-tip">🧠 記憶口訣：<span class="tt-tiptxt">${aiTipHtml}</span></div>
          </div>
        </div>
      `;

      const chatBox = document.createElement("div");
      chatBox.className = "chat-box";
      const hist = chatHist.get(q.id) || [];
      for (const msg of hist) {
        const div = document.createElement("div");
        div.className = `chat-msg ${msg.role}`;
        if (msg.role === "ai") div.innerHTML = tutorMd(msg.text);
        else div.textContent = msg.text;
        chatBox.appendChild(div);
      }

      const form = document.createElement("form");
      form.className = "chat-form";
      const inp = document.createElement("input");
      inp.type = "text";
      inp.placeholder = getApiKey() ? "針對這題問 AI 家教（例如：為什麼不選其他選項？）" : "可先於右上角填入 Gemini API Key 啟用一對一 AI 追問";
      const sendBtn = document.createElement("button");
      sendBtn.type = "submit";
      sendBtn.className = "btn-primary btn-sm";
      sendBtn.textContent = "發問";
      form.append(inp, sendBtn);
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const txt = inp.value.trim();
        if (!txt) return;
        const key = getApiKey();
        if (!key) {
          document.getElementById("settings-dialog")?.showModal();
          return;
        }
        inp.value = "";
        hist.push({ role: "user", text: txt });
        chatHist.set(q.id, hist);
        render();
        try {
          const reply = await askGeminiTutor(key, q, ans, txt);
          hist.push({ role: "ai", text: reply });
        } catch (err) {
          hist.push({ role: "ai", text: `⚠️ AI 連線失敗：${err.message}` });
        }
        chatHist.set(q.id, hist);
        render();
      });

      tutor.append(chatBox, form);
      card.appendChild(tutor);
    }

    const nav = document.createElement("div");
    nav.className = "quiz-nav";
    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.className = "btn-outline";
    prevBtn.textContent = "← 上一題";
    prevBtn.disabled = curIdx === 0;
    prevBtn.addEventListener("click", () => { if (curIdx > 0) { curIdx--; render(); } });

    const backBtn = document.createElement("button");
    backBtn.type = "button";
    backBtn.className = "btn-outline";
    backBtn.textContent = "回題本大廳";
    backBtn.addEventListener("click", () => { subView = "lobby"; render(); });

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "btn-primary";
    nextBtn.textContent = curIdx < queue.length - 1 ? "下一題 →" : "完成本回合 ✓";
    nextBtn.addEventListener("click", () => {
      if (curIdx < queue.length - 1) { curIdx++; render(); }
      else { subView = "lobby"; render(); }
    });
    nav.append(prevBtn, backBtn, nextBtn);
    card.appendChild(nav);

    root.appendChild(card);
  }

  function chooseOption(q, key) {
    if (sessionAns.has(q.id)) return;
    const ok = key === q.answer;
    sessionAns.set(q.id, { selected: key, correct: ok });
    state.records[q.id] = { s: key, c: ok ? 1 : 0, ch: q.chapterId, sb: q.subjectId, bk: q.bookId || activeBook, ts: Date.now() };
    if (ok) {
      state.streak += 1;
      state.wrongIds = state.wrongIds.filter((id) => id !== q.id);
    } else {
      state.streak = 0;
      if (!state.wrongIds.includes(q.id)) state.wrongIds.unshift(q.id);
    }
    saveState();
    render();
  }

  async function renderReview(root) {
    const acctCard = renderAcctCard();
    if (acctCard) root.appendChild(acctCard);
    const def = getSubjDef(activeSubj);
    const bDef = getBookDef(activeBook);
    const tabs = document.createElement("div");
    tabs.className = "tabs";
    for (const [mk, ml] of [
      ["wrong", `📕 錯題本 (${state.wrongIds.length})`],
      ["bookmark", `⭐ 重點收藏 (${state.bookmarkIds.length})`],
      ["diag", "📊 章節診斷"]
    ]) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `tab-btn ${reviewMode === mk ? "active" : ""}`;
      b.textContent = ml;
      b.addEventListener("click", () => { reviewMode = mk; render(); });
      tabs.appendChild(b);
    }
    root.appendChild(tabs);

    if (reviewMode === "diag") {
      const bk = BOOK_DEFS.some((b) => b.id === diagBook) ? diagBook : activeBook;
      const sb = SUBJECT_DEFS.some((x) => x.id === diagSubj) ? diagSubj : activeSubj;
      await ensureManifestLoaded(bk, sb).catch(() => null);
      const cnt = {}, chDone = {}, chRight = {};
      for (const r of Object.values(state.records)) {
        const b = r.bk || "b5";
        if (r.sb === sb) cnt[b] = (cnt[b] || 0) + 1;
        if (b === bk && r.sb === sb && r.ch) {
          chDone[r.ch] = (chDone[r.ch] || 0) + 1;
          if (r.c === 1) chRight[r.ch] = (chRight[r.ch] || 0) + 1;
        }
      }
      diagRender(root, {
        subjs: SUBJECT_DEFS.map((x) => ({ id: x.id, label: x.label, on: x.id === sb })),
        onSubj: (id) => { diagSubj = id; render(); },
        books: BOOK_DEFS.map((b) => ({ id: b.id, label: b.badge, n: cnt[b.id] || 0, on: b.id === bk })),
        onBook: (id) => { diagBook = id; render(); },
        chapters: getChapters(bk, sb), done: chDone, right: chRight,
        onStart: (ch) => {
          if (bk !== activeBook || sb !== activeSubj) { // 題源篩選跟著冊別／科目走
            activeBook = bk; activeSubj = sb;
            try { localStorage.setItem(ACTIVE_BOOK_KEY, bk); localStorage.setItem(ACTIVE_SUBJ_KEY, sb); } catch (_) {}
            filterSources = new Set(getCategories(bk, sb).map((c) => c.id));
          }
          startFilteredQuiz({ bookId: bk, subjId: sb, chIds: [ch.id], titlePrefix: `${getBookDef(bk).badge}${getSubjDef(sb).badge} ${ch.code}｜${ch.title}` });
        }
      });
      return;
    }

    const ids = reviewMode === "wrong" ? state.wrongIds : state.bookmarkIds;
    if (ids.length) {
      const pairs = new Map();
      for (const id of ids) {
        const rec = state.records[id];
        let bk = rec?.bk || "b5";
        let sb = rec?.sb || "geo";
        const mPrefix = id.match(/^(b\d+)_(geo|his)-/);
        if (mPrefix) { bk = mPrefix[1]; sb = mPrefix[2]; }
        else if (id.startsWith("his-")) { bk = "b5"; sb = "his"; }
        else if (id.startsWith("geo-")) { bk = "b5"; sb = "geo"; }
        if (rec?.ch) pairs.set(`${bk}:${sb}:${rec.ch}`, [bk, sb, rec.ch]);
        else {
          await ensureManifestLoaded(bk, sb).catch(() => null);
          getChapters(bk, sb).forEach((c) => pairs.set(`${bk}:${sb}:${c.id}`, [bk, sb, c.id]));
        }
      }
      await Promise.all([...pairs.values()].map(([bk, sb, c]) => ensureChapterLoaded(bk, sb, c).catch(() => null)));
    }
    const list = ids.map((id) => Q_MAP.get(id)).filter(Boolean);
    if (!list.length) {
      const empty = document.createElement("p");
      empty.style.cssText = "text-align:center;color:var(--muted);margin:32px 0";
      empty.textContent = reviewMode === "wrong" ? "🎉 太棒了！目前沒有待訂正的錯題！" : "尚未收藏題目，作答時可點「☆ 收藏」！";
      root.appendChild(empty);
      return;
    }

    const top = document.createElement("div");
    top.style.cssText = "display:flex;justify-content:space-between;align-items:center;margin:12px 0";
    top.innerHTML = `<span style="font-size:0.86rem;color:var(--muted)">共 ${list.length} 題（重測答對即移出錯題本）</span>`;
    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "btn-primary btn-sm";
    allBtn.textContent = `🔁 全部重測（${list.length} 題）`;
    allBtn.addEventListener("click", () => {
      queue = [...list];
      queueTitle = reviewMode === "wrong" ? `錯題重測（${list.length} 題）` : `收藏特訓（${list.length} 題）`;
      curIdx = 0;
      sessionAns.clear();
      subView = "quiz";
      render();
    });
    top.appendChild(allBtn);
    root.appendChild(top);

    const wrap = document.createElement("div");
    wrap.className = "review-list";
    for (const q of list.slice(0, 60)) {
      const rec = state.records[q.id];
      const qBk = q.bookId || rec?.bk || "b5";
      const kb = getSubtopicKB(qBk, q.subjectId, q.subCode);
      const badge = `${getBookDef(qBk).badge}・${getSubjDef(q.subjectId).badge}`;
      const box = document.createElement("article");
      box.className = "wrec";
      box.innerHTML = `
        <div class="wtop">
          <span>[${badge}] ${kb?.name || q.subTopic}</span>
          <span>${q.sourceBadge} #${q.qid}・${q.diff}</span>
        </div>
        <div>${q.stemHtml.replace(/\n/g, "<br>")}</div>
        <div class="wa">
          <span>${rec ? `上次選 (${rec.s}) ｜ ` : ""}正解 (${q.answer})</span>
          <button type="button" class="btn-outline btn-sm">單題重練 →</button>
        </div>
      `;
      box.querySelector("button").addEventListener("click", () => {
        queue = [q];
        queueTitle = `${kb?.name || ""} 單題特訓`;
        curIdx = 0;
        sessionAns.clear();
        subView = "quiz";
        render();
      });
      wrap.appendChild(box);
    }
    root.appendChild(wrap);
  }

  // AI 回覆的簡易排版：分段、粗體、條列，去掉 #、---、> 等符號
  function tutorMd(t) {
    const e = String(t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const lines = e.split(/\n/).map((l) => l.trim())
      .filter((l) => !/^(-{3,}|\*{3,}|_{3,})$/.test(l))
      .map((l) => l.replace(/^#{1,6}\s*/, "").replace(/^&gt;\s?/, "").replace(/^[*\-]\s+/, "・"))
      .map((l) => l.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\*\*/g, ""));
    const paras = [];
    let cur = [];
    for (const l of lines) {
      if (!l) { if (cur.length) paras.push(cur.join("<br>")); cur = []; }
      else cur.push(l);
    }
    if (cur.length) paras.push(cur.join("<br>"));
    return paras.map((p) => `<p>${p}</p>`).join("");
  }

  // ---- AI 現寫這題的核心重點＋記憶口訣 ----
  const AI_TIP_KEY = "soc_ai_tip_v1";
  const aiTipFailed = new Set();
  const aiTipPending = new Set();
  function aiTipStore() {
    try { return JSON.parse(localStorage.getItem(AI_TIP_KEY) || "{}") || {}; } catch (_) { return {}; }
  }
  function aiTipGet(id) { const v = aiTipStore()[id]; return v && v.tip ? v : null; }
  function aiTipPut(id, v) {
    const all = aiTipStore();
    all[id] = { core: v.core, tip: v.tip, t: Date.now() };
    const ids = Object.keys(all);
    if (ids.length > 800) ids.sort((a, b) => (all[a].t || 0) - (all[b].t || 0)).slice(0, ids.length - 800).forEach((k) => delete all[k]);
    try { localStorage.setItem(AI_TIP_KEY, JSON.stringify(all)); } catch (_) {}
  }
  function aiTipPaint(id, core, tip) {
    document.querySelectorAll(".tutor-card").forEach((card) => {
      if (card.dataset.qid !== id) return;
      const c = card.querySelector(".tt-core"), t = card.querySelector(".tt-tiptxt");
      if (c) c.innerHTML = core;
      if (t) t.innerHTML = tip;
    });
  }
  async function aiTipFetch(q, kb) {
    if (aiTipPending.has(q.id)) return;
    aiTipPending.add(q.id);
    const plain = (h) => String(h || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const prompt = `你是台灣國中社會科老師。請針對下面這一題寫：
1. core：這題考的核心觀念，一句話，35 字以內。
2. tip：幫學生記住這題答案的記憶口訣，一句話，25 字以內，要好念好記（可押韻、諧音、縮字），內容必須直接對應這題的正確答案，不要寫成整個單元的口訣。
用繁體中文、台灣國中課本用語。只輸出 JSON：{"core":"…","tip":"…"}

單元：${plain(kb && kb.name)}
題目：${plain(q.stemHtml)}
A. ${plain(q.optionsHtml.A)}
B. ${plain(q.optionsHtml.B)}
C. ${plain(q.optionsHtml.C)}
D. ${plain(q.optionsHtml.D)}
正確答案：${q.answer}
解析：${plain(q.expHtml)}`;
    try {
      let res = null;
      for (const m of ["gemini-2.5-flash", "gemini-flash-latest"]) {
        res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(getApiKey())}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.8, responseMimeType: "application/json", thinkingConfig: { thinkingBudget: 0 } }
          })
        });
        if (res.status !== 404) break;
      }
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      const txt = data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
      const j = JSON.parse(txt.replace(/^[^{]*/, "").replace(/[^}]*$/, ""));
      const core = String(j.core || "").trim(), tip = String(j.tip || "").trim();
      if (!tip) throw new Error("empty");
      aiTipPut(q.id, { core: core || plain(kb && kb.core), tip });
      aiTipPaint(q.id, escHtml(core || plain(kb && kb.core)) + ' <span class="tt-ai">✨AI</span>', escHtml(tip));
    } catch (_) {
      aiTipFailed.add(q.id);
      aiTipPaint(q.id, kb ? kb.core : "", kb ? kb.tip : "");
    } finally {
      aiTipPending.delete(q.id);
    }
  }

  async function askGeminiTutor(apiKey, q, ans, userPrompt) {
    const sys = PERSONAS[state.persona].promptStyle;
    const plain = (h) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const prompt = `${sys}\n\n題目：${plain(q.stemHtml)}\n選項：\nA. ${plain(q.optionsHtml.A)}\nB. ${plain(q.optionsHtml.B)}\nC. ${plain(q.optionsHtml.C)}\nD. ${plain(q.optionsHtml.D)}\n正確答案：${q.answer}\n學生選擇：${ans.selected}\n解析：${plain(q.expHtml || "")}\n\n學生提問：${userPrompt}

回答規則：用繁體中文（台灣國中用語），約 120～220 字，分 2～4 小段、每段一兩句，段落之間空一行；重點可用 **粗體**，列舉用「・」開頭；不要用 #、---、> 這類標題或分隔符號，不要長篇大論。`;
    // 模型停用時會回 404，依序改試下一個
    const models = ["gemini-2.5-flash", "gemini-flash-latest"];
    let res = null;
    for (const m of models) {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
      });
      if (res.status !== 404) break;
    }
    if (!res.ok) {
      let detail = "";
      try { detail = (await res.json())?.error?.message || ""; } catch (_) {}
      const hint = res.status === 400 || res.status === 403 ? "（金鑰可能無效，請到「AI 家教設定」重新貼上）" : res.status === 429 ? "（用量暫時超過上限，稍等一下再問）" : "";
      throw new Error(`HTTP ${res.status}${hint}${detail ? "｜" + detail.slice(0, 160) : ""}`);
    }
    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || "老師暫時沒有回應，請再試一次。";
  }

  function setupDialogAndPWA() {
    const dlg = document.getElementById("settings-dialog");
    const openBtn = document.getElementById("open-settings");
    const keyInp = document.getElementById("gemini-key-input");
    const personaSel = document.getElementById("persona-select");
    const saveBtn = document.getElementById("save-settings-btn");
    const clearBtn = document.getElementById("clear-progress-btn");
    const installBtn = document.getElementById("install-app");
    const installStatus = document.getElementById("install-status");

    if (openBtn && dlg) {
      openBtn.addEventListener("click", () => {
        if (keyInp) keyInp.value = getApiKey();
        if (personaSel) personaSel.value = state.persona;
        dlg.showModal();
      });
      if (!("closedBy" in HTMLDialogElement.prototype)) {
        dlg.addEventListener("click", (event) => {
          if (event.target !== dlg) return;
          const r = dlg.getBoundingClientRect();
          const inside = r.top <= event.clientY && event.clientY <= r.top + r.height && r.left <= event.clientX && event.clientX <= r.left + r.width;
          if (!inside) dlg.close();
        });
      }
    }

    if (saveBtn) {
      saveBtn.addEventListener("click", () => {
        if (keyInp) {
          try { localStorage.setItem(API_KEY_STORAGE, keyInp.value.trim()); } catch (_) {}
        }
        if (personaSel && PERSONAS[personaSel.value]) state.persona = personaSel.value;
        saveState();
        dlg?.close();
        render();
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        if (!confirm("確定要清除本機所有地理與歷史刷題紀錄嗎？")) return;
        state = { records: {}, wrongIds: [], bookmarkIds: [], streak: 0, persona: state.persona };
        saveState();
        dlg?.close();
        render();
      });
    }

    const supportsWebInstall = typeof Navigator.prototype.install === "function";
    let deferredInstallPrompt;
    if (installBtn) {
      if (supportsWebInstall) installBtn.hidden = false;
      window.addEventListener("beforeinstallprompt", (event) => {
        event.preventDefault();
        deferredInstallPrompt = event;
        if (!supportsWebInstall) installBtn.hidden = false;
      });
      installBtn.addEventListener("click", async () => {
        if (installBtn.getAttribute("aria-disabled") === "true") return;
        installBtn.setAttribute("aria-disabled", "true");
        try {
          if (supportsWebInstall) {
            await navigator.install();
            if (installStatus) installStatus.textContent = "已安裝或開啟 APP。";
            installBtn.hidden = true;
          } else if (deferredInstallPrompt) {
            const promptEvent = deferredInstallPrompt;
            deferredInstallPrompt = undefined;
            await promptEvent.prompt();
            const { outcome } = await promptEvent.userChoice;
            if (installStatus) installStatus.textContent = outcome === "accepted" ? "已安裝 APP。" : "已取消安裝。";
            if (!deferredInstallPrompt) installBtn.hidden = true;
          }
        } catch (err) {
          if (err.name !== "AbortError") console.error(err);
        } finally {
          installBtn.removeAttribute("aria-disabled");
        }
      });
    }

    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then((r) => r.update()).catch(() => {});
    }

    const acctTopBtn = document.getElementById("acct-top-btn");
    if (acctTopBtn) {
      updateTopAcctBtn();
      acctTopBtn.addEventListener("click", () => {
        if (subView === "quiz") subView = "lobby";
        render();
        setTimeout(() => {
          const el = document.getElementById("acct-card");
          if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "center" });
            const em = el.querySelector("#aem");
            if (em) em.focus();
          }
        }, 40);
      });
    }
  }

  preloadEnabledManifests();
  setupDialogAndPWA();
  render();
  if (CLOUD && loggedIn()) {
    syncDown(false);
  }
})();
