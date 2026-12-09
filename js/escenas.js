// Escenas guiadas: una persona en su casa, el panel del hogar y la app de la familia,
// sincronizados con el MISMO motor de la demo (state.js, hub.js, panel.js, familyApp.js).
// Este archivo solo orquesta: reproduce el guion, mueve a las personas y dispara los mismos
// eventos de sensores que el simulador de la demo. Las reglas y los avisos los decide el motor.

import { store, pkgOf, member, art, sensorCount, PACKAGES } from './state.js';
import * as hub from './hub.js';
import { renderPanel, bindPanel } from './panel.js';
import { renderApp, bindApp } from './familyApp.js';
import { fmtH } from './rules.js';
import { esc, hhmm, ago, secs, dur } from './ui.js';
import { createHouse } from './escenas-casa.js';
import { SCENES, SAMPLE, SPEAKERS, SEGMENTOS } from './escenas-guion.js';

const $ = (sel) => document.querySelector(sel);
const el = {
  panel: $('#panel'), app: $('#app'), house: $('#house'), narr: $('#narr'), scenes: $('#scenes'),
  devPanel: $('#dev-panel'), devApp: $('#dev-app'), finger: $('#finger'), guion: $('#guion'),
};

// ---------- Estado del reproductor ----------
const params = new URLSearchParams(location.search);
const R = {
  scene: 0,
  step: -1,
  status: 'ready', // ready | playing | done
  paused: false,
  mode: 'auto', // auto | manual
  speed: Number(params.get('vel')) || 1,
  token: { cancelled: false },
  skip: null, // función para saltar la espera de lectura
  next: null, // función para avanzar en modo paso a paso
  sceneStart: 0,
  marks: [],
};
const CANCEL = new Error('escena-cancelada');

// ---------- Casa ----------
const house = createHouse(el.house, {
  speed: () => R.speed,
  paused: () => R.paused,
  cancelled: () => R.token.cancelled,
  onEnterRoom: (actorId, room) => {
    const sid = house.sensorFor(room, 'motion');
    if (!sid || actorId === 'michi') return;
    emit({ type: 'motion', room, sensorName: 'Sensor de movimiento', text: `Movimiento en ${art(room)}` }, sid);
  },
});

// ---------- Esperas que respetan pausa, velocidad y cancelación ----------
function sleep(ms, token = R.token, { skippable = false } = {}) {
  return new Promise((resolve, reject) => {
    let left = ms;
    let last = performance.now();
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    if (skippable) R.skip = finish;
    const tick = () => {
      if (done) return;
      if (token.cancelled) { done = true; reject(CANCEL); return; }
      const now = performance.now();
      if (!R.paused) left -= now - last;
      last = now;
      if (left <= 0) finish();
      else setTimeout(tick, 40);
    };
    setTimeout(tick, 40);
  });
}
const wait = (ms) => sleep(ms / R.speed);

function until(pred, timeout = 15000, token = R.token) {
  return new Promise((resolve, reject) => {
    const t0 = performance.now();
    const check = () => {
      if (token.cancelled) return reject(CANCEL);
      if (pred(store.get())) return resolve();
      if (performance.now() - t0 > timeout) return resolve();
      setTimeout(check, 80);
    };
    check();
  });
}

// ---------- Eventos de sensores (los mismos que dispara el simulador de la demo) ----------
async function emit(ev, sensorId) {
  if (sensorId) await house.signal(sensorId);
  else house.hubBlink();
  hub.simulate(ev);
  if (store.get().lastPayload?.nada) house.hubTag('Guardado en el hub ✓', 'ok');
}

// ---------- Toques en el panel y la app ----------
const PANEL_SEL = {
  reminder: '[data-act="reminder"]',
  answer: '.overlay [data-act="answer"][data-v="1"]',
  hang: '.overlay [data-act="hang"]',
  ok: ['.overlay [data-act="ok"]', '[data-act="ok"]'],
  away: '[data-act="away"]',
};
const APP_SEL = {
  callhome: '.acard [data-act="callhome"]',
  attend: '.acard [data-act="attend"]',
  false: '.acard [data-act="false"]',
  cam: '.acard [data-act="cam"]',
  camclose: '[data-act="camclose"]',
  plugoff: '.acard [data-act="plugoff"]',
  hang: '[data-act="hang"]',
  tab: (v) => `[data-act="atab"][data-tab="${v}"]`,
  viewer: (v) => `[data-act="viewer"][data-id="${v}"]`,
};

