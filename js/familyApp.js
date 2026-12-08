// App móvil de la familia: estado, historial, reglas y preferencias de cada familiar.

import { store, pkgOf, member, topLevel, CATS, RANK } from './state.js';
import { RULES, LEVEL_LABEL } from './rules.js';
import * as hub from './hub.js';
import { esc, hhmm, ago, secs, ICON, levelIcon, keepScroll, toast } from './ui.js';

let tab = 'estado';
let filter = 'todo';
let cam = false;
const seen = new Set(); // avisos ya mostrados: solo los nuevos se animan
const TABS = [['estado', 'Estado'], ['historial', 'Historial'], ['reglas', 'Reglas'], ['familia', 'Familia']];

export function bindApp(root) {
  const rerender = () => renderApp(root, store.get());
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const s = store.get();
    switch (b.dataset.act) {
      case 'atab': tab = b.dataset.tab; rerender(); root.querySelector('.a-body').scrollTop = 0; break;
      case 'filter': filter = b.dataset.f; rerender(); break;
      case 'attend': hub.resolve(b.dataset.id, 'attended', s.viewer); break;
      case 'false': hub.resolve(b.dataset.id, 'false', s.viewer); break;
      case 'callhome':
        if (!s.sensors.internet) toast('Sin conexión con la casa: no se puede llamar ahora.');
        else if (s.call) toast('Ya hay una llamada en curso.');
        else hub.startCall(s.viewer, 'in');
        break;
      case 'answer': hub.answerCall(b.dataset.v === '1'); break;
      case 'hang': hub.hangUp(); break;
      case 'cam': cam = true; rerender(); break;
      case 'camclose': cam = false; rerender(); break;
      case 'plugoff': hub.plugOff('app'); break;
      case 'viewer': store.update((st) => (st.viewer = b.dataset.id)); break;
    }
  });
  root.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.rule) {
      const id = t.dataset.rule;
      if (t.type === 'checkbox') {
        store.update((s) => (s.rules[id].on = t.checked));
      } else {
        const d = RULES[id];
        let v = parseFloat(String(t.value).replace(',', '.'));
        if (!Number.isFinite(v)) return rerender();
        v = Math.min(d.max, Math.max(d.min, v));
        store.update((s) => (s.rules[id].v = v));
        toast(`Regla actualizada: ${d.name.toLowerCase()} ${d.cond(v)}`);
      }
    }
    if (t.dataset.pref) {
      const [mid, cat] = t.dataset.pref.split(':');
      store.update((s) => (member(s, mid).prefs[cat] = t.checked));
    }
  });
}

const agoSpan = (t) => `<span data-ago="${t}">${ago(t)}</span>`;

function sem(lvl, online) {
  const item = (k, label) => `<div class="sem ${online && lvl === k ? 'on' : ''} ${k}"><i></i>${label}</div>`;
  return `<div class="a-sem ${online ? '' : 'offline'}">${item('ok', 'Todo OK')}${item('revisar', 'Revisar')}${item('alerta', 'Alerta')}</div>`;
}

function alertCard(s, p, a) {
  const actions = [];
  if (s.pkg === 'cuidado') actions.push(`<button class="chip-btn primary" data-act="callhome">Llamar a ${esc(p.resident)}</button>`);
  if (a.rule === 'ausente') actions.push('<button class="chip-btn primary" data-act="cam">Ver cámara del living</button>');
  if (a.rule === 'enchufe') actions.push('<button class="chip-btn primary" data-act="plugoff">Apagar enchufe</button>');
  actions.push(`<button class="chip-btn" data-act="attend" data-id="${a.id}">Atendido</button>`);
  actions.push(`<button class="chip-btn" data-act="false" data-id="${a.id}">Falsa alarma</button>`);
  const fresh = !seen.has(a.id);
  seen.add(a.id);
  return `<div class="acard ${a.level} ${fresh ? 'new' : ''}">${levelIcon(a.level)}<div class="grow">
    <h3>${a.level === 'alerta' ? 'Alerta' : 'Revisar'}</h3><p class="t">${esc(a.title)}</p><p>${esc(a.detail)}</p>
    <small>${agoSpan(a.t)} · llegó en ${secs(a.latency)}</small>
    <div class="row">${actions.join('')}</div></div></div>`;
}

function timeline(items) {
  if (!items.length) return '<p class="a-empty">Sin eventos.</p>';
  let day = '';
  let out = '';
  const today = new Date().toDateString();
  items.forEach((h) => {
    const d = new Date(h.t).toDateString();
    if (d !== day) {
      if (day) out += '</ul>';
      day = d;
      out += `<h4>${d === today ? 'Hoy' : 'Ayer'}</h4><ul class="tl">`;
    }
    out += `<li><i class="d ${h.level}"></i><time>${hhmm(h.t)}</time><span>${esc(h.text)}</span></li>`;
  });
  return out + '</ul>';
}

