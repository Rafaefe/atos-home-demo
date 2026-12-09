// Guion de las escenas guiadas.
//
// Cada escena tiene una preparación (setup) y una lista de pasos. En cada paso:
//   who   quién habla: 'n' (narrador/presentador), 'rosa', 'ana', 'matias'
//   text  lo que se lee en pantalla. Marcadores que se completan con datos reales de la sesión:
//         {latencia} tiempo que tardó el último aviso · {sensores} sensores de la casa
//         {eventos} eventos guardados en el hub en esta escena · {avisos} avisos que salieron de la casa
//   sys   (opcional) qué está pasando en el sistema
//   before (opcional) se ejecuta antes de mostrar el texto (por ejemplo, esperar a que llegue un aviso)
//   run   acciones que ocurren mientras se lee el texto
//   after (opcional) acciones al terminar de leer (por ejemplo, colgar la llamada)
//
// Los nombres, la casa y los datos son ficticios. Los textos se pueden editar libremente:
// la lógica (sensores, reglas, avisos) la resuelve el mismo motor de la demo.

// Convierte horas del día ("07:15", o "ayer 21:30") en minutos antes del inicio de la escena.
const at = (start, rows) => rows.map(([hhmm, text, room, level]) => {
  const ayer = hhmm.startsWith('ayer ');
  const [h, m] = hhmm.replace('ayer ', '').split(':').map(Number);
  const [sh, sm] = start.split(':').map(Number);
  return [h * 60 + m - (sh * 60 + sm) - (ayer ? 1440 : 0), text, room, level];
});

