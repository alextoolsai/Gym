import {
  ACESFilmicToneMapping, BackSide, BoxGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Group,
  LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Raycaster, Scene,
  SphereGeometry, SRGBColorSpace, Vector2, WebGLRenderer, type Material, type Object3D, type Texture,
} from 'three';
import { SCHEIBENDICKE, SCHEIBENLUFT } from '../regeln/gewichte';
import { zahl } from '../regeln/text';

export type Szene =
  | { art: 'langhantel'; scheiben: number[] }
  | { art: 'kurzhantel' | 'block'; liste: number[]; index: number };

/** Eine Einheit im Raum entspricht bei dieser Höhe einem Punkt auf dem Bildschirm. */
export const HOEHE = 250;
export const RASTER = { kurzhantel: 96, block: 30 } as const;
const FOV = 20;
const ABSTAND = HOEHE / 2 / Math.tan((FOV * Math.PI) / 360);
const RADIUS: Record<number, number> = { 25: 76, 20: 74, 15: 66, 10: 56, 5: 45, 2.5: 36, 1.25: 29 };
const SICHTBAR = { kurzhantel: 3.4, block: 8 } as const;

const FARBEN = {
  hell: { koerper: '#2a211c', ziffer: '#f3c096', nabe: '#e08f4f', akzent: '#c9651d', schatten: '107,58,23', deckung: 0.33 },
  dunkel: { koerper: '#2e2520', ziffer: '#f3c49c', nabe: '#e09a62', akzent: '#eda56c', schatten: '0,0,0', deckung: 0.66 },
};

interface Scheibe { kg: number; x: number; ziel: number; weg: boolean; paar: [Group, Group] }

