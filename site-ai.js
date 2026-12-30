/* site-ai.js — 各學習網共用：⚙️ 顯示外觀與 AI 家教設定 ＋ 🤖 問 AI 家教
 * 母本在 C:\Users\anita\tools\site-ai\site-ai.js，各站複製一份（檔案內容全站相同）。
 * 外觀設定與 Gemini 金鑰存在 localStorage，與自然科／公民／國文語文天地共用同一組 key
 * （同一個 anitatsai13.github.io 網域，任何一站設定過，其他站都讀得到）。
 * 外觀切換是改 <meta name="color-scheme"> 的 content：light dark（跟隨系統）／light／dark，
 * 淺色配色由各站 index.html 的 <style id="site-theme"> 依這個 meta 切換（tools\site-ai\lightify.js 產生）。
 *
 * 用法：
 *   SiteAI.init({ subject: "數學", mount: 放設定按鈕的元素 })
 *   SiteAI.askButton(() => ({ q, opts, ans, mine, exp, imgs, note }))  → 回傳「🤖 問 AI 家教」按鈕
 *   SiteAI.ask(ctx) / SiteAI.openSettings()
 */
(function () {
  "use strict";
  if (window.SiteAI) return;
  const THEME_KEY = "nat_color_scheme";
  const API_KEY = "shuati_gemini_api_key";
  const MODEL = "gemini-2.5-flash";
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } },
    set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (_) {} }
  };
  const esc = (t) => String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const getKey = () => (ls.get(API_KEY) || "").trim();

  // ---------- 外觀 ----------
  const meta = () => {
    let m = document.querySelector('meta[name="color-scheme"]');
    if (!m) { m = document.createElement("meta"); m.name = "color-scheme"; document.head.appendChild(m); }
    return m;
  };
  const storedTheme = () => { const v = ls.get(THEME_KEY); return v === "light" || v === "dark" ? v : "light dark"; };
  const sysMq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : { matches: true, addEventListener() {} };
  function applyTheme(v) { meta().content = v || storedTheme(); }
  applyTheme();
  window.addEventListener("storage", (e) => { if (e.key === THEME_KEY) { applyTheme(); syncThemeUI(); } if (e.key === API_KEY) updatePills(); });

  // ---------- 樣式 ----------
  const CSS = `
.sa-dlg{--sa-card:#1e293b;--sa-soft:#162032;--sa-ink:#f1f5f9;--sa-muted:#94a3b8;--sa-line:#334155;--sa-brand:#60a5fa;--sa-chip:#1e3a5f;--sa-me:#205bd8;--sa-ok:#4ade80;--sa-bad:#f87171;--sa-warn:#fbbf24;
  margin:auto;border:1px solid var(--sa-line);border-radius:20px;background:var(--sa-card);color:var(--sa-ink);max-width:470px;width:calc(100% - 28px);padding:22px;box-shadow:0 20px 50px rgba(15,23,42,.3);
  font-family:"Noto Sans TC","PingFang TC","Microsoft JhengHei",system-ui,sans-serif;line-height:1.6;font-size:16px;text-align:left;letter-spacing:0}
:root:has(meta[name="color-scheme"][content="light"]) .sa-dlg{--sa-card:#fff;--sa-soft:#f8fafc;--sa-ink:#1e293b;--sa-muted:#64748b;--sa-line:#e2e8f0;--sa-brand:#205bd8;--sa-chip:#eff6ff;--sa-ok:#15803d;--sa-bad:#dc2626;--sa-warn:#b45309}
@media (prefers-color-scheme: light){:root:has(meta[name="color-scheme"][content="light dark"]) .sa-dlg{--sa-card:#fff;--sa-soft:#f8fafc;--sa-ink:#1e293b;--sa-muted:#64748b;--sa-line:#e2e8f0;--sa-brand:#205bd8;--sa-chip:#eff6ff;--sa-ok:#15803d;--sa-bad:#dc2626;--sa-warn:#b45309}}
.sa-dlg *{box-sizing:border-box}
.sa-dlg::backdrop{background:rgba(15,23,42,.52);backdrop-filter:blur(3px)}
.sa-dlg:modal{overscroll-behavior:contain}
.sa-head{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px}
.sa-head h2{margin:0;font-size:1.12rem;font-weight:900;color:var(--sa-brand)}
.sa-btn{font:inherit;font-size:.86rem;font-weight:800;border-radius:10px;padding:7px 14px;cursor:pointer;border:1.5px solid var(--sa-line);background:transparent;color:var(--sa-ink);line-height:1.3}
.sa-btn:hover{border-color:var(--sa-brand)}
.sa-btn.pri{background:linear-gradient(135deg,#205bd8,#4f46e5);border-color:transparent;color:#fff}
.sa-btn.x{width:44px;height:40px;padding:0;font-size:1.05rem}
.sa-fs{border:1px solid var(--sa-line);border-radius:14px;padding:10px 12px 12px;margin:0 0 14px;background:var(--sa-soft)}
.sa-fs legend{font-size:.84rem;font-weight:900;color:var(--sa-ink);padding:0 6px}
.sa-seg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:4px}
.sa-opt{position:relative;display:flex;align-items:center;justify-content:center;min-height:42px;padding:6px 8px;border-radius:10px;border:1.5px solid var(--sa-line);background:var(--sa-card);font-size:.8rem;font-weight:800;cursor:pointer;text-align:center;color:var(--sa-ink)}
.sa-opt input{position:absolute;opacity:0;pointer-events:none}
.sa-opt:has(input:checked){border-color:var(--sa-brand);background:var(--sa-chip);color:var(--sa-brand)}
.sa-opt:has(input:focus-visible){outline:2px solid var(--sa-brand);outline-offset:2px}
.sa-lbl{display:block;font-weight:800;font-size:.88rem;margin-bottom:5px}
.sa-desc{font-size:.8rem;color:var(--sa-muted);line-height:1.6;margin:0 0 9px}
.sa-in{width:100%;padding:9px 11px;border:1.5px solid var(--sa-line);border-radius:10px;background:var(--sa-soft);color:var(--sa-ink);font-size:.9rem;font-family:inherit}
.sa-msg{font-size:.82rem;font-weight:800;margin-top:6px;min-height:1.2em}
.sa-foot{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}
.sa-pill{font:inherit;font-size:.8rem;font-weight:800;border-radius:999px;padding:5px 12px;cursor:pointer;border:1px solid #3b5580;background:#1e293b;color:#e2e8f0;white-space:nowrap;line-height:1.4}
.sa-pill:hover{border-color:#205bd8}
.sa-pill.on{border-color:#1e6b47;background:#0e2e20;color:#86efac}
:root:has(meta[name="color-scheme"][content="light"]) .sa-pill{border-color:#c7d4e8;background:#fff;color:#1e293b}
:root:has(meta[name="color-scheme"][content="light"]) .sa-pill.on{border-color:#b7ebc9;background:#eafaf1;color:#15803d}
@media (prefers-color-scheme: light){
 :root:has(meta[name="color-scheme"][content="light dark"]) .sa-pill{border-color:#c7d4e8;background:#fff;color:#1e293b}
 :root:has(meta[name="color-scheme"][content="light dark"]) .sa-pill.on{border-color:#b7ebc9;background:#eafaf1;color:#15803d}}
.sa-pill.float{position:fixed;right:12px;bottom:84px;z-index:60;box-shadow:0 6px 18px rgba(0,0,0,.25)}
.sa-ask{font:inherit;font-size:.86rem;font-weight:800;border-radius:10px;padding:7px 14px;cursor:pointer;border:1.5px solid #6366f1;background:rgba(99,102,241,.14);color:inherit;line-height:1.3}
.sa-ask:hover{background:rgba(99,102,241,.26)}
.sa-chat{max-width:640px;padding:0;display:none;flex-direction:column;height:min(88vh,760px)}
.sa-chat[open]{display:flex}
.sa-chat .sa-head{padding:14px 16px 10px;margin:0;border-bottom:1px solid var(--sa-line)}
.sa-ctx{margin:0;padding:8px 16px;font-size:.8rem;color:var(--sa-muted);border-bottom:1px solid var(--sa-line);max-height:5.2em;overflow:auto}
.sa-log{flex:1;overflow:auto;padding:14px 16px;display:flex;flex-direction:column;gap:10px}
.sa-b{max-width:88%;padding:9px 13px;border-radius:14px;font-size:.93rem;line-height:1.7;word-break:break-word}
.sa-b.ai{align-self:flex-start;background:var(--sa-soft);border:1px solid var(--sa-line)}
.sa-b.me{align-self:flex-end;background:var(--sa-me);color:#fff}
.sa-b.sys{align-self:center;max-width:100%;background:transparent;color:var(--sa-muted);font-size:.84rem;text-align:center}
.sa-b p{margin:0 0 .5em}.sa-b p:last-child{margin:0}
.sa-b ul,.sa-b ol{margin:.2em 0 .5em;padding-left:1.4em}
.sa-b code{background:rgba(127,127,127,.18);padding:0 4px;border-radius:4px}
.sa-b h4{margin:.3em 0 .2em;font-size:1em}
.sa-hl{background:#fef08a;color:#1e293b;padding:1px 4px;border-radius:4px;font-weight:700}
.sa-dots::after{content:"…";animation:sa-d 1s steps(3,end) infinite}
@keyframes sa-d{0%{content:"．"}33%{content:"．．"}66%{content:"．．．"}}
.sa-quick{display:flex;gap:6px;flex-wrap:wrap;padding:0 16px 8px}
.sa-quick button{font:inherit;font-size:.78rem;font-weight:700;border-radius:999px;padding:4px 11px;cursor:pointer;border:1px solid var(--sa-line);background:var(--sa-soft);color:var(--sa-ink)}
.sa-quick button:hover{border-color:var(--sa-brand)}
.sa-inrow{display:flex;gap:8px;padding:10px 16px 14px;border-top:1px solid var(--sa-line)}
.sa-inrow textarea{flex:1;resize:none;height:44px;padding:10px 12px;border:1.5px solid var(--sa-line);border-radius:12px;background:var(--sa-soft);color:var(--sa-ink);font:inherit;font-size:.92rem;line-height:1.4}
@media (max-width:600px){.sa-chat{width:100%;max-width:100%;height:100dvh;max-height:100dvh;border-radius:0;margin:0}}
`;
  const st = document.createElement("style");
  st.id = "site-ai-css";
  st.textContent = CSS;
  (document.head || document.documentElement).appendChild(st);

  let SUBJECT = "國中";
  let setDlg, chatDlg;
  const pills = new Set();

  // ---------- 設定視窗（版面比照自然科學習網） ----------
  function buildSettings() {
    if (setDlg) return setDlg;
    setDlg = document.createElement("dialog");
    setDlg.className = "sa-dlg";
    setDlg.id = "sa-settings";
    setDlg.setAttribute("closedby", "any");
    setDlg.setAttribute("aria-labelledby", "sa-set-title");
    setDlg.innerHTML = `<form method="dialog">
  <div class="sa-head"><h2 id="sa-set-title">⚙️ 顯示外觀與 AI 家教設定</h2><button type="submit" value="cancel" class="sa-btn x" aria-label="關閉">✕</button></div>
  <fieldset class="sa-fs"><legend>🎨 網站顯示外觀模式</legend><div class="sa-seg">
    <label class="sa-opt"><input type="radio" name="sa-theme" value="light dark"><span id="sa-sys-lbl">🖥️ 跟隨系統</span></label>
    <label class="sa-opt"><input type="radio" name="sa-theme" value="light"><span>☀️ 淺色模式</span></label>
    <label class="sa-opt"><input type="radio" name="sa-theme" value="dark"><span>🌙 深色護眼</span></label>
  </div></fieldset>
  <label class="sa-lbl" for="sa-key">🔑 Gemini API Key（選填，啟用 AI 家教對話）</label>
  <p class="sa-desc">貼上免費申請的 Gemini API Key 後，每題作答後都可以按「🤖 問 AI 家教」請 AI 講解、繼續追問。金鑰只存在這台裝置的瀏覽器，自然科、公民等各學習網共用同一把。</p>
  <input id="sa-key" class="sa-in" type="password" placeholder="AIzaSy..." autocomplete="off">
  <div style="margin-top:8px"><button type="button" class="sa-btn" id="sa-test">測試金鑰連線</button></div>
  <div class="sa-msg" id="sa-msg" aria-live="polite"></div>
  <div class="sa-foot"><button type="submit" value="cancel" class="sa-btn">關閉</button><button type="submit" value="save" class="sa-btn pri">儲存設定</button></div>
</form>`;
    document.body.appendChild(setDlg);
    lightDismiss(setDlg);
    setDlg.querySelectorAll('input[name="sa-theme"]').forEach((r) =>
      r.addEventListener("change", () => { ls.set(THEME_KEY, r.value === "light dark" ? null : r.value); applyTheme(r.value); })
    );
    const keyIn = setDlg.querySelector("#sa-key"), msg = setDlg.querySelector("#sa-msg");
    setDlg.querySelector("#sa-test").addEventListener("click", async () => {
      const k = keyIn.value.trim();
      if (!k) { msg.style.color = "var(--sa-warn)"; msg.textContent = "請先貼上 Gemini API Key 再測試。"; return; }
      msg.style.color = "var(--sa-muted)"; msg.textContent = "測試連線中…";
      try {
        const r = await gemini(k, [{ role: "user", parts: [{ text: "回覆OK" }] }], "", 20);
        msg.style.color = "var(--sa-ok)";
        msg.textContent = r.ok ? "✅ 連線成功！按下方「儲存設定」即可啟用 AI 家教！" : "";
        if (!r.ok) { msg.style.color = "var(--sa-bad)"; msg.textContent = "❌ " + r.err; }
      } catch (_) { msg.style.color = "var(--sa-bad)"; msg.textContent = "❌ 網路連線失敗，請檢查網路狀態。"; }
    });
    setDlg.addEventListener("close", () => {
      if (setDlg.returnValue === "save") { ls.set(API_KEY, keyIn.value.trim() || null); updatePills(); }
      setDlg.returnValue = "";
    });
    sysMq.addEventListener && sysMq.addEventListener("change", syncThemeUI);
    return setDlg;
  }
  function syncThemeUI() {
    if (!setDlg) return;
    const v = storedTheme();
    setDlg.querySelectorAll('input[name="sa-theme"]').forEach((r) => (r.checked = r.value === v));
    const l = setDlg.querySelector("#sa-sys-lbl");
    if (l) l.textContent = `🖥️ 跟隨系統 (${sysMq.matches ? "深色" : "淺色"})`;
  }
  function openSettings() {
    buildSettings();
    syncThemeUI();
    setDlg.querySelector("#sa-key").value = getKey();
    setDlg.querySelector("#sa-msg").textContent = "";
    if (chatDlg && chatDlg.open) chatDlg.close();
    setDlg.showModal();
  }
  function lightDismiss(dlg) {
    if ("closedBy" in HTMLDialogElement.prototype) return;
    let downOut = false;
    const out = (e) => { const r = dlg.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
    dlg.addEventListener("pointerdown", (e) => { downOut = e.target === dlg && out(e); });
    dlg.addEventListener("pointerup", (e) => { if (downOut && e.target === dlg && out(e)) dlg.close(); });
  }
  function updatePills() {
    const on = !!getKey();
    pills.forEach((b) => { b.classList.toggle("on", on); b.textContent = on ? "🟢 AI 家教已連線" : "⚙️ 外觀／AI 設定"; b.title = "顯示外觀與 AI 家教設定"; });
  }
  function settingsButton(cls) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "sa-pill" + (cls ? " " + cls : "");
    b.addEventListener("click", openSettings);
    pills.add(b);
    updatePills();
    return b;
  }

  // ---------- Gemini ----------
  async function gemini(key, contents, sys, maxTok) {
    const body = { contents, generationConfig: { temperature: 0.7, maxOutputTokens: maxTok || 2048, thinkingConfig: { thinkingBudget: 0 } } };
    if (sys) body.systemInstruction = { parts: [{ text: sys }] };
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(key)}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
    });
    if (!r.ok) {
      let detail = "";
      try { detail = (await r.json())?.error?.message || ""; } catch (_) {}
      const err = r.status === 400 && /API key/i.test(detail) ? "金鑰不正確（HTTP 400），請確認有完整貼上。"
        : r.status === 403 ? "金鑰沒有權限（HTTP 403），請確認已啟用 Gemini API。"
        : r.status === 429 ? "今天的免費額度用完或太頻繁（HTTP 429），請稍後再試。"
        : `AI 回應失敗（HTTP ${r.status}）。`;
      return { ok: false, err };
    }
    const j = await r.json();
    const text = (j?.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("").trim();
    return text ? { ok: true, text } : { ok: false, err: "AI 沒有回覆內容，請再試一次。" };
  }
  async function imgPart(url) {
    try {
      const r = await fetch(url);
      if (!r.ok) return null;
      const blob = await r.blob();
      if (!/^image\/(png|jpe?g|webp|gif)$/.test(blob.type) || blob.size > 3e6) return null;
      const b64 = await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(",")[1]); fr.readAsDataURL(blob); });
      return { inline_data: { mime_type: blob.type, data: b64 } };
    } catch (_) { return null; }
  }

  // ---------- 簡易 Markdown（先跳脫再轉換） ----------
  function md(t) {
    t = String(t).replace(/\$\$?([^$]+)\$\$?/g, "$1").replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, "($1)/($2)").replace(/\\(times|cdot)/g, "×").replace(/\\div/g, "÷").replace(/\\sqrt\{([^{}]+)\}/g, "√($1)").replace(/\\(left|right)/g, "");
    const lines = esc(t).split(/\n/);
    let html = "", list = null;
    const inl = (s) => s.replace(/==([^=]+)==/g, '<mark class="sa-hl">$1</mark>').replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`([^`]+)`/g, "<code>$1</code>").replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<i>$2</i>");
    const close = () => { if (list) { html += `</${list}>`; list = null; } };
    for (const raw of lines) {
      const l = raw.trim();
      let m;
      if (!l) { close(); continue; }
      if ((m = l.match(/^#{1,6}\s+(.*)/))) { close(); html += `<h4>${inl(m[1])}</h4>`; continue; }
      if ((m = l.match(/^[-*•]\s+(.*)/))) { if (list !== "ul") { close(); html += "<ul>"; list = "ul"; } html += `<li>${inl(m[1])}</li>`; continue; }
      if ((m = l.match(/^\d+[.、)]\s*(.*)/))) { if (list !== "ol") { close(); html += "<ol>"; list = "ol"; } html += `<li>${inl(m[1])}</li>`; continue; }
      close();
      html += `<p>${inl(l)}</p>`;
    }
    close();
    return html;
  }

  // ---------- 問 AI 家教 ----------
  let hist = [], ctxNow = null, busy = false, imgParts = [];
  function buildChat() {
    if (chatDlg) return chatDlg;
    chatDlg = document.createElement("dialog");
    chatDlg.className = "sa-dlg sa-chat";
    chatDlg.id = "sa-chat";
    chatDlg.setAttribute("aria-labelledby", "sa-chat-title");
    chatDlg.innerHTML = `<div class="sa-head"><h2 id="sa-chat-title">🤖 AI 家教</h2><div style="display:flex;gap:6px"><button type="button" class="sa-btn" id="sa-chat-set" title="設定">⚙️</button><button type="button" class="sa-btn x" id="sa-chat-x" aria-label="關閉">✕</button></div></div>
