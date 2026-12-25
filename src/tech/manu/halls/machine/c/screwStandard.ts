// machine-screw-standard 「나사의 표준」 — 둥근 받침 위에 볼트 넷(뒤, 머리를 아래로 세워 둠)과 너트 넷(앞, 누워 있음). 볼트마다 나사산 각도(55°·60°)와 피치(1.0·1.5 mm, 체험용)가 다르다.
// 체험: 가 공장의 볼트 하나와 나 공장의 너트 하나를 골라 「끼우기」. 각도와 피치가 모두 같으면 너트가 돌며 끝까지 들어가 자리 잡고(다른 공장 것도 같은 표준이면 맞음),
//   하나라도 다르면 걸려 멈춘다(각도가 다르면 맨 끝에서, 피치만 다르면 조금 들어가다가). 걸리면 붉은 고리 + 「무슨 일이 생겼고 왜」 글 + 나사산 단면 그림(볼트 주황, 너트 파랑).
// 성공: 맞는 짝 네 쌍을 모두 찾는다. 쉬움: 카드에 각도·피치 표시. 보통: 표시 없이(시도하면 그림과 숫자로 까닭을 보여 줌). 시범 보기는 맞지 않는 짝을 둘 끼워 본 뒤 네 쌍을 맞춰 성공 글로 끝난다.
// 글은 data.ts 의 SCREW(M2-067~075). 피치는 체험용 숫자, 모형은 단순하게 그리고 크게 키웠다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Marker, el, resultLine, levelRow, infoInto, setHook, C_COLOR, clamp01, smooth } from '../common';
import { SCREW, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { FONT } from '../../../../../musk/kit/text';
import { frameC, world, row, box, Timeline, fuseAuto, pickRow, sec } from './base';

const T = SCREW.exp;
const SPEC: [number, number][] = [
  [55, 1.0],
  [55, 1.5],
  [60, 1.0],
  [60, 1.5]
];
const NUT_SPEC = [3, 0, 2, 1]; // 너트 j 의 나사산(SPEC 번호)
const LETTER = ['가', '나', '다', '라'];
const BX = [-0.66, -0.22, 0.22, 0.66];
const BZ = -0.22;
const NZ = 0.46;
const HEAD_H = 0.08;
const SHAFT_H = 0.45;
const NUT_H = 0.1;
const FIT_Y = HEAD_H + NUT_H / 2 + 0.005;
const TOP_Y = HEAD_H + SHAFT_H;
const TEETH_K = 0.04; // 1 mm → 모형 길이
const SHAFT_R = 0.1;

/** 볼트 나사산: 가로로 자른 꼴(V 모양)을 축 둘레로 돌린 홈(나선이 아니라 고리 무늬 — 단순하게 그린 모형) */
function threadGeo(ang: number, pitch: number): THREE.BufferGeometry {
  const P = pitch * TEETH_K * 1.5;
  const depth = Math.min(SHAFT_R * 0.8, (P / 2) / Math.tan((ang * Math.PI) / 360));
  const pts: THREE.Vector2[] = [new THREE.Vector2(SHAFT_R - depth, 0)];
  let y = 0;
  while (y + P <= SHAFT_H + 1e-6) {
    pts.push(new THREE.Vector2(SHAFT_R, y + P / 2), new THREE.Vector2(SHAFT_R - depth, y + P));
    y += P;
  }
  pts.push(new THREE.Vector2(SHAFT_R - depth, SHAFT_H));
  pts.push(new THREE.Vector2(0, SHAFT_H));
  pts.unshift(new THREE.Vector2(0, 0));
  return new THREE.LatheGeometry(pts, 28);
}

/** 육각 너트(축 = y) */
function nutGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 + Math.PI / 6;
    const x = Math.cos(a) * 0.17;
    const y = Math.sin(a) * 0.17;
    if (k === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, SHAFT_R - 0.004, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(s, { depth: NUT_H, bevelEnabled: false, curveSegments: 20 });
  geo.translate(0, 0, -NUT_H / 2);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/** 나사산 단면 그림: 볼트(주황)와 너트(파랑)를 겹쳐 그린다. 같으면 딱 겹치고, 다르면 어긋난다 */
function drawProfile(g: CanvasRenderingContext2D, bolt: [number, number], nut: [number, number], match: boolean): void {
  const W = g.canvas.width;
  const H = g.canvas.height;
  g.fillStyle = '#eef1f3';
  g.fillRect(0, 0, W, H);
  const k = 78; // 1 mm → px
  const line = (spec: [number, number], col: string, w: number, dash: number[], dy: number): void => {
    const [ang, pitch] = spec;
    const P = pitch * k;
    const depth = Math.min(H * 0.62, (P / 2) / Math.tan((ang * Math.PI) / 360));
    g.strokeStyle = col;
    g.lineWidth = w;
    g.setLineDash(dash);
    g.beginPath();
    const y0 = 30 + dy;
    g.moveTo(0, y0 + depth);
    for (let x = 0; x <= W + P; x += P) {
      g.lineTo(x + P / 2, y0);
      g.lineTo(x + P, y0 + depth);
    }
    g.stroke();
    g.setLineDash([]);
  };
  line(bolt, '#e0852a', 7, [], 0);
  line(nut, '#2f78c8', 4, match ? [10, 8] : [], 0);
  g.font = `800 20px ${FONT}`;
  g.textBaseline = 'middle';
  g.fillStyle = '#e0852a';
  g.fillText(`볼트 ${bolt[0]}° · ${bolt[1].toFixed(1)} mm`, 12, H - 34);
  g.fillStyle = '#2f78c8';
  g.fillText(`너트 ${nut[0]}° · ${nut[1].toFixed(1)} mm`, 12, H - 12);
}

type Anim = { part: number; nut: number; bolt: number; res: 'fit' | 'angle' | 'pitch' | 'both'; t: number; dur: number };
const seg = (u: number, a: number, b: number): number => smooth(0, 1, clamp01((u - a) / (b - a)));
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const f = frameC(c, s, tags, SCREW.title, SCREW.part, 1.2);
  const g = f.g;
  const M = c.M;
  const body = new THREE.Group();
  g.add(body);
  // ── 볼트 넷(머리 아래, 정적 한 덩이) ──
  const shafts: THREE.Mesh[] = [];
  const heads: THREE.Mesh[] = [];
  SPEC.forEach(([ang, pitch], i) => {
    const sh = new THREE.Mesh(threadGeo(ang, pitch), M.steel);
    sh.position.set(BX[i]!, HEAD_H, BZ);
    shafts.push(sh);
    const hd = box(M.steelDark, [0.3, HEAD_H, 0.3], [BX[i]!, HEAD_H / 2, BZ]);
    hd.geometry.dispose();
    hd.geometry = new THREE.CylinderGeometry(0.17, 0.17, HEAD_H, 6);
    heads.push(hd);
    tags.add(`${fill(T.boltName, { 글: LETTER[i]! })}`, world(f, [BX[i]!, TOP_Y + 0.2, BZ]), { yaw: s.yaw, color: C_COLOR });
  });
  body.add(...fuseAuto(c, [...shafts, ...heads]));
  // ── 너트 넷(누워 있음, 움직임) ──
  const nutMat = M.brass;
  const nutIM = new THREE.InstancedMesh(nutGeo(), nutMat, 4);
  nutIM.frustumCulled = false;
  body.add(nutIM);
  const dummy = new THREE.Object3D();
  /** 너트 j 의 자리·돌림을 한 번에 그리는 묶음에 적는다 */
  const nuts = NUT_SPEC.map((_, j) => {
    tags.add(fill(T.nutName, { 글: LETTER[j]! }), world(f, [BX[j]!, 0.2, NZ + 0.2]), { yaw: s.yaw, color: C_COLOR });
    return {
      position: { set: (x: number, y: number, z: number) => dummy.position.set(x, y, z) },
      rotation: { set: (x: number, y: number, z: number) => dummy.rotation.set(x, y, z) },
      commit: () => {
        dummy.updateMatrix();
        nutIM.setMatrixAt(j, dummy.matrix);
        nutIM.instanceMatrix.needsUpdate = true;
      }
    };
  });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.9, depthTest: false });
  const boltRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.008, 6, 32), ringMat);
  boltRing.rotation.x = -Math.PI / 2;
  const nutRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.008, 6, 32), ringMat);
  nutRing.rotation.x = -Math.PI / 2;
  boltRing.renderOrder = nutRing.renderOrder = 5;
  body.add(boltRing, nutRing);

  const marker = new Marker(0.2);
  const tl = new Timeline();
  // ── 상태 ──
  let easy = true;
  let demo = false;
  let selBolt = 0;
  let selNut = 0;
  const boltOn: (number | null)[] = [null, null, null, null]; // 볼트 i 에 끼운 너트
  const nutOn: (number | null)[] = [null, null, null, null];
  let anim: Anim | null = null;
  let tried = false;
  let fast = 1;
  let ui: {
    res: ReturnType<typeof resultLine>;
    bolts: ReturnType<typeof pickRow>;
    nuts: ReturnType<typeof pickRow>;
    cv: HTMLCanvasElement;
    why: HTMLElement;
    found: HTMLElement;
    btns: HTMLButtonElement[];
  } | null = null;

  const found = (): number => boltOn.filter((v) => v !== null).length;
  const clue = (sp: [number, number]): string => ` · ${fill(T.clue, { 각: sp[0], 피치: sp[1].toFixed(1) })}`;
  const paint = (): void => {
    if (!ui) return;
    ui.bolts.btns.forEach((b, i) => {
      b.textContent = fill(T.boltName, { 글: LETTER[i]! }) + (easy ? clue(SPEC[i]!) : '') + (boltOn[i] !== null ? ' ✓' : '');
      b.disabled = boltOn[i] !== null;
      b.classList.toggle('used', boltOn[i] !== null);
    });
    ui.nuts.btns.forEach((b, j) => {
      b.textContent = fill(T.nutName, { 글: LETTER[j]! }) + (easy ? clue(SPEC[NUT_SPEC[j]!]!) : '') + (nutOn[j] !== null ? ' ✓' : '');
      b.disabled = nutOn[j] !== null;
      b.classList.toggle('used', nutOn[j] !== null);
    });
    ui.bolts.setSel(selBolt);
    ui.nuts.setSel(selNut);
    ui.found.textContent = fill(T.found, { 수: found() });
    ui.btns.forEach((b) => (b.disabled = !!anim));
    const show = easy || tried;
    ui.cv.style.display = show ? '' : 'none';
    if (show) drawProfile(ui.cv.getContext('2d')!, SPEC[selBolt]!, SPEC[NUT_SPEC[selNut]!]!, SPEC[selBolt]![0] === SPEC[NUT_SPEC[selNut]!]![0] && SPEC[selBolt]![1] === SPEC[NUT_SPEC[selNut]!]![1]);
  };
  const resetRun = (): void => {
    tl.cancel();
    demo = false;
    anim = null;
    tried = false;
    boltOn.fill(null);
    nutOn.fill(null);
    selBolt = 0;
    selNut = 0;
    marker.hide();
    if (ui) {
      ui.res.set('', '');
      ui.why.textContent = '';
    }
    paint();
  };
  const tryPair = (bi: number, nj: number): void => {
    if (anim || !ui || boltOn[bi] !== null || nutOn[nj] !== null) return;
    selBolt = bi;
    selNut = nj;
    const b = SPEC[bi]!;
    const n = SPEC[NUT_SPEC[nj]!]!;
    const sameA = b[0] === n[0];
    const sameP = b[1] === n[1];
    const res = sameA && sameP ? 'fit' : !sameA && !sameP ? 'both' : !sameA ? 'angle' : 'pitch';
    marker.hide();
    tried = true;
    if (!demo) ui.res.set('', '');
    anim = { part: nj, nut: nj, bolt: bi, res, t: 0, dur: res === 'fit' ? 3.2 : 3.4 };
    paint();
  };
  const finish = (a: Anim): void => {
    if (!ui) return;
    const b = SPEC[a.bolt]!;
    const n = SPEC[NUT_SPEC[a.nut]!]!;
    marker.hide();
    if (a.res === 'fit') {
      boltOn[a.bolt] = a.nut;
      nutOn[a.nut] = a.bolt;
      ui.why.textContent = '';
      if (found() >= 4) ui.res.set('ok', `${T.ok} ${T.okFactory}`);
      else ui.res.set('info', T.okFactory);
      selBolt = Math.max(0, boltOn.findIndex((v) => v === null));
      selNut = Math.max(0, nutOn.findIndex((v) => v === null));
    } else {
      ui.res.set('bad', a.res === 'both' ? T.failBoth : a.res === 'angle' ? T.failAngle : T.failPitch);
      ui.why.textContent = [a.res !== 'pitch' ? fill(T.angleOf, { 너트: n[0], 볼트: b[0] }) : '', a.res !== 'angle' ? fill(T.pitchOf, { 너트: n[1].toFixed(1), 볼트: b[1].toFixed(1) }) : ''].filter(Boolean).join(' ');
    }
    paint();
  };
  const startDemo = (): void => {
    resetRun();
    demo = true;
    ui?.res.set('info', T.demo);
    tl.add(0.4, () => tryPair(0, 0)); // 각도·피치 모두 다름
    tl.add(3.9, () => tryPair(0, 3)); // 피치만 다름
    tl.add(3.9, () => tryPair(0, 1)); // 맞음
    tl.add(3.7, () => tryPair(1, 3));
    tl.add(3.7, () => tryPair(2, 2));
    tl.add(3.7, () => tryPair(3, 0));
    tl.add(3.8, () => {
      demo = false;
      paint();
    });
  };

  const view = { pos: world(f, [0.3, 1.55, 3.1]), target: world(f, [0.3, 0.3, 0.0]) };
  const exp = new Exp({
    title: SCREW.title,
    line: SCREW.line,
    desc: SCREW.desc,
    view,
    orbit: [1.0, 4.2],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, T.easy, T.normal, (e) => {
        easy = e;
        paint();
      });
      p.text(T.how);
      sec(p.body, T.makers[0]!);
      const bolts = pickRow(p.body, ['', '', '', ''], (i) => {
        if (anim || boltOn[i] !== null) return;
        selBolt = i;
        paint();
      });
      sec(p.body, T.makers[1]!);
      const nutsRow = pickRow(p.body, ['', '', '', ''], (j) => {
        if (anim || nutOn[j] !== null) return;
        selNut = j;
        paint();
      });
      const cv = el('canvas', 'mc-cv');
      cv.width = 700;
      cv.height = 200;
      p.body.appendChild(cv);
      const why = el('p', 'mk-exp-note');
      p.body.appendChild(why);
      const foundEl = el('p', 'mc-count');
      p.body.appendChild(foundEl);
      const btns = row(p.body, [[T.put, () => (demo ? undefined : tryPair(selBolt, selNut)), true]]);
      const res = resultLine(p.body);
      row(p.body, [
        [UI.demo, startDemo],
        [UI.reset, resetRun]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl('bigger'));
      p.body.appendChild(n);
      ui = { res, bolts, nuts: nutsRow, cv, why, found: foundEl, btns };
      resetRun();
      setHook('__mcC', hook);
    },
    after: (_x, p) => infoInto(p, STATIONS[SCREW.id], C_COLOR),
    exit: () => {
      resetRun();
      ui = null;
      setHook('__mcC', null);
    }
  });
  const hook = {
    get fast() {
      return fast;
    },
    set fast(v: number) {
      fast = v;
    },
    state: () => ({ id: SCREW.id, easy, demo, selBolt, selNut, found: found(), busy: !!anim, kind: ui?.res.kind() ?? '', text: ui?.res.el.textContent ?? '', why: ui?.why.textContent ?? '' })
  };
  c.kit.station({ id: SCREW.id, title: SCREW.title, pos: [s.pos[0] + f.fx * 1.3, s.pos[1] + f.fz * 1.3], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: f.top + 1.5, experience: exp, desc: SCREW.desc });

  const nutPose = (j: number, a: Anim | null): void => {
    const m = nuts[j]!;
    const on = nutOn[j];
    if (on !== null && !(a && a.nut === j)) {
      m.position.set(BX[on!]!, FIT_Y, BZ);
      m.rotation.set(0, 0, 0);
      m.commit();
      return;
    }
    if (!a || a.nut !== j) {
      m.position.set(BX[j]!, NUT_H / 2, NZ);
      m.rotation.set(0, 0, 0);
      m.commit();
      return;
    }
    const u = a.t / a.dur;
    const bx = BX[a.bolt]!;
    const nx = BX[j]!;
    const fit = a.res === 'fit';
    const hover = TOP_Y + 0.3;
    const jam = a.res === 'angle' || a.res === 'both' ? TOP_Y + NUT_H / 2 + 0.004 : TOP_Y - 0.17;
    const lift = seg(u, 0, 0.14);
    const move = seg(u, 0.14, 0.3);
    let x = mix(nx, bx, move);
    let z = mix(NZ, BZ, move);
    let y = mix(NUT_H / 2, hover, lift);
    let ry = 0;
    if (fit) {
      const d = seg(u, 0.3, 0.88);
      y = mix(y, FIT_Y, d);
      ry = -d * Math.PI * 2 * 7;
    } else {
      const d = seg(u, 0.3, 0.5);
      y = mix(y, jam, d);
      ry = -d * Math.PI * (a.res === 'pitch' ? 2.5 : 0.5);
      const wob = seg(u, 0.5, 0.66) * (1 - seg(u, 0.62, 0.68));
      ry += Math.sin(a.t * 30) * 0.12 * wob;
      x += Math.sin(a.t * 40) * 0.006 * wob;
      const up = seg(u, 0.68, 0.8);
      const back = seg(u, 0.8, 0.92);
      const down = seg(u, 0.92, 1);
      y = mix(y, hover, up);
      x = mix(x, nx, back);
      z = mix(z, NZ, back);
      y = mix(y, NUT_H / 2, down);
      ry = mix(ry, 0, down);
    }
    m.position.set(x, y, z);
    m.rotation.set(0, ry, 0);
    m.commit();
  };

  return {
    update(dt0, t) {
      const dt = dt0 * fast;
      tl.update(dt);
      marker.update(t);
      if (anim) {
        anim.t += dt;
        const u = anim.t / anim.dur;
        if (anim.res !== 'fit' && u > 0.5 && u < 0.7) {
          const jy = anim.res === 'pitch' ? TOP_Y - 0.17 : TOP_Y + NUT_H / 2;
          marker.at(body, [BX[anim.bolt]!, jy, BZ + 0.12], 0);
        } else marker.hide();
        if (anim.t >= anim.dur) {
          const d = anim;
          anim = null;
          nuts.forEach((_, j) => nutPose(j, null));
          finish(d);
        }
      }
      nuts.forEach((_, j) => nutPose(j, anim));
      const rs = !anim && !!ui;
      boltRing.visible = rs && boltOn[selBolt] === null;
      nutRing.visible = rs && nutOn[selNut] === null;
      boltRing.position.set(BX[selBolt]!, 0.006, BZ);
      nutRing.position.set(BX[selNut]!, 0.006, NZ);
    },
    dispose() {
      setHook('__mcC', null);
      nutIM.geometry.dispose();
      nutIM.dispose();
    }
  };
}
