/* «Мы вдвоём» — пиксельная игра для Милены.
   Весь код игры в одном файле, разбит на разделы с комментариями.
   ВАЖНО: при каждом обновлении увеличь VERSION (и в tools/make-assets.mjs оно подхватится само). */
'use strict';
const VERSION = '1.11.0';

// ------------------------------------------------------------------ утилиты
const $ = (s) => document.querySelector(s);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const params = new URLSearchParams(location.search);

// «Сейчас». Для теста можно открыть игру с ?date=2026-12-27&time=23:30
function now() {
  const d = params.get('date');
  if (d) {
    const t = params.get('time') || new Date().toTimeString().slice(0, 5);
    const x = new Date(`${d}T${t}`);
    if (!isNaN(x)) return x;
  }
  return new Date();
}

function showScreen(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.add('hidden'));
  $('#' + id).classList.remove('hidden');
}

function toast(text, ms = 3000, onClick) {
  const t = $('#toast');
  t.textContent = text;
  t.classList.remove('hidden');
  t.onclick = onClick || null;
  clearTimeout(toast._t);
  if (ms) toast._t = setTimeout(() => t.classList.add('hidden'), ms);
}

// ------------------------------------------------------------------ сохранение
// Всё хранится только в телефоне (localStorage). Никуда не отправляется.
const SAVE_KEY = 'zai-save-v1';
const DEFAULT_SAVE = { quizDone: false, lastVisit: 0, sound: true, letterRead: false, taps: 0, hugs: 0, sleeps: 0,
  lights: { 'living:globe': true, 'living:floor': true, 'bedroom:globe': true, 'bedroom:floor': true },
  needs: { milena: { food: 85, drink: 85, love: 85 }, nikita: { food: 85, drink: 85, love: 85 } }, needsAt: 0 };
let save = { ...DEFAULT_SAVE };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) {}
save.lights = { ...DEFAULT_SAVE.lights, ...(save.lights || {}) };
save.needs = save.needs || {};
for (const n of ['milena', 'nikita']) save.needs[n] = { ...DEFAULT_SAVE.needs[n], ...(save.needs[n] || {}) };
function persist() { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); }
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

// ------------------------------------------------------------------ устройство
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = window.navigator.standalone === true ||
  window.matchMedia('(display-mode: standalone)').matches;

// ------------------------------------------------------------------ офлайн: скачивание всех файлов
const CACHE = 'zai-game';
// fetch с ограничением по времени — чтобы плохая сеть не «вешала» проверку навсегда
function fetchT(url, opts = {}, ms = 20000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  return fetch(url, { ...opts, signal: ctl.signal }).finally(() => clearTimeout(t));
}

async function downloadAll(onProgress) {
  const list = await (await fetchT('./assets.json', { cache: 'no-store' })).json();
  const main = await caches.open(CACHE);
  // качаем только то, что изменилось (у каждого файла есть «отпечаток»)
  let prev = {};
  try { prev = JSON.parse(localStorage.getItem('zai-hashes') || '{}'); } catch (e) {}
  const hashes = list.hashes || {};
  const need = [];
  for (const path of list.files) {
    const url = new URL(path, location.href).href;
    const same = hashes[path] && prev[path] === hashes[path] && (await main.match(url));
    if (!same) need.push([path, url]);
  }
  await caches.delete('zai-tmp');
  const tmp = await caches.open('zai-tmp');
  let done = 0;
  const total = Math.max(1, need.length);
  onProgress(0);
  // по 6 файлов одновременно
  for (let i = 0; i < need.length; i += 6) {
    await Promise.all(need.slice(i, i + 6).map(async ([path, url]) => {
      let r;
      for (let attempt = 0; attempt < 3; attempt++) {
        try { r = await fetchT(url, { cache: 'reload' }); if (r.ok) break; } catch (e) { r = null; }
      }
      if (!r || !r.ok) throw new Error('не скачалось: ' + path);
      await tmp.put(url, r);
      onProgress(++done / total);
    }));
  }
  // всё скачалось целиком — только теперь заменяем старую версию
  for (const req of await tmp.keys()) await main.put(req, await tmp.match(req));
  await caches.delete('zai-tmp');
  localStorage.setItem('zai-hashes', JSON.stringify(hashes));
  return list.version;
}

function registerSW() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
}

async function ensureOffline() {
  if (!('caches' in window)) return;
  if (localStorage.getItem('zai-cached') === VERSION) return;
  showScreen('loading');
  const bar = $('#load-bar'), pct = $('#load-pct');
  while (true) {
    try {
      const v = await downloadAll((p) => {
        bar.style.width = Math.round(p * 100) + '%';
        pct.textContent = Math.round(p * 100) + '%';
      });
      localStorage.setItem('zai-cached', v);
      $('#load-title').textContent = 'Готово! Теперь можно играть без интернета 💛';
      pct.textContent = '100%';
      $('#load-go').classList.remove('hidden');
      await new Promise((r) => ($('#load-go').onclick = r));
      return;
    } catch (e) {
      $('#load-title').textContent = 'Нужен интернет, чтобы скачать игру в первый раз 🙏';
      $('#load-retry').classList.remove('hidden');
      await new Promise((r) => ($('#load-retry').onclick = r));
      $('#load-retry').classList.add('hidden');
      $('#load-title').textContent = 'Скачиваю всё, чтобы игра работала без интернета…';
    }
  }
}

// Тихая проверка обновлений (когда есть интернет)
// manual = нажали кнопку в настройках (тогда показываем, что происходит)
let updating = false, lastUpdateCheck = 0, showUpdateProgress = false;
async function checkUpdate(manual = false) {
  if (!('caches' in window)) { if (manual) toast('Этот браузер не умеет обновляться 🙈'); return; }
  if (updating) {   // уже проверяет/качает в фоне — просто покажем, как идёт
    if (manual) { showUpdateProgress = true; toast('Уже скачиваю обновление… подожди чуть-чуть', 0); }
    return;
  }
  if (!manual && Date.now() - lastUpdateCheck < 10 * 60 * 1000) return;  // не чаще раза в 10 минут
  lastUpdateCheck = Date.now();
  updating = true;
  showUpdateProgress = manual;
  try {
    if (manual) toast('Проверяю обновление…', 0);
    const list = await (await fetchT('./assets.json', { cache: 'no-store' }, 15000)).json();
    if (list.version === VERSION) { if (manual) toast('У тебя последняя версия 💛 (' + VERSION + ')'); return; }
    if (showUpdateProgress) toast('Скачиваю обновление… 0%', 0);
    const v = await downloadAll((p) => { if (showUpdateProgress) toast('Скачиваю обновление… ' + Math.round(p * 100) + '%', 0); });
    localStorage.setItem('zai-cached', v);
    toast('Есть обновление 🎁 — нажми, чтобы открыть', 0, () => location.reload());
  } catch (e) {
    if (manual || showUpdateProgress) toast('Не получилось 🙈 Связь с сайтом рвётся. Попробуй другую сеть или VPN и нажми ещё раз', 6000);
    lastUpdateCheck = 0;
  } finally { updating = false; showUpdateProgress = false; }
}

// ------------------------------------------------------------------ звук (простые «бипы», без файлов)
let audio = null;
function beep(freq = 660, dur = 0.08, type = 'square', vol = 0.05) {
  if (!save.sound) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + dur);
  } catch (e) {}
}
const sfx = {
  tap: () => { beep(720, 0.06); setTimeout(() => beep(960, 0.06), 60); },
  happy: () => [660, 880, 1100].forEach((f, i) => setTimeout(() => beep(f, 0.07, 'triangle'), i * 70)),
  kiss: () => { beep(1200, 0.05, 'sine', 0.08); setTimeout(() => beep(1500, 0.08, 'sine', 0.08), 70); },
  hop: () => beep(500, 0.08, 'triangle'),
  wrong: () => { beep(300, 0.12); setTimeout(() => beep(220, 0.15), 120); },
};

// ------------------------------------------------------------------ картинки
const IMG = {};
// Гардероб: персонаж собирается из слоёв (тело, низ, обувь, верх, голова, аксессуары)
let WARDROBE = null;
const EXPRS = { nikita: ['open', 'blink', 'happy', 'cry'], milena: ['open', 'blink', 'happy', 'angry'] };
async function loadWardrobe() {
  try { WARDROBE = await (await fetch('assets/wear/wardrobe.json')).json(); } catch (e) { WARDROBE = null; return []; }
  save.outfit = save.outfit || {};
  const names = [];
  for (const who of ['nikita', 'milena']) {
    const w = WARDROBE[who];
    const o = save.outfit[who] = { ...w.default, ...(save.outfit[who] || {}) };
    for (const slot of ['top', 'bottom', 'shoes']) if (!w.slots[slot].some((i) => i.id === o[slot])) o[slot] = w.default[slot];
    o.acc = (o.acc || []).filter((a) => w.slots.acc.some((i) => i.id === a));
    names.push(`wear/${who}_body`);
    for (const e of EXPRS[who]) names.push(`wear/${who}_head_${e}`);
    for (const [slot, list] of Object.entries(w.slots)) for (const it of list) names.push(`wear/${who}_${slot}_${it.id}`);
  }
  return names;
}
const composed = new Map();
const PAD = () => (WARDROBE && WARDROBE.pad) || 0;   // пустые ряды над головой (для шапок)
function composeChar(who, expr) {
  const o = save.outfit && save.outfit[who];
  if (!WARDROBE || !o) return IMG[who + (expr === 'open' ? '' : '_' + expr)];
  if (!EXPRS[who].includes(expr)) expr = 'open';
  const key = who + '|' + expr + '|' + o.top + o.bottom + o.shoes + o.acc.join(',');
  let cvs = composed.get(key);
  if (cvs) return cvs;
  const body = IMG[`wear/${who}_body`];
  if (!body || !body.width) return IMG[who];
  cvs = document.createElement('canvas');
  cvs.width = body.width; cvs.height = body.height;
  const g = cvs.getContext('2d');
  const layers = [`${who}_body`, `${who}_bottom_${o.bottom}`, `${who}_shoes_${o.shoes}`, `${who}_top_${o.top}`,
    `${who}_head_${expr}`, ...o.acc.map((a) => `${who}_acc_${a}`)];
  for (const l of layers) { const im = IMG['wear/' + l]; if (im && im.width) g.drawImage(im, 0, 0); }
  try {
    const d = g.getImageData(0, 0, cvs.width, cvs.height).data;
    let top = 0;
    outer: for (let y = 0; y < cvs.height; y++) for (let x = 0; x < cvs.width; x++) if (d[(y * cvs.width + x) * 4 + 3]) { top = y; break outer; }
    cvs.topRow = top;
  } catch (e) { cvs.topRow = 0; }
  composed.set(key, cvs);
  return cvs;
}

