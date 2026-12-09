// Escenas guiadas · preparación (script clásico: se carga ANTES que los módulos).
//
// 1) Estado propio: las escenas usan el mismo motor de la demo (state.js, hub.js, panel.js,
//    familyApp.js), pero guardan su estado en otra clave del navegador. Así, reproducir una
//    escena nunca borra ni cambia la sesión de la demo libre (index.html), y viceversa.
// 2) Reloj de escena: cada escena ocurre a una hora del día (7:10, 12:35, 20:10…). Se desplaza
//    la hora que ve la página para que el panel, la app y el historial muestren esa hora.
//    Solo afecta a esta pestaña; el reloj del computador no cambia.
(function () {
  'use strict';

  // ---------- 1) Estado propio ----------
  var DEMO_KEY = 'atos-home-demo-v1';
  var SCENE_KEY = 'atos-home-escenas-v1';
  var proto = Storage.prototype;
  var getItem = proto.getItem;
  var setItem = proto.setItem;
  var removeItem = proto.removeItem;
  var remap = function (k) { return String(k) === DEMO_KEY ? SCENE_KEY : k; };
  proto.getItem = function (k) { return getItem.call(this, remap(k)); };
  proto.setItem = function (k, v) { return setItem.call(this, remap(k), v); };
  proto.removeItem = function (k) { return removeItem.call(this, remap(k)); };

  // Si la demo libre está abierta en otra pestaña, sus cambios no deben llegar a las escenas.
  window.addEventListener('storage', function (e) {
    if (e.key === DEMO_KEY) e.stopImmediatePropagation();
  });

  // ---------- 2) Reloj de escena ----------
  var RealDate = Date;
  var offset = 0;

  class SceneDate extends RealDate {
    constructor() {
      if (arguments.length) super(...arguments);
      else super(RealDate.now() + offset);
    }
    static now() { return RealDate.now() + offset; }
  }
  window.Date = SceneDate;

  window.atosReloj = {
    /** Fija la hora de la escena (hoy a las hh:mm:ss). */
    set: function (h, m, s) {
      var t = new RealDate();
      t.setHours(h, m || 0, s || 0, 0);
      offset = t.getTime() - RealDate.now();
    },
    /** Adelanta el reloj de la escena (en minutos). */
    advance: function (min) { offset += min * 60000; },
    now: function () { return RealDate.now() + offset; },
  };
})();
