import { geoEquirectangular, geoPath } from 'd3-geo';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { normLon, wertBei, type Raster } from '../geo/raster';
import { staatSuche, type Staatsflaeche } from '../geo/staaten';
import { farbtafel } from './farben';

const RAD = Math.PI / 180, ERDRADIUS = 6_371_007;
export type Lage = [lon: number, lat: number];
export interface PunktEbene { punkte: { lon: number; lat: number; groesse: number; farbe: string }[] }
export interface LinienEbene { linien: Lage[][]; farbe: string; deckkraft: number }
export interface Einstellung { pegel: number; ueberhoehung: number; netz: boolean; dreht: boolean; klima: { raster: Raster<Uint8Array>; farben: string[] } | null; namen: boolean }

/** Länge 0 zeigt nach +z, Norden nach +y. */
export const richtung = (lon: number, lat: number, ziel = new THREE.Vector3()) => ziel.set(Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD));
export const lageVon = (v: THREE.Vector3): Lage => [Math.atan2(v.x, v.z) / RAD, Math.asin(Math.max(-1, Math.min(1, v.y / v.length()))) / RAD];

const GEMEINSAM = /* glsl */ `
  precision highp float;
  uniform sampler2D tHoehe, tSchwelle; uniform float pegel, ueber;
  // Wasseroberfläche, wo die Zelle mit dem Ozean verbunden ist, sonst der Boden
  float flaeche(vec2 p) { float h = texture(tHoehe, p).r; return pegel >= texture(tSchwelle, p).r ? max(h, pegel) : h; }
`;
const kugelV = /* glsl */ `${GEMEINSAM}
  out vec2 vUv; out vec3 vN;
  void main() { vUv = uv; vN = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position * (1.0 + flaeche(uv) * ueber / ${ERDRADIUS}.0), 1.0); }`;
const kugelF = /* glsl */ `${GEMEINSAM}
  uniform sampler2D tMaske, tFarben, tKlima, tKlimaFarben, tWahl; uniform vec3 licht; uniform float mitKlima, mitWahl, netz;
  in vec2 vUv; in vec3 vN; out vec4 farbe;
  vec3 tafel(float zeile, float anteil) { return texture(tFarben, vec2(sqrt(clamp(anteil, 0.0, 1.0)) * 0.998 + 0.001, (zeile + 0.5) / 4.0)).rgb; }
  void main() {
    vec3 n = normalize(vN); vec2 e = vec2(1.0 / 4096.0, 1.0 / 2048.0);
    float h = texture(tHoehe, vUv).r, s = texture(tSchwelle, vUv).r, m = texture(tMaske, vUv).r * 255.0;
    float nass = smoothstep(-0.5, 0.5, pegel - s + 0.5), cosB = max(0.08, sqrt(1.0 - n.y * n.y));
    // Neigung aus Höhenunterschieden der Nachbarzellen, nach Osten und Norden
    float dx = (texture(tHoehe, vUv + vec2(e.x, 0.0)).r - texture(tHoehe, vUv - vec2(e.x, 0.0)).r) / (2.0 * ${((2 * Math.PI * ERDRADIUS) / 4096).toFixed(1)} * cosB);
    float dy = (texture(tHoehe, vUv - vec2(0.0, e.y)).r - texture(tHoehe, vUv + vec2(0.0, e.y)).r) / (2.0 * ${((Math.PI * ERDRADIUS) / 2048).toFixed(1)});
    vec3 ost = normalize(vec3(n.z, 0.0, -n.x) + vec3(1e-6, 0.0, 0.0)), nord = cross(n, ost);
    float steil = 14.0;
    vec3 boden = normalize(n - (ost * dx + nord * dy) * steil);
    vec3 trocken = h < 0.0 && s < 0.5 ? tafel(2.0, -h / 11000.0) : tafel(0.0, max(h, 0.0) / 8000.0);
    if (m > 1.5) trocken = tafel(3.0, max(h, 0.0) / 8000.0);
    else if (m > 0.5 && nass < 0.5) trocken = vec3(0.24, 0.52, 0.58);
    vec3 wasser = tafel(1.0, (pegel - h) / 11000.0);
    vec3 grund = mix(trocken, wasser, nass);
    if (mitKlima > 0.5 && nass < 0.5) { float k = texture(tKlima, vUv).r * 255.0; if (k > 0.5) grund = mix(grund, texture(tKlimaFarben, vec2((k + 0.5) / 32.0, 0.5)).rgb, 0.82); }
    float schatten = dot(mix(boden, normalize(mix(n, boden, 0.45)), nass), licht), weich = dot(n, licht);
    float hell = 0.34 + 0.52 * max(0.0, weich) + 0.62 * (schatten - weich);
    vec3 c = grund * clamp(hell, 0.08, 1.35) * 1.18;
    vec3 blick = normalize(cameraPosition - n);
    c += nass * vec3(0.55, 0.75, 0.78) * pow(max(0.0, dot(reflect(-licht, n), blick)), 38.0) * 0.22;
    if (netz > 0.5) { vec2 g = vec2(vUv.x * 24.0, vUv.y * 12.0), d = abs(fract(g - 0.5) - 0.5) / fwidth(g); if (abs(n.y) > 0.985) d.x = 9.0; c = mix(c, vec3(0.78, 0.9, 0.92), 0.26 * (1.0 - min(min(d.x, d.y), 1.0))); }
    if (mitWahl > 0.5) { vec2 w = texture(tWahl, vUv).rg; c = mix(c, vec3(0.961, 0.725, 0.29), max(w.r * 0.2, w.g)); }
    c = mix(c, vec3(0.56, 0.83, 0.88), 0.5 * pow(1.0 - max(0.0, dot(n, blick)), 3.2));
    farbe = vec4(c, 1.0);
  }`;