async function loadImages() {
  const wear = await loadWardrobe();
  const names = ['nikita', 'nikita_blink', 'nikita_happy', 'milena', 'milena_blink', 'milena_happy', 'milena_angry',
    'room_living', 'room_bedroom', 'room_chair', 'bed_pillows', 'bed_blanket', 'wear/nikita_back', 'wear/nikita_back_cap', 'wear/milena_back', ...wear];
  return Promise.all(names.map((n) => new Promise((res) => {
    const im = new Image();
    im.onload = res; im.onerror = res;
    im.src = `assets/${n}.png`;
    IMG[n] = im;
  })));
}

// ------------------------------------------------------------------ фразы
let PH = null;
const lastPhrase = {};
// «Мешочек»: фразы перемешиваются и идут по очереди — одна и та же
// не повторится, пока не прозвучат все остальные из этого списка.
const phraseBags = {};
function phrase(list, key) {
  if (!list || !list.length) return '';
  let bag = phraseBags[key];
  if (!bag || !bag.items.length || bag.src !== list) {
    const items = list.slice();
    for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
    if (items.length > 1 && items[0] === lastPhrase[key]) items.push(items.shift());
    bag = phraseBags[key] = { src: list, items };
  }
  const p = bag.items.shift();
  lastPhrase[key] = p;
  return p;
}

// ------------------------------------------------------------------ особые даты
function special() {
  const d = now(), m = d.getMonth() + 1, day = d.getDate();
  return {
    anniversary: m === 12 && day === 27,
    newYear: (m === 12 && day === 31) || (m === 1 && day <= 2),
    nikitaBirthday: m === 3 && day === 6,
    ourDay: day === 27,
    winter: m === 12 || m <= 2,
  };
}
const LETTER_DATE = new Date('2026-12-27T00:00:00');

// ------------------------------------------------------------------ счётчик «сколько мы вместе»
// Считаем по календарным дням в часовом поясе телефона: новый день — ровно в полночь по её часам.
const START = { y: 2025, m: 12, d: 27 };
function daysTogether() {
  const t = now();
  const today = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate());
  const start = Date.UTC(START.y, START.m - 1, START.d);
  return Math.floor((today - start) / 86400000);
}
function plural(n, one, few, many) {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return one;
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few;
  return many;
}
function renderDays() {
  const el = $('#days');
  if (!el) return;
  const n = daysTogether();
  const t = now(), anniv = t.getMonth() === 11 && t.getDate() === 27 && n > 0;
  const years = Math.round(n / 365);
  el.innerHTML = `<img src="assets/icons/heart.png" alt=""><b>${n}</b> ${plural(n, 'день', 'дня', 'дней')} вместе` +
    (anniv ? `<span>🎉 ${years} ${plural(years, 'год', 'года', 'лет')}!</span>` : '');
}
function letterOpen() { return now() >= LETTER_DATE; }

// ------------------------------------------------------------------ сцена и персонажи
const W = 160, H = 220;           // размер комнаты в «пикселях игры»
const FEET = 210;                  // где стоят ноги
const cv = $('#cv'), ctx = cv.getContext('2d');
let scale = 1, offX = 0, offY = 0;
let room = 'living';
let sleeping = false;
let particles = [];
let lastInteract = Date.now();
let sceneBusy = false;

function makeChar(name, x) {
  return {
    name, x, y: FEET, dir: name === 'milena' ? 1 : -1,
    target: null, onArrive: null, vy: 0, jump: 0,
    expr: 'open', exprUntil: 0, blinkAt: Date.now() + rnd(1500, 4000), blinkUntil: 0,
    phase: Math.random() * 1000, bubbleEl: null, bubbleUntil: 0, squish: 0,
  };
}
const chars = { milena: makeChar('milena', 58), nikita: makeChar('nikita', 102) };
const other = (c) => (c === chars.nikita ? chars.milena : chars.nikita);

function resize() {
  const st = $('#stage');
  const dpr = window.devicePixelRatio || 1;
  const w = st.clientWidth, h = st.clientHeight;
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  scale = Math.max(1, Math.floor(Math.min(cv.width / W, cv.height / H)));
  offX = Math.floor((cv.width - W * scale) / 2);
  offY = Math.floor((cv.height - H * scale) / 2);
}

// перевод координат игры -> CSS-пиксели (для облачков)
function toCss(x, y) {
  const dpr = window.devicePixelRatio || 1;
  return [(offX + x * scale) / dpr, (offY + y * scale) / dpr];
}

function say(c, text, ms = 3200, rare = false) {
  if (!text) return;
  if (c.bubbleEl) c.bubbleEl.remove();
  const el = document.createElement('div');
  el.className = 'bubble' + (rare ? ' rare' : '');
  el.textContent = text;
  $('#bubbles').appendChild(el);
  c.bubbleEl = el; c.bubbleUntil = Date.now() + ms;
}

function setExpr(c, e, ms = 1500) { c.expr = e; c.exprUntil = Date.now() + ms; }
function hop(c, power = 2.2) { if (c.jump === 0) { c.vy = -power; c.jump = 0.01; } }
function stopWalk(c) {
  c.target = null;
  const f = c.onArrive; c.onArrive = null;
  if (f) f();
}
function walkTo(c, x) {
  stopWalk(c);                                   // прошлая прогулка считается законченной
  return new Promise((res) => {
    c.target = Math.max(18, Math.min(W - 18, x));
    const limit = setTimeout(() => { if (c.onArrive === done) stopWalk(c); }, 8000);  // страховка
    function done() { clearTimeout(limit); res(); }
    c.onArrive = done;
  });
}

// --- частицы: сердечки, «Z», ноты, звёздочки
const GLYPH = {
  dot: ['X'],
  heart: ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'],
  small: ['X.X', 'XXX', '.X.'],
  z: ['XXX', '..X', '.X.', 'X..', 'XXX'],
  note: ['..XX', '..X.', '..X.', 'XXX.', 'XX..'],
  star: ['.X.', 'XXX', '.X.'],
};
function burst(x, y, kind = 'heart', n = 5, color = '#e8486b') {
  for (let i = 0; i < n; i++) {
    particles.push({ x: x + rnd(-10, 10), y: y + rnd(-4, 4), vx: rnd(-0.25, 0.25), vy: rnd(-0.6, -0.3),
      life: rnd(1.2, 2.0), age: 0, kind, color });
  }
}
function drawGlyph(g, x, y, color, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  const rows = GLYPH[g];
  for (let j = 0; j < rows.length; j++)
    for (let i = 0; i < rows[j].length; i++)
      if (rows[j][i] === 'X') ctx.fillRect(offX + (Math.round(x) + i) * scale, offY + (Math.round(y) + j) * scale, scale, scale);
  ctx.globalAlpha = 1;
}

// --- небо за окном спальни по реальным часам
function skyColors(h) {
  if (h >= 6 && h < 9) return ['#ffc9a8', '#a9d3f2', false];
  if (h >= 9 && h < 17) return ['#8fc6f0', '#cde7fb', false];
  if (h >= 17 && h < 20) return ['#8a6fc4', '#f6a77a', false];
  return ['#141a36', '#2a3566', true];
}
function isNight() { const h = now().getHours(); return h >= 22 || h < 6; }

function px(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(offX + x * scale, offY + y * scale, w * scale, h * scale);
}

function drawSky() {
  const [top, bottom, night] = skyColors(now().getHours());
  for (let y = 16; y < 108; y++) {
    const t = (y - 16) / 92;
    px(40, y, 80, 1, mix(top, bottom, t));
  }
  if (night) {
    for (const [sx, sy] of [[50, 26], [66, 34], [95, 24], [108, 40], [88, 30], [58, 44]]) px(sx, sy, 1, 1, '#fff7d0');
  }
  // город вдали
  const city = [[44, 70, 10], [54, 62, 8], [62, 74, 12], [74, 58, 9], [83, 68, 11], [94, 60, 7], [101, 72, 15]];
  for (const [x, top2, w] of city) {
    px(x, top2, w, 108 - top2, night ? '#232a48' : '#9fb3c9');
    if (night) for (let yy = top2 + 3; yy < 104; yy += 5) for (let xx = x + 2; xx < x + w - 1; xx += 3)
      if ((xx * 7 + yy * 3) % 5 < 2) px(xx, yy, 1, 2, '#ffd77a');
  }
}
function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return `rgb(${r},${g},${bl})`;
}

// ------------------------------------------------------------------ лампы (нажми — вкл/выкл)
// hit — где можно нажать; glow — откуда идёт свет; globe/strip — что гаснет на картинке
const LAMPS = {
  living: [
    { id: 'globe', hit: [73, 32, 91, 58], glow: [82, 49], globe: [82, 49, 7] },
    { id: 'floor', hit: [66, 53, 89, 70], glow: [78, 68], strip: [74, 64, 9, 2] },
  ],
  bedroom: [
    { id: 'globe', hit: [5, 36, 23, 62], glow: [14, 53], globe: [14, 53, 7] },
    { id: 'floor', hit: [134, 59, 157, 77], glow: [146, 74], strip: [142, 70, 9, 2] },
  ],
};
const lampOn = (l) => save.lights[room + ':' + l.id] !== false;

function drawLampsOff() {
  for (const l of LAMPS[room]) {
    if (lampOn(l)) continue;
    if (l.globe) {
      const [cx, cy, r] = l.globe;
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
        const d = x * x + y * y;
        if (d <= r * r + 2) px(cx + x, cy + y, 1, 1, d > (r - 1) * (r - 1) ? '#bdb6a6' : '#d9d3c5');
      }
      px(cx - 3, cy - 3, 2, 2, '#ece8de');
    }
    if (l.strip) px(...l.strip, '#7d6a40');
  }
}

function hitLamp(lx, ly) {
  return LAMPS[room].find((l) => lx >= l.hit[0] && lx <= l.hit[2] && ly >= l.hit[1] && ly <= l.hit[3]);
}

