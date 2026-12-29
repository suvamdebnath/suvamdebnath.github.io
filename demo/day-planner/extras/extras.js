/* Day Planner — extras layer
   Progressive additions on top of the app; the app's own design is untouched.
   Features: tools panel, backup export/import, calendar .ics, print my day,
   real temperature, speak replies, reminders, habit editing, extra looks, PWA. */
(() => {
  "use strict";

  const KEY = "pro_extras_v1";
  const DAY_KEY = "pro_day_v1";
  const FAM_KEY = "pro_family_v1";

  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  let S = Object.assign({ wxOn: true, wx: null, tts: false, notif: false, seen: {} }, read());
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

  const getJSON = (k) => { try { return JSON.parse(localStorage.getItem(k)) || null; } catch { return null; } };
  const setJSON = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const fmtTime = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(Math.round(m % 60)).padStart(2, "0")}`;

  function toast(msg) {
    const t = document.createElement("div");
    t.className = "dlx-toast"; t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2600);
  }

  /* ---------------- looks ---------------- */
  const THEMES = ["light", "dark", "sepia", "ocean", "forest"];
  function applyTheme(t) {
    if (!THEMES.includes(t)) return;
    localStorage.setItem("pro_theme", t);
    document.body.dataset.theme = t;
    paintThemes();
  }
  function currentTheme() { return document.body.dataset.theme || "light"; }

  /* ---------------- day data helpers ---------------- */
  const dayState = () => getJSON(DAY_KEY) || {};
  const famState = () => getJSON(FAM_KEY) || {};
  const acctName = () => {
    try { const a = JSON.parse(localStorage.getItem("pro_account") || "null"); if (a && a.name) return a.name.trim().split(/\s+/)[0] || "there"; } catch {}
    return "Maya";
  };
  const habitDoneToday = (h) => {
    const idx = (new Date().getDay() + 6) % 7;
    return !!(h.week && h.week[idx]);
  };

  /* ---------------- backup (same file format as the app's own Account > Your data) ---------------- */
  function exportBackup() {
    const data = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("pro_") && k !== "pro_session" && k !== "pro_account") data[k] = localStorage.getItem(k);
    }
    const blob = new Blob([JSON.stringify({ app: "day-planner-pro", saved: new Date().toISOString(), data }, null, 2)], { type: "application/json" });
    const a = Object.assign(document.createElement("a"), {
      href: URL.createObjectURL(blob),
      download: `day-planner-${todayStr()}.json`,
    });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast("Backup downloaded");
  }
  function importBackup(file) {
    return file.text().then((txt) => {
      const parsed = JSON.parse(txt);
      const data = parsed && parsed.data ? parsed.data : null;
      if (!data || typeof data !== "object") throw new Error("That isn't a Day Planner backup file.");
      const entries = Object.entries(data).filter(([k, v]) => k.startsWith("pro_") && k !== "pro_session" && k !== "pro_account" && typeof v === "string");
      if (!entries.length) throw new Error("That backup looks empty.");
      for (let i = 0; i < localStorage.length;) {
        const k = localStorage.key(i);
        if (k && k.startsWith("pro_") && k !== "pro_session" && k !== "pro_account") { localStorage.removeItem(k); continue; }
        i++;
      }
      entries.forEach(([k, v]) => localStorage.setItem(k, v));
      location.reload();
    });
  }

  /* ---------------- calendar .ics ---------------- */
  function icsEscape(s) { return String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n"); }
  function exportIcs() {
    const d = dayState();
    const blocks = (d.blocks || []).slice().sort((a, b) => a.start - b.start);
    const t = new Date();
    const P = (n) => String(n).padStart(2, "0");
    const stamp = `${t.getFullYear()}${P(t.getMonth() + 1)}${P(t.getDate())}T${P(t.getHours())}${P(t.getMinutes())}${P(t.getSeconds())}`;
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Day Planner//EN", "CALSCALE:GREGORIAN"];
    blocks.forEach((b) => {
      const sd = new Date(t.getFullYear(), t.getMonth(), t.getDate(), Math.floor(b.start / 60), b.start % 60, 0);
      const ed = new Date(t.getFullYear(), t.getMonth(), t.getDate(), Math.floor(b.end / 60) % 24, b.end % 60, 0);
      const f = (x) => `${x.getFullYear()}${P(x.getMonth() + 1)}${P(x.getDate())}T${P(x.getHours())}${P(x.getMinutes())}00`;
      lines.push("BEGIN:VEVENT");
      lines.push(`UID:${b.id || Math.random().toString(36).slice(2)}@day-planner`);
      lines.push(`DTSTAMP:${stamp}`);
      lines.push(`DTSTART:${f(sd)}`);
      lines.push(`DTEND:${f(ed)}`);
      lines.push(`SUMMARY:${icsEscape(b.title)}`);
      if (b.where) lines.push(`LOCATION:${icsEscape(b.where)}`);
      lines.push("END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    const blob = new Blob([lines.join("\r\n")], { type: "text/calendar" });
    const a = Object.assign(document.createElement("a"), {
      href: URL.createObjectURL(blob),
      download: `day-planner-${todayStr()}.ics`,
    });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast(`Calendar file with ${blocks.length} blocks downloaded`);
  }

  /* ---------------- print my day ---------------- */
  function printDay() {
    const d = dayState();
    const f = famState();
    const now = new Date();
    const k = now.getHours() * 60 + now.getMinutes();
    const greet = k < 720 ? "Good morning" : k < 1080 ? "Good afternoon" : "Good evening";
    const dateStr = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    const blocks = (d.blocks || []).slice().sort((a, b) => a.start - b.start);
    const tasks = (d.tasks || []).slice();
    const tops = tasks.filter((x) => x.top);
    const rest = tasks.filter((x) => !x.top);
    const habits = d.habits || [];
    const notes = d.notes || [];
    const monIdx = (now.getDay() + 6) % 7;

    const blockRows = blocks.map((b) => `<tr><td class="t">${fmtTime(b.start)}–${fmtTime(b.end)}</td><td><b>${esc(b.title)}</b>${b.where ? `<span class="w">${esc(b.where)}</span>` : ""}</td></tr>`).join("");
    const taskRow = (x, star) => `<li class="${x.done ? "done" : ""}">${star ? '<span class="star">★</span>' : ""}${esc(x.title)}<span class="meta">${esc(x.tag || "")}${x.mins ? ` · ${x.mins}m` : ""}</span></li>`;
    const habitChips = habits.map((h) => `<span class="hb ${habitDoneToday(h) ? "hb-done" : ""}">${esc(h.name)} · ${esc(h.goal || "")}${h.streak ? ` · ${h.streak}d` : ""}${habitDoneToday(h) ? " ✓" : ""}</span>`).join("");
    const noteRows = notes.map((n) => `<li><b>${esc(n.at || "")}</b> ${esc(n.text)}</li>`).join("");

    const w = window.open("", "_blank", "width=760,height=900");
    if (!w) { toast("Allow pop-ups to print"); return; }
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>My day — ${dateStr}</title><style>
      body{font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#0e1530;margin:36px;max-width:720px}
      h1{font-size:26px;margin:0 0 2px}h2{font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:#8a91ab;margin:26px 0 10px;border-bottom:1px solid #e4e7f1;padding-bottom:6px}
      .date{color:#4a5272;font-size:14px;margin-bottom:18px}
      table{width:100%;border-collapse:collapse}td{padding:7px 6px;border-bottom:1px solid #eef0f6;font-size:14px;vertical-align:top}
      td.t{white-space:nowrap;color:#4a5272;font-variant-numeric:tabular-nums;width:110px}
      .w{display:block;color:#8a91ab;font-size:12px}
      ul{list-style:none;padding:0;margin:0}li{padding:7px 6px;border-bottom:1px solid #eef0f6;font-size:14px}
      li.done{color:#8a91ab;text-decoration:line-through}
      .meta{color:#8a91ab;font-size:12px;margin-left:8px}.star{color:#d48a00;margin-right:6px}
      .hb{display:inline-block;border:1px solid #e4e7f1;border-radius:999px;padding:5px 12px;font-size:12.5px;margin:0 6px 6px 0;color:#4a5272}
      .hb-done{background:#e0f6ec;border-color:#bfe8d2;color:#0e6e4c}
      .foot{margin-top:30px;color:#8a91ab;font-size:11.5px}
      @media print{body{margin:14mm}}
    </style></head><body>
      <h1>${greet}, ${esc(acctName())}.</h1>
      <div class="date">${dateStr} · Day Planner</div>
      <h2>Timeline</h2><table>${blockRows || '<tr><td>Nothing planned — a rare gift.</td></tr>'}</table>
      <h2>Tasks</h2><ul>${tops.map((x) => taskRow(x, true)).join("")}${rest.map((x) => taskRow(x, false)).join("") || '<li>Nothing left.</li>'}</ul>
      ${habits.length ? `<h2>Habits</h2><div>${habitChips}</div>` : ""}
      ${notes.length ? `<h2>Notes</h2><ul>${noteRows}</ul>` : ""}
      <div class="foot">Generated ${now.toLocaleTimeString("en-GB")} · your planner, on paper</div>
      <script>window.onload=function(){setTimeout(function(){window.print()},250)}<\/script>
    </body></html>`);
    w.document.close();
  }

  /* ---------------- real temperature ---------------- */
  const WMO = (c) => {
    if (c === 0) return "clear";
    if (c <= 2) return "clear";
    if (c === 3 || (c >= 45 && c <= 48)) return "cloudy";
    if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95) return "rain";
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return "snow";
    return "cloudy";
  };
  const WTTR = (c) => {
    c = Number(c) || 0;
    if (c === 113) return "clear";
    if ([116, 143, 248, 260].includes(c)) return "cloudy";
    if ([179, 227, 230, 320, 323, 326, 329, 332, 335, 338, 368, 371, 395].includes(c)) return "snow";
    return "rain";
  };
  async function fetchWeather() {
    if (!S.wx || !S.wx.lat) return;
    try {
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${S.wx.lat}&longitude=${S.wx.lon}&current=temperature_2m,weather_code&timezone=auto`);
      if (!r.ok) throw new Error("open-meteo " + r.status);
      const j = await r.json();
      const cur = j && j.current;
      if (cur && typeof cur.temperature_2m === "number") {
        S.wx = Object.assign({}, S.wx, { temp: Math.round(cur.temperature_2m), label: WMO(cur.weather_code), ts: Date.now() });
        save(); patchTemps();
        return;
      }
      throw new Error("no data");
    } catch {
      // fallback provider (no key, generous limits)
      try {
        const q = S.wx.city && S.wx.city !== "My location" ? S.wx.city : `${S.wx.lat},${S.wx.lon}`;
        const r2 = await fetch(`https://wttr.in/${encodeURIComponent(q)}?format=j1`);
        if (!r2.ok) return;
        const j2 = await r2.json();
        const cur2 = j2 && j2.current_condition && j2.current_condition[0];
        if (cur2 && cur2.temp_C != null) {
          S.wx = Object.assign({}, S.wx, { temp: Math.round(Number(cur2.temp_C)), label: WTTR(cur2.weatherCode), ts: Date.now() });
          save(); patchTemps();
        }
      } catch {}
    }
  }
  async function setPlace(lat, lon, city) {
    S.wx = Object.assign({}, S.wx || {}, { lat, lon, city: city || S.wx?.city || "My place" });
    save(); await fetchWeather();
    toast(`Weather set — ${S.wx?.city || ""}`);
  }
  function patchTemps() {
    if (!S.wxOn || !S.wx || typeof S.wx.temp !== "number") return;
    document.querySelectorAll('span[class*="max-sm:hidden"]').forEach((el) => {
      if (/^-?\d+°$/.test(el.textContent.trim())) el.textContent = `${S.wx.temp}°`;
    });
  }
  setInterval(patchTemps, 1000);
  setInterval(fetchWeather, 30 * 60 * 1000);

  /* ---------------- speak replies (TTS) ---------------- */
  let lastSpoken = "";
  function speak(text) {
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = navigator.language || "en-GB";
      u.rate = 1;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    } catch {}
  }
  function watchReplies() {
    new MutationObserver(() => {
      if (!S.tts) return;
      const nodes = document.querySelectorAll('[class*="bg-[var(--dl-primary)]"][class*="py-2.5"][class*="text-white"]');
      const last = nodes[nodes.length - 1];
      if (last) {
        const txt = (last.textContent || "").trim();
        if (txt && txt !== lastSpoken && txt.length < 500) { lastSpoken = txt; speak(txt); }
      }
    }).observe(document.body, { childList: true, subtree: true });
  }

  /* ---------------- reminders ---------------- */
  const seenToday = (k) => S.seen[k] === todayStr();
  const markSeen = (k) => { S.seen[k] = todayStr(); save(); };
  async function checkReminders() {
    if (!S.notif || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const now = new Date();
    const k = now.getHours() * 60 + now.getMinutes();
    const P = (n) => String(n).padStart(2, "0");
    const ymd = `${now.getFullYear()}-${P(now.getMonth() + 1)}-${P(now.getDate())}`;
    const msgs = [];

    (famState().birthdays || []).forEach((b) => {
      const [bm, bd] = String(b.date || "").split("-").map(Number);
      if (!bm || !bd) return;
      let next = new Date(now.getFullYear(), bm - 1, bd);
      if (next < new Date(now.getFullYear(), now.getMonth(), now.getDate())) next = new Date(now.getFullYear() + 1, bm - 1, bd);
      const days = Math.round((next - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
      if (days >= 0 && days <= 3) {
        const key = `bd:${b.name}:${next.getFullYear()}`;
        if (!seenToday(key)) { msgs.push(days === 0 ? `${b.name}'s birthday is today!` : `${b.name}'s birthday in ${days} day${days > 1 ? "s" : ""}`); markSeen(key); }
      }
    });

    (dayState().blocks || []).forEach((b) => {
      const left = b.start - k;
      if (left > 0 && left <= 45) {
        const key = `bl:${b.id}:${ymd}`;
        if (!seenToday(key)) { msgs.push(`${b.title} starts in ${left} min`); markSeen(key); }
      }
    });

    if (msgs.length) {
      try { new Notification("Day Planner", { body: msgs.slice(0, 3).join("\n"), tag: "dlx-" + ymd }); } catch {}
    }
  }
  setInterval(checkReminders, 5 * 60 * 1000);

  /* ---------------- habits editor ---------------- */
  const H_ICONS = ["droplet", "book", "run", "leaf", "pen", "moon"];
  const H_TONES = ["sky", "green", "coral", "violet", "sun", "ink"];
  function deleteHabit(id) {
    const d = getJSON(DAY_KEY); if (!d) return;
    d.habits = (d.habits || []).filter((h) => h.id !== id);
    setJSON(DAY_KEY, d);
    location.reload();
  }
  function addHabit(name, goal, icon, tone) {
    const d = getJSON(DAY_KEY); if (!d) return;
    const id = "hx" + Math.random().toString(36).slice(2, 7);
    d.habits = d.habits || [];
    d.habits.push({ id, name, icon, tone, goal, week: [false, false, false, false, false, false, false], streak: 0 });
    setJSON(DAY_KEY, d);
    location.reload();
  }

  /* ---------------- UI ---------------- */
  const FAB_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>';

  let fab, panel, deferredInstall = null;

  function buildUI() {
    fab = document.createElement("button");
    fab.className = "dlx-fab"; fab.type = "button";
    fab.setAttribute("aria-label", "Tools");
    fab.title = "Tools";
    fab.innerHTML = FAB_SVG;
    document.body.appendChild(fab);

    panel = document.createElement("div");
    panel.className = "dlx-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Tools");
    document.body.appendChild(panel);
    panel.innerHTML = `
      <div class="dlx-head"><b>Tools</b><button type="button" class="dlx-x" aria-label="Close">✕</button></div>
      <p class="dlx-sub">Little helpers on the side — your planner stays exactly as it is.</p>

      <div class="dlx-sec">
        <p class="dlx-label">Day tools</p>
        <div class="dlx-btnrow">
          <button type="button" id="dlx-print" class="dl-btn dl-btn-ghost">Print my day</button>
          <button type="button" id="dlx-ics" class="dl-btn dl-btn-ghost">Calendar file</button>
        </div>
        <p class="dlx-hint">Print makes a clean paper sheet. Calendar file adds today's blocks to Google or Apple Calendar.</p>
      </div>

      <div class="dlx-sec">
        <p class="dlx-label">Your data</p>
        <div class="dlx-btnrow">
          <button type="button" id="dlx-export" class="dl-btn dl-btn-ghost">Download backup</button>
          <button type="button" id="dlx-import" class="dl-btn dl-btn-ghost">Restore backup</button>
          <input type="file" id="dlx-file" accept="application/json,.json" hidden>
        </div>
        <p class="dlx-hint">One file with everything — tasks, habits, books, notes. Same format as Account → Your data.</p>
      </div>

      <div class="dlx-sec">
        <p class="dlx-label">Looks</p>
        <div class="dlx-grid" id="dlx-themes"></div>
        <p class="dlx-hint">Sepia, Ocean and Forest are new — Light and Dark are the planner's own.</p>
      </div>

      <div class="dlx-sec">
        <p class="dlx-label">Habits</p>
        <div id="dlx-habits"></div>
        <div class="dlx-row" style="margin-top:10px">
          <input class="dlx-input dlx-grow" id="dlx-hname" placeholder="New habit, e.g. Stretch">
          <input class="dlx-input" id="dlx-hgoal" placeholder="Goal" style="width:110px">
        </div>
        <div class="dlx-row" style="margin-top:8px">
          <select class="dlx-input dlx-grow" id="dlx-hicon">${H_ICONS.map((i) => `<option value="${i}">${i}</option>`).join("")}</select>
          <select class="dlx-input" id="dlx-htone">${H_TONES.map((i) => `<option value="${i}">${i}</option>`).join("")}</select>
          <button type="button" id="dlx-hadd" class="dl-btn dl-btn-primary" style="padding:0 16px">Add</button>
        </div>
        <p class="dlx-hint">Adding or removing refreshes the page once.</p>
      </div>

      <div class="dlx-sec">
        <p class="dlx-label">Live</p>
        <div class="dlx-toggle-row"><span class="dlx-grow"><span class="dlx-tname">Real temperature</span><span class="dlx-tsub" id="dlx-wxinfo"> — </span></span><button type="button" class="dlx-switch" id="dlx-wxon" role="switch" aria-checked="false"></button></div>
        <div class="dlx-row" style="margin-top:8px">
          <input class="dlx-input dlx-grow" id="dlx-city" placeholder="City, e.g. Delhi">
          <button type="button" id="dlx-wxcity" class="dl-btn dl-btn-ghost">Set</button>
          <button type="button" id="dlx-wxgeo" class="dl-btn dl-btn-ghost">My location</button>
        </div>
        <div class="dlx-toggle-row" style="margin-top:8px"><span class="dlx-grow"><span class="dlx-tname">Speak replies</span><span class="dlx-tsub">The assistant reads its answers aloud</span></span><button type="button" class="dlx-switch" id="dlx-tts" role="switch" aria-checked="false"></button></div>
        <div class="dlx-toggle-row" style="margin-top:8px"><span class="dlx-grow"><span class="dlx-tname">Reminders</span><span class="dlx-tsub">Birthdays and next blocks, as notifications</span></span><button type="button" class="dlx-switch" id="dlx-notif" role="switch" aria-checked="false"></button></div>
      </div>

      <div class="dlx-sec" style="padding-bottom:4px">
        <p class="dlx-label">Account</p>
        <div class="dlx-btnrow">
          <button type="button" id="dlx-acct" class="dl-btn dl-btn-ghost">Name &amp; photo</button>
          <button type="button" id="dlx-lock" class="dl-btn dl-btn-ghost">Lock &amp; switch</button>
          <button type="button" id="dlx-install" class="dl-btn dl-btn-ghost" hidden>Install app</button>
        </div>
        <p class="dlx-hint" id="dlx-accinfo">Name, photo and email live in the planner's own Account section. Lock &amp; switch se account badlo — har account ka data poora alag hai.</p>
      </div>
    `;

    // themes
    const tw = panel.querySelector("#dlx-themes");
    tw.innerHTML = THEMES.map((t) => `<button type="button" class="dlx-chip" data-t="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join("");
    tw.addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (b) applyTheme(b.dataset.t); });

    // day tools
    panel.querySelector("#dlx-print").onclick = () => { printDay(); close(); };
    panel.querySelector("#dlx-ics").onclick = () => { exportIcs(); close(); };

    // backup
    panel.querySelector("#dlx-export").onclick = () => { exportBackup(); };
    const file = panel.querySelector("#dlx-file");
    panel.querySelector("#dlx-import").onclick = () => file.click();
    file.onchange = async () => {
      const f = file.files && file.files[0];
      file.value = "";
      if (!f) return;
      try { await importBackup(f); } catch (e) { toast(e.message || "Couldn't read that file"); }
    };

    // habits
    paintHabits();
    panel.querySelector("#dlx-hadd").onclick = () => {
      const name = panel.querySelector("#dlx-hname").value.trim();
      if (!name) { toast("Give the habit a name first"); return; }
      const goal = panel.querySelector("#dlx-hgoal").value.trim() || "Daily";
      addHabit(name, goal, panel.querySelector("#dlx-hicon").value, panel.querySelector("#dlx-htone").value);
    };

    // live toggles
    const swx = panel.querySelector("#dlx-wxon");
    const stts = panel.querySelector("#dlx-tts");
    const snot = panel.querySelector("#dlx-notif");
    const paintSwitches = () => {
      swx.setAttribute("aria-checked", String(!!S.wxOn));
      stts.setAttribute("aria-checked", String(!!S.tts));
      snot.setAttribute("aria-checked", String(!!S.notif));
      panel.querySelector("#dlx-wxinfo").textContent = S.wx && S.wx.temp != null ? `${S.wx.city || "My place"} · ${S.wx.temp}° ${S.wx.label || ""}` : " — ";
    };
    swx.onclick = () => {
      S.wxOn = !S.wxOn; save();
      if (S.wxOn && (!S.wx || !S.wx.lat)) useMyLocation(true);
      paintSwitches(); patchTemps();
    };
    stts.onclick = () => { S.tts = !S.tts; save(); paintSwitches(); if (S.tts) speak("Speaking replies on"); else try { speechSynthesis.cancel(); } catch {} };
    snot.onclick = async () => {
      if (!S.notif && typeof Notification !== "undefined") {
        const p = await Notification.requestPermission();
        if (p !== "granted") { toast("Notifications are blocked in this browser"); return; }
      }
      S.notif = !S.notif; save(); paintSwitches();
      if (S.notif) { checkReminders(); toast("Reminders on"); }
    };
    panel.querySelector("#dlx-wxcity").onclick = async () => {
      const city = panel.querySelector("#dlx-city").value.trim();
      if (!city) return;
      try {
        const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`);
        const j = await r.json();
        const hit = j && j.results && j.results[0];
        if (!hit) { toast("Couldn't find that city"); return; }
        await setPlace(hit.latitude, hit.longitude, hit.name);
        paintSwitches();
      } catch { toast("Weather lookup failed"); }
    };
    panel.querySelector("#dlx-wxgeo").onclick = () => useMyLocation(false);
    async function useMyLocation(silent) {
      if (!navigator.geolocation) { if (!silent) toast("Location not available"); return; }
      navigator.geolocation.getCurrentPosition(
        async (pos) => { await setPlace(pos.coords.latitude.toFixed(3), pos.coords.longitude.toFixed(3), "My location"); paintSwitches(); },
        () => {
          if (S.wxOn && (!S.wx || !S.wx.lat)) setPlace(28.61, 77.21, "Delhi").then(paintSwitches);
          else if (!silent) toast("Location denied — set a city instead");
        },
        { timeout: 8000 }
      );
    }
    paintSwitches();

    // account + install
    panel.querySelector("#dlx-acct").onclick = () => { location.hash = "account"; close(); };
    panel.querySelector("#dlx-lock").onclick = () => {
      try { localStorage.removeItem("__dlx_auth"); } catch {}
      location.reload(); // gate overlay khulega — account chuno
    };
    try {
      const _g = window.__dlGate;
      if (_g && !_g.disabled && _g.current) {
        const _a = _g.list().find((x) => x.id === _g.current);
        if (_a && document.getElementById("dlx-accinfo")) document.getElementById("dlx-accinfo").textContent = `Abhi andar: ${_a.name}. Lock & switch se account badlo — har account ka data poora alag hai.`;
      }
    } catch {}
    const ib = panel.querySelector("#dlx-install");
    window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredInstall = e; ib.hidden = false; });
    ib.onclick = async () => { if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; ib.hidden = true; } };

    // open/close
    const open = () => { panel.dataset.open = "1"; paintThemes(); paintHabits(); };
    const close = () => { delete panel.dataset.open; };
    fab.onclick = () => { panel.dataset.open ? close() : open(); };
    panel.querySelector(".dlx-x").onclick = close;
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
    document.addEventListener("click", (e) => {
      if (panel.dataset.open && !panel.contains(e.target) && e.target !== fab && !fab.contains(e.target)) close();
    });
  }

  function paintThemes() {
    if (!panel) return;
    panel.querySelectorAll("#dlx-themes [data-t]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.t === currentTheme())));
  }
  function paintHabits() {
    if (!panel) return;
    const wrap = panel.querySelector("#dlx-habits");
    const habits = dayState().habits || [];
    wrap.innerHTML = habits.length ? habits.map((h) => `
      <div class="dlx-habit">
        <span class="dlx-dot" style="background:var(--dl-tone-${h.tone || "sky"})"></span>
        <span class="dlx-hname">${esc(h.name)}</span>
        <span class="dlx-hgoal">${esc(h.goal || "")}</span>
        <button type="button" class="dlx-hdel" data-id="${esc(h.id)}" aria-label="Remove ${esc(h.name)}">✕</button>
      </div>`).join("") : '<p class="dlx-hint">No habits yet.</p>';
    wrap.querySelectorAll(".dlx-hdel").forEach((b) => { b.onclick = () => deleteHabit(b.dataset.id); });
  }

  /* ---------------- boot ---------------- */
  function boot() {
    buildUI();
    paintThemes();
    patchTemps();
    watchReplies();

    // weather: restore cache, refresh if stale, default city on first run
    if (S.wxOn && (!S.wx || !S.wx.lat)) { setPlace(28.61, 77.21, "Delhi"); }
    else if (S.wx && Date.now() - (S.wx.ts || 0) > 30 * 60 * 1000) fetchWeather();

    checkReminders();

    // PWA
    if ("serviceWorker" in navigator && (location.protocol === "https:" || ["localhost", "127.0.0.1"].includes(location.hostname))) {
      const inAppPath = location.pathname.startsWith("/demo/day-planner");
      const url = inAppPath ? "/demo/day-planner/sw.js" : "/sw.js";
      const scope = inAppPath ? "/demo/day-planner/" : "/";
      try { navigator.serviceWorker.register(url, { scope }).catch(() => {}); } catch {}
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