const HUELLE = /* glsl */ `gl_Position.z -= 0.0022 * gl_Position.w;`;
const linienV = /* glsl */ `${GEMEINSAM} in float hoehe; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position * (1.0 + (max(hoehe, min(pegel, 0.0)) + 120.0) * ueber / ${ERDRADIUS}.0), 1.0); ${HUELLE} }`;
const linienF = /* glsl */ `precision highp float; uniform vec3 farbton; uniform float deckkraft; out vec4 farbe; void main() { farbe = vec4(farbton, deckkraft); }`;
const punkteV = /* glsl */ `${GEMEINSAM} in float hoehe, groesse; in vec3 ton; uniform float mass; out vec3 vTon; void main() { vTon = ton; gl_Position = projectionMatrix * modelViewMatrix * vec4(position * (1.0 + (max(hoehe, 0.0) + 120.0) * ueber / ${ERDRADIUS}.0), 1.0); ${HUELLE} gl_PointSize = groesse * mass; }`;
const punkteF = /* glsl */ `precision highp float; in vec3 vTon; out vec4 farbe; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; farbe = vec4(mix(vTon, vec3(0.03, 0.09, 0.11), smoothstep(0.72, 0.9, r) * 0.75), 0.88); }`;

const halb = (() => { let t: Uint16Array | undefined; return () => { if (!t) { t = new Uint16Array(65536); for (let i = 0; i < 65536; i++) t[i] = THREE.DataUtils.toHalfFloat(i < 32768 ? i : i - 65536); } return t; }; })();
/** Höhen als Fließkomma mit 16 Bit: Die Grafikkarte glättet sie selbst, nahe am Meeresspiegel sind sie auf unter einen Meter genau. */
function hoehenTextur(r: Raster<Int16Array>, gl: THREE.WebGLRenderer) {
  const t = halb(), d = new Uint16Array(r.werte.length); for (let i = 0; i < d.length; i++) d[i] = t[r.werte[i] & 0xffff];
  const x = new THREE.DataTexture(d, r.breite, r.hoehe, THREE.RedFormat, THREE.HalfFloatType);
  x.wrapS = THREE.RepeatWrapping; x.magFilter = THREE.LinearFilter; x.minFilter = gl.extensions.has('EXT_color_buffer_float') ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; x.generateMipmaps = x.minFilter === THREE.LinearMipmapLinearFilter; x.anisotropy = 4; x.needsUpdate = true;
  return x;
}
const byteTextur = (d: Uint8Array<ArrayBuffer>, b: number, h: number, format: THREE.PixelFormat, filter: THREE.MagnificationTextureFilter) => { const x = new THREE.DataTexture(d, b, h, format, THREE.UnsignedByteType); x.unpackAlignment = 1; x.magFilter = filter; x.minFilter = filter; x.wrapS = format === THREE.RedFormat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; x.needsUpdate = true; return x; };