function toggleLamp(l) {
  const key = room + ':' + l.id;
  save.lights[key] = !lampOn(l); persist();
  const on = save.lights[key];
  beep(on ? 880 : 440, 0.05, 'square', 0.04);
  if (on) burst(l.glow[0], l.glow[1] - 4, 'star', 3, '#ffe9a8');
  if (sleeping) return;            // спят — ни на что не реагируют
  const anyOn = LAMPS[room].some(lampOn);
  if (!anyOn && isNight()) say(chars.nikita, pick(['ой, темно 🙈', 'заи, где ты? 👀']), 2200);
  else if (on && isNight() && Math.random() < 0.5) say(chars.milena, pick(['так уютнее 💛', 'светло!']), 2000);
}

// ------------------------------------------------------------------ телевизор в спальне
const TV = { hit: [0, 70, 16, 110], glow: [8, 90] };
let tvOn = false, tvMusicUntil = 0, musicTimer = null;
// Музыка в телевизоре — только та песня, которую Милена выбрала в настройках.
// Если песни нет — персонажи просто танцуют без звука.
// Своя музыка для телевизора: Милена выбирает песню в настройках.
// Файл хранится ТОЛЬКО в её телефоне (IndexedDB) — на сайт ничего не загружается.
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('zai-media', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbDo(mode, fn) {
  const db = await idb();
  return new Promise((res, rej) => {
    const tx = db.transaction('files', mode);
    const req = fn(tx.objectStore('files'));
    tx.oncomplete = () => res(req && req.result);
    tx.onerror = () => rej(tx.error);
  });
}
const idbGet = (k) => idbDo('readonly', (st) => st.get(k));
const idbPut = (k, v) => idbDo('readwrite', (st) => st.put(v, k));
const idbDel = (k) => idbDo('readwrite', (st) => st.delete(k));

let beatBuf = null, beatSrc = null;
function decode(ab) {
  audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  return new Promise((res, rej) => audio.decodeAudioData(ab.slice(0), res, rej));
}
async function loadBeat() {
  if (beatBuf) return beatBuf;
  const rec = await idbGet('tvMusic');
  if (!rec || !rec.data) throw new Error('своей музыки нет');
  beatBuf = await decode(rec.data);
  return beatBuf;
}
async function startMusic(ms) {
  stopMusic();
  tvMusicUntil = Date.now() + ms;
  if (save.sound && audio) {
    try {
      const buf = await loadBeat();
      if (!tvOn) return;
      beatSrc = audio.createBufferSource();
      const g = audio.createGain(); g.gain.value = 0.8;
      beatSrc.buffer = buf; beatSrc.connect(g).connect(audio.destination);
      beatSrc.start();
      tvMusicUntil = Date.now() + buf.duration * 1000;
      beatSrc.onended = () => { if (beatSrc) stopMusic(); };
    } catch (e) { /* песни нет — просто танцуют */ }
  }
  let i = 0;
  musicTimer = setInterval(() => {
    if (!tvOn || Date.now() > tvMusicUntil) return stopMusic();
    if (i % 2 === 0) burst(rnd(8, 18), 72, 'note', 1, pick(['#b7a7e0', '#ff9db2', '#9fd0f5']));
    i++;
  }, 260);
}
function stopMusic() {
  clearInterval(musicTimer); musicTimer = null; tvMusicUntil = 0;
  if (beatSrc) { const b = beatSrc; beatSrc = null; try { b.stop(); } catch (e) {} }
}

async function toggleTV() {
  tvOn = !tvOn;
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) {}
  beep(tvOn ? 990 : 330, 0.06, 'square', 0.04);
  if (!tvOn) { stopMusic(); return; }
  if (Math.random() < 0.2) {
    startMusic(16000);
    for (let i = 0; i < 30 && sceneBusy; i++) await sleep(200);   // ждём, пока закончится другая сценка
    if (!sleeping) {
      sceneBusy = true;
      try { await sleep(800); while (tvOn && tvMusicUntil > Date.now() && room === 'bedroom' && !sleeping) { await danceScene(true); await sleep(700); } } finally { sceneBusy = false; }
    }
  } else if (!sleeping) {
    // разговоры у телевизора: говорит то Милена, то Никита, иногда — диалог
    const r = Math.random();
    if (r < 0.35 && PH.tvChat) {
      const [a, b] = phrase(PH.tvChat, 'tvChat');
      const first = Math.random() < 0.5 ? chars.milena : chars.nikita;
      say(first, a, 2600); setExpr(first, 'happy', 1200);
      await sleep(2200);
      say(other(first), b, 2600); setExpr(other(first), 'happy', 1500);
    } else if (r < 0.65) {
      say(chars.milena, phrase(PH.tvMilena, 'tvM'), 2600); setExpr(chars.milena, 'happy', 1200);
    } else if (r < 0.95) {
      say(chars.nikita, phrase(PH.tvNikita, 'tvN'), 2600); setExpr(chars.nikita, 'happy', 1200);
    }
  }
}

function drawTV() {
  if (room !== 'bedroom' || !tvOn) return;
  // экран смотрит вглубь комнаты — видно только светящийся край
  const hue = (Date.now() / 25) % 360;
  for (let y = 75; y <= 105; y++) px(7, y, 1, 1, `hsl(${(hue + y * 6) % 360},75%,65%)`);
  if (tvMusicUntil > Date.now() && Math.floor(Date.now() / 400) % 2) px(8, 76, 1, 28, `hsla(${hue},80%,70%,0.5)`);
}

function drawImg(im, x, y, flip = false, sy = 1) {
  if (!im || !im.width) return;
  const w = im.width * scale, h = im.height * scale * sy;
  const X = offX + Math.round(x) * scale, Y = offY + Math.round(y) * scale + (im.height * scale - h);
  if (flip) {
    ctx.save(); ctx.translate(X + w, Y); ctx.scale(-1, 1); ctx.drawImage(im, 0, 0, w, h); ctx.restore();
  } else ctx.drawImage(im, X, Y, w, h);
}

function charImage(c) {
  const t = Date.now();
  let e = t < c.exprUntil ? c.expr : 'open';
  if (e === 'open' && t < c.blinkUntil) e = 'blink';
  return composeChar(c.name, e);
}

function drawChar(c) {
  const im = charImage(c);
  const t = Date.now();
  const walking = c.target !== null;
  const breathe = walking ? (Math.floor((t + c.phase) / 150) % 2) : (Math.floor((t + c.phase) / 900) % 2);
  const sy = c.squish > 0 ? 0.92 : 1;
  const lift = c.dragging ? -4 : 0;
  if (c.dragging) px(c.x - 9, c.y - 1, 18, 2, 'rgba(0,0,0,0.18)'); // тень
  drawImg(im, c.x - 17, c.y - im.height + (c.dragging ? 0 : breathe) + c.jump + lift, c.dir < 0, sy);
}

function drawGarland() {
  const cols = ['#e8486b', '#f0c75e', '#5fb36a', '#5b8fe0'];
  for (let x = 4; x < W; x += 8) {
    const y = 9 + Math.round(Math.sin(x / 13) * 2);
    px(x, y - 1, 7, 1, '#3d5a3a');
    const on = Math.floor(Date.now() / 500 + x) % 2;
    px(x + 3, y, 2, 2, on ? cols[(x / 8) % 4 | 0] : '#ffffff');
  }
}

