// 제철관 — 「건물의 뼈대가 되는 쇠」: 길이 3.6 m 의 H형강 보를 위에서 누르면 휘고, 윗날개는 눌리고(파랑) 아랫날개는 당겨지며(주황),
// 가운데 판은 누르는 곳과 받침 사이에서 잘리려는 힘(전단력, 노랑)을 맡는다(_fixes: 「비틀리는 힘」은 틀림). 날개 두께를 바꾸면 휨이 달라진다.
// 「철근 콘크리트」 모드: 빈 콘크리트 보는 아래가 갈라져 부러지고, 철근을 넣은 보는 철근이 당기는 힘을 맡아 잔금만 생긴다(값 T18·T19).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Experience, ExperienceCtx } from '../../../../musk/types';
import { sfx } from '../../../../musk/kit/audio';
import { mergeStatic } from '../../../../musk/kit/merge';
import { type Ctx, focusFit, boxPlinth, light, tagSheet, lectern, smooth, clamp01, lerp, STEEL_COLOR2 } from '../common';
import { TEXT } from '../data';
import type { Part } from './index';

const FX = 1.9;
const FZ = 3.3;
const BENCH_H = 0.9;
const L = 3.6;
const SPAN = 1.55;
const H = 0.42;
const B = 0.3;
const TW = 0.035;
const SEGX = 48;
const BEAM_Y = BENCH_H + 0.2 + H / 2;
const D0 = 0.17;

const inertia = (tf: number): number => 2 * (B * tf * Math.pow((H - tf) / 2, 2)) + (TW * Math.pow(H - 2 * tf, 3)) / 12;

export interface FrameApi {
  setMode(m: 0 | 1): void;
  setLoad(v: number): void;
  setFlange(v: number): void;
  setManual(m: boolean): void;
  stats(): { mode: number; load: number; tf: number; defl: number; broke: boolean };
}

interface BeamGeo {
  geo: THREE.BufferGeometry;
  base: Float32Array;
  webStart: number;
}

function buildBeam(tf: number): BeamGeo {
  const mk = (w: number, h: number, d: number, y: number): THREE.BufferGeometry => {
    const g = new THREE.BoxGeometry(w, h, d, SEGX, 1, 1);
    g.translate(0, y, 0);
    return g.toNonIndexed();
  };
  const ft = mk(L, tf, B, H / 2 - tf / 2);
  const fb = mk(L, tf, B, -(H / 2 - tf / 2));
  const web = mk(L, H - 2 * tf, TW, 0);
  const webStart = ft.attributes.position!.count + fb.attributes.position!.count;
  const geo = mergeGeometries([ft, fb, web], false)!;
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position!.count * 3), 3));
  const base = new Float32Array(geo.attributes.position!.array as Float32Array);
  ft.dispose();
  fb.dispose();
  web.dispose();
  return { geo, base, webStart };
}