function find(root, sel) {
  const list = Array.isArray(sel) ? sel : [sel];
  for (const s of list) {
    const n = root.querySelector(s);
    if (n) return n;
  }
  return null;
}

function ensureVisible(node, root) {
  const box = node.closest('.a-body, .p-body');
  if (!box || !root.contains(box)) return;
  const b = box.getBoundingClientRect();
  const r = node.getBoundingClientRect();
  if (r.top < b.top + 6) box.scrollTop -= b.top - r.top + 12;
  else if (r.bottom > b.bottom - 6) box.scrollTop += r.bottom - b.bottom + 12;
}

async function tap(root, sel, after) {
  let node = find(root, sel);
  if (!node) { console.warn('[escenas] No se encontró el botón:', sel); return false; }
  ensureVisible(node, root);
  const r = node.getBoundingClientRect();
  const f = el.finger;
  f.style.left = `${r.left + r.width / 2}px`;
  f.style.top = `${r.top + r.height / 2}px`;
  f.hidden = false;
  f.classList.remove('press');
  void f.offsetWidth;
  f.classList.add('press');
  await wait(620);
  node = find(root, sel);
  if (node) {
    node.click();
    after?.();
  }
  await wait(380);
  f.hidden = true;
  return !!node;
}

// ---------- Resaltados (sobreviven a los re-renderizados del panel y la app) ----------
const MARK_ROOT = { app: () => el.app, panel: () => el.panel, house: () => el.house.parentNode, narr: () => el.narr };
function applyMarks() {
  const now = performance.now();
  R.marks = R.marks.filter((m) => m.until > now);
  document.querySelectorAll('.is-marked').forEach((n) => {
    if (!R.marks.some((m) => MARK_ROOT[m.where]().querySelectorAll(m.sel).length && [...MARK_ROOT[m.where]().querySelectorAll(m.sel)].includes(n))) {
      n.classList.remove('is-marked');
    }
  });
  R.marks.forEach((m) => MARK_ROOT[m.where]().querySelectorAll(m.sel).forEach((n) => n.classList.add('is-marked')));
}
async function mark(where, sel, ms = 2600) {
  R.marks.push({ where, sel, until: performance.now() + ms / R.speed });
  applyMarks();
  await wait(ms);
  applyMarks();
}

function focusDevice(which) {
  const node = which === 'panel' ? el.devPanel : which === 'app' ? el.devApp : el.house;
  node.classList.remove('focus');
  void node.offsetWidth;
  node.classList.add('focus');
  setTimeout(() => node.classList.remove('focus'), 2200);
  return wait(350);
}

// ---------- API que usa el guion ----------
function parseTime(t) {
  const [h, m, s] = t.split(':').map(Number);
  return [h, m || 0, s || 0];
}