function render() {
  ctx.imageSmoothingEnabled = false;
  // продолжаем комнату до краёв экрана: потолок сверху, стена по бокам, паркет снизу
  const floorTop = offY + 150 * scale, roomBottom = offY + H * scale;
  ctx.fillStyle = '#ece3d3'; ctx.fillRect(0, 0, cv.width, floorTop);
  ctx.fillStyle = '#f4efe6'; ctx.fillRect(0, 0, cv.width, offY + 6 * scale);
  ctx.fillStyle = '#c8925d'; ctx.fillRect(0, floorTop, cv.width, cv.height - floorTop);
  ctx.fillStyle = '#a8743f';
  for (let y = roomBottom; y < cv.height; y += 9 * scale) ctx.fillRect(0, y, cv.width, scale);
  for (let y = floorTop; y < roomBottom; y += 7 * scale) { ctx.fillRect(0, y, offX, scale); ctx.fillRect(offX + W * scale, y, cv.width, scale); }
  const sp = special();
  if (room === 'bedroom') {
    drawSky();
    drawShootingStar();
    drawImg(IMG.room_bedroom, 0, 0);
    drawWindow();
    drawImg(IMG.bed_pillows, 0, 0);
    if (sleeping && Date.now() < loveUntil) {
      drawImg(IMG.bed_blanket, 0, 0);
      // одеяло шевелится — они спрятались под ним
      const w = Math.floor(Date.now() / 260) % 3;
      px(84, 148 - w, 50, 9 + w, '#b9b8c2');
      px(88, 146 - w, 42, 2, '#c6c5ce');
      px(84, 148 - w, 50, 1, '#d4d3db');
    } else if (sleeping) {
      // головы на подушках, глазки закрыты
      const m = composeChar('milena', 'blink'), n = composeChar('nikita', 'blink');
      const P = PAD();
      if (m.width) ctx.drawImage(m, 0, P, 34, 30, offX + 70 * scale, offY + 128 * scale, 34 * scale, 30 * scale);
      if (n.width) ctx.drawImage(n, 0, P, 34, 30, offX + 104 * scale, offY + 126 * scale, 34 * scale, 30 * scale);
      drawImg(IMG.bed_blanket, 0, 0);
    } else drawImg(IMG.bed_blanket, 0, 0);
    if (chars.milena.sitting === 'sill') { drawBack('milena', SILL.milena, 106); drawBack('nikita', SILL.nikita, 106); }
  } else {
    drawImg(IMG.room_living, 0, 0);
    drawPC();
    const n = chars.nikita;
    if (n.sitting === 'pc') {   // Никита сидит за компом спиной к нам и чуть покачивается
      const capOn = save.outfit && save.outfit.nikita && save.outfit.nikita.acc.includes('cap');
      const bob = Math.floor(Date.now() / 300) % 2;
      drawBack('nikita', CHAIR.x + bob, CHAIR.headY + 4);
    }
    drawImg(IMG.room_chair, 0, 0);
  }
  drawLampsOff();
  drawTV();
  drawMac();
  if (sp.anniversary || sp.newYear || sp.winter) drawGarland();
  if (!sleeping) {
    const list = [chars.milena, chars.nikita].filter((c) => !c.sitting).sort((a, b) => a.y - b.y);
    list.forEach(drawChar);
  }
  // частицы
  for (const p of particles) {
    const a = Math.max(0, 1 - p.age / p.life);
    drawGlyph(p.kind, p.x, p.y, p.color, a);
  }
  // ночь: затемнение и тёплый свет ламп
  // освещение: чем больше ламп горит, тем светлее; каждая лампа даёт тёплое пятно света
  const night = sleeping || isNight();
  const onLamps = LAMPS[room].filter(lampOn);
  let dark;
  if (sleeping) dark = 0.62 - onLamps.length * 0.08;
  else if (night) dark = [0.55, 0.38, 0.26][onLamps.length];
  else dark = [0.16, 0.06, 0][onLamps.length];
  if (dark > 0) {
    ctx.fillStyle = `rgba(20,24,60,${dark})`;
    ctx.fillRect(0, 0, cv.width, cv.height);
  }
  for (const l of onLamps) {
    const [cx, cy] = [offX + l.glow[0] * scale, offY + l.glow[1] * scale];
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 58 * scale);
    const a = night ? 0.38 : 0.16;
    g.addColorStop(0, `rgba(255,214,140,${a})`); g.addColorStop(1, 'rgba(255,214,140,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, cv.height);
  }
  if (room === 'bedroom' && starAt && Date.now() > starAt && Date.now() < starAt + 3200) {
    const k = (Date.now() - starAt) / 3200, a = 0.4 * Math.sin(Math.min(1, k * 2.2) * Math.PI / 2) * (1 - k);
    const [cx, cy] = [offX + 80 * scale, offY + 50 * scale];
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 120 * scale);
    g.addColorStop(0, `rgba(235,242,255,${a})`); g.addColorStop(1, 'rgba(235,242,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, cv.height);
  }
  if (room === 'bedroom' && save.macOn && night) {
    const [cx, cy] = [offX + 14 * scale, offY + 126 * scale];
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 30 * scale);
    g.addColorStop(0, 'rgba(170,150,255,0.2)'); g.addColorStop(1, 'rgba(170,150,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, cv.height);
  }
  if (room === 'bedroom' && tvOn) {
    const hue = (Date.now() / 25) % 360;
    const [cx, cy] = [offX + TV.glow[0] * scale, offY + TV.glow[1] * scale];
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 85 * scale);
    const a = night ? 0.22 : 0.1;
    g.addColorStop(0, `hsla(${hue},80%,60%,${a})`); g.addColorStop(1, `hsla(${hue},80%,60%,0)`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, cv.height);
  }
  // облачки над головами
  const placed = [];
  const stageW = $('#stage').clientWidth;
  const order = Object.values(chars).sort((a, b) => a.x - b.x);
  for (const c of order) {
    if (!c.bubbleEl) continue;
    if (Date.now() > c.bubbleUntil) { c.bubbleEl.remove(); c.bubbleEl = null; continue; }
    const [ax, ay] = sleeping ? toCss(c === chars.milena ? 87 : 121, 124) : c.sitting === 'pc' ? toCss(CHAIR.x, CHAIR.headY - 28) : c.sitting === 'sill' ? toCss(SILL[c.name], 66) : toCss(c.x, bubbleTop(c) + c.jump);
    const w = c.bubbleEl.offsetWidth, h = c.bubbleEl.offsetHeight, half = w / 2;
    let by = ay;
    // у края экрана облачко сдвигается, но хвостик всё равно указывает на голову говорящего
    const bx = Math.max(half + 6, Math.min(stageW - half - 6, ax));
    // если двое говорят одновременно — второе облачко ставим ВЫШЕ первого, а не вбок
    for (const p of placed) {
      const overlapX = bx - half < p.x + p.w / 2 + 4 && bx + half > p.x - p.w / 2 - 4;
      const overlapY = by - h < p.y + 4 && by > p.y - p.h - 4;
      if (overlapX && overlapY) by = p.y - p.h - 10;
    }
    by = Math.max(h + 4, by);
    placed.push({ x: bx, y: by, w, h });
    c.bubbleEl.style.left = bx + 'px'; c.bubbleEl.style.top = by + 'px';
    c.bubbleEl.style.setProperty('--tail', Math.max(14, Math.min(w - 14, ax - (bx - half))) + 'px');
    c.bubbleEl.classList.toggle('lifted', by < ay - 6);
  }
}

let lastT = performance.now();
function update() {
  const t = performance.now();
  const dt = Math.min(0.05, (t - lastT) / 1000);
  lastT = t;
  const nowMs = Date.now();
  for (const c of Object.values(chars)) {
    if (nowMs > c.blinkAt) { c.blinkUntil = nowMs + 140; c.blinkAt = nowMs + rnd(2000, 5000); }
    if (c.target !== null && !c.dragging) {
      const d = c.target - c.x;
      c.dir = d > 0 ? 1 : -1;
      const step = 26 * dt;
      if (Math.abs(d) <= step) {
        c.x = c.target; c.target = null;
        const f = c.onArrive; c.onArrive = null; if (f) f();
      } else c.x += Math.sign(d) * step;
    }
    if (c.jump !== 0) {
      c.vy += 9 * dt; c.jump += c.vy * dt * 10;
      if (c.jump >= 0) { c.jump = 0; c.vy = 0; }
    }
    if (c.squish > 0) c.squish -= dt;
  }
  for (const p of particles) { p.age += dt; p.x += p.vx; p.y += p.vy * 0.6; }
  particles = particles.filter((p) => p.age < p.life);
  // сердечки из-под одеяла
  if (sleeping && nowMs < loveUntil) {
    if (Math.random() < dt * 4) burst(rnd(90, 128), 144, 'heart', 1, pick(['#ff5c86', '#e8486b', '#ff9db2']));
  } else if (loveUntil && nowMs >= loveUntil) {
    loveUntil = 0;
    for (const n of ['milena', 'nikita']) save.needs[n].love = 100;
    persist();
    say(chars.milena, phrase(PH.afterLove, 'al'), 4000);
  }
  updateNeeds(dt);
  if (room === 'bedroom' && windowOpen && Math.random() < dt * 3)
    particles.push({ x: rnd(46, 76), y: rnd(30, 90), vx: rnd(0.15, 0.4), vy: rnd(0.05, 0.25), life: 2.2, age: 0, kind: 'dot', color: '#eef5ff' });
  if (sleeping && nowMs >= loveUntil && Math.random() < dt * 1.2) {
    particles.push({ x: rnd(92, 132), y: 124, vx: rnd(0.05, 0.15), vy: -0.35, life: 2.5, age: 0, kind: 'z', color: '#dfe6ff' });
    if (Math.random() < 0.35) burst(112, 120, 'heart', 1, '#ff7a9a');
  }
}

function loop() { update(); render(); requestAnimationFrame(loop); }

// ------------------------------------------------------------------ тапы
function bubbleTop(c) {
  const im = charImage(c);
  const top = im && im.topRow !== undefined ? c.y - im.height + im.topRow : c.y - 48;
  return Math.min(c.y - 50, top - 2);
}
function hitChar(lx, ly) {
  const list = [chars.nikita, chars.milena].sort((a, b) => b.y - a.y);
  for (const c of list) {
    if (c.sitting) continue;
    const im = charImage(c);
    const top = c.y - im.height;
    const head = top + PAD();
    if (lx >= c.x - 14 && lx <= c.x + 14 && ly >= top && ly <= c.y) {
      return { c, zone: ly < head + 28 ? 'head' : 'body' };
    }
  }
  return null;
}

let lastTap = { t: 0, c: null };
let holdTimer = null;
let drag = null;           // { c, zone, sx, sy, moved, held }
const BED = [58, 118, 158, 198]; // где кровать (в координатах комнаты)

function inRect(x, y, r) { return x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]; }
function toLogical(clientX, clientY) {
  const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  return [((clientX - r.left) * dpr - offX) / scale, ((clientY - r.top) * dpr - offY) / scale];
}

function onPointerDown(ev) {
  ev.preventDefault();
  clearGhosts();
  const [lx, ly] = toLogical(ev.clientX, ev.clientY);
  lastInteract = Date.now();
  if (sleeping) {
    const l = hitLamp(lx, ly);
    if (l) toggleLamp(l);
    else if (room === 'bedroom' && inRect(lx, ly, TV.hit)) toggleTV();
    else if (room === 'bedroom' && inRect(lx, ly, WIN.hit)) toggleWindow();
    else if (room === 'bedroom' && inRect(lx, ly, MAC.hit)) toggleMac();
    else if (inRect(lx, ly, BED)) { if (Date.now() < loveUntil) say(chars.milena, phrase(PH.peek, 'peek'), 1800); else wakeUp(); }
    else toast('Чтобы разбудить — нажми на кровать 😴', 2000);   // сами персонажи не реагируют
    return;
  }
  // Никита сказал «щас закрою» — окно закрывается нажатием в любом месте
  if (room === 'bedroom' && windowOpen && closeAnyTap) { closeWindow(); hop(chars.nikita, 1.4); return; }
  const hit = hitChar(lx, ly);
  if (!hit) {
    const lamp = hitLamp(lx, ly);
    if (lamp) { toggleLamp(lamp); return; }
    if (room === 'bedroom' && inRect(lx, ly, TV.hit)) { toggleTV(); return; }
    if (room === 'bedroom' && inRect(lx, ly, MAC.hit)) { toggleMac(); return; }
    if (room === 'bedroom' && inRect(lx, ly, WIN.hit)) { toggleWindow(); return; }
    // тап по компьютеру в гостиной
    if (room === 'living' && lx >= 10 && lx <= 46 && ly >= 78 && ly <= 110) computerScene();
    return;
  }
  drag = { c: hit.c, zone: hit.zone, sx: ev.clientX, sy: ev.clientY, moved: false, held: false, dy: hit.c.y - ly };
  cv.setPointerCapture && cv.setPointerCapture(ev.pointerId);
  // долгое нажатие (не двигая палец) = обнимашки
  clearTimeout(holdTimer);
  holdTimer = setTimeout(() => { holdTimer = null; if (drag && !drag.moved) { drag.held = true; hugScene(); } }, 650);
}

