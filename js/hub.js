// Simulación del hub local: recibe eventos de sensores, aplica reglas, guarda el historial
// en la casa y envía a la familia solo los avisos (con cola cuando no hay internet).

import { store, pkgOf, uid, member, names, isOpen } from './state.js';
import { evaluate } from './rules.js';
import { secs, dur } from './ui.js';

const delivered = new Set();
export const onDelivered = (f) => delivered.add(f);

function log(s, text, level = 'info', room = '') {
  s.history.unshift({ id: uid(), t: Date.now(), text, level, room });
  if (s.history.length > 120) s.history.length = 120;
}

const recipientsFor = (s, cat, level) =>
  s.family.filter((f) => level === 'alerta' || f.prefs[cat]).map((f) => f.id);

function raise(s, { rule, level, cat, title, detail, room }) {
  const now = Date.now();
  const a = {
    id: uid(), t: now, rule, level, cat, title, detail, room,
    recipients: recipientsFor(s, cat, level),
    status: s.sensors.internet ? 'sending' : 'queued',
  };
  s.alerts.unshift(a);
  if (s.alerts.length > 60) s.alerts.length = 60;
  s.metrics.alerts++;
  s.lastPayload = {
    hogar: pkgOf(s).hubId,
    evento: rule,
    nivel: level,
    sala: (room || '').toLowerCase(),
    hora: new Date(now).toLocaleTimeString('es-CL', { hourCycle: 'h23' }),
    destinatarios: a.recipients.length,
  };
  return a;
}

const setFlow = (s, f) => (s.flow = { t0: Date.now(), ...f });

function applySensors(s, ev, now) {
  const x = s.sensors;
  switch (ev.type) {
    case 'motion':
      x.motion[ev.room] = now;
      x.lastMotionRoom = ev.room;
      x.lastMotionT = now;
      break;
    case 'door_main':
      x.doorMain = ev.value;
      break;
    case 'door_long':
      x.doorPatio = 'abierta';
      break;
    case 'temp':
      x.temp = ev.value;
      break;
    case 'gas':
      x.gas = 'detectado';
      break;
    case 'plug':
      x.plug = 'encendido';
      break;
    case 'inactivity':
      x.lastMotionT = now - ev.value * 3600000;
      x.motion[x.lastMotionRoom] = x.lastMotionT;
      break;
  }
}

/** Un sensor reporta un evento (lo dispara el simulador). */
export function simulate(ev) {
  let deliverId = null;
  store.update((s) => {
    const now = Date.now();
    applySensors(s, ev, now);
    s.metrics.simulated++;
    s.metrics.detected++;
    const r = evaluate(ev, s);
    const fire = r.level === 'alerta' || r.level === 'revisar';
    log(s, ev.text, fire ? r.level : 'info', ev.room);
    const sensor = `${ev.sensorName} · ${ev.room}`;

    if (fire) {
      const a = raise(s, { ...r, room: ev.room });
      const online = s.sensors.internet;
      setFlow(s, {
        title: ev.text, alertId: a.id, level: a.level,
        sensor, hub: r.ruleText,
        cloud: online ? 'Envía solo el aviso (metadatos mínimos)' : 'Sin internet: el aviso espera en cola',
        app: a.recipients.length ? `Para ${names(s, a.recipients)}` : 'Nadie tiene este aviso activado',
        st: { sensor: 'done', hub: 'done', cloud: online ? 'active' : 'blocked', app: 'pending' },
        running: online,
      });
      if (online) deliverId = a.id;
    } else {
      s.lastPayload = { nada: true, evento: ev.text };
      setFlow(s, {
        title: ev.text, sensor, hub: r.note, cloud: 'No se usa', app: 'Sin aviso',
        st: { sensor: 'done', hub: 'done', cloud: 'skip', app: 'skip' },
        result: 'Quedó guardado solo en el hub: nada salió de la casa.',
      });
    }
  });
  if (deliverId) scheduleDelivery(deliverId);
}

// Latencia simulada de entrega: 1,5 a 4,5 s (meta del piloto: ≤ 60 s).
function scheduleDelivery(id, ms = 1500 + Math.random() * 3000) {
  setTimeout(() => deliver(id), ms);
}

function deliver(id) {
  let done = null;
  store.update((s) => {
    const a = s.alerts.find((x) => x.id === id);
    if (!a || a.deliveredAt || a.status === 'queued') return;
    a.deliveredAt = Date.now();
    a.latency = (a.deliveredAt - a.t) / 1000;
    if (a.status === 'sending') a.status = 'delivered';
    s.metrics.latencies.push(a.latency);
    if (s.flow && s.flow.alertId === id) {
      s.flow.st.cloud = 'done';
      s.flow.st.app = a.recipients.length ? 'done' : 'skip';
      s.flow.running = false;
      s.flow.latency = a.latency;
      s.flow.result = a.recipients.length
        ? `Aviso entregado a ${names(s, a.recipients)}.`
        : 'Aviso registrado; nadie lo tiene activado.';
    }
    done = { ...a };
  });
  if (done) delivered.forEach((f) => f(done));
}