function makeCtx() {
  const pk = () => pkgOf(store.get());
  return {
    clock(t, label) {
      const [h, m, s] = parseTime(t);
      window.atosReloj.set(h, m, s);
      tick();
      if (label) return house.jump(`⏩ ${label} · ${hhmm(Date.now())}`, wait);
      return Promise.resolve();
    },
    reset(pkgId, { seed = [], reminder, sensors } = {}) {
      store.reset(pkgId);
      store.update((s) => {
        const now = Date.now();
        s.history = seed
          .map(([min, text, room, level], i) => ({ id: `seed${i}`, t: now + min * 60000, text, room, level: level || 'info' }))
          .sort((a, b) => b.t - a.t);
        const isMotion = (h) => /^(Movimiento|Se levantó)/.test(h.text);
        s.sensors.motion = {};
        s.history.filter(isMotion).forEach((h) => { s.sensors.motion[h.room] = Math.max(s.sensors.motion[h.room] || 0, h.t); });
        const last = s.history.find(isMotion);
        if (last) { s.sensors.lastMotionRoom = last.room; s.sensors.lastMotionT = last.t; }
        if (reminder && s.reminder) s.reminder = { ...reminder };
        Object.assign(s.sensors, sensors || {});
        s.viewer = s.family[0].id;
      });
      R.sceneStart = Date.now();
      resetDeviceViews();
    },
    scenery: (o) => house.scenery(o),
    place: (id, node, pose) => house.place(id, node, pose),
    walk: (id, node, opts) => house.walk(id, node, opts),
    pose: (id, p) => house.pose(id, p),
    say: (id, t) => house.say(id, t),
    prop: (k, v) => house.prop(k, v),
    wait,
    tour: (ids) => house.tour(ids, wait),
    focus: focusDevice,
    mark,
    label: (sid, text) => house.label(sid, text),
    state: (fn) => store.update(fn),
    tapPanel: (act) => tap(el.panel, PANEL_SEL[act]),
    tapApp: (act, val, after) => {
      const sel = typeof APP_SEL[act] === 'function' ? APP_SEL[act](val) : APP_SEL[act];
      return tap(el.app, sel, after);
    },
    until: (pred, ms) => until(pred, ms),
    untilDelivered: () => until((s) => {
      const a = s.alerts[0];
      return !a || !!a.deliveredAt || (a.status !== 'sending' && a.status !== 'queued');
    }),
    outage: async () => { hub.toggleOutage(); await wait(300); },
    async motion(actorId) {
      const room = house.actorRoom(actorId);
      const sid = house.sensorFor(room, 'motion');
      if (sid) await emit({ type: 'motion', room, sensorName: 'Sensor de movimiento', text: `Movimiento en ${art(room)}` }, sid);
    },
    async motionIn(room) {
      await emit({ type: 'motion', room, sensorName: 'Sensor de movimiento', text: `Movimiento en ${art(room)}` }, house.sensorFor(room, 'motion'));
    },
    async gas() {
      await emit({ type: 'gas', room: 'Cocina', sensorName: 'Detector de gas y CO', text: 'Gas o CO detectado en la cocina' }, 'gas');
    },
    async temp(v) {
      house.label('temp-dorm', `${v} °C`);
      await emit({ type: 'temp', room: 'Dormitorio', value: v, sensorName: 'Sensor de temperatura', text: `Temperatura de ${v} °C en el dormitorio` }, 'temp-dorm');
    },
    async doorLong(min) {
      const p = pk();
      await emit({
        type: 'door_long', room: p.patioRoom, value: min, label: p.patioLabel,
        sensorName: 'Sensor de apertura', text: `${p.patioLabel} abierta hace ${min} min`,
      }, 'door-patio');
    },
    async patioDoor(open) {
      const p = pk();
      house.prop('patioDoor', open);
      await emit({ type: 'door_patio', room: p.patioRoom, sensorName: 'Sensor de apertura', text: `${p.patioLabel} ${open ? 'abierta' : 'cerrada'}` }, 'door-patio');
      store.update((s) => { s.sensors.doorPatio = open ? 'abierta' : 'cerrada'; });
    },
    async inactivity() {
      const x = store.get().sensors;
      const v = Math.round(((Date.now() - x.lastMotionT) / 3600000) * 60) / 60;
      await emit({
        type: 'inactivity', room: x.lastMotionRoom, value: v, sensorName: 'Sensores de movimiento',
        text: `Sin movimiento hace ${fmtH(v)}`,
      });
    },
    async plugOn() {
      await emit({ type: 'plug_on', room: 'Dormitorio', sensorName: 'Enchufe inteligente', text: 'Plancha encendida (enchufe inteligente)' }, 'plug-dorm');
      store.update((s) => { s.sensors.plug = 'encendido'; });
    },
    async plug(h) {
      await emit({ type: 'plug', room: 'Dormitorio', value: h, sensorName: 'Enchufe inteligente', text: `Plancha encendida hace ${fmtH(h)}` }, 'plug-dorm');
    },
  };
}
const c = makeCtx();

function resetDeviceViews() {
  el.panel.querySelector('[data-act="ptab"][data-tab="inicio"]')?.click();
  el.app.querySelector('[data-act="camclose"]')?.click();
  el.app.querySelector('[data-act="atab"][data-tab="estado"]')?.click();
  const body = el.app.querySelector('.a-body');
  if (body) body.scrollTop = 0;
}