export function buildFrame(c: Ctx): Part {
  const kit = c.kit;
  const T = TEXT.frame;
  const M = c.M;
  const S = c.statics;
  boxPlinth(c, FX, FZ, 2.35, 0.9, BENCH_H);

  // ───────── H형강 모드 ─────────
  const gH = new THREE.Group();
  kit.root.add(gH);
  let tf = 0.045;
  let bg = buildBeam(tf);
  const beamMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const beam = new THREE.Mesh(bg.geo, beamMat);
  beam.position.set(FX, BEAM_Y, FZ);
  gH.add(beam);
  for (const dx of [-SPAN, SPAN]) {
    const sup = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.5), M.steelDark);
    sup.position.set(FX + dx, BENCH_H + 0.1, FZ);
    gH.add(sup);
    const wedge = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.4, 10), M.steel);
    wedge.rotation.x = Math.PI / 2;
    wedge.position.set(FX + dx, BENCH_H + 0.2 + 0.06 - 0.06, FZ);
    gH.add(wedge);
  }
  // 하중 화살표(위에서 내려와 누른다)
  const arrowG = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.7, 10), new THREE.MeshStandardMaterial({ color: 0x331008, emissive: new THREE.Color(1, 0.25, 0.1), emissiveIntensity: 1.6 }));
  shaft.position.y = 0.55;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 14), shaft.material);
  head.rotation.x = Math.PI;
  head.position.y = 0.05;
  const loadBlock = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.34), M.steelDark);
  loadBlock.position.y = -0.1;
  arrowG.add(shaft, head, loadBlock);
  kit.root.add(arrowG);

  mergeStatic(gH, [beam, arrowG, loadBlock]);
  // ───────── 철근 콘크리트 모드 ─────────
  const gR = new THREE.Group();
  gR.visible = false;
  kit.root.add(gR);
  const CL = 3.0;
  const CH = 0.36;
  const CWd = 0.42;
  const concMat = new THREE.MeshStandardMaterial({ color: 0x6f757d, roughness: 0.9, transparent: true, opacity: 0.78, depthWrite: false });
  const rebarMat = new THREE.MeshStandardMaterial({ color: 0x8a3b1c, metalness: 0.6, roughness: 0.5 });
  const crackMat = new THREE.MeshBasicMaterial({ color: 0x120404 });
  interface CBeam {
    left: THREE.Group;
    right: THREE.Group;
    cracks: THREE.Mesh[];
    reinforced: boolean;
  }
  const mkCBeam = (z: number, reinforced: boolean): CBeam => {
    const mkHalf = (side: -1 | 1): THREE.Group => {
      const g = new THREE.Group();
      g.position.set(FX + side * (CL / 2), BENCH_H + 0.28, FZ + z); // 받침(바깥 끝)에서 돈다
      const box = new THREE.Mesh(new THREE.BoxGeometry(CL / 2, CH, CWd), concMat);
      box.position.set(-side * (CL / 4), CH / 2, 0);
      g.add(box);
      if (reinforced) {
        for (const dz of [-0.13, 0.13]) {
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, CL / 2 - 0.06, 8), rebarMat);
          bar.rotation.z = Math.PI / 2;
          bar.position.set(-side * (CL / 4), 0.06, dz);
          g.add(bar);
          for (let k = 0; k < 11; k++) {
            const rib = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.007, 5, 8), rebarMat);
            rib.rotation.y = Math.PI / 2;
            rib.position.set(-side * (0.1 + k * 0.13), 0.06, dz);
            g.add(rib);
          }
          const top = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, CL / 2 - 0.06, 6), rebarMat);
          top.rotation.z = Math.PI / 2;
          top.position.set(-side * (CL / 4), CH - 0.06, dz);
          g.add(top);
        }
        for (let k = 0; k < 6; k++) {
          const st = new THREE.Mesh(new THREE.BoxGeometry(0.012, CH - 0.1, 0.012), rebarMat);
          st.position.set(-side * (0.15 + k * 0.25), CH / 2, -0.13);
          const st2 = st.clone();
          st2.position.z = 0.13;
          const hz = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.26), rebarMat);
          hz.position.set(-side * (0.15 + k * 0.25), 0.06, 0);
          const hz2 = hz.clone();
          hz2.position.y = CH - 0.06;
          g.add(st, st2, hz, hz2);
        }
        mergeStatic(g);
      }
      gR.add(g);
      return g;
    };
    const left = mkHalf(-1);
    const right = mkHalf(1);
    const cracks: THREE.Mesh[] = [];
    const nCr = reinforced ? 5 : 1;
    for (let i = 0; i < nCr; i++) {
      const cr = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1, CWd + 0.02), crackMat);
      const cx = reinforced ? (i - 2) * 0.32 : 0;
      cr.position.set(FX + cx, BENCH_H + 0.28, FZ + z);
      cr.visible = false;
      gR.add(cr);
      cracks.push(cr);
    }
    return { left, right, cracks, reinforced };
  };
  const cbPlain = mkCBeam(-0.5, false);
  const cbRebar = mkCBeam(0.5, true);
  for (const z of [-0.5, 0.5])
    for (const dx of [-CL / 2, CL / 2]) {
      const sup = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, CWd + 0.1), M.steelDark);
      sup.position.set(FX + dx, BENCH_H + 0.14, FZ + z);
      gR.add(sup);
    }
  mergeStatic(gR, [cbPlain.left, cbPlain.right, cbRebar.left, cbRebar.right, ...cbPlain.cracks, ...cbRebar.cracks]);
  // 두 모드 공통 이름표
  const labH = tagSheet(
    [
      // 보·화살표를 가리지 않게: 윗날개·가운데 판은 왼쪽 위에 두 줄로, 아랫날개는 받침 앞면에
      { text: T.legendH[0]!, pos: [FX - 1.05, BEAM_Y + 0.78, FZ + 0.1], color: 0x4a8cff },
      { text: T.legendH[2]!, pos: [FX - 1.05, BEAM_Y + 0.5, FZ + 0.1], color: 0xf2d020 },
      { text: T.legendH[1]!, pos: [FX, BENCH_H - 0.17, FZ + 0.915], color: 0xff8a2a }
    ],
    0.13
  );
  gH.add(labH);
  const labR = tagSheet(
    [
      { text: T.labels.plain, pos: [FX - 0.9, BENCH_H + 0.9, FZ - 0.5], color: 0xa6afba },
      { text: T.labels.rebar, pos: [FX - 0.9, BENCH_H + 0.9, FZ + 0.5], color: 0xff8a2a },
      { text: T.labels.ribs, pos: [FX + 1.0, BENCH_H + 0.5, FZ + 0.95], color: STEEL_COLOR2 }
    ],
    0.15
  );
  labR.visible = false;
  kit.root.add(labR);

  // 단면 표본(H형강 단면 서 있는 기둥) + 철근 다발
  {
    const sh = new THREE.Shape();
    const w = 0.5;
    const h = 0.5;
    const f = 0.05;
    const t = 0.03;
    sh.moveTo(-w / 2, -h / 2);
    sh.lineTo(w / 2, -h / 2);
    sh.lineTo(w / 2, -h / 2 + f);
    sh.lineTo(t / 2, -h / 2 + f);
    sh.lineTo(t / 2, h / 2 - f);
    sh.lineTo(w / 2, h / 2 - f);
    sh.lineTo(w / 2, h / 2);
    sh.lineTo(-w / 2, h / 2);
    sh.lineTo(-w / 2, h / 2 - f);
    sh.lineTo(-t / 2, h / 2 - f);
    sh.lineTo(-t / 2, -h / 2 + f);
    sh.lineTo(-w / 2, -h / 2 + f);
    sh.closePath();
    const col = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 1.7, bevelEnabled: false }), c.P.get('st:hbeam', () => new THREE.MeshStandardMaterial({ color: 0x6f7a88, metalness: 0.8, roughness: 0.4 })));
    col.rotation.x = -Math.PI / 2;
    col.position.set(FX + 3.05, 0, FZ - 0.5);
    col.rotation.z = 0.0;
    S.add(col);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.012, 0.46), M.steelDark);
    cap.visible = false;
    kit.collider.addCircle(FX + 3.05, FZ - 0.5, 0.5);
    for (let i = 0; i < 7; i++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 8), c.P.get('st:rebarB', () => new THREE.MeshStandardMaterial({ color: 0x8a3b1c, metalness: 0.6, roughness: 0.5 })));
      const a = (i / 7) * Math.PI * 2;
      bar.position.set(FX + 3.05 + Math.cos(a) * 0.06, 0.78, FZ + 0.75 + Math.sin(a) * 0.06);
      bar.rotation.set(0.08 * Math.cos(a), 0, 0.08 * Math.sin(a));
      S.add(bar);
    }
    kit.collider.addCircle(FX + 3.05, FZ + 0.75, 0.3);
  }

  // ───────── 모의 실험 ─────────
  let mode: 0 | 1 = 0;
  let load = 0;
  let manual = false;
  let tAmb = 0;
  let lastKey = '';
  let broke = false;
  const deflNow = { v: 0 };
  const col = new THREE.Color();
  const CB = new THREE.Color(0.0, 0.1, 1.0);
  const CO = new THREE.Color(1.0, 0.16, 0.0);
  const CY = new THREE.Color(1.0, 0.62, 0.0);

  const paintBeam = (): void => {
    const arr = bg.geo.attributes.position!.array as Float32Array;
    const carr = bg.geo.attributes.color!.array as Float32Array;
    const n = bg.geo.attributes.position!.count;
    const dmax = (load * D0 * inertia(0.045)) / inertia(tf);
    deflNow.v = dmax;
    for (let i = 0; i < n; i++) {
      const x = bg.base[i * 3]!;
      const y = bg.base[i * 3 + 1]!;
      const ax = Math.abs(x);
      let dy: number;
      if (ax <= SPAN) dy = -dmax * (1 - (x / SPAN) * (x / SPAN));
      else dy = ((2 * dmax) / SPAN) * (ax - SPAN);
      arr[i * 3] = x;
      arr[i * 3 + 1] = y + dy;
      arr[i * 3 + 2] = bg.base[i * 3 + 2]!;
      // 색: 휨 응력(윗쪽 눌림=파랑, 아래쪽 당김=주황), 가운데 판의 전단(노랑)
      const m = ax < SPAN ? 1 - ax / SPAN : 0;
      const sg = (load * m * y) / (H / 2);
      const k = clamp01(Math.abs(sg) * 1.6);
      col.setRGB(0.14, 0.15, 0.17);
      if (sg > 0) col.lerp(CB, k);
      else col.lerp(CO, k);
      if (i >= bg.webStart) {
        // 가운데 한 점을 누르면 전단력은 누르는 곳과 받침 사이에서 크기가 같다(누르는 곳에서 방향만 바뀜). 깊이로는 가운데가 가장 크다
        const sh = load * (1 - (y / (H / 2)) ** 2) * 1.0 * smooth(0.02, 0.16, ax / SPAN) * (ax < SPAN ? 1 : 0);
        col.lerp(CY, clamp01(sh * 1.3) * 0.95);
      }
      carr[i * 3] = col.r;
      carr[i * 3 + 1] = col.g;
      carr[i * 3 + 2] = col.b;
    }
    bg.geo.attributes.position!.needsUpdate = true;
    bg.geo.attributes.color!.needsUpdate = true;
    bg.geo.computeVertexNormals();
    // 화살표
    arrowG.position.set(FX, BEAM_Y + H / 2 + 0.2 - dmax + 0.05 * (1 - smooth(0, 0.1, load)), FZ);
  };

  const paintConcrete = (): void => {
    // 빈 콘크리트: 하중이 0.62 를 넘으면 가운데가 부러진다
    broke = load > 0.62;
    const tp = broke ? 0.22 : 0.03 * load;
    // 가운데 쪽 끝이 내려가게: 왼쪽 반은 왼쪽 받침을 축으로 시계 방향
    cbPlain.left.rotation.z = -tp;
    cbPlain.right.rotation.z = tp;
    const crackH = clamp01((load - 0.15) / 0.45) * CH;
    const cr0 = cbPlain.cracks[0]!;
    cr0.visible = load > 0.15;
    cr0.scale.y = Math.max(0.01, crackH);
    cr0.position.y = BENCH_H + 0.28 + crackH / 2 - (broke ? 0.12 : 0);
    // 철근 콘크리트: 작은 잔금만
    const t2 = 0.012 * load;
    cbRebar.left.rotation.z = -t2;
    cbRebar.right.rotation.z = t2;
    cbRebar.cracks.forEach((cr, i) => {
      const hh = clamp01((load - 0.25 - Math.abs(i - 2) * 0.1) / 0.5) * 0.1;
      cr.visible = hh > 0.005;
      cr.scale.y = Math.max(0.01, hh);
      cr.position.y = BENCH_H + 0.28 + hh / 2;
    });
    arrowG.position.set(FX, BENCH_H + 0.28 + CH + 0.55 - (broke ? 0.3 : 0.03 * load), FZ - 0.5);
    deflNow.v = broke ? 0.2 : 0.03 * load;
  };

  function applyMode(): void {
    gH.visible = mode === 0;
    gR.visible = mode === 1;
    labR.visible = mode === 1;
    arrowG.scale.set(mode === 1 ? 1.4 : 1, 1, mode === 1 ? 1.4 : 1);
  }
  applyMode();

  function update(dt: number): void {
    dt = Math.min(dt, 0.05);
    if (!manual) {
      tAmb += dt;
      const p = (tAmb % 13) / 13;
      load = p < 0.5 ? smooth(0.08, 0.46, p) * 0.92 : 0.92 * (1 - smooth(0.54, 0.86, p));
    }
    const key = `${mode}/${load.toFixed(3)}/${tf.toFixed(3)}`;
    if (key === lastKey) return;
    lastKey = key;
    if (mode === 0) paintBeam();
    else paintConcrete();
  }
  update(0.016);

  const api: FrameApi = {
    setMode(m) {
      mode = m;
      lastKey = '';
      applyMode();
    },
    setLoad(v) {
      load = clamp01(v);
    },
    setFlange(v) {
      const ntf = lerp(0.02, 0.07, clamp01(v));
      if (Math.abs(ntf - tf) < 0.0005) return;
      tf = ntf;
      const old = bg;
      const ng = buildBeam(tf);
      beam.geometry = ng.geo;
      bg = ng;
      old.geo.dispose();
      lastKey = '';
    },
    setManual(m) {
      manual = m;
      tAmb = 0;
      if (!m) {
        load = 0;
        mode = 0;
        applyMode();
        lastKey = '';
      }
    },
    stats: () => ({ mode, load, tf, defl: deflNow.v, broke })
  };

  const lx = FX;
  const lz = FZ + 1.7;
  lectern(c, lx, lz, 0);
  kit.station({
    id: T.id,
    title: T.title,
    pos: [lx, lz],
    object: new THREE.Group(),
    pedestal: 'none',
    collide: 0,
    spot: false,
    reach: 3.2,
    bubbleY: 1.8,
    verb: T.verb,
    desc: T.desc,
    experience: new FrameExperience(api, kit),
    view: { pos: [FX - 2.3, 3.5, FZ + 4.4], target: [FX, 1.2, FZ] }
  });
  // 옆 「강판 세기」 시험대(x −5.9)와 함께 비추는 넓은 조명 하나(빛 개수를 아끼려고)
  light(c, [-2.4, 9.4, FZ + 5.2], [-2.0, 1.2, FZ], { intensity: 330, angle: 0.56, lens: 'cool', color: 0xe8f0ff });
  return { stations: 1, update };
}

