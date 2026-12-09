// Plano animado de la casa (vista desde arriba) para las escenas guiadas.
// Dibuja las habitaciones del paquete (las mismas de state.js), los sensores, el hub y el panel,
// y mueve a las personas por la casa. No toma decisiones: solo muestra lo que el guion le pide
// y refleja el estado del motor (avisos, conexión, alertas).

import { isOpen, topLevel } from './state.js';

const W = 640;
const H = 420;

// ---------- Geometría (igual para los dos paquetes) ----------
const ROOMS = [
  { id: 'Dormitorio', x: 20, y: 20, w: 190, h: 230 },
  { id: 'Baño', x: 210, y: 20, w: 110, h: 130 },
  { id: 'Pasillo', x: 210, y: 150, w: 110, h: 50 },
  { id: 'Cocina', x: 320, y: 20, w: 180, h: 180 },
  { id: 'Living', x: 210, y: 200, w: 290, h: 180 },
  { id: 'Entrada', x: 20, y: 250, w: 190, h: 130 },
];

const NODES = {
  bed: [104, 120], bedSide: [178, 132], dWinR: [180, 50], dWindowFront: [116, 47],
  dorm: [172, 200], heaterFront: [126, 210], ironFront: [124, 208], dormDoor: [204, 178],
  hall: [262, 176], bathDoor: [260, 152], bath: [262, 104],
  livingN: [262, 222], panel: [240, 226], livingW: [252, 312], livingSW: [262, 360],
  livingTop: [378, 226], livingE: [455, 232], sofaFront: [358, 302], sofa: [329, 302],
  livingSC: [360, 360], livingS: [418, 362], armchairFront: [432, 356], armchair: [466, 356],
  catSofa: [329, 300], catMid: [440, 318], catWindow: [410, 362],
  kitchenDoor: [380, 202], kitchen: [400, 118], stove: [375, 76], kWindow: [452, 74],
  kitchenChair: [416, 160], patioDoorIn: [482, 120], patioDoorOut: [526, 120], patio: [566, 178],
  entryOpening: [212, 315], entry: [140, 315], frontDoorIn: [110, 352], street: [110, 404],
};

const EDGES = `bed-bedSide bedSide-dWinR dWinR-dWindowFront bedSide-dorm dorm-heaterFront dorm-ironFront
  dorm-dormDoor dormDoor-hall hall-bathDoor bathDoor-bath hall-livingN livingN-panel livingN-livingTop
  livingN-livingW panel-livingW livingW-entryOpening entryOpening-entry entry-frontDoorIn frontDoorIn-street
  livingW-livingSW livingSW-livingSC livingSC-livingS livingS-armchairFront armchairFront-armchair
  livingTop-sofaFront sofaFront-sofa sofaFront-livingSC sofaFront-catSofa livingTop-kitchenDoor
  kitchenDoor-kitchen kitchen-stove kitchen-kWindow kitchen-kitchenChair kitchen-patioDoorIn stove-kWindow
  patioDoorIn-patioDoorOut patioDoorOut-patio livingTop-livingE livingE-catMid catMid-catWindow catWindow-livingS`
  .trim().split(/\s+/).map((e) => e.split('-'));

const GRAPH = {};
EDGES.forEach(([a, b]) => {
  (GRAPH[a] ||= []).push(b);
  (GRAPH[b] ||= []).push(a);
});

const HUB = [222, 260];
const CLOUD = [604, 30];

// Sensores por paquete (coinciden con las habitaciones y sensores de state.js).
const SENSORS = {
  cuidado: [
    { id: 'mov-dorm', kind: 'motion', room: 'Dormitorio', x: 198, y: 30, tagAlign: 'al' },
    { id: 'temp-dorm', kind: 'temp', room: 'Dormitorio', x: 30, y: 160, tagBelow: true },
    { id: 'mov-bath', kind: 'motion', room: 'Baño', x: 313, y: 90 },
    { id: 'gas', kind: 'gas', room: 'Cocina', x: 412, y: 64 },
    { id: 'mov-kitchen', kind: 'motion', room: 'Cocina', x: 492, y: 190 },
    { id: 'mov-living', kind: 'motion', room: 'Living', x: 492, y: 210, tagBelow: true },
    { id: 'temp-living', kind: 'temp', room: 'Living', x: 290, y: 371, label: 'Temperatura y humedad' },
    { id: 'mov-entry', kind: 'motion', room: 'Entrada', x: 32, y: 364 },
    { id: 'door-main', kind: 'door', room: 'Entrada', x: 148, y: 373, label: 'Puerta principal' },
    { id: 'door-patio', kind: 'door', room: 'Patio', x: 492, y: 90, label: 'Puerta del patio' },
  ],
  tech: [
    { id: 'mov-dorm', kind: 'motion', room: 'Dormitorio', x: 198, y: 30, tagAlign: 'al' },
    { id: 'temp-dorm', kind: 'temp', room: 'Dormitorio', x: 30, y: 160, tagBelow: true },
    { id: 'plug-dorm', kind: 'plug', room: 'Dormitorio', x: 176, y: 236, label: 'Enchufe inteligente' },
    { id: 'mov-kitchen', kind: 'motion', room: 'Cocina', x: 492, y: 190 },
    { id: 'mov-living', kind: 'motion', room: 'Living', x: 492, y: 210, tagBelow: true },
    { id: 'temp-living', kind: 'temp', room: 'Living', x: 290, y: 371, label: 'Temperatura y humedad' },
    { id: 'cam-living', kind: 'cam', room: 'Living', x: 490, y: 370, label: 'Cámara · zona común', tagAlign: 'ar' },
    { id: 'mov-entry', kind: 'motion', room: 'Entrada', x: 32, y: 364 },
    { id: 'cam-entry', kind: 'cam', room: 'Entrada', x: 32, y: 262, label: 'Cámara · zona común', tagBelow: true },
    { id: 'door-main', kind: 'door', room: 'Entrada', x: 148, y: 373, label: 'Puerta principal' },
    { id: 'door-patio', kind: 'door', room: 'Terraza', x: 492, y: 90, label: 'Puerta de la terraza' },
  ],
};
const KIND_LABEL = { motion: 'Movimiento', temp: 'Temperatura', gas: 'Gas y CO', door: 'Puerta', cam: 'Cámara', plug: 'Enchufe' };

