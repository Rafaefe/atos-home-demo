// Herramientas del presentador: simulador de eventos, recorrido del aviso,
// indicadores del piloto (H1/H2) y lo que sale del hogar.

import { pkgOf, art } from './state.js';
import { fmtH } from './rules.js';
import * as hub from './hub.js';
import { esc, secs } from './ui.js';

const vals = { door: 12, temp: 10, inact: 3.5, plug: 2.5 };
let motionIdx = 0;
let current = [];

function items(s) {
  const p = pkgOf(s);
  const x = s.sensors;
  const mr = p.motionRooms[motionIdx % p.motionRooms.length];
  const list = [
    {
      id: 'motion', e: '🚶', label: 'Movimiento', sub: `en ${art(mr)}`,
      ev: () => {
        motionIdx++;
        return { type: 'motion', room: mr, sensorName: 'Sensor de movimiento', text: `Movimiento en ${art(mr)}` };
      },
    },
    {
      id: 'door_main', e: '🚪', label: x.doorMain === 'abierta' ? 'Cerrar puerta principal' : 'Abrir puerta principal',
      sub: 'sensor de apertura',
      ev: () => {
        const v = x.doorMain === 'abierta' ? 'cerrada' : 'abierta';
        return { type: 'door_main', room: 'Entrada', value: v, sensorName: 'Sensor de apertura', text: `Puerta principal ${v}` };
      },
    },
  ];
  if (s.pkg === 'tech') {
    list.push({
      id: 'away', e: '🔐', label: x.away ? `${p.resident} vuelve a casa` : `${p.resident} sale de casa`,
      sub: x.away ? 'desactiva el modo ausente' : 'activa el modo ausente', active: x.away, run: hub.toggleAway,
    });
  }
  list.push({
    id: 'door_long', e: '🚪', label: `${p.patioLabel} abierta`, val: { k: 'door', unit: 'min', min: 1, max: 60, step: 1 },
    ev: () => ({
      type: 'door_long', room: p.patioRoom, value: vals.door, label: p.patioLabel,
      sensorName: 'Sensor de apertura', text: `${p.patioLabel} abierta hace ${vals.door} min`,
    }),
  });
  if (s.pkg === 'tech') {
    list.push({
      id: 'plug', e: '🔌', label: 'Plancha encendida', val: { k: 'plug', unit: 'h', min: 0.5, max: 8, step: 0.5 },
      ev: () => ({
        type: 'plug', room: 'Dormitorio', value: vals.plug, sensorName: 'Enchufe inteligente',
        text: `Plancha encendida hace ${fmtH(vals.plug)}`,
      }),
    });
  }
  list.push({
    id: 'temp', e: '🌡️', label: 'Temperatura en el dormitorio', val: { k: 'temp', unit: '°C', min: 0, max: 30, step: 1 },
    ev: () => ({
      type: 'temp', room: 'Dormitorio', value: vals.temp, sensorName: 'Sensor de temperatura',
      text: `Temperatura de ${vals.temp} °C en el dormitorio`,
    }),
  });
  if (s.pkg === 'cuidado') {
    list.push(
      {
        id: 'inact', e: '⏳', label: 'Sin movimiento', val: { k: 'inact', unit: 'h', min: 0.5, max: 12, step: 0.5 },
        ev: () => ({
          type: 'inactivity', room: x.lastMotionRoom, value: vals.inact, sensorName: 'Sensores de movimiento',
          text: `Sin movimiento hace ${fmtH(vals.inact)}`,
        }),
      },
      {
        id: 'gas', e: '🔥', label: 'Gas o CO', sub: 'en la cocina', danger: true,
        ev: () => ({ type: 'gas', room: 'Cocina', sensorName: 'Detector de gas y CO', text: 'Gas o CO detectado en la cocina' }),
      },
      {
        id: 'call', e: '📞', label: `${p.resident} pide ayuda`, sub: 'botón «Llamar» del panel',
        run: () => hub.startCall(s.family.find((f) => !f.self).id, 'out'),
      },
    );
  }
  list.push({
    id: 'outage', e: '⚡', label: x.internet ? 'Corte de luz e internet' : 'Restablecer luz e internet',
    sub: x.internet ? 'el hub sigue con batería' : 'envía los avisos en cola', active: !x.internet, run: hub.toggleOutage,
  });
  return list;
}

export function bindSim(root) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sim]');
    if (!b) return;
    const it = current.find((i) => i.id === b.dataset.sim);
    if (!it) return;
    if (it.run) it.run();
    else hub.simulate(it.ev());
  });
  root.addEventListener('change', (e) => {
    const k = e.target.dataset.simval;
    if (!k) return;
    const v = parseFloat(String(e.target.value).replace(',', '.'));
    if (Number.isFinite(v)) vals[k] = v;
  });
}

