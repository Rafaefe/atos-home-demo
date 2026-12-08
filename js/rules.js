// Motor de reglas configurables del prototipo β.
// Cada evento de un sensor se evalúa en el hub; solo si una regla se cumple sale un aviso.

import { pkgOf, art } from './state.js';

export const LEVEL_LABEL = { alerta: 'Alerta', revisar: 'Revisar', llamada: 'Llamada', info: 'Info' };

export function fmtH(v) {
  const h = Math.floor(v);
  const m = Math.round((v - h) * 60);
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export const RULES = {
  gas: {
    name: 'Gas o CO detectado', pkgs: ['cuidado'], level: 'alerta', cat: 'gas',
    desc: 'Alerta inmediata a toda la familia y aviso en el panel.',
    cond: () => '',
  },
  inactividad: {
    name: 'Sin movimiento durante el día', pkgs: ['cuidado'], level: 'revisar', cat: 'actividad',
    prefix: 'Si no hay movimiento por más de', unit: 'h', suffix: ' (8:00 a 22:00)', min: 0.5, max: 12, step: 0.5,
    cond: (v) => `> ${fmtH(v)}`,
  },
  puerta: {
    name: 'Puerta exterior abierta', pkgs: ['cuidado', 'tech'], level: 'revisar', cat: 'puertas',
    prefix: 'Si queda abierta más de', unit: 'min', min: 1, max: 60, step: 1,
    cond: (v) => `> ${v} min`,
  },
  temperatura: {
    name: 'Temperatura baja', pkgs: ['cuidado', 'tech'], level: 'revisar', cat: 'ambiente',
    prefix: 'Si alguna habitación baja de', unit: '°C', min: 0, max: 22, step: 1,
    cond: (v) => `< ${v} °C`,
  },
  llamada: {
    name: 'Botón «Llamar a mi familia»', pkgs: ['cuidado'], level: 'llamada', cat: 'llamadas',
    desc: 'Llama al primer familiar; si no contesta, avisa a todos por la app.',
    cond: () => '',
  },
  ausente: {
    name: 'Actividad en modo ausente', pkgs: ['tech'], level: 'alerta', cat: 'seguridad',
    desc: 'Movimiento o puerta cuando no hay nadie en casa. Alerta inmediata.',
    cond: () => '',
  },
  enchufe: {
    name: 'Enchufe encendido', pkgs: ['tech'], level: 'revisar', cat: 'enchufes',
    prefix: 'Si sigue encendido más de', unit: 'h', min: 0.5, max: 8, step: 0.5,
    cond: (v) => `> ${fmtH(v)}`,
  },
};

/**
 * Evalúa un evento contra las reglas activas.
 * Devuelve { level: 'alerta'|'revisar', rule, cat, title, detail, ruleText } si genera aviso,
 * o { level: 'info', note } si solo queda guardado en el hub.
 */
export function evaluate(ev, s) {
  const p = pkgOf(s);
  const R = s.rules;
  const on = (id) => RULES[id].pkgs.includes(s.pkg) && R[id]?.on;
  const hit = (rule, title, detail) => {
    const d = RULES[rule];
    const c = d.cond(R[rule].v);
    return {
      rule, level: d.level, cat: d.cat, title, detail,
      ruleText: `Regla «${d.name}${c ? ' ' + c : ''}» → ${LEVEL_LABEL[d.level]}`,
    };
  };
  const miss = (note) => ({ level: 'info', note });

  if (s.sensors.away && (ev.type === 'motion' || ev.type === 'door_main')) {
    if (on('ausente')) {
      return hit(
        'ausente',
        ev.type === 'motion' ? `Movimiento en ${art(ev.room)} con modo ausente` : 'Puerta principal abierta con modo ausente',
        'No debería haber nadie en casa. Puedes ver la cámara de la zona común.',
      );
    }
    return miss('Regla de modo ausente desactivada');
  }

  switch (ev.type) {
    case 'motion':
      return miss('Actividad normal: queda en el historial');
    case 'door_main':
      return miss('Apertura normal: queda en el historial');
    case 'door_long':
      if (!on('puerta')) return miss('Regla de puertas desactivada');
      return ev.value > R.puerta.v
        ? hit('puerta', `${ev.label} abierta`, `Lleva ${ev.value} min abierta.`)
        : miss(`${ev.value} min no supera el umbral de ${R.puerta.v} min`);
    case 'temp':
      if (!on('temperatura')) return miss('Regla de temperatura desactivada');
      return ev.value < R.temperatura.v
        ? hit('temperatura', `Temperatura baja en ${art(ev.room)}`, `${ev.value} °C. Conviene revisar la calefacción.`)
        : miss(`${ev.value} °C no baja del umbral de ${R.temperatura.v} °C`);
    case 'inactivity':
      if (!on('inactividad')) return miss('Regla de inactividad desactivada');
      return ev.value > R.inactividad.v
        ? hit('inactividad', `Sin movimiento hace ${fmtH(ev.value)}`,
            `Última actividad en ${art(ev.room)}. Puede ser una siesta: llama para confirmar.`)
        : miss(`${fmtH(ev.value)} no supera el umbral de ${fmtH(R.inactividad.v)}`);
    case 'gas':
      if (!on('gas')) return miss('Regla de gas desactivada');
      return hit('gas', 'Gas o CO en la cocina', `El panel indicó a ${p.resident} ventilar y salir de la casa.`);
    case 'plug':
      if (!on('enchufe')) return miss('Regla de enchufes desactivada');
      return ev.value > R.enchufe.v
        ? hit('enchufe', 'Plancha encendida', `Lleva ${fmtH(ev.value)} encendida. Puedes apagarla desde la app.`)
        : miss(`${fmtH(ev.value)} no supera el umbral de ${fmtH(R.enchufe.v)}`);
    default:
      return miss('Sin regla que aplique');
  }
}