// ---------- Personas (retratos simples, nombres ficticios) ----------
const PORTRAIT = {
  rosa: `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="#EDE7F7"/>
    <path d="M5 40c1-9 7-13 15-13s14 4 15 13z" fill="#8E7CC3"/><path d="M16 27l4 5 4-5" fill="#F4EEF9"/>
    <rect x="17" y="22" width="6" height="6" rx="2" fill="#E9BC98"/>
    <circle cx="20" cy="17" r="8.2" fill="#F2CBA8"/>
    <path d="M11.6 17c-.6-6 3.4-9.6 8.4-9.6s9 3.6 8.4 9.6c-1.2-3.4-3-5-4.6-5.6-2.6 1.6-6.8 2.2-10 1.4-.9 1-1.6 2.4-2.2 4.2z" fill="#C9CDD4"/>
    <circle cx="20" cy="6.6" r="3.6" fill="#C9CDD4"/>
    <g fill="none" stroke="#4B4B55" stroke-width="1"><circle cx="16.8" cy="17.6" r="2.5"/><circle cx="23.2" cy="17.6" r="2.5"/><path d="M19.3 17.4h1.4"/></g>
    <path d="M17.6 21.6c1.4 1 3.4 1 4.8 0" fill="none" stroke="#B5745A" stroke-width="1" stroke-linecap="round"/></svg>`,
  matias: `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="#DDEDE4"/>
    <path d="M5 40c1-9 7-13 15-13s14 4 15 13z" fill="#3F8F6B"/><path d="M14 28c2 3 10 3 12 0" fill="none" stroke="#2F6F52" stroke-width="1.4"/>
    <rect x="17" y="22" width="6" height="6" rx="2" fill="#D9A47E"/>
    <circle cx="20" cy="17" r="8.2" fill="#E6B48D"/>
    <path d="M11.8 15.6c-.2-5.2 3.4-8.4 8.2-8.4 4.6 0 8.4 2.8 8.2 8-1.6-2.4-4.2-3.6-7.4-3.6-3.6 0-6.6 1.4-9 4z" fill="#3B2A20"/>
    <circle cx="17" cy="17.8" r="1" fill="#2B2B2B"/><circle cx="23" cy="17.8" r="1" fill="#2B2B2B"/>
    <path d="M17.6 21.6c1.4 1 3.4 1 4.8 0" fill="none" stroke="#9A5E40" stroke-width="1" stroke-linecap="round"/></svg>`,
  michi: `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="#F1F1EE"/>
    <path d="M10 14l2-9 7 6zM30 14l-2-9-7 6z" fill="#7E848E"/><path d="M12 13l1.4-5 4 3.6zM28 13l-1.4-5-4 3.6z" fill="#E6B7B7"/>
    <ellipse cx="20" cy="21" rx="11" ry="10" fill="#8A9099"/>
    <ellipse cx="16" cy="19.5" rx="1.9" ry="2.4" fill="#C9E27A"/><ellipse cx="24" cy="19.5" rx="1.9" ry="2.4" fill="#C9E27A"/>
    <ellipse cx="16" cy="19.7" rx=".7" ry="1.8" fill="#222"/><ellipse cx="24" cy="19.7" rx=".7" ry="1.8" fill="#222"/>
    <path d="M18.6 24h2.8l-1.4 1.6z" fill="#E59A9A"/>
    <path d="M9 23.5h6M9 26l6-1M31 23.5h-6M31 26l-6-1" stroke="#D7DADF" stroke-width=".8"/></svg>`,
};
const ACTORS = {
  rosa: { name: 'Rosa', person: true, scale: 1 },
  matias: { name: 'Matías', person: true, scale: 1 },
  michi: { name: 'Michi', person: false, scale: 0.7 },
};