class FrameExperience implements Experience {
  private sFl: { el: HTMLElement } | null = null;
  private mD: { set(k: number, t?: string): void } | null = null;
  private note: HTMLElement | null = null;
  private lastNote = '';
  constructor(
    private api: FrameApi,
    private kit: { goTo(to: 'build'): void }
  ) {}
  enter(x: ExperienceCtx): void {
    const T = TEXT.frame;
    this.api.setManual(true);
    this.api.setMode(0);
    this.api.setLoad(0);
    x.panel.title(T.title, T.kicker);
    x.panel.text(T.intro);
    x.panel.choices(
      T.modes,
      (i) => {
        this.api.setMode(i as 0 | 1);
        if (this.sFl) this.sFl.el.style.display = i === 0 ? '' : 'none';
        this.lastNote = '';
        sfx('blip');
      },
      0
    );
    x.panel.slider({
      label: T.load,
      min: 0,
      max: 100,
      value: 0,
      ends: T.loadEnds,
      format: (v) => (v === 0 ? T.loadEnds[0] : `${v}%`),
      onInput: (v) => this.api.setLoad(v / 100)
    });
    this.sFl = x.panel.slider({
      label: T.flange,
      min: 0,
      max: 100,
      value: 50,
      ends: T.flangeEnds,
      format: (v) => (v < 35 ? T.flangeEnds[0] : v > 65 ? T.flangeEnds[1] : T.mid),
      onInput: (v) => this.api.setFlange(v / 100)
    });
    this.mD = x.panel.meter(T.metDefl);
    this.note = x.panel.text(T.legendH.join(' / '), 'mk-exp-note');
    x.panel.text([T.ibeam, T.rebar, T.concrete, TEXT.simple], 'mk-exp-note');
    x.panel.button(T.goBuild, () => {
      x.close();
      this.kit.goTo('build');
    });
    focusFit(x, { pos: [FX - 2.3, 3.5, FZ + 4.4], target: [FX, 1.2, FZ] }, 1.0);
    x.setOrbitLimits(2.5, 16);
  }
  update(): void {
    const T = TEXT.frame;
    const s = this.api.stats();
    this.mD?.set(clamp01(s.defl / 0.2), s.mode === 1 && s.broke ? T.broke : `${Math.round(clamp01(s.defl / 0.2) * 100)}%`);
    const key = `${s.mode}${s.broke ? 'b' : ''}`;
    if (key !== this.lastNote && this.note) {
      this.lastNote = key;
      this.note.textContent = s.mode === 0 ? T.legendH.join(' / ') : s.broke ? `${T.legendR[0]}. ${T.legendR[1]}` : T.legendR.join(' / ');
    }
  }
  exit(): void {
    this.api.setManual(false);
    this.api.setFlange(0.5);
  }
}