export interface Name { name: string; lon: number; lat: number; rang: number }
interface Optionen { leinwand: HTMLCanvasElement; schrift: HTMLCanvasElement; hoehe: Raster<Int16Array>; schwelle: Raster<Int16Array>; maske: Raster<Uint8Array>; staaten: Staatsflaeche[]; start: Lage; abstand: number; versatz: boolean; ruhig: boolean; fein: boolean; onZeiger?: (l: Lage | null) => void; onWahl?: (id: string | null, l: Lage) => void }

/** Der Relief-Globus. Zeichnet nur, wenn sich etwas ändert. */
export class Welt {
  private gl: THREE.WebGLRenderer; private szene = new THREE.Scene(); private kamera = new THREE.PerspectiveCamera(30, 1, 0.05, 30); private steuerung: OrbitControls;
  private uni: Record<string, THREE.IUniform>; private ebenen = new Map<string, THREE.Object3D>(); private e: Einstellung = { pegel: 0, ueberhoehung: 20, netz: false, dreht: false, klima: null, namen: false };
  private bild = 0; private alt = 0; private schmutzig = true; private sichtbar = true; private zuletztBewegt = 0; private flug: { von: THREE.Vector3; nach: THREE.Vector3; t: number } | null = null; private pegel = 0;
  private waechter: ResizeObserver; private sicht: IntersectionObserver; private wahlBild?: { c: HTMLCanvasElement; t: THREE.CanvasTexture }; private namen: Name[] = []; private ab = new AbortController();

