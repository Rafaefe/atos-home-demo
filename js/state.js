// Estado de la demo: simula lo que guarda el hub local de la casa.
// Se persiste en localStorage y se sincroniza entre pestañas (evento "storage").

const KEY = 'atos-home-demo-v1';
const MIN = 60000;
const H = 3600000;

export const CATS = {
  gas: 'Gas y CO',
  actividad: 'Actividad e inactividad',
  puertas: 'Puertas',
  ambiente: 'Temperatura',
  llamadas: 'Llamadas del panel',
  seguridad: 'Seguridad (modo ausente)',
  enchufes: 'Enchufes',
};

export const PACKAGES = {
  cuidado: {
    id: 'cuidado',
    label: 'Atos Cuidado',
    home: 'Casa de Rosa',
    resident: 'Rosa',
    city: 'Concepción',
    hubId: 'AH-0007',
    who: 'Rosa, 78 años, vive sola. Su familia recibe los avisos.',
    family: [
      { id: 'ana', name: 'Ana', rel: 'hija' },
      { id: 'pedro', name: 'Pedro', rel: 'hijo' },
    ],
    prefsOff: { pedro: ['puertas', 'ambiente'] },
    cats: ['gas', 'actividad', 'puertas', 'ambiente', 'llamadas'],
    critical: 'gas',
    motionRooms: ['Cocina', 'Living', 'Dormitorio', 'Baño', 'Entrada'],
    patioRoom: 'Patio',
    patioLabel: 'Puerta del patio',
    rooms: [
      { name: 'Entrada', items: ['doorMain', 'motion'] },
      { name: 'Living', items: ['motion', 'temp', 'hum'] },
      { name: 'Cocina', items: ['motion', 'gas'] },
      { name: 'Dormitorio', items: ['motion', 'temp'] },
      { name: 'Baño', items: ['motion', 'nocam'] },
      { name: 'Patio', items: ['doorPatio'] },
    ],
  },
  tech: {
    id: 'tech',
    label: 'Atos Tech',
    home: 'Depto de Matías',
    resident: 'Matías',
    city: 'San Pedro de la Paz',
    hubId: 'AH-0012',
    who: 'Matías, 29 años, vive solo. Recibe los avisos en su teléfono.',
    family: [
      { id: 'matias', name: 'Matías', rel: 'titular', self: true },
      { id: 'camila', name: 'Camila', rel: 'hermana' },
    ],
    prefsOff: { camila: ['puertas', 'ambiente', 'enchufes'] },
    cats: ['seguridad', 'puertas', 'ambiente', 'enchufes'],
    critical: 'seguridad',
    motionRooms: ['Living', 'Cocina', 'Dormitorio', 'Entrada'],
    patioRoom: 'Terraza',
    patioLabel: 'Puerta de la terraza',
    rooms: [
      { name: 'Entrada', items: ['doorMain', 'motion', 'cam'] },
      { name: 'Living', items: ['motion', 'temp', 'hum', 'cam'] },
      { name: 'Cocina', items: ['motion'] },
      { name: 'Dormitorio', items: ['motion', 'temp', 'plug', 'nocam'] },
      { name: 'Baño', items: ['nocam'] },
      { name: 'Terraza', items: ['doorPatio'] },
    ],
  },
};

const ART = {
  Cocina: 'la cocina', Living: 'el living', Dormitorio: 'el dormitorio', Baño: 'el baño',
  Entrada: 'la entrada', Patio: 'el patio', Terraza: 'la terraza', Panel: 'el panel', Hub: 'el hub',
};
export const art = (room) => ART[room] || (room || '').toLowerCase();
export const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : '');
export const uid = () => Math.random().toString(36).slice(2, 9);
export const pkgOf = (s) => PACKAGES[s.pkg];
export const member = (s, id) => s.family.find((f) => f.id === id);
export const isOpen = (a) => a.status === 'sending' || a.status === 'queued' || a.status === 'delivered';
export const RANK = { ok: 0, info: 0, sistema: 0, revisar: 1, alerta: 2 };
export const topLevel = (alerts) =>
  alerts.reduce((m, a) => (RANK[a.level] > RANK[m] ? a.level : m), 'ok');
export const names = (s, ids) => {
  const list = ids.map((id) => member(s, id)?.name).filter(Boolean);
  if (!list.length) return 'nadie';
  return list.length === 1 ? list[0] : list.slice(0, -1).join(', ') + ' y ' + list.at(-1);
};
export const sensorCount = (p) =>
  p.rooms.reduce((n, r) => n + r.items.filter((i) => i !== 'nocam' && i !== 'hum').length, 0);