function onPointerMove(ev) {
  if (!drag) return;
  const c = drag.c;
  if (!drag.moved && Math.hypot(ev.clientX - drag.sx, ev.clientY - drag.sy) > 8) {
    drag.moved = true;
    clearTimeout(holdTimer); holdTimer = null;
    c.dragging = true; stopWalk(c);
    setExpr(c, 'happy', 60000);
    if (Math.random() < 0.5) say(c, phrase(PH.drag, 'drag'), 1500);
  }
  if (!drag.moved) return;
  const [lx, ly] = toLogical(ev.clientX, ev.clientY);
  c.dir = lx > c.x ? 1 : lx < c.x ? -1 : c.dir;
  c.x = Math.max(14, Math.min(W - 14, lx));
  c.y = Math.max(168, Math.min(214, ly + drag.dy));
  lastInteract = Date.now();
}

function onPointerUp(ev) {
  if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
  if (!drag) return;
  const d = drag; drag = null;
  const c = d.c;
  if (d.moved) {
    c.dragging = false; c.exprUntil = 0;
    const [lx, ly] = toLogical(ev.clientX, ev.clientY);
    if (room === 'bedroom' && lx >= BED[0] && lx <= BED[2] && ly >= BED[1] && ly <= BED[3]) { goSleep(); return; }
    hop(c, 1.4); sfx.hop();
    return;
  }
  if (d.held) return;
  const t = Date.now();
  if (lastTap.c === c && t - lastTap.t < 350) { // двойной тап = поцелуй в щёчку
    lastTap = { t: 0, c: null };
    kissScene(other(c), c);
    return;
  }
  lastTap = { t, c };
  tapReaction(c, d.zone);
}

// Фраза подходит? (например, «я голодни» — только если сытость правда низкая)
function phraseOk(c, text) {
  const cond = PH.conditions && PH.conditions[text];
  if (!cond) return true;
  const v = save.needs[c.name][cond.need];
  return cond.below !== undefined ? v < cond.below : v >= cond.above;
}
function pickFor(c, list, key) {
  for (let i = 0; i < (list || []).length; i++) { const p = phrase(list, key); if (phraseOk(c, p)) return p; }
  return phrase(list, key);
}
// Сказать фразу; если на неё есть ответ — второй персонаж отвечает по смыслу
function sayWithReply(c, text, ms = 3200) {
  say(c, text, ms);
  const r = PH.replies && PH.replies[text];
  if (!r) return;
  const o = other(c);
  setTimeout(() => {
    if (sleeping || o.sitting || c.sitting) return;
    let answer;
    if (Array.isArray(r)) answer = phrase(r, 'rep:' + text);
    else { const low = save.needs[o.name][r.need] < r.below; answer = phrase(low ? r.yes : r.no, 'rep:' + text + low); }
    o.dir = c.x > o.x ? 1 : -1;
    setExpr(o, 'happy', 1500);
    say(o, answer, 2800);
  }, 1700);
}

function tapReaction(c, zone) {
  save.taps++; persist();
  sfx.tap();
  const P = PH[c.name];
  if (c === chars.nikita && !sceneBusy && Math.random() < (PH.cryChance || 0.002)) { cryScene(); return; }
  const rare = Math.random() < (PH.rareChance || 0.04);
  c.squish = 0.15;
  if (rare) {
    setExpr(c, 'happy', 2500); burst(c.x, c.y - 50, 'star', 6, '#f0c75e');
    say(c, phrase(P.rare, c.name + 'r'), 4500, true); sfx.happy();
    return;
  }
  if (zone === 'head') {
    setExpr(c, 'happy', 1800); burst(c.x, c.y - 48, 'heart', 3);
    if (Math.random() < 0.5) say(c, phrase(P.head, c.name + 'h'));
    else sayWithReply(c, pickFor(c, P.tap, c.name + 't'));
  } else {
    hop(c); setExpr(c, 'happy', 1200); sfx.hop();
    if (Math.random() < 0.5) say(c, phrase(P.tickle, c.name + 'k'));
    else sayWithReply(c, pickFor(c, P.tap, c.name + 't'));
  }
}

// ------------------------------------------------------------------ сценки
async function hugScene() {
  if (sceneBusy || sleeping) return;
  sceneBusy = true;
  const m = chars.milena, n = chars.nikita;
  const mid = (m.x + n.x) / 2;
  await Promise.all([walkTo(m, mid - 9), walkTo(n, mid + 9)]);
  m.dir = 1; n.dir = -1;
  setExpr(m, 'happy', 2600); setExpr(n, 'happy', 2600);
  burst(mid, FEET - 50, 'heart', 8); sfx.happy();
  say(m, pick(['обнимашкиии 🤗', 'зяинька 💛', 'не отпущу!']), 2400);
  save.hugs++; persist();
  await sleep(2600);
  await Promise.all([walkTo(m, mid - 22), walkTo(n, mid + 22)]);
  sceneBusy = false;
}

async function kissScene(from, to) {
  if (sceneBusy || sleeping) return;
  sceneBusy = true;
  await walkTo(from, to.x + (from.x < to.x ? -12 : 12));
  from.dir = to.x > from.x ? 1 : -1;
  hop(from, 1.6); sfx.kiss();
  setExpr(from, 'happy', 2000); setExpr(to, 'happy', 2200);
  burst(to.x, to.y - 50, 'heart', 6, '#ff5c86');
  say(to, to.name === 'nikita' ? pick(['🥺💛', 'заи...', 'ещё!!']) : pick(['хихи 🥰', 'зяи 💛', 'мур']), 2400);
  await sleep(1800);
  await walkTo(from, from.x + (from.x < to.x ? -14 : 14));
  sceneBusy = false;
}

// ------------------------------------------------------------------ MacBook на столике в спальне
const MAC = { hit: [2, 116, 27, 137] };
const DIGITS = {
  0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '111', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '111'],
};
function drawDigit(d, x, y, color) {
  DIGITS[d].forEach((row, j) => [...row].forEach((b, i) => { if (b === '1') px(x + i, y + j, 1, 1, color); }));
}
function drawMac() {
  if (room !== 'bedroom') return;
  // корпус «космический чёрный»: крышка с экраном и основание
  px(5, 120, 19, 13, '#2b2c30');
  px(4, 132, 21, 2, '#3a3b40');
  px(4, 133, 21, 1, '#232428');
  px(13, 132, 3, 1, '#4a4b50');                        // выемка
  const [x0, y0, w, h] = [6, 121, 17, 10];             // экран
  if (!save.macOn) {
    px(x0, y0, w, h, '#101114');
    for (let i = 0; i < 5; i++) px(x0 + 9 + i, y0 + 6 - i, 1, 1, 'rgba(255,255,255,0.12)');
    return;
  }
  for (let j = 0; j < h; j++) px(x0, y0 + j, w, 1, mix('#3b2f7a', '#c25b8f', j / h));  // обои
  const d = now(), hh = String(d.getHours()).padStart(2, '0'), mm = String(d.getMinutes()).padStart(2, '0');
  drawDigit(hh[0], x0, y0 + 3, '#ffffff'); drawDigit(hh[1], x0 + 4, y0 + 3, '#ffffff');
  if (Math.floor(Date.now() / 1000) % 2 === 0) { px(x0 + 8, y0 + 4, 1, 1, '#ffffff'); px(x0 + 8, y0 + 6, 1, 1, '#ffffff'); }
  drawDigit(mm[0], x0 + 10, y0 + 3, '#ffffff'); drawDigit(mm[1], x0 + 14, y0 + 3, '#ffffff');
}
function toggleMac() {
  save.macOn = !save.macOn; persist();
  if (save.macOn) { beep(660, 0.12, 'sine', 0.05); setTimeout(() => beep(990, 0.18, 'sine', 0.04), 120); }
  else beep(330, 0.06, 'square', 0.03);
}

// ------------------------------------------------------------------ окно в спальне
const WIN = { hit: [40, 16, 120, 104] };
const SILL = { milena: 68, nikita: 92 };
let windowOpen = false, closeAnyTap = false, coldTimer = null, starAt = 0;

// спина персонажа: туловище цветом его верха + голова со спины
const topColorCache = {};
function topColor(who) {
  const o = save.outfit && save.outfit[who];
  const key = who + (o ? o.top : '');
  if (topColorCache[key]) return topColorCache[key];
  let col = who === 'nikita' ? '#34303b' : '#f6eddc';
  try {
    const im = IMG['wear/' + who + '_top_' + o.top];
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0);
    const d = g.getImageData(who === 'nikita' ? 12 : 13, who === 'nikita' ? 30 : 31, 1, 1).data;
    if (d[3]) col = `rgb(${d[0]},${d[1]},${d[2]})`;
  } catch (e) {}
  return (topColorCache[key] = col);
}
function drawBack(who, x, bottom) {
  const col = topColor(who), w = who === 'nikita' ? 16 : 13;
  px(x - w / 2 - 1, bottom - 13, w + 2, 13, 'rgba(30,20,20,0.85)');   // контур
  px(x - w / 2, bottom - 12, w, 12, col);
  const capOn = who === 'nikita' && save.outfit && save.outfit.nikita.acc.includes('cap');
  const im = IMG['wear/' + (who === 'nikita' ? (capOn ? 'nikita_back_cap' : 'nikita_back') : 'milena_back')];
  drawImg(im, x - 17, bottom - 12 - 23);
}

function drawWindow() {
  if (!windowOpen) {
    // стекло: лёгкие блики, чтобы было видно, что окно закрыто
    for (const [x0, y0] of [[48, 24], [86, 24], [52, 86]]) for (let i = 0; i < 6; i++) px(x0 + i, y0 + 6 - i, 1, 1, 'rgba(255,255,255,0.35)');
    return;
  }
  // окно открыто: средней рамы и ручек больше нет — там видно небо
  ctx.save();
  ctx.beginPath();
  ctx.rect(offX + 44 * scale, offY + 20 * scale, 72 * scale, 61 * scale);
  ctx.clip();
  drawSky();
  drawShootingStar();
  ctx.restore();
  // обе створки распахнуты и прижаты к краям проёма (видны узкой полоской)
  for (const x of [44, 113]) {
    px(x, 20, 3, 61, '#4a4c52');
    px(x + 1, 22, 1, 57, 'rgba(190,215,240,0.55)');
  }
  px(46, 48, 1, 5, '#b8b8bc'); px(113, 48, 1, 5, '#b8b8bc');   // ручки на створках
}