function estado(s, p, mine) {
  const x = s.sensors;
  const online = x.internet;
  let out = '';
  if (!online) {
    out += `<div class="a-banner">Sin conexión con la casa desde las ${hhmm(x.outageT)}. El hub sigue funcionando con batería; los avisos llegarán cuando vuelva internet.</div>`;
  }
  if (mine.length) out += mine.map((a) => alertCard(s, p, a)).join('');
  else if (online) {
    out += `<div class="acard ok">${ICON.ok}<div class="grow"><h3>Todo bien</h3>
      <p>Última actividad: ${esc(x.lastMotionRoom.toLowerCase())}, ${agoSpan(x.lastMotionT)}</p></div></div>`;
  }
  const mini = (v, l, cls = '') => `<div class="mini ${cls}"><b>${esc(v)}</b><span>${l}</span></div>`;
  out += `<div class="minis">
    ${mini(`${x.temp}°C`, 'Temperatura', x.temp < s.rules.temperatura.v ? 'warn' : '')}
    ${mini(x.doorMain === 'abierta' ? 'Abierta' : 'Cerrada', 'Puerta principal', x.doorMain === 'abierta' ? 'warn' : '')}
    ${s.pkg === 'cuidado'
      ? mini(x.gas === 'normal' ? 'Normal' : 'Detectado', 'Gas y CO', x.gas === 'normal' ? '' : 'bad')
      : mini(x.away ? 'Ausente' : 'En casa', 'Modo')}
    ${s.pkg === 'cuidado'
      ? mini(s.reminder.done ? 'Tomado' : `A las ${s.reminder.time}`, 'Medicamento', s.reminder.done ? '' : 'muted')
      : mini(x.plug === 'encendido' ? 'Encendida' : 'Apagada', 'Plancha', x.plug === 'encendido' ? 'warn' : '')}
  </div>`;
  out += timeline(s.history.slice(0, 4));
  out += `<p class="a-note">${ICON.lock} Los datos se guardan en el hub de la casa. Al teléfono solo llegan avisos.</p>`;
  return out;
}

function historial(s) {
  const items = filter === 'avisos' ? s.history.filter((h) => h.level === 'revisar' || h.level === 'alerta') : s.history;
  return `<div class="chips"><button class="chip ${filter === 'todo' ? 'on' : ''}" data-act="filter" data-f="todo">Todo</button>
    <button class="chip ${filter === 'avisos' ? 'on' : ''}" data-act="filter" data-f="avisos">Solo avisos</button></div>
    ${timeline(items)}`;
}

function reglas(s) {
  const cards = Object.entries(RULES).filter(([, d]) => d.pkgs.includes(s.pkg)).map(([id, d]) => {
    const r = s.rules[id];
    const body = d.unit
      ? `<div class="rule-v">${d.prefix} <input type="number" inputmode="decimal" data-rule="${id}" value="${r.v}" min="${d.min}" max="${d.max}" step="${d.step}" ${r.on ? '' : 'disabled'}> ${d.unit}${d.suffix || ''}</div>`
      : `<div class="rule-v">${d.desc}</div>`;
    return `<div class="rule ${r.on ? '' : 'off'}"><div class="rule-h"><div><b>${d.name}</b><span class="pill ${d.level}">${LEVEL_LABEL[d.level]}</span></div>
      <label class="sw" title="Activar o desactivar"><input type="checkbox" data-rule="${id}" ${r.on ? 'checked' : ''}><span></span></label></div>${body}</div>`;
  }).join('');
  return `<p class="a-lead">Reglas configurables del prototipo β: cada aviso se explica por una regla y se puede medir.</p>${cards}
    <p class="a-note">La detección por IA de rutinas llega después del piloto, entrenada con datos reales de los 12 hogares.</p>`;
}

function familia(s, p) {
  const crit = p.critical;
  return `<h4>Este teléfono es de</h4>
    <div class="seg2">${s.family.map((f) => `<button data-act="viewer" data-id="${f.id}" class="${f.id === s.viewer ? 'on' : ''}">${esc(f.name)}</button>`).join('')}</div>
    ${s.family.map((f) => `<div class="member"><div class="m-h"><span class="avatar">${esc(f.name[0])}</span>
      <div><b>${esc(f.name)}</b><small>${esc(f.rel)}${f.id === s.viewer ? ' · este teléfono' : ''}</small></div></div>
      ${p.cats.map((c) => `<div class="pref"><span>${CATS[c]}${c === crit ? ' <em>(siempre)</em>' : ''}</span>
        <label class="sw"><input type="checkbox" data-pref="${f.id}:${c}" ${f.prefs[c] || c === crit ? 'checked' : ''} ${c === crit ? 'disabled' : ''}><span></span></label></div>`).join('')}
    </div>`).join('')}
    <p class="a-note">Cada familiar decide qué avisos recibe. Las alertas críticas (${CATS[crit].toLowerCase()}) llegan siempre a todos.</p>
    <button class="a-add" disabled>+ Invitar a otro familiar</button>`;
}

