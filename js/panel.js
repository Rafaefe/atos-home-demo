// Panel táctil del hogar (lo que ve la persona que vive en la casa).

import { store, pkgOf, isOpen, topLevel, member, names, cap, sensorCount } from './state.js';
import * as hub from './hub.js';
import { esc, hhmm, ago, ICON, levelIcon } from './ui.js';

let tab = 'inicio';
const TABS = [['inicio', 'Inicio'], ['hogar', 'Hogar'], ['llamar', 'Llamar'], ['ajustes', 'Ajustes']];

export function bindPanel(root) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    switch (b.dataset.act) {
      case 'ptab': tab = b.dataset.tab; renderPanel(root, store.get()); break;
      case 'ok': hub.resolve('all', 'attended', 'resident'); break;
      case 'call': hub.startCall(b.dataset.to, 'out'); break;
      case 'hang': hub.hangUp(); break;
      case 'answer': hub.answerCall(b.dataset.v === '1'); break;
      case 'reminder': hub.reminderDone(); break;
      case 'away': hub.toggleAway(); break;
      case 'plugoff': hub.plugOff('panel'); break;
      case 'bigtext': store.update((s) => (s.bigText = !s.bigText)); break;
    }
  });
}

const agoSpan = (t) => `<span data-ago="${t}">${ago(t)}</span>`;

function statusLine(s, a) {
  if (a.status === 'queued') return 'Sin internet: el aviso a la familia espera en cola';
  if (a.status === 'sending') return 'Avisando a la familia…';
  return `Avisamos a ${esc(names(s, a.recipients))} · ${agoSpan(a.deliveredAt || a.t)}`;
}

function home(s, p) {
  const x = s.sensors;
  const open = s.alerts.filter(isOpen);
  const lvl = topLevel(open);
  const top = open.find((a) => a.level === lvl);
  const status = lvl === 'ok'
    ? `<div class="p-status">${ICON.ok}<div><h2>Todo bien</h2><p>Sin alertas activas</p>
         <small>Última actividad: ${esc(x.lastMotionRoom.toLowerCase())}, ${agoSpan(x.lastMotionT)}</small></div></div>`
    : `<div class="p-status ${lvl}">${levelIcon(lvl)}<div><h2>${lvl === 'alerta' ? 'Alerta' : 'Revisar'}</h2>
         <p>${esc(top.title)}${open.length > 1 ? ` <em>+${open.length - 1}</em>` : ''}</p><small>${statusLine(s, top)}</small>
         <button class="p-btn" data-act="ok">Estoy bien</button></div></div>`;

  const tile = (big, label, cls = '') => `<div class="tile ${cls}"><b>${esc(big)}</b><span>${esc(label)}</span></div>`;
  const tiles = [
    tile(`${x.temp}°C`, 'Temperatura', x.temp < s.rules.temperatura.v ? 'warn' : ''),
    tile(`${x.hum}%`, 'Humedad'),
    tile(cap(x.doorMain), 'Puerta principal', x.doorMain === 'abierta' ? 'warn' : ''),
    s.pkg === 'cuidado'
      ? tile(x.gas === 'normal' ? 'Normal' : '¡Detectado!', 'Gas y CO', x.gas === 'normal' ? '' : 'bad')
      : tile(x.away ? 'Ausente' : 'En casa', 'Modo', x.away ? 'navy' : ''),
  ].join('');

  let left;
  let right;
  if (s.pkg === 'cuidado') {
    const r = s.reminder;
    left = `<div class="p-rem">${r.done ? ICON.ok : ICON.revisar}<div><b>Recordatorio ${esc(r.time)}</b>
      <span>${r.done ? 'Listo: medicamento tomado' : esc(r.text)}</span></div>
      ${r.done ? '' : '<button class="p-btn ghost" data-act="reminder">Listo</button>'}</div>`;
    const callable = s.family.filter((f) => !f.self);
    right = `<button class="p-call" data-act="call" data-to="${callable[0].id}"><b>Llamar a mi familia</b>
      <span>${callable.map((f) => `${esc(f.name)} (${esc(f.rel)})`).join(' · ')}</span></button>`;
  } else {
    const on = x.plug === 'encendido';
    left = `<div class="p-rem">${ICON.plug}<div><b>Plancha</b><span>${on ? 'Encendida' : 'Apagada'}</span></div>
      ${on ? '<button class="p-btn ghost" data-act="plugoff">Apagar</button>' : ''}</div>`;
    right = `<button class="p-call" data-act="away"><b>${x.away ? 'Estoy en casa' : 'Salir de casa'}</b>
      <span>${x.away ? 'Desactivar modo ausente' : 'Activar modo ausente'}</span></button>`;
  }
  return `<div class="p-home">${status}${tiles}${left}${right}</div>`;
}

function roomItem(s, room, it) {
  const x = s.sensors;
  const row = (k, v, cls = '') => `<div class="ri ${cls}"><span>${k}</span><em>${v}</em></div>`;
  switch (it) {
    case 'motion': return row('Movimiento', x.motion[room] ? agoSpan(x.motion[room]) : 'sin registro hoy');
    case 'doorMain': return row('Puerta', cap(x.doorMain), x.doorMain === 'abierta' ? 'warn' : '');
    case 'doorPatio': return row('Puerta', cap(x.doorPatio), x.doorPatio === 'abierta' ? 'warn' : '');
    case 'temp': return row('Temperatura', `${x.temp} °C`, x.temp < s.rules.temperatura.v ? 'warn' : '');
    case 'hum': return row('Humedad', `${x.hum}%`);
    case 'gas': return row('Gas y CO', x.gas === 'normal' ? 'Normal' : 'Detectado', x.gas === 'normal' ? '' : 'bad');
    case 'cam': return row('Cámara', 'zona común, bajo demanda');
    case 'nocam': return row('Cámara', 'no (área íntima)', 'muted');
    case 'plug': return row('Enchufe', x.plug === 'encendido' ? 'Encendido' : 'Apagado', x.plug === 'encendido' ? 'warn' : '');
    default: return '';
  }
}