export function renderSim(root, s) {
  const p = pkgOf(s);
  current = items(s);
  root.innerHTML = `<h3>Simulador de eventos</h3>
    <p class="sub">Para el presentador: simula lo que detectan los sensores de ${esc(p.home)}. ${esc(p.who)}</p>
    <div class="sim-grid">${current.map((it) => `<div class="sim-item ${it.danger ? 'danger' : ''} ${it.active ? 'active' : ''}">
      <button class="sim-btn" data-sim="${it.id}"><span class="e">${it.e}</span><span>${esc(it.label)}${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</span></button>
      ${it.val ? `<label class="sim-val">valor <input type="number" data-simval="${it.val.k}" value="${vals[it.val.k]}" min="${it.val.min}" max="${it.val.max}" step="${it.val.step}"> ${it.val.unit}</label>` : ''}
    </div>`).join('')}</div>`;
}

const NODES = [
  ['sensor', '1 · Sensor', 'Zigbee, bajo consumo'],
  ['hub', '2 · Hub local', 'Aplica las reglas'],
  ['cloud', '3 · Servicio de avisos', 'Solo metadatos'],
  ['app', '4 · App familia', 'Recibe el aviso'],
];

export function renderFlow(root, s) {
  const f = s.flow;
  const head = '<h3>Recorrido del evento</h3>';
  if (!f) {
    root.innerHTML = `${head}<p class="sub">Simula un evento para ver cómo viaja desde el sensor hasta el teléfono de la familia.</p>
      <div class="flow">${NODES.map(([k, t, d]) => `<div class="node"><b>${t}</b><span>${d}</span></div>`).join('')}</div>`;
    return;
  }
  let foot = '';
  if (f.running) foot = '<span class="timer" data-timer>0,0 s</span><span class="goal">enviando… meta ≤ 60 s</span>';
  else if (f.latency != null) {
    const ok = f.latency <= 60;
    foot = `<span class="timer">${secs(f.latency)}</span><span class="goal ${ok ? 'ok' : 'bad'}">${ok ? '✔ dentro de la meta ≤ 60 s (H2)' : '✖ sobre la meta de 60 s (H2)'}</span>`;
  }
  root.innerHTML = `${head}<p class="sub">${esc(f.title)}</p>
    <div class="flow">${NODES.map(([k, t, d]) => `<div class="node ${f.st?.[k] || ''}"><b>${t}</b><span>${esc(f[k] || d)}</span></div>`).join('')}</div>
    ${foot ? `<div class="flow-foot">${foot}</div>` : ''}
    ${f.result ? `<p class="flow-res">${esc(f.result)}</p>` : ''}`;
}

export function renderMetrics(root, s) {
  const m = s.metrics;
  const L = m.latencies;
  const avg = L.length ? L.reduce((a, b) => a + b, 0) / L.length : null;
  const max = L.length ? Math.max(...L) : null;
  const within = L.filter((x) => x <= 60).length;
  const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '—');
  const kpi = (h, big, sub, goal) => `<div class="kpi"><span class="h">${h}</span><b>${big}</b><span>${sub}</span><span class="goal-l">${goal}</span></div>`;
  root.innerHTML = `<h3>Piloto β · indicadores de esta sesión</h3>
    <p class="sub">Los mismos indicadores del experimento en 12 hogares (240 eventos controlados).</p>
    <div class="kpis">
      ${kpi('H1 · Detección', pct(m.detected, m.simulated), `${m.detected} de ${m.simulated} eventos`, 'meta ≥ 95%')}
      ${kpi('H1 · Falsas alarmas', String(m.falseAlarms), `de ${m.alerts} avisos enviados`, 'meta ≤ 1 por semana')}
      ${kpi('H2 · Tiempo de aviso', avg == null ? '—' : secs(avg), max == null ? 'promedio' : `promedio · máx. ${secs(max)}`, 'meta ≤ 60 s')}
      ${kpi('H2 · Avisos a tiempo', pct(within, L.length), `${within} de ${L.length} en ≤ 60 s`, 'meta ≥ 95%')}
    </div>
    <p class="fine">En la demo los sensores están simulados. Disponibilidad del panel en esta sesión: 100% (meta ≥ 95%), incluso durante cortes gracias a la batería.</p>`;
}

export function renderPayload(root, s) {
  const pl = s.lastPayload;
  let body;
  if (!pl) body = '<p class="none">Aún no ha salido nada de la casa en esta sesión.</p>';
  else if (pl.nada) body = `<p class="none">Último evento («${esc(pl.evento)}»): <b>no salió nada de la casa</b>. Quedó guardado en el hub.</p>`;
  else body = `<pre class="payload">${esc(JSON.stringify(pl, null, 2))}</pre>`;
  root.innerHTML = `<h3>Lo que sale del hogar</h3><p class="sub">Último mensaje enviado por el hub al servicio de avisos.</p>
    ${body}
    <p class="fine">Nunca sale: video continuo, audio, historial completo ni lecturas de los sensores. Privacidad por diseño (Ley 21.719, ISO 27701 y 29100). Costo de infraestructura ≈ US$1 por hogar al mes.</p>`;
}