// ---------- Render ----------
function render(s) {
  renderPanel(el.panel, s);
  renderApp(el.app, s);
  house.update(s, R.sceneStart);
  const p = pkgOf(s);
  document.querySelectorAll('[data-home]').forEach((n) => (n.textContent = p.home));
  const me = member(s, s.viewer) || s.family[0];
  document.querySelectorAll('[data-viewer]').forEach((n) => (n.textContent = `${me.name}${me.self ? '' : ` (${me.rel})`}`));
  renderKpis(s);
  applyMarks();
  tick();
}

function tick() {
  const now = Date.now();
  const s = store.get();
  document.querySelectorAll('[data-clock]').forEach((n) => (n.textContent = hhmm(now)));
  document.querySelectorAll('[data-ago]').forEach((n) => (n.textContent = ago(+n.dataset.ago)));
  document.querySelectorAll('[data-since]').forEach((n) => (n.textContent = dur(now - +n.dataset.since)));
  const t = document.querySelector('[data-timer]');
  if (t && s.flow?.running) t.textContent = secs((now - s.flow.t0) / 1000);
}

function kpiData(s) {
  const m = s.metrics;
  const L = m.latencies;
  const last = s.alerts.find((a) => a.latency != null);
  const pct = (a, b) => (b ? `${Math.round((a / b) * 100)} %` : '—');
  return [
    ['H1 · Detección', pct(m.detected, m.simulated), m.simulated ? `${m.detected} de ${m.simulated} eventos · meta ≥ 95 %` : 'meta ≥ 95 %'],
    ['H1 · Falsas alarmas', String(m.falseAlarms), 'meta ≤ 1 por semana'],
    ['H2 · Último aviso', last ? secs(last.latency) : '—', `meta ≤ 60 s${L.length ? ` · ${L.filter((x) => x <= 60).length} de ${L.length} a tiempo` : ''}`],
    ['H2 · Panel disponible', '100 %', s.sensors.power ? 'meta ≥ 95 %' : 'con batería · meta ≥ 95 %'],
  ];
}
function renderKpis(s) {
  const box = el.narr.querySelector('.kpis-strip');
  if (!box) return;
  box.innerHTML = kpiData(s).map(([h, b, sub]) => `<div class="k"><span>${h}</span><b>${b}</b><small>${sub}</small></div>`).join('');
}

// ---------- Textos del guion ----------
function fill(text, s, sample = false) {
  if (!text) return '';
  const last = s?.alerts.find((a) => a.latency != null);
  const vals = sample
    ? { ...SAMPLE, sensores: null }
    : {
      latencia: last ? secs(last.latency) : SAMPLE.latencia,
      eventos: s.history.filter((h) => h.t >= R.sceneStart && h.level !== 'sistema').length,
      avisos: s.alerts.length,
    };
  return text.replace(/\{(\w+)\}/g, (_, k) => {
    if (k === 'sensores') return sample ? (sample === 'tech' ? '11' : '10') : sensorCount(pkgOf(s));
    return vals[k] ?? `{${k}}`;
  });
}

const readMs = (st) => Math.max(3000, (st.text?.length || 0) * 52 + (st.sys?.length || 0) * 18) / R.speed;

function speaker(who) {
  const sp = SPEAKERS[who] || SPEAKERS.n;
  if (who === 'n') return '';
  return `<span class="who who-${who}"><i>${esc(sp.short)}</i>${esc(sp.name)}</span>`;
}

// ---------- Narración y controles ----------
function controlsHTML() {
  const playing = R.status === 'playing' && !R.paused;
  return `<div class="ctrls">
    <button class="cbtn" data-c="restart" title="Reiniciar la escena (R)">⏮</button>
    <button class="cbtn main" data-c="play" title="Reproducir o pausar (barra espaciadora)">${playing ? '⏸' : '▶'}</button>
    <button class="cbtn" data-c="next" title="Siguiente paso (→)" ${R.status === 'playing' ? '' : 'disabled'}>⏭</button>
    <div class="seg3" role="group" aria-label="Modo">
      <button data-c="mode" data-v="auto" class="${R.mode === 'auto' ? 'on' : ''}">Automático</button>
      <button data-c="mode" data-v="manual" class="${R.mode === 'manual' ? 'on' : ''}">Paso a paso</button>
    </div>
    <label class="speed">Velocidad <select data-c="speed">
      ${[...new Set([0.75, 1, 1.25, 1.5, R.speed])].sort((a, b) => a - b).map((v) => `<option value="${v}" ${v === R.speed ? 'selected' : ''}>${String(v).replace('.', ',')}×</option>`).join('')}
    </select></label>
  </div>`;
}