/** Corte de luz e internet (o su restablecimiento). */
export function toggleOutage() {
  const ids = [];
  store.update((s) => {
    const x = s.sensors;
    if (x.internet) {
      x.internet = false;
      x.power = false;
      x.outageT = Date.now();
      log(s, 'Corte de luz e internet: el hub sigue funcionando con batería', 'sistema', 'Hub');
      setFlow(s, {
        title: 'Corte de luz e internet', sensor: 'Fuente del hub', hub: 'Sigue operando con batería de respaldo',
        cloud: 'Sin conexión', app: 'Los avisos esperan en cola',
        st: { sensor: 'done', hub: 'done', cloud: 'blocked', app: 'pending' },
        result: 'El panel, los sensores y las reglas siguen funcionando dentro de la casa.',
      });
    } else {
      x.internet = true;
      x.power = true;
      x.outageT = null;
      log(s, 'Volvieron la luz e internet', 'sistema', 'Hub');
      const q = s.alerts.filter((a) => a.status === 'queued');
      q.forEach((a) => {
        a.status = 'sending';
        ids.push(a.id);
      });
      setFlow(s, {
        title: 'Vuelve la conexión', sensor: 'Fuente del hub',
        hub: q.length ? `${q.length} aviso(s) en cola` : 'Sin avisos pendientes',
        cloud: q.length ? 'Enviando los avisos pendientes' : 'Conectado',
        app: q.length ? 'Por recibir' : 'Al día',
        st: { sensor: 'done', hub: 'done', cloud: q.length ? 'active' : 'done', app: q.length ? 'pending' : 'done' },
        running: q.length > 0, alertId: q.length ? q[0].id : null,
        result: q.length ? '' : 'Nada quedó pendiente durante el corte.',
      });
    }
  });
  ids.reverse().forEach((id, i) => scheduleDelivery(id, 1200 + i * 700));
}

/**
 * Llamada entre el panel y un familiar.
 * dir 'out': el panel llama al familiar; dir 'in': el familiar llama al panel.
 */
export function startCall(toId, dir = 'out') {
  let alertId = null;
  store.update((s) => {
    const p = pkgOf(s);
    const to = member(s, toId) || s.family.find((f) => !f.self) || s.family[0];
    const now = Date.now();
    if (dir === 'out') {
      s.metrics.simulated++;
      s.metrics.detected++;
    }
    if (!s.sensors.internet) {
      log(s, `${p.resident} intentó llamar a ${to.name}: sin internet`, 'revisar', 'Panel');
      const a = raise(s, {
        rule: 'llamada', level: 'revisar', cat: 'llamadas', room: 'Panel',
        title: `${p.resident} intentó llamar`, detail: 'No había internet en la casa. Devuelve la llamada apenas puedas.',
      });
      s.call = { dir, status: 'failed', to: to.id, t: now };
      setFlow(s, {
        title: 'Botón «Llamar a mi familia»', alertId: a.id, sensor: 'Panel táctil', hub: `Llamada a ${to.name}`,
        cloud: 'Sin internet: aviso en cola', app: 'Pendiente',
        st: { sensor: 'done', hub: 'done', cloud: 'blocked', app: 'pending' },
      });
      return;
    }
    if (dir === 'out') {
      log(s, `${p.resident} llamó a ${to.name} desde el panel`, 'info', 'Panel');
      setFlow(s, {
        title: 'Botón «Llamar a mi familia»', sensor: 'Panel táctil', hub: `Llamada a ${to.name} (${to.rel})`,
        cloud: 'Llamada de voz, sin grabación', app: `Suena el teléfono de ${to.name}`,
        st: { sensor: 'done', hub: 'done', cloud: 'active', app: 'active' },
      });
      s.lastPayload = { hogar: p.hubId, evento: 'llamada_voz', destino: `${to.name} (${to.rel})`, hora: new Date(now).toLocaleTimeString('es-CL', { hourCycle: 'h23' }) };
    } else {
      log(s, `${to.name} llamó al panel de la casa`, 'info', 'Panel');
    }
    s.call = { dir, status: 'ringing', to: to.id, t: now };
  });
  const c = store.get().call;
  if (c?.status === 'ringing') {
    const t = c.t;
    setTimeout(() => {
      const cur = store.get().call;
      if (cur && cur.t === t && cur.status === 'ringing') answerCall(false);
    }, 25000);
  }
  if (c?.status === 'failed') clearLater(c.t, 6000);
  return alertId;
}

function clearLater(t, ms) {
  setTimeout(() => {
    const cur = store.get().call;
    if (cur && cur.t === t && (cur.status === 'missed' || cur.status === 'failed')) {
      store.update((s) => (s.call = null));
    }
  }, ms);
}