// ---------- Íconos de sensores ----------
const DEFS = `
  <symbol id="i-motion" viewBox="0 0 20 20"><circle cx="7" cy="10" r="2.2"/><path d="M10.5 6.2a5 5 0 0 1 0 7.6M13 3.8a8.4 8.4 0 0 1 0 12.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></symbol>
  <symbol id="i-door" viewBox="0 0 20 20"><path d="M5 2.6h10v14.8H5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="10.4" r="1.5"/></symbol>
  <symbol id="i-temp" viewBox="0 0 20 20"><rect x="7.6" y="2" width="4.8" height="11" rx="2.4" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="10" cy="14.6" r="3.6"/><path d="M10 7v7" stroke="currentColor" stroke-width="1.8"/></symbol>
  <symbol id="i-gas" viewBox="0 0 20 20"><path d="M10 2c2.2 3.2 5.4 5.4 5.4 9.6A5.4 5.4 0 0 1 4.6 11.6c0-2.2 1-3.6 2.2-4.6 0 2 1 3.2 2.2 3.4 0-3.2-1-5.4 1-8.4z"/></symbol>
  <symbol id="i-cam" viewBox="0 0 20 20"><rect x="2.5" y="6" width="10.5" height="8.5" rx="2"/><path d="M13 9.2l4.5-2.4v6.8L13 11.2z"/></symbol>
  <symbol id="i-plug" viewBox="0 0 20 20"><path d="M7 2.5v4M13 2.5v4M5 6.5h10v3.4a5 5 0 0 1-10 0zM10 15v3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></symbol>
  <symbol id="i-nocam" viewBox="0 0 20 20"><rect x="2.5" y="6" width="10.5" height="8.5" rx="2"/><path d="M13 9.2l4.5-2.4v6.8L13 11.2z"/><path d="M3 3l14 14" stroke="#fff" stroke-width="3.2"/><path d="M3 3l14 14" stroke="currentColor" stroke-width="1.6"/></symbol>
  <pattern id="tile" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#EEF2F6"/><path d="M10 0H0V10" fill="none" stroke="#DCE3EB" stroke-width=".8"/></pattern>
  <pattern id="deck" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="#E9E3D8"/><path d="M0 7h14M7 0v7M0 14h14" stroke="#DDD5C6" stroke-width=".8"/></pattern>
  <pattern id="rainPat" width="22" height="44" patternUnits="userSpaceOnUse"><path d="M16 2l-4 12M6 24l-4 12" stroke="#7FA6CF" stroke-width="1.3" stroke-linecap="round" opacity=".75"/></pattern>
  <radialGradient id="gasGrad"><stop offset="0" stop-color="#C9B24A" stop-opacity=".55"/><stop offset=".6" stop-color="#CDBA62" stop-opacity=".28"/><stop offset="1" stop-color="#D4C27A" stop-opacity="0"/></radialGradient>
  <radialGradient id="lampGrad"><stop offset="0" stop-color="#FFE3A3" stop-opacity=".75"/><stop offset=".5" stop-color="#FFD98A" stop-opacity=".28"/><stop offset="1" stop-color="#FFD98A" stop-opacity="0"/></radialGradient>
  <radialGradient id="heatGrad"><stop offset="0" stop-color="#FF8A3D" stop-opacity=".45"/><stop offset="1" stop-color="#FF8A3D" stop-opacity="0"/></radialGradient>
  <linearGradient id="tvGrad" x1="1" x2="0"><stop offset="0" stop-color="#9CC6FF" stop-opacity=".55"/><stop offset="1" stop-color="#9CC6FF" stop-opacity="0"/></linearGradient>
  <clipPath id="clipKitchen"><rect x="323" y="23" width="174" height="174"/></clipPath>
  <clipPath id="clipOutside"><path d="M0 0H640V420H0z M20 20V380H500V20z" clip-rule="evenodd"/></clipPath>`;