function progressHTML(sc) {
  return `<div class="dots">${sc.steps.map((_, i) => `<i class="${i < R.step ? 'done' : i === R.step ? 'on' : ''}"></i>`).join('')}</div>`;
}

function headHTML(sc, i) {
  const p = PACKAGES[sc.pkg];
  return `<div class="nar-top"><span class="nar-scene">Escena ${i + 1} · ${esc(sc.title)}</span>
    <span class="pk pk-${sc.pkg}">${esc(p.label)}</span>
    <span class="nar-step">${R.status === 'playing' ? `Paso ${R.step + 1} de ${sc.steps.length}` : esc(sc.dur)}</span></div>`;
}

function renderNarr() {
  const sc = SCENES[R.scene];
  const s = store.get();
  let body;
  if (R.status === 'ready') {
    body = `<div class="intro">
      <h2>${esc(sc.title)} <small>· ${esc(sc.hora)}</small></h2>
      <p class="for"><b>${esc(PACKAGES[sc.pkg].label)}</b> · ${esc(SEGMENTOS[sc.pkg].cliente)} · ${esc(SEGMENTOS[sc.pkg].casa)}</p>
      <p>${esc(sc.objetivo)}</p>
      <p class="resp"><b>Respalda:</b> ${esc(sc.respalda)}</p>
      <button class="bigplay" data-c="play">▶ Reproducir escena</button>
    </div>`;
  } else if (R.status === 'done') {
    const nextSc = SCENES[R.scene + 1];
    body = `<div class="intro end">
      <h2>Qué demostramos</h2>
      <ul>${sc.takeaways.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      <div class="end-row"><button class="bigplay ghost" data-c="restart">⏮ Repetir</button>
      ${nextSc ? `<button class="bigplay" data-c="goto" data-v="${R.scene + 1}">Siguiente: ${esc(nextSc.title)}${nextSc.pkg !== sc.pkg ? ` (${esc(PACKAGES[nextSc.pkg].label)})` : ''} ▸</button>` : ''}</div>
    </div>`;
  } else {
    const st = sc.steps[R.step] || sc.steps[0];
    const waiting = R.mode === 'manual' && R.next;
    body = `<div class="line ${st.who === 'n' ? 'narrator' : 'dialog'}">${speaker(st.who)}<p>${esc(fill(st.text, s))}</p></div>
      ${st.sys ? `<p class="sys"><i>i</i>${esc(fill(st.sys, s))}</p>` : ''}
      ${st.payload && s.lastPayload && !s.lastPayload.nada ? `<div class="pl"><span>Lo único que sale de la casa</span><code>${esc(JSON.stringify(s.lastPayload))}</code></div>` : ''}
      ${waiting ? '<p class="hint-next">Presiona ⏭ o → para continuar</p>' : ''}`;
  }
  el.narr.innerHTML = `${headHTML(sc, R.scene)}<div class="nar-body">${body}</div>
    <div class="nar-foot">${controlsHTML()}${R.status === 'playing' ? progressHTML(sc) : ''}</div>
    <div class="kpis-strip"></div>`;
  el.narr.classList.toggle('paused', R.paused);
  renderKpis(s);
  applyMarks();
  renderScenesBar();
}

// Barra de escenas agrupada por paquete y por el cliente al que apunta cada uno.
function renderScenesBar() {
  const groups = [];
  SCENES.forEach((sc, i) => {
    let g = groups.find((x) => x.pkg === sc.pkg);
    if (!g) groups.push((g = { pkg: sc.pkg, items: [] }));
    g.items.push([sc, i]);
  });
  el.scenes.innerHTML = groups.map((g) => {
    const seg = SEGMENTOS[g.pkg];
    const on = SCENES[R.scene].pkg === g.pkg;
    return `<section class="sg sg-${g.pkg} ${on ? 'on' : ''}" style="--n:${g.items.length}" aria-label="${esc(PACKAGES[g.pkg].label)}: ${esc(seg.cliente)}">
      <header class="sg-head"><b>${esc(PACKAGES[g.pkg].label)}</b><span>${esc(seg.cliente)}</span></header>
      <div class="sg-list">${g.items.map(([sc, i]) => `<button class="sc ${i === R.scene ? 'on' : ''}" data-c="goto" data-v="${i}" title="${esc(sc.objetivo)}">
        <b>${i + 1}</b><span>${esc(sc.title)}<small>${esc(sc.hora)}</small></span></button>`).join('')}</div>
    </section>`;
  }).join('');
}

