// "Ask about Handplot": a chat button on every page. Questions go to /api/ask (functions/api/ask.js), which answers from
// the guide with Google Gemini (Cloudflare Workers AI as backup). Not shown in the offline copy (file://), where there's no server to ask.
(function () {
  "use strict";
  if (location.protocol === "file:" || document.getElementById("hpChat")) return;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // the answer is plain text: links and **bold** become HTML, nothing else
  const rich = s => esc(s)
    .replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>")
    .replace(/(https?:\/\/[^\s<)]+|\b(?:handplot\.org|discord\.gg|github\.com)\/?[^\s<),]*)/g, u => {
      const url = u.replace(/[.,;:]+$/, ""), rest = u.slice(url.length);
      return `<a href="${/^https?:/.test(url) ? url : "https://" + url}" target="_blank" rel="noopener">${url}</a>${rest}`;
    })
    .replace(/\n/g, "<br>");

  const css = `
  #hpChat { --c-bg: var(--surface, #FFFDF8); --c-line: var(--line, #E3DACB); --c-text: var(--text, #1D1A15); --c-muted: var(--text-3, #6B6255);
    --c-acc: var(--accent, #22367A); --c-on: var(--on-accent, #fff); --c-soft: var(--accent-soft, #E4E8F4);
    position: fixed; right: 16px; bottom: 16px; z-index: 60; font: 400 15px/1.5 var(--font-sans, system-ui, sans-serif); color: var(--c-text); }
  #hpChat .hp-open { display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 16px; border: 0; border-radius: 22px;
    background: var(--c-acc); color: var(--c-on); font-family: inherit; font-weight: 600; font-size: 14px; line-height: 1; cursor: pointer; box-shadow: 0 4px 16px rgb(0 0 0 / .18); }
  #hpChat .hp-open:focus-visible, #hpChat button:focus-visible, #hpChat textarea:focus-visible { outline: 2px solid var(--focus, var(--c-acc)); outline-offset: 2px; }
  #hpChat .hp-panel { position: absolute; right: 0; bottom: 56px; width: min(380px, calc(100vw - 32px)); height: min(540px, calc(100dvh - 96px));
    display: flex; flex-direction: column; background: var(--c-bg); border: 1px solid var(--c-line); border-radius: 14px; box-shadow: 0 12px 40px rgb(0 0 0 / .22); overflow: hidden; }
  #hpChat .hp-panel[hidden] { display: none; }
  #hpChat .hp-head { display: flex; align-items: center; gap: 8px; padding: 10px 10px 10px 16px; border-bottom: 1px solid var(--c-line); }
  #hpChat .hp-head h2 { margin: 0; flex: 1; font-family: inherit; font-weight: 600; font-size: 15px; line-height: 1.3; }
  #hpChat .hp-x { width: 36px; height: 36px; border: 0; border-radius: 8px; background: none; color: inherit; font-size: 22px; line-height: 1; cursor: pointer; }
  #hpChat .hp-log { flex: 1; overflow-y: auto; padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; overscroll-behavior: contain; }
  #hpChat .hp-msg { max-width: 92%; padding: 8px 12px; border-radius: 12px; overflow-wrap: anywhere; }
  #hpChat .hp-bot { align-self: flex-start; background: var(--c-soft); }
  #hpChat .hp-me { align-self: flex-end; background: var(--c-acc); color: var(--c-on); white-space: pre-wrap; }
  #hpChat .hp-msg a { color: inherit; }
  #hpChat .hp-src { margin: 6px 0 0; padding: 0; list-style: none; font-size: 13px; }
  #hpChat .hp-src li::before { content: "→ "; }
  #hpChat .hp-note { font-size: 12px; color: var(--c-muted); margin: 0; }
  #hpChat form { display: flex; gap: 8px; padding: 10px; border-top: 1px solid var(--c-line); }
  #hpChat textarea { flex: 1; min-height: 40px; max-height: 120px; resize: none; padding: 8px 10px; border: 1px solid var(--field, #8F8270); border-radius: 10px;
    background: transparent; color: inherit; font: inherit; }
  #hpChat .hp-send { padding: 0 14px; border: 0; border-radius: 10px; background: var(--c-acc); color: var(--c-on); font-family: inherit; font-weight: 600; font-size: 14px; line-height: 1; cursor: pointer; }
  #hpChat .hp-send:disabled { opacity: .6; cursor: default; }
  #hpChat .hp-wait { font-style: italic; color: var(--c-muted); animation: hpPulse 1.4s ease-in-out infinite; }
  @keyframes hpPulse { 50% { opacity: .45; } }
  @media (prefers-reduced-motion: reduce) { #hpChat .hp-wait { animation: none; } }
  #hpChat .hp-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  @media print { #hpChat { display: none; } }`;

  const box = document.createElement("div");
  box.id = "hpChat";
  box.innerHTML = `<style>${css}</style>
    <div class="hp-panel" id="hpChatPanel" role="dialog" aria-labelledby="hpChatTitle" hidden>
      <div class="hp-head"><h2 id="hpChatTitle">Ask about Handplot</h2><button type="button" class="hp-x" aria-label="Close">×</button></div>
      <div class="hp-log" aria-live="polite">
        <div class="hp-msg hp-bot">Hi! Ask me anything about Handplot: the app, printers, the pen holder, settings, saving…</div>
        <p class="hp-note">Answers come from the guide and can be wrong: check the linked page. Don't type personal information.</p>
      </div>
      <form><label class="hp-sr" for="hpChatQ">Your question</label>
        <textarea id="hpChatQ" rows="1" maxlength="500" placeholder="How do I fit the pen holder?"></textarea>
        <button type="submit" class="hp-send">Ask</button></form>
    </div>
    <button type="button" class="hp-open" aria-expanded="false" aria-controls="hpChatPanel">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>Ask</button>`;
  // the app: sit above its Save G-code bar (phones) and the preview's legend (desktop)
  if (document.querySelector("aside .actions")) box.style.bottom = "84px";
  document.body.appendChild(box);

  const $ = s => box.querySelector(s), panel = $(".hp-panel"), open = $(".hp-open"), log = $(".hp-log"), q = $("textarea"), send = $(".hp-send");
  const history = [];
  const show = on => {
    panel.hidden = !on; open.setAttribute("aria-expanded", on);
    if (on) q.focus(); else open.focus();
  };
  open.addEventListener("click", () => show(panel.hidden));
  $(".hp-x").addEventListener("click", () => show(false));
  box.addEventListener("keydown", e => { if (e.key === "Escape" && !panel.hidden) { e.stopPropagation(); show(false); } });
  q.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("form").requestSubmit(); } });
  q.addEventListener("input", () => { q.style.height = "auto"; q.style.height = q.scrollHeight + 2 + "px"; });

  const add = (cls, html) => {
    const d = document.createElement("div"); d.className = "hp-msg " + cls; d.innerHTML = html;
    log.appendChild(d); log.scrollTop = log.scrollHeight; return d;
  };
  const WAIT = ["Thinking", "Reading the guide", "Inking", "Checking the pen holder", "Plotting", "Sketching", "Uncapping the pen", "Measuring twice", "Homing", "Doodling", "Tracing letters", "Leveling the bed", "Writing it out"];
  const sources = s => s && s.length ? `<ul class="hp-src">${s.map(x => `<li><a href="${esc(x.url)}"${/^https:\/\/handplot\.org\//.test(x.url) ? "" : ' target="_blank" rel="noopener"'}>${esc(x.title)}</a></li>`).join("")}</ul>` : "";

  $("form").addEventListener("submit", async e => {
    e.preventDefault();
    const question = q.value.trim();
    if (!question || send.disabled) return;
    add("hp-me", esc(question)); q.value = ""; q.style.height = "";
    const wait = add("hp-bot", '<span class="hp-sr">Thinking…</span><span class="hp-wait" aria-hidden="true">Thinking…</span>'); send.disabled = true;
    // the answer takes ~10 s: change the word every 2 s so it's clearly working (shown only, not read out each time)
    let n = 0; const tick = setInterval(() => { const w = wait.querySelector(".hp-wait"); if (w) w.textContent = WAIT[++n % WAIT.length] + "…"; }, 2000);
    try {
      const r = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question, history: history.slice(-6) }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.answer) {
        wait.innerHTML = rich(j.answer) + sources(j.sources);
        history.push({ role: "user", content: question }, { role: "assistant", content: j.answer });
      } else {
        wait.innerHTML = esc(j.error || "Sorry, the helper isn't available right now.") + " " +
          (j.sources && j.sources.length ? "These parts of the guide may help:" + sources(j.sources) : 'See the <a href="/#guide">guide</a>.');
      }
    } catch {
      wait.innerHTML = 'Can\'t reach the helper (are you offline?). See the <a href="/#guide">guide</a>.';
    }
    clearInterval(tick); send.disabled = false; log.scrollTop = log.scrollHeight; q.focus();
  });
})();