const rect = (x, y, w, h, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;

function groundSVG(pkg) {
  const tech = pkg === 'tech';
  return `<g class="ground">
    ${rect(0, 0, W, H, tech ? '#E4E8EE' : '#DCEACF')}
    ${tech
      ? `${rect(500, 40, 96, 330, 'url(#deck)')}<path d="M598 64V370" stroke="#8D99A8" stroke-width="3"/>
         <circle cx="580" cy="66" r="11" fill="#9CC79A" stroke="#76A975"/><circle cx="580" cy="340" r="11" fill="#9CC79A" stroke="#76A975"/>
         <rect x="540" y="230" width="34" height="34" rx="6" fill="#D2D8E0"/><circle cx="557" cy="247" r="9" fill="#C3CBD5"/>
         <text class="rlabel" x="548" y="362" text-anchor="middle">TERRAZA</text>`
      : `<g fill="#D7D0C2">${[[512, 122], [527, 131], [541, 143], [552, 156], [561, 169]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="6" ry="4.5"/>`).join('')}</g>
         <path d="M532 226V250M622 226V250M532 230H622" stroke="#9AA3AE" stroke-width="1.6"/>
         <g fill="#7FB3E0" opacity=".8"><rect x="548" y="230" width="9" height="12" rx="1"/><rect x="566" y="230" width="12" height="9" rx="1" fill="#E7A9A9"/><rect x="586" y="230" width="9" height="13" rx="1" fill="#F3D37A"/></g>
         <circle cx="598" cy="310" r="25" fill="#8FC18F" stroke="#6EA46F" stroke-width="1.5"/>
         <g fill="#F2CF4A"><circle cx="590" cy="300" r="2.6"/><circle cx="606" cy="316" r="2.6"/><circle cx="597" cy="324" r="2.6"/></g>
         <text class="rlabel" x="590" y="374" text-anchor="middle">PATIO</text>`}
    ${rect(0, 386, W, 34, tech ? '#D5DAE1' : '#D9DEE4')}<path d="M0 388.5H640" stroke="#C4CBD4" stroke-width="1.5"/>
    <text class="rlabel" x="30" y="408">${tech ? 'PASILLO DEL EDIFICIO' : 'CALLE'}</text>
  </g>`;
}

function floorsSVG() {
  const wood = '#F2E9DC';
  return `<g class="floors">
    ${rect(20, 20, 190, 230, wood)}${rect(210, 20, 110, 130, 'url(#tile)')}${rect(210, 150, 110, 50, wood)}
    ${rect(320, 20, 180, 180, 'url(#tile)')}${rect(210, 200, 290, 180, wood)}${rect(20, 250, 190, 130, '#EEE6DA')}
    <rect class="cold" x="20" y="20" width="190" height="230" fill="#8EC5F5" opacity="0"/>
  </g>`;
}

function furnitureSVG(pkg) {
  const tech = pkg === 'tech';
  const wood = 'fill="#DCC6A6" stroke="#C2AA88"';
  return `<g class="furniture" stroke-width="1">
    <!-- Dormitorio -->
    <rect x="26" y="206" width="80" height="38" rx="3" fill="#DDCDB6" stroke="#BFAE94"/><path d="M66 206v38" stroke="#BFAE94"/>
    <rect x="28" y="76" width="26" height="24" rx="3" fill="#D3BEA2" stroke="#BCA584"/>
    <rect x="60" y="72" width="92" height="124" rx="6" fill="#E6DCCD" stroke="#C6B7A0"/>
    <rect x="68" y="78" width="76" height="22" rx="8" fill="#FFFFFF" stroke="#DADADA"/>
    <rect x="60" y="104" width="92" height="92" rx="6" fill="#CBC5EA"/><rect x="60" y="104" width="92" height="10" rx="4" fill="#B9B2E0"/>
    ${tech
      ? `<rect x="104" y="227" width="62" height="13" rx="6.5" fill="#D9E0E8" stroke="#AEB9C6"/>
         <path class="iron" d="M153 229.5h8c2 0 3.4 1.6 3.4 3.6s-1.4 3.6-3.4 3.6h-10z" fill="#7B8794"/>
         <circle class="iron-glow" cx="158" cy="233" r="14" fill="url(#heatGrad)" opacity="0"/>`
      : `<g class="heater"><circle class="heat-glow" cx="126" cy="236" r="34" fill="url(#heatGrad)" opacity="0"/>
         <rect x="112" y="228" width="28" height="15" rx="3" fill="#A8B3C2" stroke="#8D99A8"/>
         <path d="M117 231v9M122 231v9M127 231v9M132 231v9" stroke="#8D99A8"/>
         <rect class="heat-bar" x="114" y="230" width="24" height="11" rx="2" fill="#FF8A3D" opacity="0"/></g>`}
    <!-- Baño -->
    <rect x="272" y="26" width="42" height="48" rx="2" fill="#D9E8F4" stroke="#A9C3DB"/><circle cx="293" cy="50" r="2.6" fill="#A9C3DB"/>
    <rect x="223" y="24" width="22" height="7" rx="2" fill="#fff" stroke="#B8C4D0"/><ellipse cx="234" cy="42" rx="9" ry="11.5" fill="#fff" stroke="#B8C4D0"/>
    <rect x="214" y="94" width="22" height="34" rx="3" fill="#fff" stroke="#B8C4D0"/><ellipse cx="225" cy="111" rx="6.5" ry="10" fill="#E3EEF7"/>
    <!-- Cocina -->
    <rect x="324" y="24" width="172" height="30" fill="#DCE2E9" stroke="#B9C2CD"/>
    <rect x="352" y="25" width="46" height="28" rx="3" fill="#4A515B"/>
    <g fill="none" stroke="#8C96A3" stroke-width="1.4"><circle cx="364" cy="33" r="5"/><circle cx="364" cy="45" r="5"/><circle cx="386" cy="33" r="5"/></g>
    <rect x="430" y="27" width="40" height="24" rx="3" fill="#C9D5E1" stroke="#AFC0D2"/><rect x="434" y="30" width="32" height="17" rx="3" fill="#AFC2D6"/>
    <rect x="324" y="62" width="32" height="46" rx="3" fill="#F2F5F8" stroke="#B9C2CD"/><path d="M350 72v12" stroke="#9AA6B4" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="440" cy="160" r="15" ${wood}/>
    <rect x="410" y="154" width="11" height="12" rx="2" fill="#CDB491"/><rect x="459" y="154" width="11" height="12" rx="2" fill="#CDB491"/>
    <!-- Living -->
    <rect x="298" y="246" width="172" height="118" rx="8" fill="#E5DEF1" opacity=".65"/>
    <rect x="304" y="256" width="40" height="92" rx="7" fill="#5E7DB3"/><rect x="314" y="263" width="30" height="78" rx="5" fill="#88A4D2"/>
    <path d="M314 289h30M314 315h30" stroke="#7493C6"/>
    <rect x="374" y="284" width="28" height="38" rx="4" ${wood}/>
    <rect x="480" y="270" width="14" height="64" rx="2" fill="#D2C1A8"/><rect class="tv" x="489" y="276" width="4.5" height="52" fill="#2B313B"/>
    <rect x="448" y="340" width="36" height="32" rx="8" fill="#9EB5DB"/><rect x="478" y="342" width="7" height="28" rx="3" fill="#7F9CCB"/>
    <circle cx="230" cy="368" r="9" fill="#8CC08F" stroke="#6BA36F"/>
    ${tech ? '<ellipse cx="470" cy="215" rx="12" ry="8" fill="#C9C1B4" stroke="#AFA594"/>' : ''}
    <!-- Entrada -->
    <circle cx="38" cy="268" r="8" fill="#D3BEA2" stroke="#BCA584"/>
    <rect x="128" y="254" width="64" height="12" rx="2" fill="#DDCDB6" stroke="#BFAE94"/>
    <rect x="84" y="356" width="52" height="16" rx="2" fill="#D2C4B2"/>
    <circle cx="192" cy="362" r="9" fill="#8CC08F" stroke="#6BA36F"/>
  </g>`;
}

function propsSVG(pkg) {
  return `<g class="props">
    <rect class="tv-glow" x="380" y="262" width="108" height="80" fill="url(#tvGrad)" opacity="0"/>
    <g class="pot"><g class="spill" opacity="0" fill="#A9CFF0"><ellipse cx="386" cy="44" rx="17" ry="12"/><ellipse cx="374" cy="50" rx="7" ry="5"/></g>
      <circle class="flame" cx="386" cy="40" r="12" fill="none" stroke="#FF8A3D" stroke-width="2.6" stroke-dasharray="3 2.2" opacity="0"/>
      <circle cx="386" cy="40" r="9.5" fill="#B9C5D2" stroke="#8E9BAA"/><circle cx="386" cy="40" r="6.5" fill="#A6CBEA"/>
      <path d="M396 40h7" stroke="#8E9BAA" stroke-width="2.4" stroke-linecap="round"/></g>
    <g class="gas-cloud" clip-path="url(#clipKitchen)" opacity="0">
      <circle cx="384" cy="56" r="46" fill="url(#gasGrad)"/><circle cx="420" cy="104" r="60" fill="url(#gasGrad)"/>
      <circle cx="356" cy="140" r="54" fill="url(#gasGrad)"/><circle cx="460" cy="150" r="52" fill="url(#gasGrad)"/>
    </g>
    ${pkg === 'tech' ? '<path class="cam-cone" d="M490 370L330 250L410 230z" fill="#E8A825" opacity="0"/>' : ''}
  </g>`;
}

function wallsSVG() {
  const segs = [
    [20, 20, 500, 20], [20, 20, 20, 380], [20, 380, 80, 380], [140, 380, 500, 380], [500, 20, 500, 95], [500, 145, 500, 380],
    [210, 20, 210, 160], [210, 195, 210, 285], [210, 345, 210, 380], [320, 20, 320, 200],
    [210, 150, 240, 150], [280, 150, 320, 150], [320, 200, 350, 200], [410, 200, 500, 200], [20, 250, 210, 250],
  ];
  const win = (cls, x1, y1, x2, y2) => `<g class="win ${cls}"><path d="M${x1} ${y1}L${x2} ${y2}" stroke="#FFFFFF" stroke-width="6"/>
    <path d="M${x1} ${y1}L${x2} ${y2}" stroke="#9CC4E6" stroke-width="2"/></g>`;
  return `<g class="walls">
    ${segs.map(([a, b, c, d]) => `<path d="M${a} ${b}L${c} ${d}"/>`).join('')}
  </g>
  <g class="openings">
    ${win('win-dorm', 70, 20, 160, 20)}${win('win-bath', 245, 20, 268, 20)}${win('win-kitchen', 420, 20, 480, 20)}
    ${win('win-living', 300, 380, 440, 380)}${win('win-entry', 20, 290, 20, 340)}
    <g class="sash sash-dorm" opacity="0"><path d="M70 20L60 2M160 20L170 2" stroke="#7FA6CF" stroke-width="2.2" stroke-linecap="round"/>
      <g class="air"><path d="M95 10v24M115 6v30M135 10v24" stroke="#7FB2E6" stroke-width="1.4" stroke-dasharray="4 4" stroke-linecap="round"/></g></g>
    <g class="sash sash-kitchen" opacity="0"><path d="M420 20L410 2M480 20L490 2" stroke="#7FA6CF" stroke-width="2.2" stroke-linecap="round"/>
      <g class="air"><path d="M440 36V6M455 40V4M470 36V6" stroke="#9CC9F2" stroke-width="1.4" stroke-dasharray="4 4" stroke-linecap="round"/></g></g>
    <!-- puertas interiores (abiertas) -->
    <g class="door-int"><path d="M210 195H178" /><path d="M210 160A35 35 0 0 0 178 195" class="arc"/>
      <path d="M240 150V112"/><path d="M280 150A40 40 0 0 0 240 112" class="arc"/></g>
    <!-- puertas exteriores (con sensor) -->
    <path class="arc" d="M80 320A60 60 0 0 1 140 380"/>
    <path class="leaf leaf-main" d="M80 380H140"/>
    <path class="arc" d="M550 145A50 50 0 0 0 500 95"/>
    <path class="leaf leaf-patio" d="M500 145V95"/>
  </g>`;
}

function labelsSVG(pkg) {
  return `<g class="labels">
    <text class="rlabel" x="106" y="64" text-anchor="middle">DORMITORIO</text>
    <text class="rlabel" x="292" y="140" text-anchor="middle">BAÑO</text>
    <text class="rlabel" x="346" y="191">COCINA</text>
    <text class="rlabel" x="300" y="241">LIVING</text>
    <text class="rlabel" x="150" y="330" text-anchor="middle">ENTRADA</text>
    ${pkg === 'tech' ? `<g class="nocam" color="#8B95A1"><use href="#i-nocam" x="130" y="30" width="13" height="13"/><use href="#i-nocam" x="246" y="76" width="13" height="13"/></g>` : ''}
  </g>`;
}

function glowsSVG() {
  return `<g class="glows">
    <circle class="lamp lamp-dorm" cx="41" cy="88" r="70" fill="url(#lampGrad)" opacity="0"/>
    <circle class="lamp lamp-living" cx="490" cy="346" r="95" fill="url(#lampGrad)" opacity="0"/>
    <circle class="lamp lamp-living" cx="330" cy="300" r="90" fill="url(#lampGrad)" opacity="0"/>
    <circle class="lamp lamp-kitchen" cx="410" cy="110" r="95" fill="url(#lampGrad)" opacity="0"/>
    <circle class="lamp lamp-entry" cx="110" cy="310" r="70" fill="url(#lampGrad)" opacity="0"/>
  </g>`;
}

function devicesSVG() {
  const [hx, hy] = HUB;
  const [cx, cy] = CLOUD;
  return `<g class="devices">
    <g class="dev-panel"><rect x="212" y="208" width="8" height="38" rx="1.5" fill="#1E2027"/><rect class="pscreen" x="213.6" y="210.5" width="4.8" height="33" rx="1" fill="#DAE8F6"/></g>
    <g class="dev-hub"><rect x="${hx - 8}" y="${hy - 6}" width="16" height="12" rx="2.5" fill="#F7F9FB" stroke="#7D8A9C" stroke-width="1.2"/>
      <circle class="led" cx="${hx + 4}" cy="${hy}" r="2" fill="#2E9E5B"/></g>
    <g class="dev-cloud"><path d="M${cx - 16} ${cy + 7}a7 7 0 0 1 1-13.6 9 9 0 0 1 17-2.6 7 7 0 0 1 13 7.2 5 5 0 0 1-2 9z" fill="#FFFFFF" stroke="#7D8A9C" stroke-width="1.2"/>
      <text x="${cx}" y="${cy + 19}" text-anchor="middle" class="dlabel">Servicio de avisos</text></g>
  </g>`;
}

function sensorsSVG(pkg) {
  return `<g class="sensors">${SENSORS[pkg].map((s) => `<g class="sensor k-${s.kind}" data-id="${s.id}" transform="translate(${s.x} ${s.y})">
      <circle class="ring" r="7.5"/><circle class="sb" r="7.5"/>
      <use href="#i-${s.kind}" x="-4.8" y="-4.8" width="9.6" height="9.6"/></g>`).join('')}</g>`;
}

// ---------- Utilidades ----------
const roomAt = (pkg, x, y) => {
  const r = ROOMS.find((q) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h);
  if (r) return r.id;
  if (y > 380) return 'Exterior';
  return pkg === 'tech' ? 'Terraza' : 'Patio';
};

function shortestPath(from, to) {
  if (from === to) return [from];
  const prev = { [from]: null };
  const q = [from];
  while (q.length) {
    const n = q.shift();
    for (const m of GRAPH[n] || []) {
      if (m in prev) continue;
      prev[m] = n;
      if (m === to) {
        const path = [to];
        let k = n;
        while (k) { path.unshift(k); k = prev[k]; }
        return path;
      }
      q.push(m);
    }
  }
  return [from, to];
}

const pct = (x, y) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` });

// ---------- Casa ----------
export function createHouse(root, ctl) {
  // ctl: { speed(), paused(), cancelled(), onEnterRoom(actorId, room) }
  let pkg = 'cuidado';
  let actors = {};
  const known = new Map(); // id de aviso → estado ya mostrado
  let queuedTag = null;
  let offlineTag = null;

  root.innerHTML = `<svg class="plan" viewBox="0 0 ${W} ${H}" role="img" aria-label="Plano de la casa con sensores"></svg>
    <div class="actors"></div><div class="tags"></div><div class="hud-count"></div>
    <div class="jump" hidden></div><div class="flash"></div>`;
  // Barra superior del plano (fuera del dibujo, para no tapar ninguna habitación).
  const bar = document.createElement('div');
  bar.className = 'house-bar';
  bar.innerHTML = `<span class="hud-clock"><i class="sky-ic" aria-hidden="true"></i><b data-clock></b></span>
    <span class="hud-home"></span>`;
  root.before(bar);
  const svg = root.querySelector('.plan');
  const actorsEl = root.querySelector('.actors');
  const tagsEl = root.querySelector('.tags');
  const jumpEl = root.querySelector('.jump');

  function build(p, home) {
    pkg = p;
    root.dataset.pkg = p;
    svg.innerHTML = `<defs>${DEFS}</defs>${groundSVG(p)}${floorsSVG()}${furnitureSVG(p)}${propsSVG(p)}${wallsSVG()}${labelsSVG(p)}
      <rect class="shade" x="0" y="0" width="${W}" height="${H}" fill="#0B1838" opacity="0"/>
      ${glowsSVG()}
      <g class="weather" clip-path="url(#clipOutside)"><rect class="rain" x="-40" y="-88" width="${W + 80}" height="${H + 176}" fill="url(#rainPat)"/></g>
      ${devicesSVG()}${sensorsSVG(p)}<g class="fx"></g>`;
    bar.querySelector('.hud-home').textContent = home;
    actorsEl.innerHTML = '';
    tagsEl.innerHTML = '';
    actors = {};
    known.clear();
    queuedTag = null;
    offlineTag = null;
    root.className = 'house';
    resetProps();
  }

  // ----- Ambiente -----
  const props = {};
  function resetProps() {
    Object.keys(props).forEach((k) => delete props[k]);
    scenery({
      light: 'day', power: true, storm: false, tv: false, stove: 'off', gas: 'off', kWindow: false, dWindow: false,
      cold: 0, heater: false, iron: false, mainDoor: false, patioDoor: false, camLive: false,
      'lamp-dorm': false, 'lamp-living': false, 'lamp-kitchen': false, 'lamp-entry': false,
    });
  }
  function setLight() {
    const level = { day: 0, dawn: 0.24, dusk: 0.3, night: 0.5 }[props.light] ?? 0;
    const dark = props.power ? level : Math.max(level, 0.5) + 0.18;
    svg.querySelector('.shade').style.opacity = dark;
    root.dataset.light = props.light;
    bar.dataset.light = props.light;
    root.classList.toggle('blackout', !props.power);
    svg.querySelectorAll('.lamp').forEach((l) => {
      const on = props.power && props[[...l.classList].find((c) => c.startsWith('lamp-'))];
      l.style.opacity = on ? 1 : 0;
    });
  }
  function prop(name, value) {
    props[name] = value;
    const q = (s) => svg.querySelector(s);
    switch (name) {
      case 'light': case 'power': case 'lamp-dorm': case 'lamp-living': case 'lamp-kitchen': case 'lamp-entry':
        setLight();
        if (name === 'power') root.classList.toggle('tv-on', !!(props.tv && props.power));
        break;
      case 'tv':
        root.classList.toggle('tv-on', !!(value && props.power));
        break;
      case 'stove':
        root.dataset.stove = value; // off | on | boilover | spilled
        break;
      case 'gas':
        root.dataset.gas = value; // off | on | clearing
        break;
      case 'kWindow': q('.sash-kitchen').style.opacity = value ? 1 : 0; break;
      case 'dWindow': q('.sash-dorm').style.opacity = value ? 1 : 0; break;
      case 'cold': q('.cold').style.opacity = String(Math.max(0, Math.min(1, value)) * 0.38); break;
      case 'heater': root.classList.toggle('heater-on', !!value); break;
      case 'iron': root.classList.toggle('iron-on', !!value); break;
      case 'mainDoor': root.classList.toggle('main-open', !!value); break;
      case 'patioDoor': root.classList.toggle('patio-open', !!value); break;
      case 'storm': root.classList.toggle('storm', !!value); break;
      case 'camLive': root.classList.toggle('cam-live', !!value); break;
      case 'flashlight': Object.values(actors).forEach((a) => a.el.classList.toggle('flashlight', !!value && a.def.person)); break;
      case 'lightning':
        root.classList.remove('flashing');
        void root.offsetWidth;
        root.classList.add('flashing');
        break;
    }
  }
  function scenery(obj) { Object.entries(obj).forEach(([k, v]) => prop(k, v)); }

  // ----- Personas -----
  function ensureActor(id) {
    if (actors[id]) return actors[id];
    const def = ACTORS[id];
    const el = document.createElement('div');
    el.className = `actor a-${id} ${def.person ? 'person' : 'pet'}`;
    el.style.setProperty('--s', def.scale);
    el.innerHTML = `<div class="bubble" hidden></div><div class="token" title="${def.name}">${PORTRAIT[id]}</div><span class="nametag">${def.name}</span>`;
    actorsEl.appendChild(el);
    actors[id] = { id, def, el, node: null, x: 0, y: 0, room: null };
    return actors[id];
  }
  function setPos(a, x, y) {
    a.x = x;
    a.y = y;
    Object.assign(a.el.style, pct(x, y));
    a.el.classList.toggle('near-top', y < 80);
    a.el.classList.toggle('near-left', x < 120);
    a.el.classList.toggle('near-right', x > 520);
    a.el.classList.toggle('at-street', y > 372); // saliendo por la puerta: el nombre no cabe bajo el plano
  }
  function place(id, node, pose = 'stand') {
    const a = ensureActor(id);
    const [x, y] = NODES[node];
    a.node = node;
    setPos(a, x, y);
    a.room = roomAt(pkg, x, y);
    setPose(id, pose);
  }
  function setPose(id, pose) {
    const a = ensureActor(id);
    a.el.dataset.pose = pose;
  }
  function say(id, text) {
    const a = ensureActor(id);
    const b = a.el.querySelector('.bubble');
    if (!text) { b.hidden = true; return; }
    b.textContent = text;
    b.hidden = false;
    b.classList.remove('pop');
    void b.offsetWidth;
    b.classList.add('pop');
  }

  const SPEED = 105; // unidades del plano por segundo a velocidad 1×
  async function walk(id, target, { emit = true, pose = 'stand' } = {}) {
    const a = ensureActor(id);
    if (!NODES[target]) throw new Error(`Nodo desconocido: ${target}`);
    const path = shortestPath(a.node, target).map((n) => NODES[n]);
    a.el.dataset.pose = 'stand';
    a.el.classList.add('walking');
    try {
      for (let i = 1; i < path.length; i++) {
        const [x0, y0] = path[i - 1];
        const [x1, y1] = path[i];
        const dist = Math.hypot(x1 - x0, y1 - y0);
        let done = 0;
        let last = performance.now();
        await new Promise((resolve, reject) => {
          const step = (now) => {
            if (ctl.cancelled()) return reject(new Error('cancelada'));
            const dt = (now - last) / 1000;
            last = now;
            if (!ctl.paused()) done += dt * SPEED * ctl.speed();
            const t = Math.min(1, done / dist);
            setPos(a, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
            a.el.classList.toggle('face-left', x1 < x0 - 1);
            const room = roomAt(pkg, a.x, a.y);
            if (room !== a.room) {
              a.room = room;
              if (emit) ctl.onEnterRoom(id, room);
            }
            if (t >= 1) resolve();
            else requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        });
      }
    } finally {
      a.el.classList.remove('walking');
    }
    a.node = target;
    a.el.dataset.pose = pose;
  }

  // ----- Sensores, señales y avisos -----
  const sensorEl = (sid) => svg.querySelector(`.sensor[data-id="${sid}"]`);
  const sensorDef = (sid) => SENSORS[pkg].find((s) => s.id === sid);
  function pulse(sid) {
    const el = sensorEl(sid);
    if (!el) return;
    el.classList.remove('pulse');
    void el.getBBox();
    el.classList.add('pulse');
    setTimeout(() => el.classList.remove('pulse'), 1600);
  }
  /** Muestra la señal Zigbee del sensor al hub. Resuelve cuando llega. */
  function signal(sid) {
    const s = sensorDef(sid);
    const fx = svg.querySelector('.fx');
    const [hx, hy] = HUB;
    const from = s ? [s.x, s.y] : [hx, hy];
    pulse(sid);
    if (!s) return Promise.resolve();
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    line.setAttribute('d', `M${from[0]} ${from[1]}L${hx} ${hy}`);
    line.setAttribute('class', 'sig');
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('r', '3.2');
    dot.setAttribute('class', 'sigdot');
    fx.append(line, dot);
    const dur = 650 / ctl.speed();
    const t0 = performance.now();
    return new Promise((resolve) => {
      const step = (now) => {
        const t = Math.min(1, (now - t0) / dur);
        dot.setAttribute('cx', from[0] + (hx - from[0]) * t);
        dot.setAttribute('cy', from[1] + (hy - from[1]) * t);
        if (t < 1) requestAnimationFrame(step);
        else {
          hubBlink();
          setTimeout(() => { line.remove(); dot.remove(); }, 250);
          resolve();
        }
      };
      requestAnimationFrame(step);
    });
  }
  function hubBlink() {
    const g = svg.querySelector('.dev-hub');
    g.classList.remove('blink');
    void g.getBBox();
    g.classList.add('blink');
  }
  // (x, y) es el punto que señala la etiqueta. Por defecto va encima; si no cabe arriba, va debajo.
  function tag(x, y, text, cls = '', ms = 1700) {
    const t = document.createElement('div');
    const below = / tb\b|^tb\b/.test(cls) || y < 26;
    if (below && !/\btb\b/.test(cls)) { cls += ' tb'; y += 26; }
    const side = /\b(al|ar)\b/.test(cls) ? '' : x < 80 ? ' al' : x > 560 ? ' ar' : '';
    t.className = `tag ${cls}${side}`;
    t.textContent = text;
    Object.assign(t.style, pct(x, y));
    tagsEl.appendChild(t);
    if (ms) setTimeout(() => t.remove(), ms / Math.max(0.5, ctl.speed()));
    return t;
  }
  // Una sola etiqueta del hub a la vez, debajo del hub (arriba tapaba el panel y el enchufe).
  let lastHubTag = null;
  function hubTag(text, cls = 'ok') { lastHubTag?.remove(); lastHubTag = tag(HUB[0], HUB[1] + 14, text, `hubtag tb ${cls}`); }

  function sendEnvelope(label) {
    const fx = svg.querySelector('.fx');
    const [hx, hy] = HUB;
    const [cx, cy] = CLOUD;
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', `M${hx} ${hy}Q${(hx + cx) / 2 + 30} ${hy - 260} ${cx} ${cy + 6}`);
    path.setAttribute('class', 'env-path');
    const env = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    env.setAttribute('class', 'env');
    env.innerHTML = '<rect x="-8" y="-5.5" width="16" height="11" rx="1.5"/><path d="M-8 -5l8 5.6 8-5.6"/>';
    fx.append(path, env);
    const len = path.getTotalLength();
    const t0 = performance.now();
    const dur = 1500 / ctl.speed();
    const t = tag(hx, hy - 16, label, 'envtag', 0);
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      const p = path.getPointAtLength(len * k);
      env.setAttribute('transform', `translate(${p.x} ${p.y})`);
      Object.assign(t.style, pct(Math.min(p.x, 572), Math.max(p.y - 15, 28)));
      if (k < 1) requestAnimationFrame(step);
      else {
        setTimeout(() => { path.remove(); env.remove(); t.remove(); }, 300);
        const c = svg.querySelector('.dev-cloud');
        c.classList.remove('blink');
        void c.getBBox();
        c.classList.add('blink');
      }
    };
    requestAnimationFrame(step);
  }

  /** Refleja el estado del motor en el plano. */
  function update(s, sceneStart) {
    const x = s.sensors;
    const open = s.alerts.filter(isOpen);
    const lvl = topLevel(open);
    const scr = svg.querySelector('.pscreen');
    if (scr) {
      const gas = open.some((a) => a.rule === 'gas');
      scr.setAttribute('fill', s.call ? '#2F5597' : gas || lvl === 'alerta' ? '#C0392B' : lvl === 'revisar' ? '#E8A825' : '#DAE8F6');
    }
    const led = svg.querySelector('.dev-hub .led');
    if (led) led.setAttribute('fill', x.internet ? '#2E9E5B' : '#E8A825');
    root.classList.toggle('offline', !x.internet);
    if (!x.internet && !offlineTag) offlineTag = tag(HUB[0] + 2, HUB[1] + 58, '🔋 Con batería · sin internet', 'warn', 0);
    if (x.internet && offlineTag) { offlineTag.remove(); offlineTag = null; }
    const gasS = sensorEl('gas');
    if (gasS) gasS.classList.toggle('alarm', x.gas !== 'normal');
    const plugS = sensorEl('plug-dorm');
    if (plugS) plugS.classList.toggle('active', x.plug === 'encendido');
    root.classList.toggle('iron-on', x.plug === 'encendido');
    root.classList.toggle('away', !!x.away);

    // Avisos que salen (o esperan en cola dentro del hub).
    s.alerts.slice().reverse().forEach((a) => {
      const before = known.get(a.id);
      const now = a.status;
      if (before === now) return;
      known.set(a.id, now);
      if (now === 'sending' && before !== 'delivered') sendEnvelope('Solo el aviso');
    });
    const queued = s.alerts.filter((a) => a.status === 'queued').length;
    if (queued && !queuedTag) queuedTag = tag(HUB[0] + 2, HUB[1] - 16, `✉ ${queued} aviso en cola`, 'queued', 0);
    if (!queued && queuedTag) { queuedTag.remove(); queuedTag = null; }

    const ev = s.history.filter((h) => h.t >= sceneStart && h.level !== 'sistema').length;
    const sent = s.alerts.length;
    root.querySelector('.hud-count').innerHTML =
      `<span>Guardado en el hub: <b>${ev}</b> ${ev === 1 ? 'evento' : 'eventos'}</span><span>Salió de la casa: <b>${sent}</b> ${sent === 1 ? 'aviso' : 'avisos'}</span>`;
  }

  // Recorrido por los sensores (presentación de la casa).
  async function tour(ids, wait) {
    const list = ids ? SENSORS[pkg].filter((s) => ids.includes(s.id)) : SENSORS[pkg];
    let prev = null;
    for (const s of list) {
      pulse(s.id);
      prev?.remove();
      prev = sensorTag(s, `${s.label || KIND_LABEL[s.kind]}${s.label ? '' : ` · ${s.room}`}`, 'stag', ids ? 1100 : 700);
      await wait(ids ? 900 : 520);
    }
    prev?.remove();
    if (!ids) {
      tag(HUB[0] + 4, HUB[1] + 16, 'Hub local', 'stag strong', 2400);
      tag(216, 200, 'Panel', 'stag strong', 2400);
      hubBlink();
      await wait(1600);
    }
  }

  // Etiqueta junto a un sensor: encima, o debajo si arriba no cabe o tapa otro sensor.
  function sensorTag(s, text, cls, ms) {
    const below = s.y < 50 || s.tagBelow;
    return tag(s.x, below ? s.y + 13 : s.y - 13, text, `${cls}${below ? ' tb' : ''}${s.tagAlign ? ` ${s.tagAlign}` : ''}`, ms);
  }
  const lastLabel = new Map();
  function label(sid, text, ms = 2600) {
    const s = sensorDef(sid);
    if (!s) return;
    lastLabel.get(sid)?.remove();
    lastLabel.set(sid, sensorTag(s, text, 'stag strong', ms));
  }

  async function jump(text, wait) {
    jumpEl.textContent = text;
    jumpEl.hidden = false;
    jumpEl.classList.remove('show');
    void jumpEl.offsetWidth;
    jumpEl.classList.add('show');
    await wait(1500);
    jumpEl.hidden = true;
  }

  const sensorFor = (room, kind) => SENSORS[pkg].find((s) => s.room === room && s.kind === kind)?.id;
  const actorRoom = (id) => actors[id]?.room;

  return {
    build, place, walk, pose: setPose, say, prop, scenery, signal, pulse, hubTag, hubBlink, update, tour, label, jump,
    sensorFor, actorRoom, sensors: () => SENSORS[pkg], roomAt: (x, y) => roomAt(pkg, x, y),
  };
}