function drawShootingStar() {
  if (!starAt) return;
  const t = (Date.now() - starAt) / 1400;
  if (t < 0 || t > 1) return;
  const x = 114 - t * 58, y = 22 + t * 34;
  for (let i = 8; i >= 1; i--) px(Math.round(x + i * 1.7), Math.round(y - i), 1, 1, `rgba(255,255,255,${(1 - i / 9) * 0.8})`);
  px(Math.round(x) - 1, Math.round(y), 3, 1, '#ffffff'); px(Math.round(x), Math.round(y) - 1, 1, 3, '#ffffff');
}

function toggleWindow() {
  windowOpen ? closeWindow() : openWindow();
}
function openWindow() {
  windowOpen = true; closeAnyTap = false;
  beep(520, 0.07, 'triangle', 0.04);
  clearTimeout(coldTimer);
  if (Math.random() < 0.05 && !sleeping && !sceneBusy) windowSillScene();
  else coldTimer = setTimeout(coldPhrase, 6000);
}
function closeWindow() {
  windowOpen = false; closeAnyTap = false;
  clearTimeout(coldTimer);
  beep(380, 0.07, 'triangle', 0.04);
}
async function coldPhrase() {
  if (!windowOpen) return;
  if (room !== 'bedroom' || sleeping || sceneBusy) { coldTimer = setTimeout(coldPhrase, 6000); return; }
  setExpr(chars.milena, 'blink', 1500);
  say(chars.milena, phrase(PH.windowCold || ['заи закрой окошко!'], 'wcold'), 2600);
  await sleep(1500);
  if (!windowOpen) return;
  say(chars.nikita, phrase(PH.windowClose || ['щас закрою'], 'wclose'), 2200);
  closeAnyTap = true;               // теперь окно закрывается нажатием в любом месте
}
async function windowSillScene() {
  sceneBusy = true;
  const m = chars.milena, n = chars.nikita;
  try {
    for (const c of [m, n]) { stopWalk(c); c.dragging = false; c.sitting = 'sill'; if (c.bubbleEl) { c.bubbleEl.remove(); c.bubbleEl = null; } }
    const end = Date.now() + 8000;
    starAt = Date.now() + 1800;
    while (Date.now() < end && room === 'bedroom' && !sleeping) {
      burst(rnd(62, 98), rnd(70, 96), 'heart', 1, pick(['#ff5c86', '#e8486b', '#ff9db2']));
      await sleep(260);
    }
    m.sitting = n.sitting = false;
    if (room !== 'bedroom') return;
    m.x = 36; n.x = 68; m.y = n.y = FEET;
    hop(m); hop(n); setExpr(m, 'happy', 2500); setExpr(n, 'happy', 2500);
    say(m, phrase(PH.windowLoveM || ['я люблю тебя, зая 💛'], 'wlm'), 3000);
    await sleep(1600);
    say(n, phrase(PH.windowLoveN || ['и я тебя люблю, зяинька 💛'], 'wln'), 3000);
    burst((m.x + n.x) / 2, FEET - 52, 'heart', 8);
  } finally {
    sceneBusy = false; m.sitting = n.sitting = false;
    if (windowOpen) coldTimer = setTimeout(coldPhrase, 6000);
  }
}

// ------------------------------------------------------------------ игровой уголок
const CHAIR = { x: 27, headY: 120 };
const PC_FANS = [[49, 129], [49, 140]];
function drawPC() {
  const t = Date.now() / 1000;
  for (let i = 0; i < PC_FANS.length; i++) {
    const [cx, cy] = PC_FANS[i];
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2;
      const hue = (t * 90 + a * 22 + i * 120) % 360;
      px(Math.round(cx + Math.cos(ang) * 3.6), Math.round(cy + Math.sin(ang) * 3.6), 1, 1, `hsl(${hue},90%,60%)`);
    }
  }
  const hue = (t * 60) % 360;
  px(44, 151, 11, 1, `hsla(${hue},90%,60%,0.6)`);          // свет на полу под корпусом
}

async function gamingScene() {
  const n = chars.nikita, m = chars.milena;
  await walkTo(n, CHAIR.x + 6);
  if (room !== 'living' || sleeping) return;
  n.sitting = 'pc'; stopWalk(n);
  if (n.bubbleEl) { n.bubbleEl.remove(); n.bubbleEl = null; }
  const end = Date.now() + 10000;
  while (Date.now() < end && room === 'living' && !sleeping) {
    say(n, phrase(PH.gaming || ['пацаныыы!'], 'gaming'), 1900);
    for (let k = 0; k < 6; k++) { beep(rnd(900, 1400), 0.02, 'square', 0.02); await sleep(rnd(150, 450)); }
  }
  if (room !== 'living' || sleeping) { n.sitting = false; return; }
  await walkTo(m, CHAIR.x + 24);
  m.dir = -1;
  hop(m, 2); sfx.wrong(); setExpr(m, 'angry', 2600);
  say(m, phrase(PH.gamingStop || ['всё! хватит зая!'], 'gstop'), 2600);
  await sleep(2200);
  n.sitting = false; n.x = CHAIR.x + 6; n.y = FEET; hop(n, 1.4);
  setExpr(n, 'blink', 900);
  say(n, phrase(PH.gamingOk || ['хорошо'], 'gok'), 2000);
  await sleep(600);
  await Promise.all([walkTo(n, 102), walkTo(m, 58)]);
}

async function computerScene() {
  if (sceneBusy) return;
  sceneBusy = true;
  const m = chars.milena;
  try {
    if (Math.random() < 0.1) { await gamingScene(); return; }   // 10% — Никита садится поиграть
    await walkTo(m, 40);
    m.dir = -1;
    hop(m, 2); sfx.wrong();
    setExpr(m, 'angry', 2600);
    say(m, phrase(PH.computer || ['Никакой доты сегодня!'], 'pc'), 2600);
    await sleep(1600);
    m.dir = 1;
    setExpr(chars.nikita, 'blink', 1200);
    await sleep(1000);
  } finally { sceneBusy = false; }
}

async function cryScene() {
  sceneBusy = true;
  const n = chars.nikita, m = chars.milena;
  let tears = null;
  try {
    stopWalk(n); stopWalk(m);
    setExpr(n, 'cry', 9000);
    say(n, phrase(PH.nikitaCry || ['мне очень тяжело заи, прости если я делаю не достаточно'], 'cry'), 4500);
    tears = setInterval(() => {
      particles.push({ x: n.x + pick([-5, 4]), y: n.y - 38, vx: rnd(-0.05, 0.05), vy: 0.6, life: 0.9, age: 0, kind: 'dot', color: '#7cc0ee' });
    }, 160);
    await sleep(2200);
    await walkTo(m, n.x + (m.x < n.x ? -11 : 11));      // Милена подходит и обнимает
    m.dir = n.x > m.x ? 1 : -1; n.dir = -m.dir;
    setExpr(m, 'blink', 2500);
    const end = Date.now() + 4500;
    while (Date.now() < end) { burst((m.x + n.x) / 2 + rnd(-6, 6), FEET - 46, 'heart', 1, pick(['#ff5c86', '#e8486b', '#ff9db2'])); await sleep(220); }
    clearInterval(tears); tears = null;
    setExpr(n, 'happy', 3000); setExpr(m, 'happy', 3000);
    say(m, phrase(PH.cryLoveM || ['я люблю тебя, зая 💛'], 'clm'), 3200);
    await sleep(1800);
    say(n, phrase(PH.cryLoveN || ['и я тебя люблю, зяинька 💛'], 'cln'), 3200);
    burst((m.x + n.x) / 2, FEET - 52, 'heart', 10);
    await sleep(2000);
  } finally { if (tears) clearInterval(tears); sceneBusy = false; }
}

async function pokeScene() {
  const m = chars.milena, n = chars.nikita;
  await walkTo(n, m.x + (n.x > m.x ? 13 : -13));
  n.dir = m.x > n.x ? 1 : -1;
  say(n, 'тык 👉', 1400); sfx.tap();
  await sleep(500);
  hop(m, 1.8); setExpr(m, 'blink', 800);
  say(m, 'ну заи! 😤', 1600);
  await sleep(1600);
  setExpr(m, 'happy', 1800); setExpr(n, 'happy', 1800);
  say(m, 'ахахах 😆', 1600);
  await sleep(1400);
}

async function chatScene() {
  let pair = phrase(PH.chat, 'chat');
  for (let i = 0; i < PH.chat.length && !phraseOk(chars[pair[2] || 'milena'], pair[0]); i++) pair = phrase(PH.chat, 'chat');
  const [a, b, who] = pair;
  const first = chars[who || 'milena'], second = other(first);
  first.dir = second.x > first.x ? 1 : -1; second.dir = -first.dir;
  say(first, a, 2800); setExpr(first, 'happy', 1200);
  await sleep(2400);
  say(second, b, 2800); setExpr(second, 'happy', 1500);
  await sleep(2400);
}

async function danceScene(silent = false) {
  const m = chars.milena, n = chars.nikita;
  if (!silent) say(m, 'танцуем! 💃', 1500);
  for (let i = 0; i < 6; i++) {
    hop(i % 2 ? m : n, 1.8);
    burst(i % 2 ? m.x : n.x, FEET - 52, 'note', 1, '#7a5cc9');
    if (!silent) beep([523, 659, 784, 659, 523, 784][i], 0.1, 'triangle');
    await sleep(420);
    (i % 2 ? m : n).dir *= -1;
  }
  setExpr(m, 'happy', 1500); setExpr(n, 'happy', 1500);
}

async function waveScene() {
  const m = chars.milena, n = chars.nikita;
  hop(m); await sleep(150); hop(n);
  say(m, pick(['👋 заи!', 'мы тут!', 'привееет']), 2000);
  setExpr(m, 'happy', 1800); setExpr(n, 'happy', 1800);
  await sleep(1800);
}

async function wanderScene() {
  await Promise.all([walkTo(chars.milena, rnd(25, 80)), walkTo(chars.nikita, rnd(80, 135))]);
  if (chars.milena.x > chars.nikita.x - 20) await walkTo(chars.nikita, chars.milena.x + 24);
}

async function nightScene() {
  const c = pick([chars.milena, chars.nikita]);
  setExpr(c, 'blink', 1500);
  say(c, phrase(PH.night, 'night'), 3000);
  await sleep(3000);
}