<div class="sa-ctx" id="sa-ctx"></div>
<div class="sa-log" id="sa-log" aria-live="polite"></div>
<div class="sa-quick" id="sa-quick"></div>
<form class="sa-inrow" id="sa-form"><textarea id="sa-in" placeholder="還有哪裡不懂？直接問…" enterkeyhint="send"></textarea><button type="submit" class="sa-btn pri">送出</button></form>`;
    document.body.appendChild(chatDlg);
    chatDlg.querySelector("#sa-chat-x").addEventListener("click", () => chatDlg.close());
    chatDlg.querySelector("#sa-chat-set").addEventListener("click", openSettings);
    const inp = chatDlg.querySelector("#sa-in");
    chatDlg.querySelector("#sa-form").addEventListener("submit", (e) => { e.preventDefault(); const t = inp.value.trim(); if (t) { inp.value = ""; send(t); } });
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); chatDlg.querySelector("#sa-form").requestSubmit(); } });
    const quick = chatDlg.querySelector("#sa-quick");
    ["為什麼是這個答案？", "我錯在哪裡？", "有沒有更快的解法？", "再出一題類似題考我"].forEach((q) => {
      const b = document.createElement("button"); b.type = "button"; b.textContent = q; b.addEventListener("click", () => send(q)); quick.appendChild(b);
    });
    return chatDlg;
  }
  function bubble(cls, html) {
    const log = chatDlg.querySelector("#sa-log");
    const d = document.createElement("div");
    d.className = "sa-b " + cls;
    d.innerHTML = html;
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
    return d;
  }
  function sysPrompt(c) {
    const o = (c.opts || []).filter((x) => x != null && x !== "");
    return `你是一位幽默親切、很懂台灣國中學生的${SUBJECT}家教老師，正在一對一指導學生。