export const SCENES = [
  // ───────────────────────────────────────────── 1
  {
    id: 'dia-normal',
    pkg: 'cuidado',
    title: 'Un día normal',
    hora: '07:10',
    dur: '≈ 1 min 45 s',
    objetivo: 'Mostrar que Atos Home acompaña sin invadir: la actividad normal se queda en el hub y la familia sabe que todo está bien sin tener que llamar.',
    respalda: 'Láminas 4 y 5 · privacidad por diseño · H3 facilidad de uso',
    setup(c) {
      c.clock('07:10');
      c.reset('cuidado', {
        seed: at('07:10', [
          ['ayer 21:30', 'Movimiento en el living', 'Living'],
          ['ayer 21:45', 'Puerta principal cerrada', 'Entrada'],
          ['ayer 22:05', 'Movimiento en el dormitorio', 'Dormitorio'],
        ]),
        reminder: { time: '08:00', text: 'Tomar medicamento', done: false },
      });
      c.scenery({ light: 'dawn' });
      c.place('rosa', 'bed', 'sleep');
      c.say('rosa', 'Zzz…');
    },
    steps: [
      {
        who: 'n',
        text: 'Son las 7:10 en Concepción. Rosa tiene 78 años y vive sola. Su hija Ana vive al otro lado de la ciudad y su hijo Pedro, en Santiago.',
        sys: 'A la izquierda, la casa de Rosa vista desde arriba. Al centro, el panel del living. A la derecha, el teléfono de Ana.',
        run: async (c) => { await c.focus('house'); },
      },
      {
        who: 'n',
        text: 'La casa tiene {sensores} sensores inalámbricos: movimiento, puertas, temperatura y gas. Todos le reportan al hub, una pequeña central que está junto al panel.',
        sys: 'Atos Cuidado no usa cámaras: ni en el dormitorio ni en el baño.',
        run: async (c) => { await c.tour(); },
      },
      {
        who: 'n',
        text: '7:15. Rosa se levanta. El sensor del dormitorio detecta el movimiento y el hub lo anota en el historial de la casa.',
        sys: 'No se cumple ninguna regla: el dato se queda en el hub y no sale nada de la casa.',
        run: async (c) => {
          await c.clock('07:15');
          c.prop('lamp-dorm', true);
          c.say('rosa', null);
          await c.walk('rosa', 'bedSide');
          await c.motion('rosa');
          c.say('rosa', '¡Buenos días!');
        },
      },
      {
        who: 'n',
        text: 'Pasa por el baño y luego va a la cocina a prepararse un té. Cada sensor que la ve suma un registro, pero el panel sigue en «Todo bien».',
        run: async (c) => {
          c.say('rosa', null);
          await c.walk('rosa', 'bath');
          c.prop('lamp-dorm', false);
          c.say('rosa', '🪥');
          await c.wait(1800);
          c.say('rosa', null);
          await c.clock('07:28');
          c.prop('light', 'day');
          await c.walk('rosa', 'stove');
          c.prop('stove', 'on');
          c.say('rosa', 'Un tecito ☕');
        },
      },
      {
        who: 'n',
        text: '7:40. Antes de salir al trabajo, Ana abre la app: semáforo verde y la última actividad de su mamá, en la cocina. Se queda tranquila sin tener que llamar.',
        sys: 'Los datos se guardan en el hub de la casa. Al servicio de avisos no ha salido ningún mensaje.',
        run: async (c) => {
          await c.clock('07:40');
          c.prop('stove', 'off');
          c.say('rosa', null);
          await c.walk('rosa', 'kitchenChair', { pose: 'sit' });
          c.say('rosa', '🍞');
          await c.focus('app');
        },
      },
      {
        who: 'n',
        text: 'A las 8:00 el panel le recuerda su medicamento. Rosa se lo toma y toca «Listo».',
        run: async (c) => {
          c.say('rosa', null);
          await c.clock('07:59:45');
          await c.walk('rosa', 'panel');
          await c.clock('08:00:05');
          c.say('rosa', 'Mi pastilla 💊');
          await c.wait(900);
          await c.tapPanel('reminder');
        },
      },
      {
        who: 'n',
        text: 'En la app de Ana, el medicamento aparece como «Tomado». Que una persona mayor use el panel sin ayuda es la hipótesis H3 del piloto.',
        sys: 'Meta del piloto: ≥ 80 % de las tareas en el panel sin ayuda.',
        run: async (c) => {
          await c.mark('app', '.minis .mini:last-child', 2600);
          c.say('rosa', null);
          await c.walk('rosa', 'sofa', { pose: 'sit' });
          c.prop('tv', true);
        },
      },
      {
        who: 'n',
        text: 'Así es la mayor parte del tiempo: Atos Home acompaña en silencio. Esta mañana se guardaron {eventos} eventos en el hub y salieron {avisos} avisos de la casa.',
        sys: 'Privacidad por diseño: Ley 21.719, ISO 27701 y 29100.',
        run: async (c) => { await c.mark('house', '.hud-count', 3000); },
      },
    ],
    takeaways: [
      'La actividad normal no genera avisos: ningún mensaje salió de la casa.',
      'Ana ve el estado de su mamá en la app sin tener que llamar.',
      'Rosa usa el panel con un solo toque (hipótesis H3).',
      'Sin cámaras en el dormitorio ni en el baño.',
    ],
  },

  // ───────────────────────────────────────────── 2
  {
    id: 'olla',
    pkg: 'cuidado',
    title: 'La olla olvidada',
    hora: '12:35',
    dur: '≈ 2 min 30 s',
    objetivo: 'Mostrar una alerta crítica de punta a punta: el sensor detecta el gas, el panel guía a Rosa dentro de la casa y la familia recibe la alerta en segundos.',
    respalda: 'Láminas 4, 5 y 9 · H1 detección · H2 aviso ≤ 60 s',
    setup(c) {
      c.clock('12:35');
      c.reset('cuidado', {
        seed: at('12:35', [
          ['07:15', 'Se levantó: movimiento en el dormitorio', 'Dormitorio'],
          ['07:32', 'Movimiento en la cocina', 'Cocina'],
          ['08:00', 'Rosa confirmó en el panel: tomar medicamento', 'Panel'],
          ['10:10', 'Puerta principal abierta', 'Entrada'],
          ['10:12', 'Puerta principal cerrada', 'Entrada'],
          ['11:05', 'Puerta principal abierta', 'Entrada'],
          ['11:06', 'Puerta principal cerrada', 'Entrada'],
          ['11:50', 'Movimiento en el living', 'Living'],
          ['12:30', 'Movimiento en la cocina', 'Cocina'],
        ]),
        reminder: { time: '08:00', text: 'Tomar medicamento', done: true },
      });
      c.scenery({ light: 'day' });
      c.place('rosa', 'stove', 'stand');
    },
    steps: [
      {
        who: 'n',
        text: 'Mediodía. Rosa pone a hervir agua con fideos para el almuerzo.',
        run: async (c) => {
          c.prop('stove', 'on');
          c.say('rosa', 'A cocinar 🍝');
          await c.wait(1500);
        },
      },
      {
        who: 'n',
        text: 'Mientras hierve, se sienta en el living a ver las noticias.',
        sys: 'El movimiento en el living queda en el hub, sin aviso.',
        run: async (c) => {
          c.say('rosa', null);
          await c.walk('rosa', 'sofa', { pose: 'sit' });
          c.prop('tv', true);
          c.say('rosa', '📺');
        },
      },
      {
        who: 'n',
        text: 'El agua hierve, se derrama y apaga la llama. La perilla sigue abierta: el gas empieza a acumularse en la cocina. Desde el living, Rosa no lo nota.',
        run: async (c) => {
          c.say('rosa', null);
          await c.clock('12:51', '16 minutos después');
          c.prop('stove', 'boilover');
          await c.wait(1400);
          c.prop('gas', 'on');
        },
      },
      {
        who: 'n',
        text: 'El detector de gas y CO lo detecta. El hub aplica la regla «Gas o CO detectado» y el panel le indica a Rosa qué hacer: abrir las ventanas y salir de la casa.',
        sys: 'Esto ocurre dentro de la casa: funciona aunque no haya internet.',
        run: async (c) => {
          await c.gas();
          c.say('rosa', '¡Ay, la olla!');
          await c.focus('panel');
        },
      },
      {
        who: 'n',
        before: async (c) => { await c.untilDelivered(); },
        text: 'Al mismo tiempo sale de la casa un solo mensaje, con lo mínimo. A Ana y a Pedro les llega la alerta en {latencia}; la meta del piloto es 60 segundos.',
        sys: 'Pedro desactivó algunos avisos, pero las alertas de gas llegan siempre a toda la familia.',
        payload: true,
        run: async (c) => { await c.focus('app'); },
      },
      {
        who: 'n',
        text: 'Ana llama de inmediato al panel de la casa. Rosa contesta con un toque.',
        run: async (c) => {
          await c.tapApp('callhome');
          await c.wait(900);
          c.prop('tv', false);
          c.say('rosa', null);
          await c.walk('rosa', 'panel');
          await c.tapPanel('answer');
          c.say('rosa', '📞');
        },
      },
      { who: 'ana', text: 'Mamá, me llegó una alerta de gas. ¿Estás bien?' },
      { who: 'rosa', text: 'Sí, hija. Se me derramó la olla y se apagó el fuego. Voy a cerrar la llave y abrir la ventana.' },
      {
        who: 'ana',
        text: 'Bien, mamá. Después sal al patio hasta que se ventile. Te vuelvo a llamar.',
        after: async (c) => { await c.tapPanel('hang'); c.say('rosa', null); },
      },
      {
        who: 'n',
        text: 'Rosa cierra la perilla, abre la ventana de la cocina y sale al patio, como le indicó el panel.',
        sys: 'La puerta del patio también tiene sensor: abrirla y cerrarla queda en el historial, sin aviso.',
        run: async (c) => {
          await c.walk('rosa', 'stove');
          c.prop('stove', 'spilled');
          c.say('rosa', 'Cierro la llave');
          await c.wait(1100);
          c.say('rosa', null);
          await c.walk('rosa', 'kWindow');
          c.prop('kWindow', true);
          c.prop('gas', 'clearing');
          await c.wait(700);
          await c.walk('rosa', 'patioDoorIn');
          await c.patioDoor(true);
          await c.walk('rosa', 'patioDoorOut');
          await c.patioDoor(false);
          await c.walk('rosa', 'patio');
          c.say('rosa', 'Aquí espero 🌿');
        },
      },
      {
        who: 'n',
        text: 'Quince minutos después, la cocina está ventilada. Rosa vuelve a entrar y toca «Estoy bien» en el panel: la alerta se cierra también en los teléfonos de Ana y Pedro.',
        sys: 'Queda registrado quién cerró la alerta y a qué hora.',
        run: async (c) => {
          c.say('rosa', null);
          await c.clock('13:08', '15 minutos después');
          c.prop('gas', 'off');
          await c.walk('rosa', 'patioDoorOut');
          await c.patioDoor(true);
          await c.walk('rosa', 'patioDoorIn');
          await c.patioDoor(false);
          await c.walk('rosa', 'panel');
          await c.tapPanel('ok');
          c.say('rosa', 'Estoy bien 🙂');
        },
      },
      {
        who: 'n',
        text: 'El hub detectó el evento y el aviso llegó en {latencia}: son los indicadores H1 y H2 que mediremos en el piloto, con 240 eventos controlados en 12 hogares.',
        run: async (c) => {
          await c.mark('narr', '.kpis-strip', 3200);
          c.say('rosa', null);
          await c.walk('rosa', 'kWindow');
          c.prop('kWindow', false);
          c.prop('stove', 'off');
        },
      },
    ],
    takeaways: [
      'Detección y aviso dentro de la casa, aunque no haya internet.',
      'Un solo mensaje mínimo sale de la casa; la familia lo recibe en segundos (meta ≤ 60 s).',
      'Las alertas críticas llegan siempre a todos los familiares.',
      'El panel guía a Rosa y ella misma cierra la alerta con «Estoy bien».',
    ],
  },

  // ───────────────────────────────────────────── 3
  {
    id: 'tarde-quieta',
    pkg: 'cuidado',
    title: 'Una tarde muy quieta',
    hora: '13:45',
    dur: '≈ 2 min',
    objetivo: 'Mostrar un aviso proporcional: la regla de inactividad avisa «Revisar» (no es una alarma) y la familia lo resuelve con una llamada al panel.',
    respalda: 'Láminas 4, 7 y 9 · reglas configurables · H3 facilidad de uso',
    setup(c) {
      c.clock('13:45');
      c.reset('cuidado', {
        seed: at('13:45', [
          ['07:20', 'Se levantó: movimiento en el dormitorio', 'Dormitorio'],
          ['07:38', 'Movimiento en la cocina', 'Cocina'],
          ['08:00', 'Rosa confirmó en el panel: tomar medicamento', 'Panel'],
          ['10:30', 'Puerta principal abierta', 'Entrada'],
          ['10:31', 'Puerta principal cerrada', 'Entrada'],
          ['12:15', 'Movimiento en el living', 'Living'],
          ['13:05', 'Movimiento en la cocina', 'Cocina'],
        ]),
        reminder: { time: '08:00', text: 'Tomar medicamento', done: true },
      });
      c.scenery({ light: 'day' });
      c.place('rosa', 'kitchenChair', 'sit');
      c.say('rosa', '🍽️');
    },
    steps: [
      {
        who: 'n',
        text: 'Después de almorzar, Rosa se acomoda en el sillón del living con un libro.',
        run: async (c) => {
          c.say('rosa', null);
          await c.walk('rosa', 'armchair', { pose: 'sit' });
          c.say('rosa', '📖');
        },
      },
      {
        who: 'n',
        text: 'Al rato se queda dormida. Un sensor de movimiento no detecta a una persona quieta: por eso Atos Home tiene una regla de inactividad.',
        sys: 'Regla del β: más de 3 h sin movimiento entre 8:00 y 22:00 → aviso de «Revisar».',
        run: async (c) => {
          await c.clock('14:05');
          c.say('rosa', 'Zzz…');
        },
      },
      {
        who: 'n',
        text: 'Pasan más de tres horas sin movimiento. El hub evalúa la regla y el panel cambia a «Revisar».',
        run: async (c) => {
          await c.clock('17:12', '3 horas después');
          c.prop('light', 'dusk');
          await c.inactivity();
          await c.focus('panel');
        },
      },
      {
        who: 'n',
        before: async (c) => { await c.untilDelivered(); },
        text: 'A Ana y a Pedro les llega el aviso en {latencia}. No es una alarma: dice qué pasó, desde cuándo, y sugiere llamar para confirmar.',
        run: async (c) => { await c.focus('app'); },
      },
      {
        who: 'n',
        text: 'Ana llama al panel. El sonido despierta a Rosa, que se levanta y contesta.',
        run: async (c) => {
          await c.tapApp('callhome');
          await c.wait(700);
          c.say('rosa', '¿Eh? ¡El panel!');
          await c.wait(900);
          c.say('rosa', null);
          c.pose('rosa', 'stand');
          await c.motion('rosa');
          await c.walk('rosa', 'panel');
          await c.tapPanel('answer');
          c.say('rosa', '📞');
        },
      },
      { who: 'ana', text: 'Mamá, ¿cómo estás? Me llegó un aviso de que no te habías movido en toda la tarde.' },
      { who: 'rosa', text: '¡Me quedé dormida leyendo! Estoy bien, hija, no te preocupes.' },
      {
        who: 'ana',
        text: 'Qué bueno, mamá. Te llamo a la hora de once.',
        after: async (c) => { await c.tapPanel('hang'); c.say('rosa', null); },
      },
      {
        who: 'n',
        text: 'Ana marca el aviso como «Atendido» y el semáforo de la app vuelve a verde.',
        run: async (c) => { await c.tapApp('attend'); },
      },
      {
        who: 'n',
        text: 'Si las siestas largas se vuelven costumbre, la familia puede ajustar el umbral en la pestaña Reglas. En el β las reglas son simples y explicables; la IA de rutinas viene después del piloto.',
        run: async (c) => {
          await c.tapApp('tab', 'reglas');
          await c.mark('app', '.rule:has([data-rule="inactividad"])', 3200);
          await c.tapApp('tab', 'estado');
        },
      },
      {
        who: 'n',
        text: 'Rosa no tuvo que llevar nada puesto ni aprender una tecnología nueva: solo contestó el panel.',
        run: async (c) => {
          await c.walk('rosa', 'stove');
          c.say('rosa', 'Hora de once ☕');
          c.prop('stove', 'on');
        },
      },
    ],
    takeaways: [
      'Aviso proporcional: «Revisar» no es «Alerta».',
      'Regla simple, explicable y configurable por la familia.',
      'Se resuelve con una llamada al panel, sin dispositivos que llevar puestos.',
    ],
  },

  // ───────────────────────────────────────────── 4
  {
    id: 'noche-fria',
    pkg: 'cuidado',
    title: 'Noche fría',
    hora: '20:05',
    dur: '≈ 2 min 30 s',
    objetivo: 'Mostrar las reglas configurables y que cada familiar elige qué avisos recibe: el aviso de temperatura le llega a Ana, pero no interrumpe a Pedro.',
    respalda: 'Láminas 4 y 7 · varios familiares · reglas configurables',
    setup(c) {
      c.clock('20:05');
      c.reset('cuidado', {
        seed: at('20:05', [
          ['07:15', 'Se levantó: movimiento en el dormitorio', 'Dormitorio'],
          ['08:00', 'Rosa confirmó en el panel: tomar medicamento', 'Panel'],
          ['08:35', 'Movimiento en el dormitorio', 'Dormitorio'],
          ['16:10', 'Puerta principal abierta', 'Entrada'],
          ['16:11', 'Puerta principal cerrada', 'Entrada'],
          ['19:30', 'Temperatura de 15 °C en el dormitorio', 'Dormitorio'],
          ['19:50', 'Movimiento en el living', 'Living'],
        ]),
        reminder: { time: '08:00', text: 'Tomar medicamento', done: true },
        sensors: { temp: 15 },
      });
      c.scenery({ light: 'night', 'lamp-living': true, tv: true, dWindow: true, cold: 0.35 });
      c.place('rosa', 'sofa', 'sit');
      c.say('rosa', '📺');
    },
    steps: [
      {
        who: 'n',
        text: 'Noche de invierno. Rosa ve televisión en el living. En la mañana abrió la ventana del dormitorio para ventilar… y se le olvidó cerrarla.',
        sys: 'El sensor de temperatura del dormitorio le reporta cada cambio al hub.',
        run: async (c) => { await c.mark('house', '.win-dorm', 2600); },
      },
      {
        who: 'n',
        text: 'Afuera hace 4 °C y el dormitorio se enfría: 14 °C, 13 °C… Mientras no baje del umbral de 12 °C, cada lectura solo queda en el historial.',
        run: async (c) => {
          await c.temp(14);
          c.prop('cold', 0.55);
          await c.wait(1600);
          await c.clock('20:20');
          await c.temp(13);
          c.prop('cold', 0.7);
        },
      },
      {
        who: 'n',
        text: 'A las 20:40 el sensor marca 10 °C. Se cumple la regla «Temperatura baja» y el panel cambia a «Revisar».',
        run: async (c) => {
          await c.clock('20:40', '20 minutos después');
          c.prop('cold', 1);
          await c.temp(10);
          await c.focus('panel');
        },
      },
      {
        who: 'n',
        before: async (c) => { await c.untilDelivered(); },
        text: 'El aviso le llega a Ana en {latencia}. ¿Y Pedro? Él eligió recibir solo lo urgente: tiene desactivados los avisos de temperatura.',
        sys: 'Cada familiar decide qué avisos recibe. Las alertas de gas y CO llegan siempre a todos.',
        run: async (c) => {
          await c.focus('app');
          await c.tapApp('tab', 'familia');
          await c.mark('app', '.pref:has([data-pref="pedro:ambiente"])', 3000);
        },
      },
      {
        who: 'n',
        text: 'Así se ve en este momento el teléfono de Pedro: sin avisos. Nadie recibe más de lo que eligió.',
        run: async (c) => {
          await c.tapApp('viewer', 'pedro');
          await c.tapApp('tab', 'estado');
          await c.wait(2800);
          await c.tapApp('tab', 'familia');
          await c.tapApp('viewer', 'ana');
          await c.tapApp('tab', 'estado');
        },
      },
      {
        who: 'n',
        text: 'Ana llama a su mamá desde la app.',
        run: async (c) => {
          await c.tapApp('callhome');
          await c.wait(700);
          c.prop('tv', false);
          c.say('rosa', null);
          await c.walk('rosa', 'panel');
          await c.tapPanel('answer');
          c.say('rosa', '📞');
        },
      },
      { who: 'ana', text: 'Mamá, la app dice que tu pieza está a 10 grados. ¿Dejaste algo abierto?' },
      { who: 'rosa', text: '¡La ventana! La abrí en la mañana para ventilar. Ahora mismo la cierro y prendo la estufa.' },
      {
        who: 'ana',
        text: 'Ya, mamá. Abrígate bien y me cuentas.',
        after: async (c) => { await c.tapPanel('hang'); c.say('rosa', null); },
      },
      {
        who: 'n',
        text: 'Rosa cierra la ventana y enciende la estufa del dormitorio.',
        run: async (c) => {
          await c.walk('rosa', 'dWindowFront');
          c.prop('dWindow', false);
          c.prop('lamp-dorm', true);
          await c.wait(700);
          await c.walk('rosa', 'heaterFront');
          c.prop('heater', true);
          c.say('rosa', 'Así está mejor');
        },
      },
      {
        who: 'n',
        text: 'Media hora después, el dormitorio ya está a 17 °C. Ana marca el aviso como «Atendido».',
        run: async (c) => {
          c.say('rosa', null);
          await c.clock('21:15', '30 minutos después');
          c.prop('cold', 0);
          await c.temp(17);
          await c.tapApp('attend', null, () => c.state((s) => { s.sensors.temp = 17; }));
        },
      },
      {
        who: 'n',
        text: 'Rosa se acuesta en una pieza temperada. Reglas que la familia ajusta y avisos que cada uno elige: así se cuida sin invadir.',
        run: async (c) => {
          c.prop('lamp-living', false);
          await c.walk('rosa', 'bed', { pose: 'sleep' });
          c.say('rosa', 'Zzz…');
          c.prop('lamp-dorm', false);
        },
      },
    ],
    takeaways: [
      'Las reglas son configurables (umbral de 12 °C).',
      'Cada familiar elige sus avisos: a Pedro no lo interrumpió un aviso que no pidió.',
      'Las alertas críticas (gas y CO) llegan siempre a todos.',
    ],
  },

  // ───────────────────────────────────────────── 5
  {
    id: 'temporal',
    pkg: 'cuidado',
    title: 'Temporal y corte de luz',
    hora: '19:35',
    dur: '≈ 2 min 30 s',
    objetivo: 'Mostrar que el sistema sigue funcionando sin luz ni internet: el hub y el panel operan con batería y los avisos esperan en cola hasta que vuelve la conexión.',
    respalda: 'Láminas 4 y 5 · respaldo eléctrico · H2 disponibilidad ≥ 95 %',
    setup(c) {
      c.clock('19:35');
      c.reset('cuidado', {
        seed: at('19:35', [
          ['07:15', 'Se levantó: movimiento en el dormitorio', 'Dormitorio'],
          ['08:00', 'Rosa confirmó en el panel: tomar medicamento', 'Panel'],
          ['12:20', 'Movimiento en la cocina', 'Cocina'],
          ['17:40', 'Puerta principal abierta', 'Entrada'],
          ['17:41', 'Puerta principal cerrada', 'Entrada'],
          ['19:20', 'Movimiento en el living', 'Living'],
        ]),
        reminder: { time: '08:00', text: 'Tomar medicamento', done: true },
        sensors: { temp: 18 },
      });
      c.scenery({ light: 'night', 'lamp-living': true, tv: true, storm: true });
      c.place('rosa', 'sofa', 'sit');
    },
    steps: [
      {
        who: 'n',
        text: 'Noche de temporal en Concepción: viento norte y lluvia fuerte. Rosa está en el living.',
        run: async (c) => { c.say('rosa', 'Qué temporal 🌧️'); await c.wait(1500); },
      },
      {
        who: 'n',
        text: '19:45. Un relámpago, y se corta la luz… y con ella, internet. El hub y el panel tienen batería de respaldo: siguen funcionando.',
        sys: 'El panel muestra el corte. En la app, Ana ve que la casa quedó sin conexión.',
        run: async (c) => {
          c.say('rosa', null);
          await c.clock('19:45');
          c.prop('lightning', true);
          await c.wait(350);
          await c.outage();
          c.scenery({ power: false, tv: false });
          c.say('rosa', '¡Se cortó la luz!');
          await c.focus('panel');
        },
      },
      {
        who: 'n',
        text: 'Rosa va al dormitorio a buscar una linterna y una frazada. Los sensores siguen registrando todo en el hub, aunque no haya internet.',
        run: async (c) => {
          c.say('rosa', null);
          c.prop('flashlight', true);
          await c.walk('rosa', 'bedSide', { pose: 'sit' });
          c.say('rosa', '¿Dónde está la frazada?');
        },
      },
      {
        who: 'n',
        text: '19:52. Una ráfaga abre la puerta del patio. Rosa está en el dormitorio y no lo nota.',
        sys: 'El sensor de la puerta lo registra en el hub.',
        run: async (c) => {
          c.say('rosa', null);
          await c.clock('19:52');
          await c.patioDoor(true);
        },
      },
      {
        who: 'n',
        text: 'A las 20:03 la puerta lleva 11 minutos abierta y se cumple la regla «Puerta exterior abierta». Sin internet, el aviso queda en cola dentro del hub: no se pierde.',
        run: async (c) => {
          await c.clock('20:03:50', '11 minutos después');
          await c.doorLong(11);
          await c.focus('panel');
        },
      },
      {
        who: 'n',
        text: 'Segundos después vuelven la luz e internet. El hub envía de inmediato el aviso que tenía en cola.',
        run: async (c) => {
          await c.outage();
          c.scenery({ power: true, 'lamp-dorm': true });
          c.prop('flashlight', false);
          await c.untilDelivered();
          await c.focus('app');
        },
      },
      {
        who: 'n',
        text: 'Ana recibe el aviso: la puerta del patio lleva 11 minutos abierta. Llama a su mamá.',
        run: async (c) => {
          await c.tapApp('callhome');
          await c.wait(700);
          c.say('rosa', '¡El panel!');
          await c.wait(800);
          c.say('rosa', null);
          await c.walk('rosa', 'panel');
          await c.tapPanel('answer');
          c.say('rosa', '📞');
        },
      },
      { who: 'ana', text: 'Mamá, ¿estás bien? Me llegó un aviso de que la puerta del patio está abierta hace rato.' },
      { who: 'rosa', text: '¡Fue el viento! Se cortó la luz y estaba buscando la linterna. Voy a cerrarla altiro.' },
      {
        who: 'ana',
        text: 'Ciérrala con llave, mamá. Mañana temprano te llamo.',
        after: async (c) => { await c.tapPanel('hang'); c.say('rosa', null); },
      },
      {
        who: 'n',
        text: 'Rosa cierra la puerta del patio y toca «Estoy bien» en el panel. El aviso se cierra para toda la familia.',
        run: async (c) => {
          c.prop('lamp-dorm', false);
          await c.walk('rosa', 'patioDoorIn');
          await c.patioDoor(false);
          await c.walk('rosa', 'panel');
          await c.tapPanel('ok');
          c.say('rosa', 'Estoy bien 🙂');
        },
      },
      {
        who: 'n',
        text: 'Durante todo el corte, el panel siguió funcionando con batería. Esa disponibilidad es parte de la hipótesis H2 del piloto: meta ≥ 95 %.',
        sys: 'Si hubiera pasado algo grave durante el corte, el panel igual habría alertado a Rosa dentro de la casa.',
        run: async (c) => {
          c.say('rosa', null);
          await c.walk('rosa', 'sofa', { pose: 'sit' });
          c.prop('tv', true);
        },
      },
    ],
    takeaways: [
      'Sin luz ni internet, el hub y el panel siguen operando con batería.',
      'Los avisos no se pierden: esperan en cola y salen apenas vuelve la conexión.',
      'Disponibilidad del panel: indicador H2 del piloto (meta ≥ 95 %).',
    ],
  },

  // ───────────────────────────────────────────── 6
  {
    id: 'michi',
    pkg: 'tech',
    title: 'Michi en modo ausente',
    hora: '08:05',
    dur: '≈ 2 min 15 s',
    objetivo: 'Mostrar el segundo segmento (Atos Tech): modo ausente, enchufe controlado a distancia y cámara de zona común bajo demanda, con la falsa alarma medida como indicador H1.',
    respalda: 'Láminas 4, 7, 9 y 11 · Atos Tech · H1 falsas alarmas',
    setup(c) {
      c.clock('08:05');
      c.reset('tech', {
        seed: at('08:05', [
          ['06:55', 'Movimiento en el dormitorio', 'Dormitorio'],
          ['07:20', 'Movimiento en la cocina', 'Cocina'],
          ['07:52', 'Movimiento en el dormitorio', 'Dormitorio'],
        ]),
      });
      c.scenery({ light: 'day' });
      c.place('matias', 'ironFront', 'stand');
      c.place('michi', 'catSofa', 'sleep');
      c.say('michi', 'Zzz…');
    },
    steps: [
      {
        who: 'n',
        text: 'Ahora, el segundo segmento: Atos Tech. Matías tiene 29 años y vive solo en un departamento en San Pedro de la Paz… con su gato, Michi.',
        sys: 'Atos Tech suma modo ausente, enchufes inteligentes y cámaras solo en zonas comunes: la entrada y el living.',
        run: async (c) => { await c.tour(['cam-entry', 'cam-living', 'plug-dorm']); },
      },
      {
        who: 'n',
        text: '8:10. Antes de salir, Matías plancha una camisa. La plancha está conectada a un enchufe inteligente.',
        run: async (c) => {
          await c.clock('08:10');
          await c.plugOn();
          c.say('matias', '👔');
        },
      },
      {
        who: 'n',
        text: 'Va atrasado: toca «Salir de casa» en el panel y se va al trabajo. Se le olvidó desenchufar la plancha.',
        sys: 'Como en cualquier alarma, tiene unos segundos para salir. Desde ahí, cualquier movimiento o apertura de la puerta principal es una alerta.',
        run: async (c) => {
          c.say('matias', null);
          await c.clock('08:14');
          await c.walk('matias', 'panel');
          await c.tapPanel('away');
          await c.wait(1600);
          await c.walk('matias', 'frontDoorIn', { emit: false });
          c.prop('mainDoor', true);
          await c.walk('matias', 'street', { emit: false });
          c.prop('mainDoor', false);
          c.pose('matias', 'away');
        },
      },
      {
        who: 'n',
        text: 'Dos horas y media después, se cumple la regla «Enchufe encendido». El aviso le llega a Matías en la oficina.',
        run: async (c) => {
          await c.clock('10:40', '2 horas y media después');
          await c.plug(2.5);
          await c.focus('panel');
        },
      },
      {
        who: 'n',
        before: async (c) => { await c.untilDelivered(); },
        text: 'Le llega en {latencia}. Camila, su hermana, no lo recibe: ella solo quiere las alertas de seguridad.',
        run: async (c) => { await c.focus('app'); },
      },
      {
        who: 'n',
        text: 'Matías apaga la plancha a distancia desde la app. El aviso queda resuelto.',
        run: async (c) => { await c.tapApp('plugoff'); },
      },
      {
        who: 'n',
        text: '11:20. Michi despierta y se pasea por el living. El sensor detecta movimiento con la casa vacía: alerta inmediata para Matías y Camila.',
        run: async (c) => {
          await c.clock('11:20', '40 minutos después');
          c.say('michi', null);
          c.pose('michi', 'stand');
          await c.walk('michi', 'livingTop', { emit: false });
          await c.motionIn('Living');
          await c.walk('michi', 'catWindow', { emit: false });
          c.say('michi', '😺');
        },
      },
      {
        who: 'n',
        before: async (c) => { await c.untilDelivered(); },
        text: 'Matías abre la cámara del living desde la alerta: es Michi.',
        sys: 'Imagen en vivo y bajo demanda de una zona común. No se graba ni se guarda en la nube; el dormitorio y el baño no tienen cámara.',
        run: async (c) => {
          await c.tapApp('cam');
          c.prop('camLive', true);
          await c.wait(3600);
          await c.tapApp('camclose');
          c.prop('camLive', false);
        },
      },
      {
        who: 'n',
        text: 'La marca como «Falsa alarma». Ese toque alimenta el indicador H1 del piloto: máximo una falsa alarma por semana por hogar. Si se repite, se cambia el sensor o su ubicación.',
        run: async (c) => {
          await c.tapApp('false');
          await c.mark('narr', '.kpis-strip', 3000);
        },
      },
      {
        who: 'n',
        text: 'Un mismo hub y una misma app para dos segmentos: familias que cuidan a un adulto mayor y jóvenes que viven solos.',
        run: async (c) => {
          c.say('michi', null);
          await c.walk('michi', 'catSofa', { emit: false, pose: 'sleep' });
          c.say('michi', 'Zzz…');
        },
      },
    ],
    takeaways: [
      'Modo ausente: alerta inmediata ante movimiento con la casa vacía.',
      'Control a distancia: la plancha se apagó desde la oficina.',
      'Cámaras solo en zonas comunes, en vivo y bajo demanda.',
      'Cada falsa alarma se mide (H1: ≤ 1 por semana por hogar).',
    ],
  },
];

// Textos de ejemplo para el guion impreso (cuando aún no hay datos de la sesión).
// Para quién es cada paquete (igual que en el deck: lámina del modelo de negocio).
export const SEGMENTOS = {
  cuidado: {
    cliente: 'Familias de un adulto mayor que vive solo',
    corto: 'Para familias de un adulto mayor',
    casa: 'Casa de Rosa · Rosa, 78 años',
  },
  tech: {
    cliente: 'Jóvenes de 25–40 años que viven solos',
    corto: 'Para jóvenes de 25–40 que viven solos',
    casa: 'Depto de Matías · Matías, 29 años',
  },
};

export const SAMPLE = { latencia: 'unos segundos', eventos: 'varios', avisos: 'cero' };

export const SPEAKERS = {
  n: { name: 'Narrador', short: '' },
  rosa: { name: 'Rosa', short: 'R' },
  ana: { name: 'Ana', short: 'A' },
  matias: { name: 'Matías', short: 'M' },
};
