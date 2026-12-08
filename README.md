# Atos Home · Demo del prototipo β (PWA)

Demo interactiva para la presentación final (grupo 6, Taller de Emprendimiento). Muestra en vivo lo que en el deck aparece como render: **un sensor detecta algo en la casa → el hub local aplica una regla → la familia recibe el aviso en ≤ 60 s**, sin que los datos salgan del hogar.

Todo es simulado en el navegador: no hay sensores reales, nube ni cuentas. No necesita internet ni instalar nada fuera de Python.

## Cómo abrirla

1. Doble clic en **`iniciar-demo.bat`**. Se abre `http://localhost:8080` en el navegador.
2. Para cerrarla, cierra la ventana negra del servidor.

Alternativa desde una terminal en esta carpeta:

```powershell
python -m http.server 8080 --bind 127.0.0.1
```

### Instalarla como app

En Chrome o Edge aparece el botón **Instalar app** en la barra superior (o el ícono de instalar en la barra de direcciones). Queda como una aplicación de escritorio con su propio ícono y funciona aunque se apague el servidor, porque el service worker guarda una copia.

> En un celular por Wi-Fi (`http://IP-del-PC:8080`) la app se ve, pero el navegador no permite instalarla ni usar el modo sin conexión porque esa dirección no es `localhost` ni HTTPS. Para presentar, basta con el computador.

## Qué trae

| Vista | Para qué sirve |
|---|---|
| **Demo** | Panel de la casa + teléfono de la familia lado a lado, con el simulador y los indicadores. Ideal para proyectar. |
| **Panel del hogar** | El panel táctil a pantalla completa (Inicio, Hogar por habitación, Llamar, Ajustes con «Texto grande»). |
| **App familia** | La app del familiar: Estado (semáforo), Historial, Reglas configurables y Familia (qué avisos recibe cada uno). |

- **Paquetes**: Atos Cuidado (Rosa, 78 años; gas/CO, recordatorio de medicamento, botón para llamar) y Atos Tech (Matías, 29 años; modo ausente, cámara solo en zonas comunes, enchufe inteligente). Cambiar de paquete reinicia la demo.
- **Simulador de eventos**: movimiento, puertas, temperatura, inactividad, gas/CO, llamada desde el panel, corte de luz e internet; en Tech, salir de casa y plancha encendida. Los eventos con «valor» se pueden ajustar para mostrar los umbrales.
- **Recorrido del evento**: Sensor → Hub local → Servicio de avisos → App, con el tiempo medido contra la meta de 60 s (H2).
- **Piloto β · indicadores**: detección y falsas alarmas (H1), tiempo de aviso y avisos a tiempo (H2), con las metas del experimento.
- **Lo que sale del hogar**: el mensaje mínimo que envía el hub. Si un evento no cumple ninguna regla, no sale nada de la casa.
- **Notificaciones** (🔔) del sistema y **sonido** (🔊) cuando llega un aviso al teléfono que se está mostrando.
- **Sincronización entre ventanas**: si abres `#panel` en una ventana y `#familia` en otra del mismo navegador, se actualizan juntas.

Fuera del alcance, igual que en el β: IA de rutinas, voz, cerradura y operadores 24/7.

## Guion sugerido (≈ 3 minutos, rol B · producto y tecnología)

Antes de empezar: **↺ Reiniciar**, paquete **Atos Cuidado**, vista **Demo**, sonido activado.

1. **Contexto (20 s).** «Esta es la casa de Rosa, 78 años, que vive sola. A la izquierda el panel que tiene en su casa; a la derecha el teléfono de su hija Ana.»
2. **Evento normal (20 s).** *Movimiento en la cocina.* «El sensor detecta movimiento, el hub lo guarda en la casa y no sale nada: miren "Lo que sale del hogar".»
3. **Regla que se cumple (40 s).** *Puerta del patio abierta 12 min.* «La regla de puerta abierta más de 10 minutos se cumple. El panel cambia al instante y a Ana le llega el aviso en unos segundos; nuestra meta en el piloto es ≤ 60 s.» Mostrar que **Pedro** no lo recibe: pestaña Familia → «Este teléfono es de Pedro». Volver a Ana.
4. **Regla configurable (30 s).** Pestaña **Reglas** → bajar la temperatura a 8 °C → *Temperatura 10 °C*. «Ahora no avisa: cada aviso se explica por una regla que la familia puede ajustar. La IA de rutinas viene después del piloto, con datos reales.»
5. **Alerta crítica (30 s).** *Gas o CO.* «Alerta roja en el panel para Rosa y aviso inmediato a toda la familia, aunque alguien haya desactivado otros avisos.» Tocar **Estoy bien** en el panel.
6. **Sin internet (30 s).** *Corte de luz e internet* → *Sin movimiento 3 h 30 min*. «El hub sigue con batería, el panel funciona y el aviso queda en cola.» *Restablecer* → el aviso llega.
7. **Cierre (10 s).** Indicadores del piloto: «Son exactamente los indicadores que mediremos con 240 eventos en 12 hogares.»

Opcional: *Rosa pide ayuda* (llamada desde el panel; Ana acepta o rechaza) o el paquete **Atos Tech** (salir de casa → movimiento → «Ver cámara del living» → era el gato → «Falsa alarma», que suma al indicador H1).

## Archivos

```
index.html            estructura de las vistas
css/styles.css        estilos (paleta del deck)
js/state.js           estado de la casa y paquetes (se guarda en el navegador)
js/rules.js           motor de reglas configurables
js/hub.js             hub simulado: avisos, latencia, cola sin internet, llamadas
js/panel.js           panel táctil del hogar
js/familyApp.js       app de la familia
js/simulator.js       simulador, recorrido, indicadores y mensaje que sale del hogar
js/app.js             arranque, vistas, notificaciones, instalación
sw.js                 service worker (funciona sin conexión)
manifest.webmanifest  datos para instalarla como app
```

Los nombres (Rosa, Ana, Pedro, Matías, Camila) y datos de la casa son ficticios.