請用繁體中文（台灣國中教材用語）回答，口吻像老師面對面講解，條理清楚、分步驟，約 150～300 字；學生追問時針對問題回答。
不要使用 LaTeX 或 $ 符號；分數寫成 a/b，次方用 ² ³，根號用 √。講解時請結合下方【補充／學習重點】與本 App 對應單元的核心觀念，所有必考重點、App 學習重點、關鍵文法／公式規則與解題核心請一律用 ==重點== 標示（例如 ==助動詞＋原形動詞==），一般強調可用 **粗體**。
若學生要求類似題，現場出一題同觀念的題目，先不公布答案，等學生回答再批改。
${c.note ? "【補充／學習重點】" + c.note + "\n" : ""}【題目】
${c.q || "（無）"}
${o.length ? "【選項】\n" + o.join("\n") + "\n" : ""}${c.ans ? "【正確答案】" + c.ans + "\n" : ""}${c.mine ? "【學生的作答】" + c.mine + "\n" : ""}${c.exp ? "【課本解析（參考）】\n" + c.exp + "\n" : ""}${imgParts.length ? "（題目附圖已一併附上）" : ""}`;
  }
  async function send(text, first) {
    if (busy) return;
    const key = getKey();
    bubble("me", esc(text));
    if (!key) {
      bubble("ai", md("還沒有設定 Gemini API Key，AI 家教暫時不能回答喔。\n按右上角 **⚙️** 貼上金鑰、儲存後再問一次。") +
        (ctxNow && ctxNow.exp ? `<p style="margin-top:.6em"><b>📖 這題的解析：</b></p>` + md(ctxNow.exp) : ""));
      return;
    }
    const parts = [{ text }];
    if (first && imgParts.length) parts.push(...imgParts);
    hist.push({ role: "user", parts });
    busy = true;
    const wait = bubble("ai", '<span class="sa-dots">AI 家教思考中</span>');
    try {
      const r = await gemini(key, hist, sysPrompt(ctxNow || {}));
      if (r.ok) { hist.push({ role: "model", parts: [{ text: r.text }] }); wait.innerHTML = md(r.text); }
      else { hist.pop(); wait.innerHTML = "❌ " + esc(r.err); }
    } catch (_) { hist.pop(); wait.innerHTML = "❌ 網路連線失敗，請檢查網路狀態後再試。"; }
    busy = false;
    const log = chatDlg.querySelector("#sa-log");
    log.scrollTop = Math.max(log.scrollTop, wait.offsetTop - 10);
  }
  async function ask(ctx) {
    buildChat();
    ctxNow = ctx || {};
    hist = []; imgParts = []; busy = false;
    chatDlg.querySelector("#sa-log").innerHTML = "";
    const qs = String(ctxNow.q || "").replace(/\s+/g, " ").trim();
    chatDlg.querySelector("#sa-ctx").textContent = "📌 " + (qs.length > 120 ? qs.slice(0, 120) + "…" : qs);
    chatDlg.showModal();
    if (ctxNow.imgs && ctxNow.imgs.length && getKey()) {
      const ps = await Promise.all(ctxNow.imgs.slice(0, 4).map(imgPart));
      imgParts = ps.filter(Boolean);
    }
    const first = ctxNow.mine && ctxNow.ans && ctxNow.mine !== ctxNow.ans ? "我這題答錯了，請講解這一題，也告訴我錯在哪裡。" : "請講解這一題。";
    send(first, true);
  }
  function askButton(getCtx, label) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "sa-ask";
    b.textContent = label || "🤖 問 AI 家教";
    b.addEventListener("click", (e) => { e.stopPropagation(); const c = typeof getCtx === "function" ? getCtx() : getCtx; if (c) ask(c); });
    return b;
  }
  // 把題目 HTML 轉成給 AI 讀的純文字（分數、根號、上下標、表格）
  function htmlToText(html) {
    const d = document.createElement("div");
    d.innerHTML = String(html || "");
    d.querySelectorAll("script,style,button").forEach((e) => e.remove());
    d.querySelectorAll(".mf").forEach((f) => {
      const k = f.children;
      if (k.length >= 2) f.replaceWith(`(${k[0].textContent.trim()})/(${k[k.length - 1].textContent.trim()})`);
    });
    d.querySelectorAll("sup").forEach((e) => e.replaceWith("^" + e.textContent));
    d.querySelectorAll("sub").forEach((e) => e.replaceWith("_" + e.textContent));
    d.querySelectorAll("img").forEach((e) => e.replaceWith(e.alt ? `[圖:${e.alt}]` : "[附圖]"));
    d.querySelectorAll("br").forEach((e) => e.replaceWith("\n"));
    d.querySelectorAll("tr").forEach((tr) => tr.append("\n"));
    d.querySelectorAll("td,th").forEach((td) => td.append(" | "));
    d.querySelectorAll("p,div,li").forEach((e) => e.append("\n"));
    return d.textContent.replace(/[ \t\u00a0]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
  }
  function imgsOf(html) {
    const d = document.createElement("div");
    d.innerHTML = String(html || "");
    return [...d.querySelectorAll("img")].map((i) => i.src).filter((s) => s && !/^data:image\/svg/.test(s));
  }

  function init(opt) {
    opt = opt || {};
    if (opt.subject) SUBJECT = opt.subject;
    const go = () => {
      if (opt.mount !== false) {
        const host = typeof opt.mount === "string" ? document.querySelector(opt.mount) : opt.mount;
        if (host) host.appendChild(settingsButton(opt.pillClass));
        else document.body.appendChild(settingsButton("float"));
      }
    };
    document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", go) : go();
  }

  window.SiteAI = { init, ask, askButton, openSettings, settingsButton, htmlToText, imgsOf, hasKey: () => !!getKey(), applyTheme };
})();