async function randomScene() {
  if (sceneBusy || sleeping) return;
  sceneBusy = true;
  try {
    const low = lowestNeed();
    if (low && Math.random() < 0.6) {
      const c = chars[low.who];
      sayWithReply(c, phrase(PH[{ food: 'hungry', drink: 'thirsty', love: 'lonely' }[low.k]], low.k + low.who), 3000);
      if (low.k === 'love') await walkTo(c, other(c).x + (c.x < other(c).x ? -16 : 16));
      await sleep(2500);
    } else if (isNight() && Math.random() < 0.5) await nightScene();
    else {
      const s = pick([pokeScene, chatScene, danceScene, waveScene, wanderScene, wanderScene, null, null]);
      if (s) await s();
      else { sceneBusy = false; return hugScene(); }
    }
  } finally { sceneBusy = false; }
}

let busySince = 0;
setInterval(() => {
  if (!sceneBusy) { busySince = 0; return; }
  if (!busySince) busySince = Date.now();
  else if (Date.now() - busySince > 40000 && !(tvMusicUntil > Date.now())) { sceneBusy = false; busySince = 0; }
}, 2000);

function sceneTimer() {
  const every = (PH.sceneEverySec || 20) * 1000;
  setInterval(() => {
    if (document.hidden) return;
    if (Date.now() - lastInteract > 6000 && Math.random() < 0.8) randomScene();
  }, every);
}

// ------------------------------------------------------------------ потребности: сытость, жажда, любовь
// Убывают даже когда игра закрыта (по часам телефона). Никто не болеет — просто просят внимания.
const NEED_PER_HOUR = { food: 9, drink: 12, love: 14 };
let needsSaveT = 0;
function updateNeeds(dt) {
  const t = Date.now();
  if (!save.needsAt) save.needsAt = t;
  const hours = (t - save.needsAt) / 3600000;
  save.needsAt = t;
  for (const n of ['milena', 'nikita']) for (const k of ['food', 'drink', 'love'])
    save.needs[n][k] = Math.max(0, save.needs[n][k] - NEED_PER_HOUR[k] * hours);
  // стоят рядом — любовь восполняется
  const m = chars.milena, k = chars.nikita;
  if (!sleeping && Math.abs(m.x - k.x) < 30 && Math.abs(m.y - k.y) < 14) {
    for (const n of ['milena', 'nikita']) save.needs[n].love = Math.min(100, save.needs[n].love + 7 * dt);
    if (Math.random() < dt * 0.9) burst((m.x + k.x) / 2, Math.min(m.y, k.y) - 50, 'small', 1, '#ff5c86');
  }
  if (t - needsSaveT > 5000) { needsSaveT = t; persist(); }
  if (t - (updateNeeds.uiT || 0) > 300) { updateNeeds.uiT = t; renderBars(); }
}
function lowestNeed() {
  let best = null;
  for (const who of ['milena', 'nikita']) for (const k of ['food', 'drink', 'love']) {
    const v = save.needs[who][k];
    if (v < 30 && (!best || v < best.v)) best = { who, k, v };
  }
  return best;
}
function setupBars() {
  for (const who of ['milena', 'nikita']) {
    const box = $('#bars-' + who);
    box.innerHTML = `<div class="who">${who === 'milena' ? 'Милена' : 'Никита'}</div>` +
      [['food', 'burger'], ['drink', 'cup'], ['love', 'heart']].map(([k, ic]) =>
        `<div class="row"><img src="assets/icons/${ic}.png" alt=""><div class="track"><div class="fill ${k}" data-k="${k}"></div></div></div>`).join('');
  }
  renderBars();
}
function renderBars() {
  for (const who of ['milena', 'nikita']) {
    document.querySelectorAll(`#bars-${who} .fill`).forEach((f) => {
      const v = save.needs[who][f.dataset.k];
      f.style.width = Math.round(v) + '%';
      f.classList.toggle('low', v < 25);
    });
  }
}

// ------------------------------------------------------------------ холодильник: тащи еду на персонажа
const FOOD = {
  redbull: { name: 'Red Bull', food: 5, drink: 25 },
  pizza: { name: 'Пицца', food: 35 },
  rolls: { name: 'Роллы', food: 30 },
  mms: { name: "M&M's", food: 12, love: 8 },
  fish: { name: 'Рыба', food: 30 },
  meat: { name: 'Мясо', food: 40 },
  water: { name: 'Вода', drink: 40 },
};
function setupFridge() {
  const box = $('#fridge-items');
  box.innerHTML = '';
  for (const [id, f] of Object.entries(FOOD)) {
    const el = document.createElement('div');
    el.className = 'food-item';
    el.innerHTML = `<img src="assets/icons/${id}.png" alt=""><span>${f.name}</span>`;
    el.addEventListener('pointerdown', (e) => startFoodDrag(e, id, el));
    box.appendChild(el);
  }
}
function clearGhosts() { document.querySelectorAll('.food-ghost').forEach((g) => g.remove()); }
function startFoodDrag(e, id, el) {
  e.preventDefault();
  clearGhosts();
  const ghost = document.createElement('img');
  ghost.src = `assets/icons/${id}.png`;
  ghost.className = 'food-ghost';
  document.body.appendChild(ghost);
  const pid = e.pointerId;
  const move = (ev) => { if (ev.pointerId !== pid) return; ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px'; };
  move(e);
  let done = false;
  const finish = (ev, drop) => {
    if (done) return;
    done = true;
    window.removeEventListener('pointermove', move, true);
    window.removeEventListener('pointerup', onUp, true);
    window.removeEventListener('pointercancel', onCancel, true);
    clearTimeout(safety);
    ghost.remove();
    if (!drop || !ev) return;
    const [lx, ly] = toLogical(ev.clientX, ev.clientY);
    const hit = sleeping ? null : hitChar(lx, ly + 6);
    if (hit) feed(hit.c, id);
  };
  const onUp = (ev) => { if (ev.pointerId === pid) finish(ev, true); };
  const onCancel = (ev) => { if (ev.pointerId === pid) finish(ev, false); };
  // слушаем по всему экрану — так «отпустил палец» не потеряется
  window.addEventListener('pointermove', move, true);
  window.addEventListener('pointerup', onUp, true);
  window.addEventListener('pointercancel', onCancel, true);
  const safety = setTimeout(() => finish(null, false), 15000); // на всякий случай
}
function feed(c, id) {
  const f = FOOD[id], n = save.needs[c.name];
  n.food = Math.min(100, n.food + (f.food || 0));
  n.drink = Math.min(100, n.drink + (f.drink || 0));
  n.love = Math.min(100, n.love + (f.love || 0));
  persist(); renderBars();
  lastInteract = Date.now();
  setExpr(c, 'happy', 2200); hop(c, id === 'redbull' ? 2.6 : 1.4);
  burst(c.x, c.y - 30, 'small', 4, id === 'water' || id === 'redbull' ? '#7cc0ee' : '#e0a050');
  sfx.happy();
  const key = id === 'redbull' ? 'redbull' : id === 'mms' ? 'mms' : f.food ? 'eat' : 'drink';
  say(c, phrase(PH[key] || ['ням 😋'], key + c.name), 2400);
}

// ------------------------------------------------------------------ гардероб (окно)
let wardWho = 'milena';
const SLOT_NAMES = { top: 'Верх', bottom: 'Низ', shoes: 'Обувь', acc: 'Аксессуары' };
function openWardrobe() {
  if (!WARDROBE) { toast('Гардероб ещё загружается…'); return; }
  $('#wardrobe').classList.remove('hidden');
  renderWardrobe();
}
function renderWardrobe() {
  document.querySelectorAll('#ward-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.who === wardWho));
  // крупный предпросмотр
  const pv = $('#ward-preview'), im = composeChar(wardWho, 'happy');
  pv.width = im.width; pv.height = im.height;
  const g = pv.getContext('2d'); g.clearRect(0, 0, pv.width, pv.height); g.drawImage(im, 0, 0);
  const o = save.outfit[wardWho], box = $('#ward-slots');
  box.innerHTML = '';
  for (const [slot, list] of Object.entries(WARDROBE[wardWho].slots)) {
    const h = document.createElement('div'); h.className = 'ward-slot'; h.textContent = SLOT_NAMES[slot] || slot;
    box.appendChild(h);
    const grid = document.createElement('div'); grid.className = 'ward-grid';
    for (const it of list) {
      const on = slot === 'acc' ? o.acc.includes(it.id) : o[slot] === it.id;
      const b = document.createElement('button');
      b.className = 'ward-item' + (on ? ' on' : '');
      b.innerHTML = `<img src="assets/wear/thumbs/${wardWho}_${slot}_${it.id}.png" alt=""><span>${it.name}</span>`;
      b.onclick = () => wearItem(wardWho, slot, it.id);
      grid.appendChild(b);
    }
    box.appendChild(grid);
  }
}
function wearItem(who, slot, id) {
  const o = save.outfit[who];
  if (slot === 'acc') o.acc = o.acc.includes(id) ? o.acc.filter((a) => a !== id) : [...o.acc, id];
  else o[slot] = id;
  persist();
  const c = chars[who];
  if (sleeping) { renderWardrobe(); return; }   // спят — переодеваем молча
  setExpr(c, 'happy', 1600); hop(c, 1.5); sfx.tap();
  burst(c.x, c.y - 50, 'star', 3, '#f0c75e');
  if (Math.random() < 0.6) say(c, phrase(PH.outfit || ['как я тебе? 😏'], 'outfit' + who), 2200);
  renderWardrobe();
}

// ------------------------------------------------------------------ сон
let loveUntil = 0;
function goSleep() {
  if (sleeping) return;
  if (room !== 'bedroom') switchRoom('bedroom');
  sleeping = true; save.sleeps++; persist();
  for (const c of Object.values(chars)) { c.dragging = false; stopWalk(c); if (c.bubbleEl) { c.bubbleEl.remove(); c.bubbleEl = null; } }
  sfx.happy();
  if (Math.random() < 0.85) {
    loveUntil = Date.now() + 9000;   // прячутся под одеяло, летят сердечки
    burst(110, 140, 'heart', 8);
  } else {
    loveUntil = 0;
    say(chars.milena, phrase(PH.sleep, 'sleep'), 3500);
    burst(110, 125, 'heart', 6);
  }
}
function wakeUp() {
  sleeping = false; loveUntil = 0; chars.nikita.sitting = chars.milena.sitting = false;
  chars.milena.x = 36; chars.nikita.x = 68;
  chars.milena.y = chars.nikita.y = FEET;
  hop(chars.milena); hop(chars.nikita);
  say(chars.nikita, phrase(PH.wake, 'wake'), 2500);
}

function switchRoom(r) {
  room = r;
  chars.nikita.sitting = chars.milena.sitting = false;
  if (r !== 'bedroom') stopMusic();
  document.querySelectorAll('#nav [data-room]').forEach((b) => b.classList.toggle('on', b.dataset.room === r));
  if (r !== 'bedroom' && sleeping) wakeUp();
  if (r === 'bedroom') { chars.milena.x = 36; chars.nikita.x = 68; }
  else { chars.milena.x = 58; chars.nikita.x = 102; }
  chars.milena.y = chars.nikita.y = FEET;
  stopWalk(chars.milena); stopWalk(chars.nikita);
}

// ------------------------------------------------------------------ письмо к годовщине
const LETTER = `Заи, мы уже целый год вместе, чего только не произошло с нами, и где мы только уже не побывали с тобой, я не знаю почему но тебе я открылся так как никому не открывался в жизни, я не преувеличиваю, ты мой самый близкий человек, я надеюсь мы с тобой вместе навсегда, пройдем и преодолеем все трудности перед нами, я очень сильно тебя люблю,тиюбескаю, love. Ты моя самая миленькая, красивая и умная женщина, и очень мне дорога! люблю тебя...`;

function openLetter() {
  const body = $('#letter-body');
  if (letterOpen()) {
    body.innerHTML = '<h2>Наш первый год 💛</h2><p class="small" style="text-align:center">27.12.2025 — 27.12.2026</p>';
    const p = document.createElement('p'); p.textContent = LETTER; body.appendChild(p);
    save.letterRead = true; persist();
    $('#btn-letter').classList.remove('glow');
    burst(80, 100, 'heart', 12);
  } else {
    const days = Math.ceil((LETTER_DATE - now()) / 86400000);
    body.innerHTML = `<h2>💌 Письмо запечатано</h2><p style="text-align:center">Оно откроется 27 декабря.<br>Осталось дней: <b>${days}</b><br><br>Не подглядывай, зяинька 😏</p>`;
  }
  $('#letter').classList.remove('hidden');
}

// ------------------------------------------------------------------ настройки
function setupMusicSettings() {
  const show = () => {
    $('#music-name').textContent = save.musicName ? 'Сейчас: ' + save.musicName : 'Песня не выбрана — под телевизор просто танцуют';
    $('#set-music-del').classList.toggle('hidden', !save.musicName);
  };
  show();
  $('#set-music').onclick = () => $('#music-file').click();
  $('#music-file').onchange = async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > 40 * 1024 * 1024) { toast('Файл слишком большой 🙈 (до 40 МБ)'); return; }
    toast('Сохраняю песню…', 0);
    try {
      const data = await f.arrayBuffer();
      await decode(data);                       // проверяем, что телефон умеет это играть
      await idbPut('tvMusic', { name: f.name, type: f.type, data });
      beatBuf = null;
      save.musicName = f.name.replace(/\.[^.]+$/, ''); persist(); show();
      toast('Песня сохранена 💛 Включи телевизор в спальне', 3500);
    } catch (err) {
      toast('Не получилось прочитать этот файл 🙈 Попробуй mp3 или m4a', 4000);
    }
  };
  $('#set-music-del').onclick = async () => {
    if (!confirm('Убрать свою музыку из телевизора?')) return;
    try { await idbDel('tvMusic'); } catch (e) {}
    beatBuf = null; delete save.musicName; persist(); show();
    toast('Готово, песня убрана');
  };
}