// ---------- Reproducción ----------
function cancelRun() {
  R.token.cancelled = true;
  R.token = { cancelled: false };
  R.skip = null;
  R.next = null;
  R.paused = false;
  R.marks = [];
  el.finger.hidden = true;
}

function prepare(i) {
  cancelRun();
  R.scene = Math.max(0, Math.min(SCENES.length - 1, i));
  R.step = -1;
  R.status = 'ready';
  const sc = SCENES[R.scene];
  house.build(sc.pkg, `${PACKAGES[sc.pkg].home} · ${PACKAGES[sc.pkg].city}`);
  sc.setup(c);
  render(store.get());
  renderNarr();
  history.replaceState(null, '', `#${sc.id}${location.search ? '' : ''}`);
}

async function run(from = 0) {
  const token = R.token;
  const sc = SCENES[R.scene];
  R.status = 'playing';
  try {
    for (let i = from; i < sc.steps.length; i++) {
      const st = sc.steps[i];
      if (st.before) await st.before(c);
      if (token.cancelled) return;
      R.step = i;
      R.next = null;
      renderNarr();
      await Promise.all([st.run ? st.run(c) : null, sleep(readMs(st), token, { skippable: true })]);
      R.skip = null;
      if (st.after) await st.after(c);
      if (token.cancelled) return;
      if (R.mode === 'manual' && i < sc.steps.length - 1) {
        await new Promise((resolve, reject) => {
          R.next = resolve;
          renderNarr();
          const chk = () => (token.cancelled ? reject(CANCEL) : R.next ? setTimeout(chk, 100) : null);
          chk();
        });
      } else {
        await sleep(500 / R.speed, token);
      }
    }
    R.status = 'done';
    R.step = -1;
    renderNarr();
  } catch (e) {
    if (e !== CANCEL) console.error('[escenas]', e);
  }
}

function playPause() {
  if (R.status === 'ready') { run(0); return; }
  if (R.status === 'done') { prepare(R.scene); run(0); return; }
  R.paused = !R.paused;
  renderNarr();
}

function next() {
  if (R.status !== 'playing') return;
  if (R.paused) { R.paused = false; }
  if (R.next) { const f = R.next; R.next = null; f(); return; }
  if (R.skip) R.skip();
}

// ---------- Sonido y aviso visual en el teléfono ----------
const PREFS_KEY = 'atos-home-demo-prefs';
const prefs = Object.assign({ sound: true }, JSON.parse(localStorage.getItem(PREFS_KEY) || '{}'));
let audio;
function beep(level) {
  if (!prefs.sound) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const tones = level === 'alerta' ? [880, 660, 880, 660] : [660, 880];
    tones.forEach((f, i) => {
      const o = audio.createOscillator();
      const g = audio.createGain();
      const t0 = audio.currentTime + i * 0.18;
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.2, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
      o.connect(g).connect(audio.destination);
      o.start(t0);
      o.stop(t0 + 0.17);
    });
  } catch { /* sin audio */ }
}
hub.onDelivered((a) => {
  const s = store.get();
  if (!a.recipients.includes(s.viewer)) return;
  beep(a.level);
  el.devApp.classList.remove('ping');
  void el.devApp.offsetWidth;
  el.devApp.classList.add('ping');
});
function syncSound() {
  const b = $('[data-act="sound"]');
  b.classList.toggle('on', prefs.sound);
  b.textContent = prefs.sound ? '🔊' : '🔈';
}

