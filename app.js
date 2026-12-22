(() => {
  "use strict";

  /* =====================================================================
     GymTrack — дневник тренировок. Без сборки и зависимостей.
     Все данные хранятся в localStorage браузера (у каждого свой дневник).
     ===================================================================== */

  // Тот же ключ, что и в первой версии: сохранённые данные не потеряются.
  const STORAGE_KEY = "gymtreker_v1";
  const TABS = ["home", "programs", "progress", "profile"];
  const TAB_TITLES = { home: "Главная", programs: "Программы", progress: "Прогресс", profile: "Профиль" };
  const GROUPS = ["Грудь", "Спина", "Ноги", "Плечи", "Бицепс", "Трицепс", "Предплечье", "Пресс"];

  const RAW_EXERCISES = [
    ["Подтягивания", "Спина", "bodyweight"],
    ["Горизонтальная тяга (узкий)", "Спина", "weight"],
    ["Горизонтальная тяга (средний)", "Спина", "weight"],
    ["Горизонтальная тяга (широкий)", "Спина", "weight"],
    ["Вертикальная тяга (узкий)", "Спина", "weight"],
    ["Вертикальная тяга (средний)", "Спина", "weight"],
    ["Вертикальная тяга (широкий)", "Спина", "weight"],
    ["Гиперэкстензия", "Спина", "bodyweight"],
    ["Шраги с гантелями", "Спина", "weight"],
    ["Вертикальная тяга в хаммере", "Спина", "weight"],
    ["Горизонтальная тяга в хаммере", "Спина", "weight"],
    ["Жим лежа гантелями 30", "Грудь", "weight"],
    ["Жим штанги лежа", "Грудь", "weight"],
    ["Жим гантелей лежа", "Грудь", "weight"],
    ["Бабочка", "Грудь", "weight"],
    ["Разводка гантелей", "Грудь", "weight"],
    ["Махи гантелями в стороны", "Плечи", "weight"],
    ["Махи в стороны в блоке", "Плечи", "weight"],
    ["Обратная бабочка", "Плечи", "weight"],
    ["Жим гантелей сидя над головой", "Плечи", "weight"],
    ["Армейский жим", "Плечи", "weight"],
    ["Жим над головой в тренажере", "Плечи", "weight"],
    ["Сгибания с гантелями дроп-сет", "Бицепс", "weight"],
    ["Сгибания с гантелями сидя 60", "Бицепс", "weight"],
    ["Сгибания на скамье Скотта", "Бицепс", "weight"],
    ["Сгибания со штангой обратным хватом", "Бицепс", "weight"],
    ["Сгибания с W грифом", "Бицепс", "weight"],
    ["Разгибания в блоке", "Трицепс", "weight"],
    ["Разгибания из-за головы", "Трицепс", "weight"],
    ["Скручивания кисти со штангой (сидя)", "Предплечье", "weight"],
    ["Скручивания кисти со штангой (стоя)", "Предплечье", "weight"],
    ["Присед в гакке", "Ноги", "weight"],
    ["Жим ногами", "Ноги", "weight"],
    ["Сгибания ног лежа", "Ноги", "weight"],
    ["Сгибания ног сидя", "Ноги", "weight"],
    ["Разгибания ног сидя", "Ноги", "weight"],
    ["Подъем на носки", "Ноги", "bodyweight"],
    ["Махи перед собой", "Плечи", "weight"],
    ["Жим гантелями 80*", "Грудь", "weight"],
    ["Сгибания с EZ грифом обратным хватом", "Бицепс", "weight"],
    ["Сгибания с EZ грифом", "Бицепс", "weight"]
  ];

  /* ---------------------------- Утилиты ---------------------------- */

  const $ = (id) => document.getElementById(id);
  const nf = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });
  const fmt = (n) => nf.format(Math.round((Number(n) || 0) * 10) / 10);
  const uid = (p) => p + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }

  function parseNum(v) {
    const n = Number(String(v ?? "").replace(",", ".").trim());
    return Number.isFinite(n) ? n : 0;
  }

  function todayISO() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  function dateLabel(iso) {
    const d = new Date(iso + "T00:00:00");
    if (isNaN(d)) return iso;
    const opts = { day: "numeric", month: "short" };
    if (d.getFullYear() !== new Date().getFullYear()) opts.year = "numeric";
    return d.toLocaleDateString("ru-RU", opts).replace(" г.", "");
  }

  function shortDate(iso) {
    const d = new Date(iso + "T00:00:00");
    if (isNaN(d)) return iso;
    return String(d.getDate()).padStart(2, "0") + "." + String(d.getMonth() + 1).padStart(2, "0");
  }

  /* ----------------------- Коэффициенты и формулы ----------------------- */

  // Коэффициент тоннажа (как в дневнике): гантели считаются за две руки и т. д.
  function inferCoeff(name, type) {
    const n = name.toLowerCase();
    if (type === "bodyweight" && n.includes("подтягиван")) return 1.0;
    if (n.includes("гантел") || n.includes("поочеред") || n.includes("махи гантел") || n.includes("сгибания с гантел")) return 2.0;
    if (n.includes("жим ногами")) return 0.7;
    if (n.includes("гакк")) return 0.75;
    if (n.includes("бабочк")) return 0.8;
    if (n.includes("блок") || n.includes("хаммер") || n.includes("тренажер") || n.includes("разгибания ног") || n.includes("сгибания ног") || n.includes("носки")) return 0.85;
    return 1.0;
  }

  // Рабочий вес подхода: для упражнений с собственным весом добавляется вес тела.
  const setLoad = (s) => (Number(s.bw) || 0) + (Number(s.weight) || 0);
  // Тоннаж подхода = вес × повторы × коэффициент.
  const setTonnage = (s) => setLoad(s) * (Number(s.reps) || 0) * (Number(s.coeff) || 1);
  // 1ПМ по формуле Эпли.
  function setE1RM(s) {
    const load = setLoad(s);
    const r = Number(s.reps) || 0;
    if (load <= 0 || r <= 0) return 0;
    return r === 1 ? load : load * (1 + r / 30);
  }
  const itemTonnage = (it) => it.sets.reduce((a, s) => a + setTonnage(s), 0);
  const itemBestE1RM = (it) => it.sets.reduce((a, s) => Math.max(a, setE1RM(s)), 0);

  /* ------------------------------ Состояние ------------------------------ */

  function defaultState() {
    const seen = new Set();
    const exercises = [];
    for (const [name, muscle, type] of RAW_EXERCISES) {
      const key = name.trim().toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      exercises.push({ id: "ex_" + exercises.length, name, muscle, type, coeff: inferCoeff(name, type), repRange: [8, 12] });
    }
    exercises.sort((a, b) => a.name.localeCompare(b.name, "ru"));
    return {
      profile: { weight: 80, height: 180, birthYear: 1995 },
      activeWorkout: null,
      history: [],
      programs: [
        { id: "p1", name: "Верх", days: [1, 4], active: true, exercises: [] },
        { id: "p2", name: "Низ", days: [2, 5], active: true, exercises: [] }
      ],
      goals: [{ id: "g1", title: "Тренировок в месяц", current: 0, target: 12, unit: "шт" }],
      exercises
    };
  }

  // Приводит данные (из localStorage или импорта) к актуальному виду.
  function normalize(parsed) {
    const base = defaultState();
    const p = parsed && typeof parsed === "object" ? parsed : {};
    const out = {
      profile: { ...base.profile, ...(p.profile || {}) },
      activeWorkout: p.activeWorkout && Array.isArray(p.activeWorkout.items) ? p.activeWorkout : null,
      history: Array.isArray(p.history) ? p.history.filter((h) => h && h.id && h.date) : [],
      programs: Array.isArray(p.programs) ? p.programs : base.programs,
      goals: Array.isArray(p.goals) && p.goals.length ? p.goals : base.goals,
      exercises: Array.isArray(p.exercises) && p.exercises.length ? p.exercises : base.exercises
    };
    out.programs.forEach((pr) => { if (!Array.isArray(pr.exercises)) pr.exercises = []; });
    return out;
  }

  let state = defaultState();

  // Состояние интерфейса (в память не сохраняется)
  const ui = {
    tab: TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "home",
    search: "",
    muscle: "all",
    openHist: null,
    progEx: null,
    editProg: null,
    drafts: {}
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      state = normalize(JSON.parse(raw));
    } catch (e) {
      showError("Данные в хранилище повреждены, загружен чистый профиль: " + e.message);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      showError("Не удалось сохранить данные: " + e.message);
    }
  }

  function showError(msg) {
    const el = $("errorBanner");
    if (!el) return;
    el.innerHTML = `<div class="error-box">${esc(msg)}<button class="btn secondary mt-s" data-action="reset">Сбросить локальные данные</button></div>`;
  }

  /* ------------------------- Уведомление / Отмена ------------------------- */

  let toastTimer = null;
  let toastAction = null;

  function toast(text, actionLabel, fn, ms) {
    clearTimeout(toastTimer);
    toastAction = fn || null;
    $("toastText").textContent = text;
    const btn = $("toastBtn");
    btn.hidden = !fn;
    btn.textContent = actionLabel || "";
    $("toast").hidden = false;
    toastTimer = setTimeout(hideToast, ms || (fn ? 5000 : 2500));
  }

  function hideToast() {
    clearTimeout(toastTimer);
    toastAction = null;
    $("toast").hidden = true;
  }

  function flash(text) { toast(text); }

  $("toastBtn").addEventListener("click", () => {
    const fn = toastAction;
    hideToast();
    if (fn) { fn(); saveState(); render(); }
  });

  /* --------------------------- Выборки / расчёты --------------------------- */

  const sortedHistory = () =>
    state.history.slice().sort((a, b) => b.date.localeCompare(a.date) || (b.startedAt || 0) - (a.startedAt || 0));

  const exById = (id) => state.exercises.find((e) => e.id === id);
  const typeOf = (it) => it.type || exById(it.exId)?.type || "weight";

  // Подходы прошлой тренировки с этим упражнением
  function lastSession(exId) {
    for (const h of sortedHistory()) {
      const it = (h.items || []).find((x) => x.exId === exId && x.sets && x.sets.length);
      if (it) return { date: h.date, sets: it.sets };
    }
    return null;
  }

  function monthKey(iso) { return iso.slice(0, 7); }

  function monthStats() {
    const key = monthKey(todayISO());
    const list = state.history.filter((h) => monthKey(h.date) === key);
    return { count: list.length, tonnage: list.reduce((a, h) => a + (h.tonnage || 0), 0) };
  }

  // Ряд «лучший 1ПМ по тренировкам» для упражнения (от старых к новым)
  function e1rmSeries(exId) {
    const pts = [];
    for (const h of sortedHistory().reverse()) {
      const it = (h.items || []).find((x) => x.exId === exId && x.sets && x.sets.length);
      if (!it) continue;
      const v = itemBestE1RM(it);
      if (v > 0) pts.push({ date: h.date, value: v });
    }
    return pts;
  }

  function trackedExercises() {
    const map = new Map();
    for (const h of sortedHistory()) {
      for (const it of h.items || []) {
        if (it.sets && it.sets.length && !map.has(it.exId)) map.set(it.exId, it.name);
      }
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }

  /* ------------------------------- Графики ------------------------------- */

  function barChart(data) {
    if (!data.length) return "";
    const W = 340, H = 150, padL = 8, padR = 8, padT = 22, padB = 22;
    const max = Math.max(...data.map((d) => d.value), 1);
    const slot = (W - padL - padR) / data.length;
    const bw = Math.min(26, slot * 0.64);
    let svg = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Тоннаж по тренировкам">`;
    svg += `<line class="grid" x1="${padL}" x2="${W - padR}" y1="${H - padB}" y2="${H - padB}"/>`;
    data.forEach((d, i) => {
      const h = Math.max(2, ((H - padT - padB) * d.value) / max);
      const x = padL + slot * i + (slot - bw) / 2;
      const y = H - padB - h;
      const last = i === data.length - 1;
      svg += `<rect class="bar${last ? " last" : ""}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="4"/>`;
      if (last) svg += `<text class="val" x="${(x + bw / 2).toFixed(1)}" y="${(y - 6).toFixed(1)}" text-anchor="middle">${fmt(d.value)}</text>`;
    });
    svg += `<text x="${padL}" y="${H - 6}">${esc(data[0].label)}</text>`;
    if (data.length > 1) svg += `<text x="${W - padR}" y="${H - 6}" text-anchor="end">${esc(data[data.length - 1].label)}</text>`;
    return svg + "</svg>";
  }

  function lineChart(points) {
    if (!points.length) return "";
    const W = 340, H = 160, padL = 34, padR = 12, padT = 16, padB = 24;
    const vals = points.map((p) => p.value);
    let min = Math.min(...vals), max = Math.max(...vals);
    if (min === max) { min -= 1; max += 1; }
    const span = max - min;
    min -= span * 0.1; max += span * 0.1;
    const x = (i) => (points.length === 1 ? (padL + W - padR) / 2 : padL + ((W - padL - padR) * i) / (points.length - 1));
    const y = (v) => padT + (H - padT - padB) * (1 - (v - min) / (max - min));
    let svg = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Динамика 1ПМ">`;
    [min, (min + max) / 2, max].forEach((v) => {
      svg += `<line class="grid" x1="${padL}" x2="${W - padR}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/>`;
      svg += `<text x="${padL - 6}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end">${Math.round(v)}</text>`;
    });
    if (points.length > 1) {
      svg += `<polyline class="line" points="${points.map((p, i) => x(i).toFixed(1) + "," + y(p.value).toFixed(1)).join(" ")}"/>`;
    }
    points.forEach((p, i) => {
      svg += `<circle class="dot" cx="${x(i).toFixed(1)}" cy="${y(p.value).toFixed(1)}" r="3.5"/>`;
    });
    svg += `<text x="${padL}" y="${H - 6}">${shortDate(points[0].date)}</text>`;
    if (points.length > 1) svg += `<text x="${W - padR}" y="${H - 6}" text-anchor="end">${shortDate(points[points.length - 1].date)}</text>`;
    return svg + "</svg>";
  }

  /* ----------------------------- Тренировка ----------------------------- */

  function makeItem(ex) {
    return { exId: ex.id, name: ex.name, muscle: ex.muscle, type: ex.type, coeff: ex.coeff, sets: [] };
  }

  function startWorkout(programId) {
    if (state.activeWorkout) { flash("Сначала завершите текущую тренировку"); return; }
    const prog = state.programs.find((p) => p.id === programId);
    const items = (prog ? prog.exercises : []).map((id) => exById(id)).filter(Boolean).map(makeItem);
    state.activeWorkout = { id: uid("w"), title: prog ? prog.name : "Свободная тренировка", startedAt: Date.now(), lastSetAt: null, items };
    ui.drafts = {};
    ui.tab = "home";
    saveState();
    render();
  }

  function draftFor(it, i) {
    if (ui.drafts[i]) return ui.drafts[i];
    const own = it.sets[it.sets.length - 1];
    const prev = lastSession(it.exId);
    const src = own || (prev && prev.sets[0]);
    if (!src) return { w: "", r: "" };
    return { w: src.weight > 0 ? String(src.weight) : "", r: String(src.reps) };
  }

  function addSet(i) {
    const aw = state.activeWorkout;
    const it = aw && aw.items[i];
    if (!it) return;
    const d = draftFor(it, i);
    const w = parseNum(d.w);
    const r = Math.floor(parseNum(d.r));
    const isBody = typeOf(it) === "bodyweight";
    if (!(r > 0)) { flash("Укажите количество повторов"); return; }
    if (!isBody && !(w > 0)) { flash("Укажите вес"); return; }
    it.sets.push({ weight: w, reps: r, coeff: it.coeff, bw: isBody ? Number(state.profile.weight) || 0 : 0 });
    aw.lastSetAt = Date.now();
    delete ui.drafts[i];
    saveState();
    render();
  }

  function deleteSet(i, j) {
    const it = state.activeWorkout && state.activeWorkout.items[i];
    if (!it || !it.sets[j]) return;
    const [removed] = it.sets.splice(j, 1);
    delete ui.drafts[i];
    saveState();
    render();
    toast("Подход удалён", "Отменить", () => it.sets.splice(j, 0, removed));
  }

  function removeItem(i) {
    const aw = state.activeWorkout;
    if (!aw || !aw.items[i]) return;
    const [removed] = aw.items.splice(i, 1);
    ui.drafts = {};
    saveState();
    render();
    toast("Упражнение убрано", "Отменить", () => aw.items.splice(i, 0, removed));
  }

  function addExerciseToWorkout(exId) {
    const ex = exById(exId);
    const aw = state.activeWorkout;
    if (!ex || !aw) return;
    if (aw.items.some((it) => it.exId === exId)) { flash("Это упражнение уже в тренировке"); return; }
    aw.items.push(makeItem(ex));
    ui.tab = "home";
    saveState();
    render();
  }

  function finishWorkout() {
    const aw = state.activeWorkout;
    if (!aw) return;
    const items = aw.items.filter((it) => it.sets.length);
    if (!items.length) {
      if (!confirm("В тренировке нет подходов. Закрыть без сохранения?")) return;
      state.activeWorkout = null;
      ui.drafts = {};
      saveState();
      render();
      return;
    }
    const tonnage = items.reduce((a, it) => a + itemTonnage(it), 0);
    state.history.unshift({
      id: aw.id,
      title: aw.title,
      date: todayISO(),
      startedAt: aw.startedAt,
      durationMin: Math.max(1, Math.round((Date.now() - aw.startedAt) / 60000)),
      setsCount: items.reduce((a, it) => a + it.sets.length, 0),
      tonnage: Math.round(tonnage),
      items: items.map(({ exId, name, muscle, type, coeff, sets }) => ({ exId, name, muscle, type: type || exById(exId)?.type || "weight", coeff, sets }))
    });
    state.activeWorkout = null;
    ui.drafts = {};
    saveState();
    render();
    flash("Тренировка сохранена");
  }

  function cancelWorkout() {
    if (!state.activeWorkout) return;
    if (!confirm("Отменить тренировку? Введённые подходы будут потеряны.")) return;
    state.activeWorkout = null;
    ui.drafts = {};
    saveState();
    render();
  }

  /* ------------------------------ Экран: Главная ------------------------------ */

  function renderItem(it, i) {
    const isBody = typeOf(it) === "bodyweight";
    const prev = lastSession(it.exId);
    const d = draftFor(it, i);
    const best = itemBestE1RM(it);
    const setsHtml = it.sets
      .map((s, j) => {
        const wTxt = isBody ? (s.weight > 0 ? `+${fmt(s.weight)} кг` : "свой вес") : `${fmt(s.weight)} кг`;
        return `<div class="set-row">
          <span class="set-n">${j + 1}</span>
          <span>${wTxt} × ${s.reps}</span>
          <span class="set-e1">1ПМ ${fmt(setE1RM(s))}</span>
          <button class="icon-btn" data-action="del-set" data-i="${i}" data-j="${j}" aria-label="Удалить подход ${j + 1}">×</button>
        </div>`;
      })
      .join("");
    const prevTxt = prev
      ? `Прошлый раз (${dateLabel(prev.date)}): ${prev.sets.map((s) => `${fmt(s.weight)}×${s.reps}`).join(", ")}`
      : "Раньше не выполнялось";
    return `<div class="workout-item">
      <div class="row-between">
        <div style="min-width:0">
          <strong>${esc(it.name)}</strong><span class="pill">кф ×${fmt(it.coeff)}</span>
          <div class="label small" style="margin:4px 0 0">${esc(prevTxt)}</div>
        </div>
        <button class="icon-btn" data-action="remove-item" data-i="${i}" aria-label="Убрать упражнение">×</button>
      </div>
      ${setsHtml ? `<div class="mt-s">${setsHtml}</div>` : ""}
      ${best > 0 ? `<div class="label small" style="margin:4px 0 0">Лучший 1ПМ сейчас: ${fmt(best)} кг</div>` : ""}
      <div class="add-set">
        <input type="number" inputmode="decimal" step="0.5" min="0" placeholder="${isBody ? "+ кг" : "кг"}" value="${esc(d.w)}" data-draft="w" data-i="${i}" aria-label="Вес, кг" />
        <input type="number" inputmode="numeric" step="1" min="1" placeholder="повт." value="${esc(d.r)}" data-draft="r" data-i="${i}" aria-label="Повторы" />
        <button class="btn" data-action="add-set" data-i="${i}" aria-label="Добавить подход">+</button>
      </div>
    </div>`;
  }

  function renderActive(aw) {
    return `<section class="card">
      <div class="row-between">
        <div>
          <div class="label">Активная тренировка</div>
          <div class="h2">${esc(aw.title)}</div>
        </div>
        <div class="rest" id="rest" aria-hidden="true"></div>
      </div>
      <div class="mt-s">
        ${aw.items.length ? aw.items.map(renderItem).join("") : `<p class="empty">Добавьте упражнения из программы или библиотеки.</p>`}
      </div>
      <div class="row-2 mt">
        <button class="btn" data-action="finish">Завершить</button>
        <button class="btn secondary" data-action="goto" data-tab="programs">+ Упражнение</button>
      </div>
      <button class="btn ghost mt-s" data-action="cancel-workout">Отменить тренировку</button>
    </section>`;
  }

  function renderHome() {
    const aw = state.activeWorkout;
    const ms = monthStats();
    const goal = state.goals[0] || { target: 12 };
    const pct = Math.min(100, Math.round((ms.count / Math.max(1, goal.target)) * 100));
    const last = sortedHistory()[0];

    const startCard = aw
      ? renderActive(aw)
      : `<section class="card">
          <div class="label">Быстрый старт</div>
          <button class="btn" data-action="start">Начать тренировку</button>
          ${state.programs.length ? `<div class="label mt">Или по программе</div>
            <div class="row-2" style="gap:8px">${state.programs.slice(0, 4).map((p) => `<button class="btn secondary" data-action="start" data-id="${esc(p.id)}">${esc(p.name)}</button>`).join("")}</div>` : ""}
        </section>`;

    return `${startCard}
      <section class="card tappable" data-action="goto" data-tab="progress">
        <div class="label">Последняя тренировка</div>
        <div style="font-weight:600">${last ? `${esc(last.title)} · ${dateLabel(last.date)}` : "Пока нет завершённых тренировок"}</div>
      </section>
      <div class="row-2">
        <section class="card tappable" data-action="goto" data-tab="progress">
          <div class="label">Тренировок в месяце</div>
          <div class="value">${ms.count}<span class="muted small"> / ${goal.target}</span></div>
          <div class="progress-bar" aria-hidden="true"><span style="width:${pct}%"></span></div>
        </section>
        <section class="card tappable" data-action="goto" data-tab="progress">
          <div class="label">Тоннаж за месяц</div>
          <div class="value">${fmt(ms.tonnage)} <span class="muted small">кг</span></div>
        </section>
      </div>`;
  }

  /* ----------------------------- Экран: Программы ----------------------------- */

  function filteredExercises() {
    const q = ui.search.trim().toLowerCase();
    return state.exercises
      .filter((e) => ui.muscle === "all" || e.muscle === ui.muscle)
      .filter((e) => !q || e.name.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, "ru"));
  }

  function libraryItems() {
    const list = filteredExercises();
    const prog = ui.editProg && state.programs.find((p) => p.id === ui.editProg);
    if (!list.length) return `<p class="empty">Ничего не найдено</p>`;
    return list
      .map((e) => {
        let btn = "";
        if (prog) {
          btn = prog.exercises.includes(e.id)
            ? `<span class="pill">в программе</span>`
            : `<button class="btn secondary sm" data-action="prog-add-ex" data-id="${esc(e.id)}">Добавить</button>`;
        } else if (state.activeWorkout) {
          btn = `<button class="btn secondary sm" data-action="add-to-workout" data-id="${esc(e.id)}">В трен.</button>`;
        }
        return `<div class="ex-item">
          <div><strong>${esc(e.name)}</strong> <span class="pill">${esc(e.muscle)}</span> <span class="pill">кф ×${fmt(e.coeff)}</span></div>
          ${btn}
        </div>`;
      })
      .join("");
  }

  function renderLibrary() {
    const list = filteredExercises();
    return `<section class="card">
      <div class="label">Библиотека упражнений (<span id="libCount">${list.length}</span>)</div>
      <input type="search" id="libSearch" placeholder="Поиск по названию" value="${esc(ui.search)}" aria-label="Поиск упражнения" />
      <select id="libMuscle" aria-label="Группа мышц">
        <option value="all">Все группы мышц</option>
        ${GROUPS.map((g) => `<option value="${g}" ${ui.muscle === g ? "selected" : ""}>${g}</option>`).join("")}
      </select>
      <div id="libList">${libraryItems()}</div>
    </section>
    <details class="card">
      <summary>Своё упражнение</summary>
      <label class="field-label" for="newExName">Название</label>
      <input id="newExName" type="text" placeholder="Например, Тяга Т-грифа" />
      <label class="field-label" for="newExMuscle">Группа мышц</label>
      <select id="newExMuscle">${GROUPS.map((g) => `<option>${g}</option>`).join("")}</select>
      <label class="field-label" for="newExType">Тип</label>
      <select id="newExType"><option value="weight">С отягощением</option><option value="bodyweight">Со своим весом</option></select>
      <label class="field-label" for="newExCoeff">Коэффициент тоннажа</label>
      <input id="newExCoeff" type="number" inputmode="decimal" step="0.05" min="0.1" value="1" />
      <button class="btn" data-action="add-custom-ex">Сохранить упражнение</button>
    </details>`;
  }

  function renderProgramEditor(prog) {
    const exs = prog.exercises.map((id) => exById(id)).filter(Boolean);
    return `<section class="card">
      <div class="row-between">
        <div class="label">Редактирование программы</div>
        <button class="btn secondary sm" data-action="prog-done">Готово</button>
      </div>
      <input id="progName" type="text" value="${esc(prog.name)}" aria-label="Название программы" />
      ${exs.length ? exs.map((e, k) => `<div class="ex-item">
          <div><strong>${esc(e.name)}</strong> <span class="pill">${esc(e.muscle)}</span></div>
          <div class="ex-actions">
            <button class="icon-btn" data-action="prog-move" data-id="${esc(e.id)}" data-dir="-1" aria-label="Выше" ${k === 0 ? "disabled" : ""}>↑</button>
            <button class="icon-btn" data-action="prog-del-ex" data-id="${esc(e.id)}" aria-label="Убрать из программы">×</button>
          </div>
        </div>`).join("") : `<p class="empty">Пока пусто — добавьте упражнения из библиотеки ниже.</p>`}
    </section>`;
  }

  function renderPrograms() {
    const editing = ui.editProg && state.programs.find((p) => p.id === ui.editProg);
    if (ui.editProg && !editing) ui.editProg = null;

    const top = editing
      ? renderProgramEditor(editing)
      : `<section class="card">
          <div class="label">Программы</div>
          ${state.programs.length ? state.programs.map((p) => `<div class="ex-item">
              <div><strong>${esc(p.name)}</strong> <span class="pill">${p.exercises.length} упр.</span></div>
              <div class="ex-actions">
                <button class="btn sm" data-action="start" data-id="${esc(p.id)}">Старт</button>
                <button class="btn secondary sm" data-action="prog-edit" data-id="${esc(p.id)}">Изм.</button>
                <button class="icon-btn" data-action="prog-delete" data-id="${esc(p.id)}" aria-label="Удалить программу">×</button>
              </div>
            </div>`).join("") : `<p class="empty">Программ пока нет.</p>`}
          <div class="add-set mt" style="grid-template-columns:1fr auto">
            <input id="newProgName" type="text" placeholder="Название новой программы" aria-label="Название новой программы" />
            <button class="btn sm" style="width:auto;height:44px;padding:0 16px;font-size:15px" data-action="prog-create">Создать</button>
          </div>
        </section>`;
    return top + renderLibrary();
  }

  /* ----------------------------- Экран: Прогресс ----------------------------- */

  function renderProgress() {
    const hist = sortedHistory();
    const total = state.history.reduce((a, h) => a + (h.tonnage || 0), 0);
    const ms = monthStats();

    const bars = hist.slice(0, 12).reverse().map((h) => ({ label: shortDate(h.date), value: h.tonnage || 0 }));

    const tracked = trackedExercises();
    if (tracked.length && !tracked.some((t) => t.id === ui.progEx)) ui.progEx = tracked[0].id;
    let exBlock = `<p class="empty">Выполните тренировку — здесь появится динамика 1ПМ по упражнениям.</p>`;
    if (tracked.length) {
      const pts = e1rmSeries(ui.progEx);
      const cur = pts[pts.length - 1];
      const prv = pts[pts.length - 2];
      let trend = "";
      if (cur && prv) {
        const diff = cur.value - prv.value;
        const cls = diff > 0.05 ? "trend-up" : diff < -0.05 ? "trend-down" : "trend-flat";
        const arrow = diff > 0.05 ? "▲" : diff < -0.05 ? "▼" : "■";
        trend = `<span class="${cls}" style="font-weight:700">${arrow} ${diff > 0 ? "+" : ""}${fmt(diff)} кг</span>`;
      }
      exBlock = `<select id="progEx" aria-label="Упражнение">
          ${tracked.map((t) => `<option value="${esc(t.id)}" ${t.id === ui.progEx ? "selected" : ""}>${esc(t.name)}</option>`).join("")}
        </select>
        <div class="row-between">
          <div><div class="label">Текущий 1ПМ</div><div class="value">${cur ? fmt(cur.value) : "—"} <span class="muted small">кг</span></div></div>
          <div style="text-align:right"><div class="label">К прошлой</div>${trend || `<span class="muted">—</span>`}</div>
        </div>
        ${lineChart(pts)}`;
    }

    const histHtml = hist.length
      ? hist.map((h) => {
          const open = ui.openHist === h.id;
          const detail = open
            ? `<div class="hist-detail">
                ${(h.items || []).length
                  ? h.items.map((it) => `<div class="hist-ex">
                      <strong>${esc(it.name)}</strong>
                      <div class="hist-sets">${it.sets.map((s) => `${fmt(s.weight)}×${s.reps}`).join(" · ")}</div>
                    </div>`).join("")
                  : `<p class="empty">Подробностей нет — запись создана в старой версии.</p>`}
                <button class="btn secondary mt-s" data-action="del-hist" data-id="${esc(h.id)}">Удалить тренировку</button>
              </div>`
            : "";
          return `<div class="ex-item" style="display:block;cursor:pointer" data-action="toggle-hist" data-id="${esc(h.id)}">
            <div class="row-between" style="align-items:center">
              <div><strong>${esc(h.title)}</strong>
                <div class="label" style="margin:2px 0 0">${dateLabel(h.date)} · подходов: ${h.setsCount}${h.durationMin ? ` · ${h.durationMin} мин` : ""}</div></div>
              <div class="trend-up" style="font-weight:700;white-space:nowrap">${fmt(h.tonnage)} кг</div>
            </div>
            ${detail}
          </div>`;
        }).join("")
      : `<p class="empty">Записей пока нет</p>`;

    return `<div class="row-2">
        <section class="card"><div class="label">Тренировок всего</div><div class="value">${state.history.length}</div></section>
        <section class="card"><div class="label">Тоннаж за месяц</div><div class="value">${fmt(ms.tonnage)} <span class="muted small">кг</span></div></section>
      </div>
      <section class="card">
        <div class="label">Тоннаж по тренировкам</div>
        ${bars.length ? barChart(bars) : `<p class="empty">Данных пока нет</p>`}
        ${bars.length ? `<div class="label small mt-s" style="margin-bottom:0">Всего за всё время: ${fmt(total)} кг</div>` : ""}
      </section>
      <section class="card">
        <div class="label">Динамика 1ПМ</div>
        ${exBlock}
      </section>
      <section class="card">
        <div class="label">История тренировок</div>
        ${histHtml}
      </section>`;
  }

  /* ----------------------------- Экран: Профиль ----------------------------- */

  function renderProfile() {
    const goal = state.goals[0] || { target: 12 };
    return `<section class="card">
        <div class="label">Параметры</div>
        <label class="field-label" for="pfWeight">Вес тела, кг</label>
        <input id="pfWeight" type="number" inputmode="decimal" step="0.1" value="${esc(state.profile.weight)}" data-profile="weight" />
        <label class="field-label" for="pfHeight">Рост, см</label>
        <input id="pfHeight" type="number" inputmode="numeric" value="${esc(state.profile.height)}" data-profile="height" />
        <label class="field-label" for="pfGoal">Цель: тренировок в месяц</label>
        <input id="pfGoal" type="number" inputmode="numeric" min="1" value="${esc(goal.target)}" data-profile="goal" />
        <p class="label small" style="margin:0">Вес тела используется в тоннаже и 1ПМ для упражнений со своим весом (подтягивания и т. п.).</p>
      </section>
      <section class="card">
        <div class="label">Данные</div>
        <p class="small muted" style="margin-bottom:10px">Дневник хранится только в этом браузере, на этом устройстве. Делайте экспорт, чтобы не потерять записи или перенести их на другое устройство.</p>
        <button class="btn secondary" data-action="export">Экспорт в JSON</button>
        <button class="btn secondary mt-s" data-action="import">Импорт из JSON</button>
        <input type="file" id="importFile" accept="application/json,.json" hidden />
        <button class="btn danger mt-s" data-action="reset">Сбросить локальные данные</button>
      </section>
      <details class="card">
        <summary>Как установить на телефон</summary>
        <p class="small"><strong>iPhone (Safari):</strong> кнопка «Поделиться» → «На экран Домой».</p>
        <p class="small mt-s"><strong>Android (Chrome):</strong> меню ⋮ → «Установить приложение» или «Добавить на главный экран».</p>
        <p class="small mt-s muted">После установки GymTrack открывается как обычное приложение и работает без интернета.</p>
      </details>`;
  }

  function exportBackup() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gymtrack-backup-${todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function importBackup(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.history)) throw new Error("это не резервная копия GymTrack");
        if (!confirm("Заменить текущие данные данными из файла?")) return;
        state = normalize(parsed);
        ui.drafts = {};
        saveState();
        render();
        flash("Данные импортированы");
      } catch (e) {
        showError("Не удалось импортировать файл: " + e.message);
      }
    };
    reader.readAsText(file);
  }

  function resetStorage() {
    if (!confirm("Удалить все данные на этом устройстве? Это действие нельзя отменить.")) return;
    try { localStorage.removeItem(STORAGE_KEY); } catch (_) { /* ignore */ }
    state = defaultState();
    ui.drafts = {};
    ui.editProg = null;
    $("errorBanner").innerHTML = "";
    render();
  }

  /* -------------------------------- Рендер -------------------------------- */

  function render() {
    document.querySelectorAll("#nav button").forEach((b) => {
      const on = b.dataset.tab === ui.tab;
      b.classList.toggle("active", on);
      if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    $("title").textContent = TAB_TITLES[ui.tab];
    const view = $("view");
    if (ui.tab === "programs") view.innerHTML = renderPrograms();
    else if (ui.tab === "progress") view.innerHTML = renderProgress();
    else if (ui.tab === "profile") view.innerHTML = renderProfile();
    else view.innerHTML = renderHome();
    tickRest();
  }

  function setTab(tab) {
    if (!TABS.includes(tab)) return;
    ui.tab = tab;
    try { history.replaceState(null, "", "#" + tab); } catch (_) { /* ignore */ }
    render();
    window.scrollTo(0, 0);
  }

  // Таймер отдыха: сколько прошло с последнего подхода
  function tickRest() {
    const el = $("rest");
    if (!el) return;
    const aw = state.activeWorkout;
    if (!aw || !aw.lastSetAt) { el.textContent = ""; return; }
    const sec = Math.max(0, Math.floor((Date.now() - aw.lastSetAt) / 1000));
    el.textContent = "Отдых " + String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0");
  }
  setInterval(tickRest, 1000);

  /* ------------------------------ События ------------------------------ */

  document.addEventListener("click", (e) => {
    const nav = e.target.closest("#nav button[data-tab]");
    if (nav) { setTab(nav.dataset.tab); return; }

    const el = e.target.closest("[data-action]");
    if (!el || el.id === "toastBtn") return;
    const a = el.dataset.action;
    const i = Number(el.dataset.i);
    const j = Number(el.dataset.j);
    const id = el.dataset.id;

    switch (a) {
      case "goto": setTab(el.dataset.tab); break;
      case "start": startWorkout(id || null); break;
      case "add-set": addSet(i); break;
      case "del-set": deleteSet(i, j); break;
      case "remove-item": removeItem(i); break;
      case "finish": finishWorkout(); break;
      case "cancel-workout": cancelWorkout(); break;
      case "add-to-workout": addExerciseToWorkout(id); break;

      case "prog-create": {
        const input = $("newProgName");
        const name = input.value.trim();
        if (!name) { flash("Введите название программы"); return; }
        const p = { id: uid("p"), name, days: [], active: true, exercises: [] };
        state.programs.push(p);
        ui.editProg = p.id;
        saveState();
        render();
        break;
      }
      case "prog-edit": ui.editProg = id; render(); break;
      case "prog-done": {
        const p = state.programs.find((x) => x.id === ui.editProg);
        const input = $("progName");
        if (p && input && input.value.trim()) p.name = input.value.trim();
        ui.editProg = null;
        saveState();
        render();
        break;
      }
      case "prog-delete": {
        const idx = state.programs.findIndex((p) => p.id === id);
        if (idx < 0) return;
        const [removed] = state.programs.splice(idx, 1);
        saveState();
        render();
        toast("Программа удалена", "Отменить", () => state.programs.splice(idx, 0, removed));
        break;
      }
      case "prog-add-ex": {
        const p = state.programs.find((x) => x.id === ui.editProg);
        if (p && !p.exercises.includes(id)) p.exercises.push(id);
        saveState();
        render();
        break;
      }
      case "prog-del-ex": {
        const p = state.programs.find((x) => x.id === ui.editProg);
        if (p) p.exercises = p.exercises.filter((x) => x !== id);
        saveState();
        render();
        break;
      }
      case "prog-move": {
        const p = state.programs.find((x) => x.id === ui.editProg);
        if (!p) return;
        const k = p.exercises.indexOf(id);
        const to = k + Number(el.dataset.dir);
        if (k < 0 || to < 0 || to >= p.exercises.length) return;
        [p.exercises[k], p.exercises[to]] = [p.exercises[to], p.exercises[k]];
        saveState();
        render();
        break;
      }
      case "add-custom-ex": {
        const name = $("newExName").value.trim();
        if (!name) { flash("Введите название упражнения"); return; }
        if (state.exercises.some((x) => x.name.toLowerCase() === name.toLowerCase())) { flash("Такое упражнение уже есть"); return; }
        const type = $("newExType").value;
        const coeff = parseNum($("newExCoeff").value) || inferCoeff(name, type);
        state.exercises.push({ id: uid("ex"), name, muscle: $("newExMuscle").value, type, coeff, repRange: [8, 12] });
        saveState();
        render();
        flash("Упражнение добавлено");
        break;
      }

      case "toggle-hist":
        // клики по кнопке внутри раскрытой записи не должны сворачивать её
        if (e.target.closest("button")) break;
        ui.openHist = ui.openHist === id ? null : id;
        render();
        break;
      case "del-hist": {
        const idx = state.history.findIndex((h) => h.id === id);
        if (idx < 0) return;
        const [removed] = state.history.splice(idx, 1);
        ui.openHist = null;
        saveState();
        render();
        toast("Тренировка удалена", "Отменить", () => state.history.splice(idx, 0, removed));
        break;
      }

      case "export": exportBackup(); break;
      case "import": $("importFile").click(); break;
      case "reset": resetStorage(); break;
    }
  });

  // Ввод: черновики подхода, поиск, фильтры, профиль
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (t.dataset && t.dataset.draft) {
      const i = Number(t.dataset.i);
      const it = state.activeWorkout && state.activeWorkout.items[i];
      if (!it) return;
      const cur = draftFor(it, i);
      ui.drafts[i] = { ...cur, [t.dataset.draft]: t.value };
      return;
    }
    if (t.id === "libSearch") {
      ui.search = t.value;
      $("libList").innerHTML = libraryItems();
      $("libCount").textContent = filteredExercises().length;
    }
  });

  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.id === "libMuscle") {
      ui.muscle = t.value;
      $("libList").innerHTML = libraryItems();
      $("libCount").textContent = filteredExercises().length;
    } else if (t.id === "progEx") {
      ui.progEx = t.value;
      render();
    } else if (t.id === "importFile") {
      if (t.files && t.files[0]) importBackup(t.files[0]);
      t.value = "";
    } else if (t.dataset && t.dataset.profile) {
      const v = parseNum(t.value);
      if (t.dataset.profile === "weight") state.profile.weight = v > 0 ? v : 80;
      if (t.dataset.profile === "height") state.profile.height = v > 0 ? v : 180;
      if (t.dataset.profile === "goal") {
        if (!state.goals.length) state.goals.push({ id: "g1", title: "Тренировок в месяц", current: 0, target: 12, unit: "шт" });
        state.goals[0].target = Math.max(1, Math.round(v) || 12);
      }
      saveState();
    }
  });

  // Enter в поле подхода — добавить подход
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.dataset && e.target.dataset.draft) {
      e.preventDefault();
      addSet(Number(e.target.dataset.i));
    }
  });

  // Свайп между вкладками (только по пустым местам, не по полям ввода и графикам)
  let tx = 0, ty = 0, swipeOk = false;
  $("app").addEventListener("touchstart", (e) => {
    swipeOk = !e.target.closest("input, select, textarea, svg, details[open]");
    tx = e.touches[0].clientX;
    ty = e.touches[0].clientY;
  }, { passive: true });
  $("app").addEventListener("touchend", (e) => {
    if (!swipeOk) return;
    const dx = e.changedTouches[0].clientX - tx;
    const dy = e.changedTouches[0].clientY - ty;
    if (Math.abs(dx) < 80 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
    const idx = TABS.indexOf(ui.tab);
    if (dx < 0 && idx < TABS.length - 1) setTab(TABS[idx + 1]);
    if (dx > 0 && idx > 0) setTab(TABS[idx - 1]);
  }, { passive: true });

  window.addEventListener("hashchange", () => {
    const h = location.hash.slice(1);
    if (TABS.includes(h) && h !== ui.tab) { ui.tab = h; render(); }
  });

  window.addEventListener("error", (e) => showError("Ошибка JS: " + e.message));

  // Статус «онлайн / офлайн»
  function updateStatus() {
    $("statusPill").textContent = navigator.onLine ? "Данные на устройстве" : "Офлайн";
  }
  window.addEventListener("online", updateStatus);
  window.addEventListener("offline", updateStatus);

  /* ------------------------------- Запуск ------------------------------- */

  loadState();
  updateStatus();
  render();

  // Офлайн-режим (работает на https и на localhost)
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => { /* офлайн-режим необязателен */ });
    });
  }
})();