  constructor(private o: Optionen) {
    const gl = (this.gl = new THREE.WebGLRenderer({ canvas: o.leinwand, antialias: true, alpha: true, powerPreference: 'high-performance' }));
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, o.fein ? 2 : 1)); gl.extensions.get('EXT_color_buffer_float');
    const leer = byteTextur(new Uint8Array(4), 1, 1, THREE.RGBAFormat, THREE.NearestFilter);
    this.uni = { tHoehe: { value: hoehenTextur(o.hoehe, gl) }, tSchwelle: { value: hoehenTextur(o.schwelle, gl) }, tMaske: { value: byteTextur(o.maske.werte as Uint8Array<ArrayBuffer>, o.maske.breite, o.maske.hoehe, THREE.RedFormat, THREE.NearestFilter) }, tFarben: { value: byteTextur(farbtafel(512), 512, 4, THREE.RGBAFormat, THREE.LinearFilter) }, tKlima: { value: leer }, tKlimaFarben: { value: leer }, tWahl: { value: leer }, pegel: { value: 0 }, ueber: { value: 20 }, licht: { value: new THREE.Vector3(1, 0, 0) }, mitKlima: { value: 0 }, mitWahl: { value: 0 }, netz: { value: 0 }, mass: { value: gl.getPixelRatio() } };
    this.szene.add(new THREE.Mesh(gitter(o.fein ? 1440 : 720, o.fein ? 720 : 360), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: kugelV, fragmentShader: kugelF, uniforms: this.uni })));
    this.staatBei = staatSuche(o.staaten);
    this.kamera.position.copy(richtung(...o.start)).multiplyScalar(o.abstand);
    const s = (this.steuerung = new OrbitControls(this.kamera, o.leinwand));
    s.enablePan = false; s.enableDamping = !o.ruhig; s.dampingFactor = 0.08; s.minDistance = 1.35; s.maxDistance = 7; s.minPolarAngle = 0.08; s.maxPolarAngle = Math.PI - 0.08; s.enableZoom = !o.versatz;
    s.addEventListener('change', () => { this.schmutzig = true; });
    s.addEventListener('start', () => { this.flug = null; this.zuletztBewegt = performance.now(); }); s.addEventListener('end', () => { this.zuletztBewegt = performance.now(); });
    this.zeiger();
    this.waechter = new ResizeObserver(() => this.groesse()); this.waechter.observe(o.leinwand.parentElement!);
    this.sicht = new IntersectionObserver(([x]) => { this.sichtbar = x.isIntersecting; }); this.sicht.observe(o.leinwand);
    this.groesse(); this.bild = requestAnimationFrame(this.lauf);
  }
  private groesse() {
    const p = this.o.leinwand.parentElement!, b = p.clientWidth, h = p.clientHeight; if (!b || !h) return;
    this.gl.setSize(b, h, false); this.kamera.aspect = b / h;
    // Auf schmalen Bildschirmen begrenzt die Breite, dann öffnet sich der Blickwinkel.
    this.kamera.fov = b < h ? 2 * Math.atan(Math.tan(15 * RAD) * (h / b)) / RAD : 30;
    if (this.o.versatz && b > 900) this.kamera.setViewOffset(b, h, -b * 0.225, 0, b, h); else if (this.o.versatz) this.kamera.setViewOffset(b, h, 0, h * 0.24, b, h); else this.kamera.clearViewOffset();
    this.kamera.updateProjectionMatrix(); const d = this.gl.getPixelRatio(); this.o.schrift.width = b * d; this.o.schrift.height = h * d; this.schmutzig = true;
  }
  private lauf = (t: number) => {
    this.bild = requestAnimationFrame(this.lauf);
    const dt = Math.min(0.1, (t - this.alt) / 1000); this.alt = t;
    if (!this.sichtbar || document.hidden) return;
    if (this.flug) {
      const f = this.flug; f.t = Math.min(1, f.t + dt / 1.1); const k = f.t < 0.5 ? 4 * f.t ** 3 : 1 - (-2 * f.t + 2) ** 3 / 2, r = THREE.MathUtils.lerp(f.von.length(), f.nach.length(), k), a = f.von.clone().normalize(), b = f.nach.clone().normalize(), w = a.angleTo(b);
      this.kamera.position.copy(w < 1e-4 ? b : w > 3.1 ? a.lerp(b, k).normalize() : a.multiplyScalar(Math.sin((1 - k) * w) / Math.sin(w)).add(b.multiplyScalar(Math.sin(k * w) / Math.sin(w)))).multiplyScalar(r); this.schmutzig = true; if (f.t >= 1) this.flug = null;
    }
    this.steuerung.autoRotate = this.e.dreht && !this.flug && t - this.zuletztBewegt > 2500; this.steuerung.autoRotateSpeed = 0.35;
    this.steuerung.rotateSpeed = Math.min(1, (this.kamera.position.length() - 1) * 0.42);
    this.steuerung.update(dt);
    if (Math.abs(this.pegel - this.e.pegel) > 0.05) { this.pegel += this.o.ruhig ? this.e.pegel - this.pegel : (this.e.pegel - this.pegel) * Math.min(1, dt * 9); if (Math.abs(this.pegel - this.e.pegel) <= 0.05) this.pegel = this.e.pegel; this.uni.pegel.value = this.pegel; this.schmutzig = true; }
    if (!this.schmutzig) return; this.schmutzig = false;
    // Das Licht kommt immer von links oben, wie in der Kartografie üblich. Von unten beleuchtet wirken Berge wie Täler.
    this.kamera.updateMatrixWorld(); (this.uni.licht.value as THREE.Vector3).set(-0.62, 0.62, 0.62).normalize().transformDirection(this.kamera.matrixWorld);
    this.gl.render(this.szene, this.kamera); this.beschrifte(); this.o.leinwand.dataset.bereit = 'ja';
  };
  private beschrifte() {
    const c = this.o.schrift, x = c.getContext('2d')!; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); if (!this.e.namen) return;
    const d = this.gl.getPixelRatio(), b = c.width / d, h = c.height / d, abstand = this.kamera.position.length(), blick = this.kamera.position.clone().normalize(), v = new THREE.Vector3(), belegt: number[][] = [], stufe = Math.log2(5 / (abstand - 1)) + 1.6;
    x.setTransform(d, 0, 0, d, 0, 0); x.font = '560 13px "Archivo Variable", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 3.5; x.strokeStyle = 'rgb(7 22 28 / 0.78)'; x.fillStyle = '#ecf1ec'; x.lineJoin = 'round';
    for (const n of this.namen) {
      if (n.rang > stufe) continue; richtung(n.lon, n.lat, v); if (v.dot(blick) < 1 / abstand + 0.12) continue; v.project(this.kamera);
      const px = (v.x * 0.5 + 0.5) * b, py = (0.5 - v.y * 0.5) * h, w = x.measureText(n.name).width / 2 + 5;
      if (belegt.some((r) => px - w < r[2] && px + w > r[0] && py - 9 < r[3] && py + 9 > r[1])) continue;
      belegt.push([px - w, py - 9, px + w, py + 9]); x.strokeText(n.name, px, py); x.fillText(n.name, px, py);
    }
  }
  private strahl = new THREE.Raycaster(); private kugel = new THREE.Sphere(new THREE.Vector3(), 1);
  /** Ort auf der Kugel unter einem Bildschirmpunkt. Das Relief ist dabei vernachlässigt. */
  private unter(ev: { clientX: number; clientY: number }): Lage | null {
    const r = this.o.leinwand.getBoundingClientRect(); this.strahl.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2), this.kamera);
    const p = this.strahl.ray.intersectSphere(this.kugel, new THREE.Vector3()); return p && lageVon(p);
  }
  readonly staatBei: (l: Lage) => string | null;
  private zeiger() {
    const c = this.o.leinwand, opt = { signal: this.ab.signal }; let start: { x: number; y: number } | null = null;
    c.addEventListener('pointerdown', (e) => { start = { x: e.clientX, y: e.clientY }; }, opt);
    c.addEventListener('pointermove', (e) => { if (!e.buttons) this.o.onZeiger?.(this.unter(e)); }, opt); c.addEventListener('pointerleave', () => this.o.onZeiger?.(null), opt);
    c.addEventListener('pointerup', (e) => { if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 5) return; const l = this.unter(e); if (l) this.o.onWahl?.(this.staatBei(l), l); }, opt);
    c.addEventListener('keydown', (e) => {
      const s = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], [lon, lat] = lageVon(this.kamera.position), d = this.kamera.position.length();
      if (s) { const g = Math.min(12, (d - 1) * 9); this.setzeBlick([lon + s[0] * g, Math.max(-85, Math.min(85, lat + s[1] * g))], d); }
      else if (e.key === '+' || e.key === '=') this.zoome(0.8); else if (e.key === '-') this.zoome(1.25);
      else if (e.key === 'Enter') { const l: Lage = [normLon(lon), lat]; this.o.onWahl?.(this.staatBei(l), l); } else return;
      e.preventDefault(); this.zuletztBewegt = performance.now();
    }, opt);
  }
  private setzeBlick(l: Lage, d: number) { this.flug = null; this.kamera.position.copy(richtung(...l)).multiplyScalar(d); this.schmutzig = true; }
  zoome(faktor: number) { const d = 1 + (this.kamera.position.length() - 1) * faktor; this.fliege(lageVon(this.kamera.position), Math.min(7, Math.max(1.35, d))); }
  fliege(l: Lage, abstand = this.kamera.position.length()) { this.zuletztBewegt = performance.now(); if (this.o.ruhig) return this.setzeBlick(l, abstand); this.flug = { von: this.kamera.position.clone(), nach: richtung(...l).multiplyScalar(abstand), t: 0 }; }
  setze(e: Partial<Einstellung>) {
    this.e = { ...this.e, ...e }; this.uni.ueber.value = this.e.ueberhoehung; this.uni.netz.value = this.e.netz ? 1 : 0;
    if ('klima' in e) {
      this.uni.mitKlima.value = e.klima ? 1 : 0;
      if (e.klima) { const p = new Uint8Array(32 * 4); e.klima.farben.forEach((f, i) => p.set([1, 3, 5].map((k) => parseInt(f.slice(k, k + 2), 16)).concat(255), (i + 1) * 4)); for (const k of ['tKlima', 'tKlimaFarben']) (this.uni[k].value as THREE.Texture).dispose(); this.uni.tKlima.value = byteTextur(e.klima.raster.werte as Uint8Array<ArrayBuffer>, e.klima.raster.breite, e.klima.raster.hoehe, THREE.RedFormat, THREE.NearestFilter); this.uni.tKlimaFarben.value = byteTextur(p, 32, 1, THREE.RGBAFormat, THREE.NearestFilter); }
    }
    this.schmutzig = true;
  }
  setzeNamen(n: Name[]) { this.namen = [...n].sort((a, b) => a.rang - b.rang); this.schmutzig = true; }
  /** Staat hervorheben: Fläche und Umriss werden auf eine Weltkarte gemalt, die der Shader überlagert. */
  waehle(id: string | null) {
    const f = id && this.o.staaten.find((x) => x.properties.id === id); this.uni.mitWahl.value = f ? 1 : 0; this.schmutzig = true; if (!f) return;
    if (!this.wahlBild) { const c = document.createElement('canvas'); c.width = 4096; c.height = 2048; const t = new THREE.CanvasTexture(c); t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; this.wahlBild = { c, t }; this.uni.tWahl.value = t; }
    const { c, t } = this.wahlBild, x = c.getContext('2d')!, p = geoPath(geoEquirectangular().scale(4096 / (2 * Math.PI)).translate([2048, 1024]).precision(0), x);
    x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.fillRect(0, 0, 4096, 2048); x.globalCompositeOperation = 'lighter'; x.beginPath(); p(f); x.fillStyle = '#f00'; x.fill(); x.strokeStyle = '#0f0'; x.lineWidth = 2.6; x.lineJoin = 'round'; x.stroke(); t.needsUpdate = true;
  }
  linien(schluessel: string, l: LinienEbene | null) {
    this.entferne(schluessel); if (!l) return; const pos: number[] = [], h: number[] = [], v = new THREE.Vector3();
    const nimm = (lon: number, lat: number) => { richtung(lon, lat, v); pos.push(v.x, v.y, v.z); h.push(wertBei(this.o.hoehe, lon, Math.max(-89.99, lat))); };
    // Lange Abschnitte unterteilen, sonst schneiden sie als Sehne durch die Kugel.
    for (const z of l.linien) for (let i = 1; i < z.length; i++) { const [a, b] = [z[i - 1], z[i]], n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]) * Math.cos(a[1] * RAD), Math.abs(b[1] - a[1])) / 0.8)); for (let k = 0; k < n; k++) for (const q of [k / n, (k + 1) / n]) nimm(a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('hoehe', new THREE.Float32BufferAttribute(h, 1));
    this.zeige(schluessel, new THREE.LineSegments(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: linienV, fragmentShader: linienF, transparent: true, depthWrite: false, uniforms: { ...this.uni, farbton: { value: hex(l.farbe) }, deckkraft: { value: l.deckkraft } } })));
  }
  punkte(schluessel: string, p: PunktEbene | null) {
    this.entferne(schluessel); if (!p) return; const pos: number[] = [], h: number[] = [], s: number[] = [], t: number[] = [], v = new THREE.Vector3();
    for (const q of p.punkte) { richtung(q.lon, q.lat, v); pos.push(v.x, v.y, v.z); h.push(wertBei(this.o.hoehe, q.lon, q.lat)); s.push(q.groesse); t.push(...hex(q.farbe).toArray()); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('hoehe', new THREE.Float32BufferAttribute(h, 1)); g.setAttribute('groesse', new THREE.Float32BufferAttribute(s, 1)); g.setAttribute('ton', new THREE.Float32BufferAttribute(t, 3));
    this.zeige(schluessel, new THREE.Points(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: punkteV, fragmentShader: punkteF, transparent: true, depthWrite: false, uniforms: this.uni })));
  }
  private zeige(k: string, o: THREE.Object3D) { o.frustumCulled = false; this.ebenen.set(k, o); this.szene.add(o); this.schmutzig = true; }
  private entferne(k: string) { const o = this.ebenen.get(k) as THREE.Mesh | undefined; if (!o) return; this.szene.remove(o); o.geometry.dispose(); (o.material as THREE.Material).dispose(); this.ebenen.delete(k); this.schmutzig = true; }
  schliesse() {
    cancelAnimationFrame(this.bild); this.ab.abort(); this.waechter.disconnect(); this.sicht.disconnect(); this.steuerung.dispose(); for (const k of [...this.ebenen.keys()]) this.entferne(k);
    for (const u of Object.values(this.uni)) if (u.value instanceof THREE.Texture) u.value.dispose(); this.szene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); this.gl.dispose();
  }
}
const hex = (f: string) => new THREE.Vector3(...([1, 3, 5].map((i) => parseInt(f.slice(i, i + 2), 16) / 255) as [number, number, number]));
/** Kugelgitter in Länge und Breite, Zeile 0 im Norden wie in den Rastern */
function gitter(b: number, h: number) {
  const pos = new Float32Array((b + 1) * (h + 1) * 3), uv = new Float32Array((b + 1) * (h + 1) * 2), idx = new Uint32Array(b * h * 6), v = new THREE.Vector3(); let i = 0, k = 0;
  for (let y = 0; y <= h; y++) for (let x = 0; x <= b; x++, i++) { richtung((x / b) * 360 - 180, 90 - (y / h) * 180, v); v.toArray(pos, i * 3); uv[i * 2] = x / b; uv[i * 2 + 1] = y / h; if (x < b && y < h) { const a = i, c = i + b + 1; idx.set([a, c, a + 1, a + 1, c, c + 1], k); k += 6; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}