function setupSettings() {
  setupMusicSettings();
  const upd = () => { $('#set-sound').textContent = save.sound ? '🔊 Звук: вкл' : '🔇 Звук: выкл'; };
  upd();
  $('#set-version').textContent = 'Версия игры: ' + VERSION;
  $('#set-update').onclick = () => checkUpdate(true);
  $('#btn-settings').onclick = () => $('#settings').classList.remove('hidden');
  $('#set-sound').onclick = () => { save.sound = !save.sound; persist(); upd(); };
  $('#set-backup').onclick = async () => {
    const data = JSON.stringify({ app: 'zai', version: VERSION, date: new Date().toISOString(), save }, null, 1);
    const file = new File([data], 'my-vdvoyom-kopiya.json', { type: 'application/json' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Копия «Мы вдвоём»' });
        return;
      }
    } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  };
  $('#set-restore').onclick = () => $('#restore-file').click();
  $('#restore-file').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (j.app !== 'zai') throw 0;
      save = { ...DEFAULT_SAVE, ...j.save }; persist();
      toast('Восстановлено 💛'); setTimeout(() => location.reload(), 1200);
    } catch (err) { toast('Это не тот файл 🙈'); }
  };
  $('#set-reset').onclick = () => {
    if (!confirm('Точно начать заново? Прогресс сотрётся.')) return;
    if (!confirm('Совсем-совсем точно? 🥺')) return;
    localStorage.removeItem(SAVE_KEY); location.reload();
  };
  document.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => b.closest('.modal').classList.add('hidden')));
}

// ------------------------------------------------------------------ опрос при первом входе
function checkAnswer(s) {
  const months = { 'янв': 1, 'фев': 2, 'мар': 3, 'апр': 4, 'мая': 5, 'май': 5, 'июн': 6, 'июл': 7, 'авг': 8, 'сен': 9, 'окт': 10, 'ноя': 11, 'дек': 12 };
  s = s.toLowerCase().trim();
  for (const [k, v] of Object.entries(months)) if (s.includes(k)) s = s.replace(new RegExp(k + '[а-я]*'), ' ' + v + ' ');
  const nums = s.match(/\d+/g) || [];
  if (nums.length === 1 && nums[0].length >= 6) { const x = nums[0]; nums.splice(0, 1, x.slice(0, 2), x.slice(2, 4), x.slice(4)); }
  if (nums.length < 3) return false;
  const [d, m, y] = nums.map(Number);
  return d === 27 && m === 12 && (y === 2025 || y === 25);
}

function runQuiz() {
  return new Promise((resolve) => {
    showScreen('quiz');
    const inp = $('#quiz-input'), img = $('#quiz-char'), bub = $('#quiz-bubble');
    const submit = () => {
      if (checkAnswer(inp.value)) {
        img.src = 'assets/nikita_happy.png';
        bub.textContent = 'правильно, зяинька! 💛 заходи';
        sfx.happy();
        save.quizDone = true; persist();
        setTimeout(resolve, 1400);
      } else {
        img.src = 'assets/nikita_blink.png';
        bub.textContent = 'заи!! 😤 попробуй ещё';
        sfx.wrong();
        inp.classList.remove('shake'); void inp.offsetWidth; inp.classList.add('shake');
        setTimeout(() => (img.src = 'assets/nikita.png'), 900);
      }
    };
    $('#quiz-ok').onclick = submit;
    inp.onkeydown = (e) => { if (e.key === 'Enter') submit(); };
  });
}

// ------------------------------------------------------------------ приветствие при входе
function greet() {
  const sp = special(), h = now().getHours();
  const away = save.lastVisit ? Date.now() - save.lastVisit : 0;
  let text, who = chars.milena;
  if (sp.anniversary) { text = phrase(PH.anniversary, 'ann'); burst(80, 120, 'heart', 14); }
  else if (sp.newYear) text = phrase(PH.newYear, 'ny');
  else if (sp.nikitaBirthday) { text = phrase(PH.nikitaBirthday, 'nb'); who = chars.nikita; }
  else if (away > 12 * 3600 * 1000) { text = phrase(PH.missed, 'missed'); hop(chars.milena); hop(chars.nikita); }
  else if (h >= 6 && h < 11) text = phrase(PH.morning, 'morning');
  else if (isNight()) text = phrase(PH.night, 'night');
  else if (sp.ourDay) text = phrase(PH.ourDay, 'od');
  else text = pick(['заи, привет! 💛', 'ура, ты пришла!', 'привет, зяинька 🥰']);
  setTimeout(() => say(who, text, 3800), 600);
  save.lastVisit = Date.now(); persist();
  if (letterOpen() && !save.letterRead) {
    $('#btn-letter').classList.add('glow');
    setTimeout(() => toast('💌 Тебе письмо! Нажми «Письмо» внизу', 5000), 4500);
  }
}

// ------------------------------------------------------------------ запуск
async function startGame() {
  showScreen('game');
  await loadImages();
  resize();
  window.addEventListener('resize', resize);
  cv.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  document.querySelectorAll('#nav [data-room]').forEach((b) => (b.onclick = () => switchRoom(b.dataset.room)));
  $('#btn-fridge').onclick = () => $('#fridge').classList.toggle('hidden');
  $('#btn-wardrobe').onclick = openWardrobe;
  document.querySelectorAll('#ward-tabs button').forEach((b) => (b.onclick = () => { wardWho = b.dataset.who; renderWardrobe(); }));
  $('#fridge-close').onclick = () => $('#fridge').classList.add('hidden');
  window.addEventListener('pointermove', onPointerMove);
  setupBars();
  setupFridge();
  $('#btn-letter').onclick = openLetter;
  setupSettings();
  renderDays();
  setInterval(renderDays, 20000);   // проверяем раз в 20 секунд — в полночь число само прибавится
  loop();
  greet();
  sceneTimer();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { renderDays(); save.lastVisit = Date.now(); persist(); setTimeout(() => checkUpdate(), 1500); } });
  setTimeout(checkUpdate, 3000);
}

async function boot() {
  registerSW();
  // Обычная вкладка Safari на iPhone — сначала просим добавить на экран «Домой»
  if (isIOS && !isStandalone && !sessionStorage.getItem('skipInstall')) {
    showScreen('install');
    await new Promise((r) => ($('#install-skip').onclick = () => { sessionStorage.setItem('skipInstall', '1'); r(); }));
  }
  await ensureOffline();
  try { PH = await (await fetch('./phrases.json')).json(); }
  catch (e) { PH = { nikita: { tap: ['заи 💛'] }, milena: { tap: ['зяи 💛'] }, chat: [['💛', '💛']] }; }
  if (!save.quizDone) await runQuiz();
  startGame();
}

boot();