function camView() {
  return `<div class="a-ov cam"><div class="cam-top"><b>Cámara · Living</b><button data-act="camclose" aria-label="Cerrar">✕</button></div>
    <div class="cam-img"><svg viewBox="0 0 320 200" aria-label="Vista de la cámara del living">
      <rect width="320" height="200" fill="#3b4048"/><rect y="140" width="320" height="60" fill="#2b2f35"/>
      <rect x="200" y="28" width="86" height="70" fill="#59616b"/><path d="M243 28v70M200 63h86" stroke="#3b4048" stroke-width="4"/>
      <rect x="28" y="96" width="140" height="48" rx="8" fill="#4d545d"/><rect x="20" y="86" width="22" height="58" rx="8" fill="#555c66"/>
      <rect x="154" y="86" width="22" height="58" rx="8" fill="#555c66"/><rect x="40" y="78" width="116" height="28" rx="8" fill="#5a626c"/>
      <path d="M222 168c0-14 10-22 22-22s20 6 22 16c4 0 8 2 8 6z" fill="#1f2226"/><circle cx="262" cy="150" r="9" fill="#1f2226"/>
      <path d="M256 143l2-8 5 6M266 143l2-8 3 7" fill="#1f2226"/><path d="M222 166c-10-2-14-10-10-18" stroke="#1f2226" stroke-width="4" fill="none" stroke-linecap="round"/>
    </svg><span class="rec">● EN VIVO · ${hhmm(Date.now())}</span></div>
    <p>Imagen bajo demanda de una zona común. No se graba ni se guarda en la nube. El dormitorio y el baño no tienen cámara.</p>
    <p class="hint">¿Era la mascota? Márcalo como «Falsa alarma»: así medimos la hipótesis H1 del piloto.</p></div>`;
}

function callView(s, p) {
  const c = s.call;
  if (!c || c.to !== s.viewer || c.status === 'missed' || c.status === 'failed') return '';
  if (c.status === 'active') {
    return `<div class="a-ov call"><div class="ov-ic">${ICON.phone}</div><h2>En llamada con ${esc(p.resident)}</h2>
      <p data-since="${c.tStart}"></p><button class="ov-btn red" data-act="hang">Colgar</button></div>`;
  }
  if (c.dir === 'out') {
    return `<div class="a-ov call ring"><div class="ov-ic">${ICON.phone}</div><h2>${esc(p.home)}</h2><p>${esc(p.resident)} te está llamando desde el panel</p>
      <div class="ov-row"><button class="ov-btn red" data-act="answer" data-v="0">Rechazar</button><button class="ov-btn green" data-act="answer" data-v="1">Aceptar</button></div></div>`;
  }
  return `<div class="a-ov call ring"><div class="ov-ic">${ICON.phone}</div><h2>Llamando a ${esc(p.home)}…</h2><p>Suena el panel de la casa</p>
    <button class="ov-btn red" data-act="hang">Colgar</button></div>`;
}

export function renderApp(root, s) {
  const p = pkgOf(s);
  if (s.pkg !== 'tech') cam = false;
  const me = member(s, s.viewer) || s.family[0];
  const online = s.sensors.internet;
  const mine = s.alerts
    .filter((a) => a.status === 'delivered' && a.recipients.includes(me.id))
    .sort((a, b) => RANK[b.level] - RANK[a.level] || b.t - a.t);
  const lvl = topLevel(mine);
  const body = tab === 'historial' ? historial(s) : tab === 'reglas' ? reglas(s) : tab === 'familia' ? familia(s, p) : estado(s, p, mine);
  keepScroll(root, () => {
    root.innerHTML = `
      <div class="a-head ${tab === 'estado' ? '' : 'compact'}">
        <span class="a-viewer">${esc(me.name)}${me.self ? '' : ' · ' + esc(me.rel)}</span>
        <h1>${esc(p.home)}</h1><p>${esc(p.city)} · ${online ? 'conectado' : 'sin conexión'}</p>
      </div>
      ${tab === 'estado' ? sem(lvl, online) : ''}
      <div class="a-body" data-scroll="a-${tab}">${body}</div>
      <nav class="a-nav">${TABS.map(([id, l]) => `<button data-act="atab" data-tab="${id}" class="${tab === id ? 'on' : ''}">${l}${
        id === 'estado' && mine.length ? `<i class="badge ${lvl}">${mine.length}</i>` : ''}</button>`).join('')}</nav>
      ${cam ? camView() : callView(s, p)}`;
  });
}