/** Zeichnet Langhantel, Kurzhantelrack und Gewichtsblock. Rechnet nur, solange sich etwas bewegt. */
export class Buehne {
  readonly canvas = document.createElement('canvas');
  private renderer: WebGLRenderer;
  private umgebung: Texture;
  private szene = new Scene();
  private kamera = new PerspectiveCamera(FOV, 1, 50, 2000);
  private gruppe = new Group();
  private rack = new Group();
  private stift?: Group;
  private aktuell?: Szene;
  private schluessel = '';
  private stoffe!: ReturnType<Buehne['macheStoffe']>;
  private scheiben: Scheibe[] = [];
  private stuecke = new Map<number, Group>();
  private pos = 0;
  private ziel = 0;
  private bild = 0;
  private zuletzt = 0;
  private ruhig = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private dunkel: boolean) {
    this.renderer = new WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(3, devicePixelRatio || 1));
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.kamera.position.z = ABSTAND;
    this.umgebung = this.macheUmgebung();
    this.stoffe = this.macheStoffe();
    this.canvas.addEventListener('webglcontextrestored', () => { this.umgebung = this.macheUmgebung(); this.baueNeu(); });
  }

  groesse(breite: number, hoehe: number) {
    this.renderer.setSize(breite, hoehe, false);
    this.kamera.aspect = breite / hoehe;
    this.kamera.updateProjectionMatrix();
    this.weiter();
  }

  setzeDunkel(dunkel: boolean) {
    if (dunkel === this.dunkel) return;
    this.dunkel = dunkel;
    this.baueNeu();
  }

  zeige(s: Szene) {
    const schluessel = s.art === 'langhantel' ? s.art : `${s.art}:${s.liste.length}:${s.liste[0]}`;
    const neu = schluessel !== this.schluessel;
    this.aktuell = s;
    if (neu) { this.schluessel = schluessel; this.baue(); }
    if (s.art === 'langhantel') this.legeAuf(s.scheiben, neu);
    else { this.ziel = s.index; if (neu) this.pos = s.index; }
    this.weiter();
  }

  /** Folgt dem Finger beim Wischen, auch zwischen zwei Gewichten. */
  folge(position: number) { this.ziel = position; this.weiter(); }

  /** Welche Scheibe liegt unter diesem Punkt? */
  triff(x: number, y: number): number | undefined {
    const r = this.canvas.getBoundingClientRect(), strahl = new Raycaster();
    strahl.setFromCamera(new Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), this.kamera);
    let best: { d: number; kg: number } | undefined;
    for (const s of this.scheiben) {
      if (s.weg) continue;
      const t = strahl.intersectObjects(s.paar, true)[0];
      if (t && (!best || t.distance < best.d)) best = { d: t.distance, kg: s.kg };
    }
    return best?.kg;
  }

  loese() {
    cancelAnimationFrame(this.bild);
    this.raeumeAuf(this.szene);
    this.umgebung.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }

  /* ---------- Aufbau ---------- */
  private macheUmgebung(): Texture {
    const s = new Scene();
    const licht = (farbe: string, staerke: number, masse: [number, number, number], ort: [number, number, number], seite = DoubleSide as typeof DoubleSide | typeof BackSide) => {
      const m = new Mesh(new BoxGeometry(...masse), new MeshBasicMaterial({ color: new Color(farbe).multiplyScalar(staerke), side: seite }));
      m.position.set(...ort);
      s.add(m);
    };
    licht('#8b8f98', 0.35, [60, 60, 60], [0, 0, 0], BackSide);
    licht('#ffffff', 9, [22, 0.5, 9], [0, 16, 4]);
    licht('#ffffff', 5, [0.5, 12, 14], [-18, 5, 6]);
    licht('#ffffff', 3, [0.5, 16, 5], [19, 3, 8]);
    licht('#ffffff', 1.6, [26, 2, 0.5], [0, 3, 22]);
    const p = new PMREMGenerator(this.renderer), t = p.fromScene(s, 0.02).texture;
    p.dispose();
    this.raeumeAuf(s);
    return t;
  }

  private macheStoffe() {
    const f = FARBEN[this.dunkel ? 'dunkel' : 'hell'];
    const stoff = (color: string, metalness: number, roughness: number) => new MeshStandardMaterial({ color, metalness, roughness, envMap: this.umgebung });
    return {
      koerper: stoff(f.koerper, 0.15, 0.46), nabe: stoff(f.nabe, 1, 0.24), stahl: stoff('#c9ccd2', 1, 0.22), griff: stoff('#8e9299', 1, 0.5), akzent: stoff(f.akzent, 0.3, 0.25),
    };
  }

  private raeumeAuf(o: Object3D) {
    o.traverse((x) => {
      if (!(x instanceof Mesh)) return;
      x.geometry.dispose();
      for (const m of [x.material].flat() as Material[]) { (m as MeshBasicMaterial).map?.dispose(); m.dispose(); }
    });
    o.clear();
  }

  private baueNeu() {
    const s = this.aktuell;
    this.stoffe = this.macheStoffe();
    this.schluessel = '';
    if (s) this.zeige(s.art === 'langhantel' ? s : { ...s, index: this.ziel });
  }

  private zylinder(r: number, laenge: number, stoff: Material, x = 0, achse: 'x' | 'y' | 'z' = 'x') {
    const m = new Mesh(new CylinderGeometry(r, r, laenge, 40), stoff);
    if (achse === 'x') m.rotation.z = Math.PI / 2;
    if (achse === 'z') m.rotation.x = Math.PI / 2;
    m.position.x = x;
    return m;
  }

  /** Drehkörper mit leicht gebrochenen Kanten, damit das Licht daran hängen bleibt. */
  private drehteil(punkte: [number, number][], stoff: Material) {
    const p = [punkte[0]!];
    for (let i = 1; i < punkte.length - 1; i++) {
      const q = punkte[i]!;
      for (const t of [punkte[i - 1]!, punkte[i + 1]!]) {
        const f = Math.min(0.35, 0.7 / Math.hypot(t[0] - q[0], t[1] - q[1]));
        p.push([q[0] + (t[0] - q[0]) * f, q[1] + (t[1] - q[1]) * f]);
      }
    }
    p.push(punkte.at(-1)!);
    return new Mesh(new LatheGeometry(p.map((x) => new Vector2(...x)), 72), stoff);
  }

  private schrift(text: string, ring = false) {
    const c = document.createElement('canvas'), g = c.getContext('2d')!;
    c.width = c.height = 256;
    g.fillStyle = FARBEN[this.dunkel ? 'dunkel' : 'hell'].ziffer;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const font = (px: number) => `800 ${px}px -apple-system, system-ui, sans-serif`;
    if (ring) {
      g.font = font(58);
      for (const w of [0, Math.PI]) { g.save(); g.translate(128, 128); g.rotate(w); g.fillText(text, 0, -83); g.restore(); }
    } else {
      g.font = font(text.length > 4 ? 86 : text.length > 2 ? 104 : 128);
      g.fillText(text, 128, 134);
    }
    const map = new CanvasTexture(c);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    return new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
  }

  private schatten(b: number, h: number, x: number, y: number) {
    const c = document.createElement('canvas'), g = c.getContext('2d')!, f = FARBEN[this.dunkel ? 'dunkel' : 'hell'];
    c.width = c.height = 128;
    const v = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    v.addColorStop(0, `rgba(${f.schatten},${f.deckung})`);
    v.addColorStop(1, `rgba(${f.schatten},0)`);
    g.fillStyle = v;
    g.fillRect(0, 0, 128, 128);
    const map = new CanvasTexture(c);
    map.colorSpace = SRGBColorSpace;
    const m = new Mesh(new PlaneGeometry(b, h), new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, 0);
    return m;
  }

  private baue() {
    this.raeumeAuf(this.szene);
    this.stoffe = this.macheStoffe();
    this.scheiben = [];
    this.stuecke.clear();
    const s = this.aktuell!, m = this.stoffe, G = (this.gruppe = new Group()), R = (this.rack = new Group());
    const licht = new DirectionalLight('#ffffff', 2.2);
    licht.position.set(-80, 220, 200);
    this.szene.add(G, licht);
    if (s.art === 'langhantel') {
      G.rotation.set(0.2, -0.5, 0);
      G.position.y = 6;
      G.add(this.zylinder(3.6, 196, m.stahl));
      for (const v of [-1, 1]) {
        G.add(this.zylinder(3.9, 52, m.griff, v * 52), this.zylinder(11, 6, m.stahl, v * 99), this.zylinder(6.6, 88, m.stahl, v * 146),
          this.zylinder(7.4, 3, m.griff, v * 189), this.schatten(150, 190, v * 125, -80));
      }
      return;
    }
    G.add(R);
    if (s.art === 'kurzhantel') {
      G.rotation.x = 0.34;
      G.position.y = -26;
      const n = s.liste.length, breite = RASTER.kurzhantel * (n + 6), mitte = (RASTER.kurzhantel * (n - 1)) / 2;
      for (const z of [-24, 24]) { const t = this.zylinder(5, breite, m.griff, mitte); t.position.set(mitte, -24, z); R.add(t); }
      for (const z of [-40, 40]) { const b = new Mesh(new BoxGeometry(breite, 14, 5), m.koerper); b.position.set(mitte, -31, z); R.add(b); }
    } else {
      G.rotation.set(0.12, -0.42, 0);
      for (const x of [-46, 46]) { const t = this.zylinder(4, 3000, m.stahl, x, 'y'); t.position.z = -6; G.add(t); }
      const stift = (this.stift = new Group()), schaft = this.zylinder(4, 34, m.stahl, 0, 'z'), knauf = new Mesh(new SphereGeometry(11, 32, 24), m.akzent);
      schaft.position.z = 46;
      knauf.position.z = 68;
      stift.add(schaft, knauf);
      R.add(stift);
    }
  }

  private macheScheibe(kg: number): Group {
    const m = this.stoffe, R = RADIUS[kg]!, h = SCHEIBENDICKE[kg]! / 2, o = new Group();
    const k = this.drehteil([[7, -h * 0.9], [R * 0.3, -h * 0.9], [R * 0.35, -h * 0.45], [R * 0.78, -h * 0.45], [R * 0.83, -h], [R - 2, -h], [R, -h + 2],
      [R, h - 2], [R - 2, h], [R * 0.83, h], [R * 0.78, h * 0.45], [R * 0.35, h * 0.45], [R * 0.3, h * 0.9], [7, h * 0.9]], m.koerper);
    const nabe = this.drehteil([[7, -h], [R * 0.22, -h], [R * 0.22, h], [7, h]], m.nabe);
    k.rotation.z = nabe.rotation.z = Math.PI / 2;
    o.add(k, nabe);
    for (const s of [-1, 1]) {
      const f = new Mesh(new CircleGeometry(R * 0.8, 48), this.schrift(zahl(kg), true));
      f.position.x = s * (h * 0.45 + 0.35);
      f.rotation.y = (s * Math.PI) / 2;
      o.add(f);
    }
    return o;
  }

  private macheHantel(kg: number): Group {
    const m = this.stoffe, o = new Group();
    const r = 19 + Math.min(kg, 30) * 0.6 + Math.max(0, kg - 30) * 0.2, l = 20 + Math.min(kg, 30) * 0.5;
    for (const s of [-1, 1]) {
      const kopf = this.drehteil([[0, -l / 2], [r * 0.86, -l / 2], [r, -l / 2 + 4], [r, l / 2 - 4], [r * 0.86, l / 2], [r * 0.7, l / 2], [r * 0.66, l / 2 - 1.6], [0, l / 2 - 1.6]], m.koerper);
      kopf.rotation.x = (s * Math.PI) / 2;
      kopf.position.z = s * (23 + l / 2);
      o.add(kopf);
    }
    const f = new Mesh(new CircleGeometry(r * 0.64, 40), this.schrift(zahl(kg)));
    f.position.z = 23 + l - 1.2;
    o.add(this.zylinder(5.5, 50, m.stahl, 0, 'z'), f);
    o.userData.y = r - 19;
    return o;
  }

  private macheBlock(kg: number): Group {
    const m = this.stoffe, o = new Group();
    const f = new Mesh(new PlaneGeometry(38, 38), this.schrift(zahl(kg))), loch = this.zylinder(4.2, 1, m.griff, 0, 'z');
    f.position.set(-76, 0, 32.4);
    loch.position.z = 32;
    o.add(new Mesh(new BoxGeometry(210, 26, 64), m.koerper), f, loch);
    return o;
  }

  /* ---------- Bewegung ---------- */
  private legeAuf(liste: number[], sofort: boolean) {
    const alt = this.scheiben.filter((s) => !s.weg);
    let x = 103;
    for (const kg of liste) {
      const i = alt.findIndex((s) => s.kg === kg);
      let s = i >= 0 ? alt.splice(i, 1)[0]! : undefined;
      if (!s) {
        s = { kg, x: 290, ziel: 0, weg: false, paar: [this.macheScheibe(kg), this.macheScheibe(kg)] };
        this.gruppe.add(...s.paar);
        this.scheiben.push(s);
      }
      s.ziel = x + SCHEIBENDICKE[kg]! / 2;
      x += SCHEIBENDICKE[kg]! + SCHEIBENLUFT;
      if (sofort) s.x = s.ziel;
    }
    for (const s of alt) { s.weg = true; s.ziel = 330; }
  }

  private weiter() {
    if (this.bild) return;
    this.zuletzt = performance.now();
    this.bild = requestAnimationFrame(this.zeichne);
  }

  private zeichne = (t: number) => {
    this.bild = 0;
    const e = this.ruhig.matches ? 1 : 1 - Math.exp(-Math.min(400, Math.max(8, t - this.zuletzt)) / 70);
    this.zuletzt = t;
    let bewegt = false;
    const naeher = (a: number, b: number) => { if (Math.abs(b - a) < 0.004) return b; bewegt = true; return a + (b - a) * e; };
    const s = this.aktuell;
    if (!s) return;
    if (s.art === 'langhantel') {
      this.scheiben = this.scheiben.filter((p) => {
        p.x = naeher(p.x, p.ziel);
        if (p.weg && p.x > 322) {
          for (const g of p.paar) { this.gruppe.remove(g); g.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as MeshBasicMaterial).map?.dispose(); } }); }
          return false;
        }
        p.paar[0].position.x = p.x;
        p.paar[1].position.x = -p.x;
        for (const g of p.paar) g.scale.setScalar(Math.max(0.001, Math.min(1, (330 - p.x) / 60)));
        return true;
      });
    } else {
      this.pos = naeher(this.pos, this.ziel);
      this.ordne(s);
    }
    this.renderer.render(this.szene, this.kamera);
    if (bewegt) this.bild = requestAnimationFrame(this.zeichne);
  };

  private ordne(s: Extract<Szene, { liste: number[] }>) {
    const q = this.pos, weit = SICHTBAR[s.art];
    for (const [i, o] of this.stuecke) {
      if (Math.abs(i - q) <= weit + 4) continue;
      this.rack.remove(o);
      o.traverse((x) => { if (x instanceof Mesh) { x.geometry.dispose(); (x.material as MeshBasicMaterial).map?.dispose(); } });
      this.stuecke.delete(i);
    }
    for (let i = Math.max(0, Math.ceil(q - weit)); i <= Math.min(s.liste.length - 1, q + weit); i++) {
      if (this.stuecke.has(i)) continue;
      const o = s.art === 'kurzhantel' ? this.macheHantel(s.liste[i]!) : this.macheBlock(s.liste[i]!);
      this.stuecke.set(i, o);
      this.rack.add(o);
    }
    if (s.art === 'kurzhantel') {
      this.rack.position.x = -q * RASTER.kurzhantel;
      for (const [i, o] of this.stuecke) {
        const d = Math.max(0, 1 - Math.abs(i - q)), k = d * d * (3 - 2 * d);
        o.position.set(i * RASTER.kurzhantel, (o.userData.y as number) + k * 34, k * 56);
        o.scale.setScalar(1 + k * 0.24);
      }
    } else {
      this.rack.position.y = q * RASTER.block;
      for (const [i, o] of this.stuecke) o.position.y = -i * RASTER.block - Math.max(0, Math.min(1, i - q)) * 22;
      if (this.stift) this.stift.position.y = -q * RASTER.block;
    }
  }
}