function seedHistory(pkgId, now) {
  const rows = pkgId === 'cuidado'
    ? [
        [7 * H + 12 * MIN, 'Se levantó: movimiento en el dormitorio', 'Dormitorio'],
        [6 * H + 40 * MIN, 'Movimiento en la cocina', 'Cocina'],
        [5 * H + 50 * MIN, 'Temperatura de 19 °C en el living', 'Living'],
        [3 * H + 5 * MIN, 'Puerta principal abierta', 'Entrada'],
        [2 * H + 20 * MIN, 'Puerta principal cerrada', 'Entrada'],
        [40 * MIN, 'Movimiento en el living', 'Living'],
        [8 * MIN, 'Movimiento en la cocina', 'Cocina'],
      ]
    : [
        [9 * H, 'Movimiento en el dormitorio', 'Dormitorio'],
        [8 * H + 20 * MIN, 'Puerta principal abierta', 'Entrada'],
        [8 * H + 19 * MIN, 'Modo ausente activado', 'Panel'],
        [1 * H + 31 * MIN, 'Puerta principal cerrada', 'Entrada'],
        [1 * H + 30 * MIN, 'Modo ausente desactivado', 'Panel'],
        [6 * MIN, 'Movimiento en el living', 'Living'],
      ];
  return rows
    .map(([ago, text, room], i) => ({
      id: 's' + i, t: now - ago, text, room,
      level: text.startsWith('Modo') ? 'sistema' : 'info',
    }))
    .sort((a, b) => b.t - a.t);
}

export function freshState(pkgId = 'cuidado') {
  const now = Date.now();
  const p = PACKAGES[pkgId];
  const history = seedHistory(pkgId, now);
  const motion = {};
  history.forEach((h) => {
    if (h.text.startsWith('Movimiento') || h.text.startsWith('Se levantó')) {
      motion[h.room] = Math.max(motion[h.room] || 0, h.t);
    }
  });
  const last = history.find((h) => motion[h.room] === h.t);
  const next = new Date(now);
  next.setMinutes(0, 0, 0);
  next.setHours(next.getHours() + 2);

  return {
    v: 1,
    pkg: pkgId,
    viewer: p.family[0].id,
    sensors: {
      temp: 20, hum: 60,
      doorMain: 'cerrada', doorPatio: 'cerrada',
      gas: 'normal', plug: 'apagado', away: false,
      power: true, internet: true, outageT: null,
      motion, lastMotionRoom: last.room, lastMotionT: last.t,
    },
    history,
    alerts: [],
    rules: {
      gas: { on: true },
      puerta: { on: true, v: 10 },
      inactividad: { on: true, v: 3 },
      temperatura: { on: true, v: 12 },
      llamada: { on: true },
      ausente: { on: true },
      enchufe: { on: true, v: 2 },
    },
    family: p.family.map((f) => ({
      ...f,
      prefs: Object.fromEntries(p.cats.map((c) => [c, !(p.prefsOff[f.id] || []).includes(c)])),
    })),
    reminder: pkgId === 'cuidado'
      ? { time: next.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }), text: 'Tomar medicamento', done: false }
      : null,
    call: null,
    flow: null,
    lastPayload: null,
    metrics: { simulated: 0, detected: 0, alerts: 0, falseAlarms: 0, latencies: [] },
    bigText: false,
    startedAt: now,
  };
}

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    return s && s.v === 1 && PACKAGES[s.pkg] ? s : null;
  } catch {
    return null;
  }
}

let state = load() || freshState();
const subs = new Set();
const emit = () => subs.forEach((f) => f(state));
const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* sin almacenamiento */ }
};

export const store = {
  get: () => state,
  update(fn) {
    fn(state);
    save();
    emit();
  },
  reset(pkgId) {
    state = freshState(pkgId || state.pkg);
    save();
    emit();
  },
  subscribe(f) {
    subs.add(f);
    return () => subs.delete(f);
  },
};

// Otra pestaña (por ejemplo, el panel en una ventana y la app en otra) cambió el estado.
window.addEventListener('storage', (e) => {
  if (e.key === KEY && e.newValue) {
    try {
      state = JSON.parse(e.newValue);
      emit();
    } catch { /* ignorar */ }
  }
});