function rooms(s, p) {
  return `<div class="p-rooms">${p.rooms.map((r) => `<div class="room"><b>${esc(r.name)}</b>
      ${r.items.map((it) => roomItem(s, r.name, it)).join('')}</div>`).join('')}</div>
    <p class="p-note">${sensorCount(p)} sensores Zigbee conectados al hub · los datos se guardan en esta casa</p>`;
}

function calls(s) {
  const callable = s.family.filter((f) => !f.self);
  return `<div class="p-calllist">${callable.map((f) => `<button class="p-callbig" data-act="call" data-to="${f.id}">
      ${ICON.phone}<span><b>${esc(f.name)}</b>${esc(f.rel)}</span></button>`).join('')}</div>
    <p class="p-note">Si nadie contesta, el hub avisa a toda la familia por la app.</p>`;
}

function settings(s, p) {
  const x = s.sensors;
  const battery = x.power ? 100 : Math.max(5, 100 - Math.floor((Date.now() - x.outageT) / 60000) * 2);
  const rows = [
    ['Texto grande', `<button class="p-toggle ${s.bigText ? 'on' : ''}" data-act="bigtext">${s.bigText ? 'Activado' : 'Desactivado'}</button>`],
    ['Datos guardados en este hub', `${s.history.length} eventos · 0 videos`],
    ['Sensores', `Zigbee · ${sensorCount(p)} conectados`],
    ['Respaldo eléctrico', x.power ? 'Batería 100% · cargando' : `Usando batería · ${battery}%`],
    ['Internet', x.internet ? 'Conectado' : 'Sin conexión: avisos en cola'],
    ['Reglas y familiares', 'Se configuran desde la app de la familia'],
    ['Versión', 'Prototipo β 0.9 · demo'],
  ];
  return `<div class="p-settings">${rows.map(([k, v]) => `<div class="ps-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`;
}

const ov = (cls, icon, title, sub, extra = '') =>
  `<div class="overlay ${cls}"><div class="ov-ic">${icon}</div><h2>${title}</h2><p>${sub}</p>${extra}</div>`;

function overlay(s, p) {
  const c = s.call;
  if (c) {
    const f = member(s, c.to);
    const hang = '<div class="ov-row"><button class="ov-btn red" data-act="hang">Colgar</button></div>';
    if (c.status === 'active') return ov('navy', ICON.phone, `En llamada con ${esc(f.name)}`, `<span data-since="${c.tStart}"></span>`, hang);
    if (c.dir === 'out') {
      if (c.status === 'ringing') return ov('navy ring', ICON.phone, `Llamando a ${esc(f.name)}…`, esc(f.rel), hang);
      if (c.status === 'missed') return ov('navy', ICON.phone, `${esc(f.name)} no contestó`, 'Avisamos a toda la familia por la app.');
      if (c.status === 'failed') return ov('navy', ICON.phone, 'Sin internet', 'No se pudo llamar. El aviso saldrá apenas vuelva la conexión.');
    } else {
      if (c.status === 'ringing') {
        return ov('navy ring', ICON.phone, `${esc(f.name)} está llamando`, esc(f.rel),
          '<div class="ov-row"><button class="ov-btn green" data-act="answer" data-v="1">Contestar</button><button class="ov-btn red" data-act="answer" data-v="0">Rechazar</button></div>');
      }
      if (c.status === 'missed') return ov('navy', ICON.phone, 'Llamada perdida', `${esc(f.name)} intentó llamar.`);
    }
  }
  const gas = s.alerts.find((a) => isOpen(a) && a.rule === 'gas');
  if (gas) {
    const line = gas.status === 'queued' ? 'Sin internet: el aviso a la familia espera en cola.'
      : gas.status === 'sending' ? 'Avisando a la familia…' : `Ya avisamos a ${esc(names(s, gas.recipients))}.`;
    return ov('red pulse', ICON.alerta, 'Se detectó gas o CO en la cocina', 'Abra las ventanas y salga de la casa.',
      `<p class="ov-small">${line}</p><div class="ov-row"><button class="ov-btn white" data-act="ok">Estoy bien</button></div>`);
  }
  return '';
}

export function renderPanel(root, s) {
  const p = pkgOf(s);
  const x = s.sensors;
  const body = tab === 'hogar' ? rooms(s, p) : tab === 'llamar' ? calls(s) : tab === 'ajustes' ? settings(s, p) : home(s, p);
  root.classList.toggle('big', !!s.bigText);
  root.innerHTML = `
    <div class="p-top"><b>ATOS HOME</b><span class="home">${esc(p.home)}</span>
      <span class="conn ${x.internet ? '' : 'off'}"><i class="dot"></i>${x.internet ? 'Hub conectado' : 'Sin internet · con batería'}</span>
      <span class="clock" data-clock>${hhmm(Date.now())}</span></div>
    ${x.internet ? '' : `<div class="p-banner">Corte de luz e internet desde las ${hhmm(x.outageT)}: el panel sigue funcionando con batería y los avisos esperan en cola.</div>`}
    <div class="p-body">${body}</div>
    <nav class="p-tabs">${TABS.map(([id, l]) => `<button data-act="ptab" data-tab="${id}" class="${tab === id ? 'on' : ''}">${l}</button>`).join('')}</nav>
    ${overlay(s, p)}`;
}