// ---------- Guion completo (para ensayar e imprimir) ----------
function renderGuion() {
  el.guion.innerHTML = `<div class="g-box" role="dialog" aria-modal="true" aria-label="Guion de las escenas">
    <div class="g-head"><h2>Guion de las escenas · Atos Home</h2>
      <div><button class="g-btn" data-g="print">Imprimir</button><button class="g-btn ghost" data-g="close" aria-label="Cerrar">✕</button></div></div>
    <p class="g-lead">Personajes y casas ficticios. Los tiempos de aviso y los conteos se completan con los datos reales al reproducir cada escena.</p>
    ${SCENES.map((sc, i) => `${i === 0 || SCENES[i - 1].pkg !== sc.pkg ? `<h2 class="g-pkg">${esc(PACKAGES[sc.pkg].label)} <small>${esc(SEGMENTOS[sc.pkg].cliente)} · ${esc(SEGMENTOS[sc.pkg].casa)}</small></h2>` : ''}<article class="g-scene">
      <h3>Escena ${i + 1} · ${esc(sc.title)} <small>${esc(PACKAGES[sc.pkg].label)} · ${esc(sc.hora)} · ${esc(sc.dur)}</small></h3>
      <p class="g-obj"><b>Objetivo:</b> ${esc(sc.objetivo)}<br><b>Respalda:</b> ${esc(sc.respalda)}</p>
      <ol>${sc.steps.map((st) => `<li><b>${esc((SPEAKERS[st.who] || SPEAKERS.n).name)}:</b> ${esc(fill(st.text, null, sc.pkg))}
        ${st.sys ? `<br><span class="g-sys">${esc(fill(st.sys, null, sc.pkg))}</span>` : ''}</li>`).join('')}</ol>
      <p class="g-take"><b>Qué demostramos:</b> ${sc.takeaways.map(esc).join(' · ')}</p></article>`).join('')}
  </div>`;
}
function openGuion() {
  renderGuion();
  el.guion.hidden = false;
  if (R.status === 'playing' && !R.paused) { R.paused = true; renderNarr(); }
}

// ---------- Eventos de la interfaz ----------
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-c]');
  if (b) {
    switch (b.dataset.c) {
      case 'play': playPause(); break;
      case 'next': next(); break;
      case 'restart': prepare(R.scene); break;
      case 'goto': prepare(+b.dataset.v); break;
      case 'mode':
        R.mode = b.dataset.v;
        if (R.mode === 'auto' && R.next) next();
        renderNarr();
        break;
    }
    return;
  }
  const t = e.target.closest('.topbar [data-act]');
  if (t) {
    if (t.dataset.act === 'guion') openGuion();
    if (t.dataset.act === 'sound') { prefs.sound = !prefs.sound; localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); syncSound(); if (prefs.sound) beep('revisar'); }
    if (t.dataset.act === 'fullscreen') {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen?.();
    }
    return;
  }
  const g = e.target.closest('[data-g]');
  if (g?.dataset.g === 'close' || e.target === el.guion) el.guion.hidden = true;
  if (g?.dataset.g === 'print') window.print();
});
el.narr.addEventListener('change', (e) => {
  if (e.target.dataset.c === 'speed') { R.speed = Number(e.target.value) || 1; }
});
document.addEventListener('keydown', (e) => {
  if (e.target.closest('input, select, textarea')) return;
  if (!el.guion.hidden) { if (e.key === 'Escape') el.guion.hidden = true; return; }
  if (e.key === ' ') { e.preventDefault(); playPause(); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
  else if (e.key.toLowerCase() === 'r' && !e.metaKey && !e.ctrlKey) prepare(R.scene);
  else if (/^[1-9]$/.test(e.key) && SCENES[+e.key - 1]) prepare(+e.key - 1);
});

// ---------- Inicio ----------
bindPanel(el.panel);
bindApp(el.app);
store.subscribe(render);
hub.initHub();
syncSound();
const startIdx = Math.max(0, SCENES.findIndex((sc) => `#${sc.id}` === location.hash));
prepare(startIdx);
setInterval(tick, 250);
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

// Para ensayos y pruebas: window.atosEscenas.ir(2) · .velocidad(2)
window.atosEscenas = {
  ir: (i) => prepare(i - 1),
  velocidad: (v) => { R.speed = v; renderNarr(); },
  reproducir: () => playPause(),
  estado: () => ({ escena: R.scene + 1, paso: R.step + 1, estado: R.status, pausa: R.paused }),
};