export function answerCall(accept) {
  let dId = null;
  store.update((s) => {
    const c = s.call;
    if (!c || c.status !== 'ringing') return;
    const p = pkgOf(s);
    const to = member(s, c.to);
    if (accept) {
      c.status = 'active';
      c.tStart = Date.now();
      if (c.dir === 'out' && s.flow) {
        s.flow.st.cloud = 'done';
        s.flow.st.app = 'done';
        s.flow.result = `${to.name} contestó en ${secs((Date.now() - c.t) / 1000)}.`;
      }
    } else {
      c.status = 'missed';
      if (c.dir === 'out') {
        log(s, `${to.name} no contestó la llamada`, 'revisar', 'Panel');
        const a = raise(s, {
          rule: 'llamada', level: 'revisar', cat: 'llamadas', room: 'Panel',
          title: `${p.resident} intentó llamar`, detail: `${to.name} no contestó. ¿Alguien puede devolverle la llamada?`,
        });
        a.recipients = s.family.map((f) => f.id); // si nadie contesta, se avisa a todos
        s.lastPayload.destinatarios = a.recipients.length;
        dId = a.id;
        setFlow(s, {
          title: 'Llamada sin respuesta', alertId: a.id, level: 'revisar', sensor: 'Panel táctil',
          hub: `${to.name} no contestó → avisar a todos`, cloud: 'Envía solo el aviso', app: `Para ${names(s, a.recipients)}`,
          st: { sensor: 'done', hub: 'done', cloud: 'active', app: 'pending' }, running: true,
        });
      } else {
        log(s, `${p.resident} no contestó la llamada de ${to.name}`, 'info', 'Panel');
      }
    }
  });
  const c = store.get().call;
  if (c?.status === 'missed') clearLater(c.t, 4500);
  if (dId) scheduleDelivery(dId);
}

export function hangUp() {
  store.update((s) => {
    const c = s.call;
    if (!c) return;
    const to = member(s, c.to);
    if (c.status === 'active') log(s, `Llamada con ${to.name} (${dur(Date.now() - c.tStart)})`, 'info', 'Panel');
    else if (c.status === 'ringing') log(s, 'Llamada cancelada', 'info', 'Panel');
    s.call = null;
  });
}

function resetSensor(s, a) {
  const x = s.sensors;
  if (a.rule === 'gas') x.gas = 'normal';
  if (a.rule === 'puerta') x.doorPatio = 'cerrada';
  if (a.rule === 'temperatura') x.temp = 20;
  if (a.rule === 'enchufe') x.plug = 'apagado';
}

/** Cerrar avisos: 'attended' (atendido) o 'false' (falsa alarma). id 'all' = todos los abiertos. */
export function resolve(id, how, byId) {
  store.update((s) => {
    const p = pkgOf(s);
    const list = id === 'all' ? s.alerts.filter(isOpen) : s.alerts.filter((a) => a.id === id && isOpen(a));
    if (!list.length) return;
    const by = byId === 'resident' ? p.resident : member(s, byId)?.name || '';
    list.forEach((a) => {
      a.status = how === 'false' ? 'false' : 'attended';
      a.resolvedAt = Date.now();
      a.resolvedBy = by;
      if (how === 'false') s.metrics.falseAlarms++;
      resetSensor(s, a);
    });
    if (id === 'all') log(s, `${p.resident} indicó desde el panel que está bien`, 'sistema', 'Panel');
    else log(s, `${by} marcó «${list[0].title}» como ${how === 'false' ? 'falsa alarma' : 'atendido'}`, 'sistema', '');
  });
}

export function reminderDone() {
  store.update((s) => {
    if (!s.reminder || s.reminder.done) return;
    s.reminder.done = true;
    log(s, `${pkgOf(s).resident} confirmó en el panel: ${s.reminder.text.toLowerCase()}`, 'info', 'Panel');
  });
}

export function toggleAway() {
  store.update((s) => {
    s.sensors.away = !s.sensors.away;
    log(s, s.sensors.away ? 'Modo ausente activado' : 'Modo ausente desactivado', 'sistema', 'Panel');
    if (!s.sensors.away) {
      s.alerts.filter((a) => isOpen(a) && a.rule === 'ausente').forEach((a) => {
        a.status = 'attended';
        a.resolvedBy = pkgOf(s).resident;
      });
    }
  });
}

export function plugOff(from) {
  store.update((s) => {
    if (s.sensors.plug !== 'encendido') return;
    s.sensors.plug = 'apagado';
    log(s, `Plancha apagada ${from === 'app' ? 'a distancia desde la app' : 'desde el panel'}`, 'info', 'Dormitorio');
    s.alerts.filter((a) => isOpen(a) && a.rule === 'enchufe').forEach((a) => {
      a.status = 'attended';
      a.resolvedBy = from === 'app' ? 'app' : 'panel';
    });
  });
}

/** Al abrir la página: recupera avisos que quedaron a medio enviar si se recargó. */
export function initHub() {
  const s = store.get();
  const now = Date.now();
  s.alerts
    .filter((a) => a.status === 'sending' && !a.deliveredAt && now - a.t > 8000)
    .forEach((a) => scheduleDelivery(a.id, 400));
  if (s.call && now - s.call.t > 30000) store.update((st) => (st.call = null));
}
