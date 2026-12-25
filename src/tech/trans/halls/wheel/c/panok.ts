// wheel-panokseon 판옥선의 짜임(작업자 c/) — 네모 받침 위 물 띠에 판옥선 모형(바닥이 평평한 몸통 · 바깥판 일곱 줄 · 아래층 갑판 · 노 구멍과 노 · 위층 갑판 · 여장 · 누각)과 빈 뗏목 과녁.
// 체험 「뗏목 맞히기」(docs/tech-values-trans-panok.md): ① 위층 갑판의 화포 자리에 천자총통 놓기 ② 아래층 노를 왼쪽·오른쪽 따로 저어 뱃머리를 뗏목 쪽으로 돌리기(모형의 규칙: 한쪽은 앞으로·한쪽은 뒤로 저으면 제자리에서 돌아요)
// ③ 쏘기 → 대장군전이 날아감. 사람·피·불·연기 없음. 갈래: failGun / failHeading / failSide(한쪽 노만 저었음) / failFar / success.
// 거리·각도는 체험용 숫자. 뱃머리는 −z(보는 사람 반대쪽, 사람이 배 뒤에서 보는 꼴). 검증 훅 window.__whPanok.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type TagBag, Exp, addStation, plinthFor, light, rigid, tag, el, btn, resultLine, levelRow, infoInto, setHook, photoOnStand, ease, C_COLOR } from '../common';
import { PANOK, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { Frame, Pin, box } from './kit';

const DEG = Math.PI / 180;
const STEP = 12 * DEG;
const MOVE = 0.03;
const RANGE = 1.5;
const TOL = 9 * DEG;
const RAFT: [number, number] = [0.55, -0.38];
const START: [number, number] = [-0.35, 0.28];
/** 평평한 바닥 판옥선의 바닥 모양(x 폭 · y 길이, 뱃머리가 +y) */
const PLAN: [number, number][] = [
  [-0.1, 0.4],
  [0, 0.55],
  [0.1, 0.4],
  [0.17, 0.25],
  [0.17, -0.45],
  [0.14, -0.55],
  [-0.14, -0.55],
  [-0.17, -0.45],
  [-0.17, 0.25]
];

function shapeOf(sc: number): THREE.Shape {
  const s = new THREE.Shape();
  PLAN.forEach(([x, y], i) => (i ? s.lineTo(x * sc, y * sc) : s.moveTo(x * sc, y * sc)));
  s.closePath();
  return s;
}
/** 판(윗면 높이 y + h, 두께 h)과 테두리 판(ring) */
function plate(sc: number, h: number, y: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shapeOf(sc), { depth: h, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  return g;
}
function ring(out: number, inn: number, h: number, y: number): THREE.BufferGeometry {
  const s = shapeOf(out);
  const hole = new THREE.Path();
  PLAN.forEach(([x, yy], i) => (i ? hole.lineTo(x * inn, yy * inn) : hole.moveTo(x * inn, yy * inn)));
  hole.closePath();
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  return g;
}

export function buildPanok(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowC);
  const fr = new Frame(c, s, top);
  const wy = top + 0.045; // 물 윗면
  fr.plaque(tags, PANOK.title, PANOK.part, 0.8 + 0.012, C_COLOR);
  fr.stat.add(box(2.4, 0.045, 1.2, M.water, 0, top + 0.0225, 0));
  fr.bake();

  // ───── 배(뱃머리 −z) ─────
  const ship = new THREE.Group();
  fr.root.add(ship);
  const body = new THREE.Group();
  const mk = (g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh => new THREE.Mesh(g, m);
  body.add(mk(plate(1, 0.03, 0), M.woodDark)); // 바닥판(저판)
  for (let k = 0; k < 7; k++) body.add(mk(ring(1 + 0.01 * k, 1 + 0.01 * k - 0.1, 0.04, 0.03 + 0.04 * k), k % 2 ? M.woodLight : M.wood)); // 바깥판 일곱 줄
  body.add(mk(plate(0.96, 0.02, 0.31), M.ash)); // 아래층 갑판
  body.add(mk(ring(0.9, 0.84, 0.13, 0.33), M.wood)); // 두 갑판 사이 판옥(노 젓는 층)
  body.add(mk(plate(0.92, 0.02, 0.46), M.woodLight)); // 위층 갑판
  body.add(mk(ring(0.92, 0.88, 0.035, 0.48), M.woodDark)); // 여장(난간)
  body.add(box(0.2, 0.12, 0.26, M.wood, 0, 0.54, 0.16), box(0.24, 0.02, 0.3, M.red, 0, 0.61, 0.16)); // 누각
  // 노 구멍(어두운 점)
  for (const sg of [-1, 1]) for (let k = 0; k < 5; k++) body.add(box(0.012, 0.035, 0.05, M.ironDark, sg * 0.154, 0.4, -0.3 + k * 0.14));
  // 화포 자리 표시(위층 갑판 뱃머리 쪽 바닥의 네모)
  const slotMark = new THREE.Object3D();
  slotMark.position.set(0, 0.52, -0.36);
  body.add(box(0.12, 0.004, 0.2, M.glowC, 0, 0.485, -0.36));
  rigid([body]);
  ship.add(body, slotMark);

  // 노(왼쪽 −x · 오른쪽 +x): 한 쪽 다섯 자루를 한 메시로, 저을 때 앞뒤로 미끄러진다
  const oarSet: THREE.Group[] = [];
  for (const sg of [-1, 1]) {
    const g = new THREE.Group();
    for (let k = 0; k < 5; k++) {
      const o = new THREE.Group();
      o.add(box(0.36, 0.012, 0.012, M.woodLight, sg * 0.18, 0, 0), box(0.09, 0.006, 0.04, M.ash, sg * 0.38, 0, 0));
      o.position.set(sg * 0.15, 0.4, -0.3 + k * 0.14);
      o.rotation.z = -sg * 0.82;
      g.add(o);
    }
    rigid([g]);
    ship.add(g);
    oarSet.push(g);
  }

  // 천자총통(놓기 전에는 숨김) — 받침 틀 + 큰 통
  const gun = new THREE.Group();
  gun.position.set(0, 0.5, -0.36);
  gun.add(box(0.1, 0.03, 0.17, M.woodDark, 0, 0.015, 0.0), new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.24, 12), M.ironDark));
  gun.children[1]!.rotation.x = Math.PI / 2;
  gun.children[1]!.position.set(0, 0.05, -0.04);
  rigid([gun]);
  gun.visible = false;
  ship.add(gun);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.55, -0.5);
  ship.add(muzzle);

  // 안내 선(쉬움)
  const guideMat = c.P.get('wh:guide', () => new THREE.MeshBasicMaterial({ color: 0xffd34a, transparent: true, opacity: 0.8 }));
  const guide = box(0.012, 0.004, 0.75, guideMat, 0, 0.5, -0.55 - 0.375);
  ship.add(guide);

  // 빈 뗏목(과녁): 통나무 다섯 + 가로대 + 붉은 깃대
  const raft = new THREE.Group();
  raft.position.set(RAFT[0], wy, RAFT[1]);
  for (let k = 0; k < 5; k++) {
    const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.26, 8).rotateZ(Math.PI / 2), M.woodLight);
    lg.position.set(0, 0.01, -0.06 + k * 0.03);
    raft.add(lg);
  }
  raft.add(box(0.02, 0.012, 0.18, M.woodDark, -0.08, 0.04, 0), box(0.02, 0.012, 0.18, M.woodDark, 0.08, 0.04, 0), box(0.008, 0.16, 0.008, M.oak, 0, 0.1, 0), box(0.07, 0.05, 0.004, M.red, 0.035, 0.16, 0));
  rigid([raft]);
  c.kit.root.add(raft);
  raft.position.set(...fr.W(RAFT[0], wy, RAFT[1]));
  raft.rotation.y = s.yaw;

  // 대장군전(화살) + 물보라 고리
  const arrow = new THREE.Group();
  arrow.add(box(0.16, 0.01, 0.01, M.woodLight, 0, 0, 0), box(0.03, 0.016, 0.016, M.iron, 0.095, 0, 0));
  rigid([arrow]);
  arrow.visible = false;
  fr.root.add(arrow);
  const splash = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.004, 6, 24), foamM(c));
  splash.rotation.x = Math.PI / 2;
  splash.visible = false;
  fr.root.add(splash);

  // 이름표(따라다님)
  const pUpper = new Pin(fr, PANOK.labels.upper, ship, C_COLOR, 0.06, 0.76, 0);
  const pLower = new Pin(fr, PANOK.labels.lower, ship, C_COLOR, 0.06, 0.28, 0.42);
  const pOar = new Pin(fr, PANOK.labels.oar, ship, C_COLOR, 0.06, 0.1, 0.5);
  const pGun = new Pin(fr, PANOK.labels.gun, slotMark, C_COLOR, 0.06, 0.16, 0);
  const pCheon = new Pin(fr, PANOK.labels.cheonja, slotMark, C_COLOR, 0.06, 0.16, 0);
  const pPara = new Pin(fr, PANOK.labels.parapet, ship, C_COLOR, 0.055, 0.5, -0.38);
  const tRaft = tag(PANOK.labels.raft, 0.06, C_COLOR);
  tRaft.position.set(RAFT[0], wy + 0.28, RAFT[1]);
  fr.root.add(tRaft);
  pCheon.visible = false;

  photoOnStand(c, s, 0, top + 0.78, -0.98, 1.0, 0);
  light(c, fr.W(0, 5.4, 2.2), fr.W(0, top, 0), { intensity: 150, angle: 0.36 });

  // ───── 상태 ─────
  const E = PANOK.exp;
  let easy = true;
  let fast = 1;
  let placed = false;
  let px = START[0];
  let pz = START[1];
  let hd = 0;
  let tx = px;
  let tz = pz;
  let th = hd;
  let nL = 0;
  let nR = 0;
  const anim = [{ t: 9, dir: 1 }, { t: 9, dir: 1 }];
  let flight: { t: number; a: THREE.Vector3; b: THREE.Vector3; hit: boolean; kind: string } | null = null;
  let hitT = 9;
  let splashT = 9;
  let gunDrop = 1;
  let outcome = '';
  let result = '';
  let demoQ: [number, () => void][] = [];
  let demoT = 0;
  let ui: { res: ReturnType<typeof resultLine>; place: HTMLButtonElement; fire: HTMLButtonElement } | null = null;
  const tmp = new THREE.Vector3();

  const geom = (): { err: number; dist: number } => {
    const dx = RAFT[0] - px;
    const dz = RAFT[1] - pz;
    const dist = Math.hypot(dx, dz);
    const bx = -Math.sin(hd);
    const bz = -Math.cos(hd);
    const ang = Math.atan2(bx * dz - bz * dx, bx * dx + bz * dz);
    return { err: Math.abs(ang), dist };
  };

  const stroke = (side: 0 | 1, dir: 1 | -1): void => {
    // side 0 왼쪽 · 1 오른쪽. 왼쪽 앞/오른쪽 뒤 → 뱃머리가 오른쪽(heading 음수)
    const turn = (side === 0 ? -dir : dir) * STEP;
    th += turn;
    tx += -Math.sin(th) * MOVE * dir;
    tz += -Math.cos(th) * MOVE * dir;
    tx = Math.max(-1.0, Math.min(1.0, tx));
    tz = Math.max(-0.45, Math.min(0.45, tz));
    if (side === 0) nL++;
    else nR++;
    anim[side] = { t: 0, dir };
  };

  const reset = (): void => {
    placed = false;
    px = tx = START[0];
    pz = tz = START[1];
    hd = th = 0;
    nL = nR = 0;
    flight = null;
    outcome = '';
    result = '';
    demoQ = [];
    gun.visible = false;
    arrow.visible = false;
    splash.visible = false;
    hitT = 9;
    ui?.res.set('', '');
    paint();
  };

  const paint = (): void => {
    if (!ui) return;
    ui.place.disabled = placed;
    ui.place.classList.toggle('wh-on', placed);
  };

  const place = (): void => {
    if (placed) return;
    placed = true;
    gunDrop = 0;
    gun.visible = true;
    paint();
  };

  const fire = (): void => {
    if (flight) return;
    if (!placed) {
      outcome = 'failGun';
      result = E.failGun;
      ui?.res.set('bad', E.failGun);
      return;
    }
    const { err, dist } = geom();
    ship.updateMatrixWorld(true);
    muzzle.getWorldPosition(tmp);
    const a = fr.root.worldToLocal(tmp.clone());
    let kind = 'success';
    if (err > TOL) kind = (nL > 0) !== (nR > 0) ? 'failSide' : 'failHeading';
    else if (dist > RANGE) kind = 'failFar';
    const b = new THREE.Vector3();
    if (kind === 'success') b.set(RAFT[0], wy + 0.05, RAFT[1]);
    else {
      const L = Math.min(Math.max(dist, 0.6), kind === 'failFar' ? RANGE : 1.1);
      b.set(Math.max(-1.1, Math.min(1.1, px - Math.sin(hd) * L)), wy, Math.max(-0.56, Math.min(0.56, pz - Math.cos(hd) * L)));
    }
    flight = { t: 0, a, b, hit: kind === 'success', kind };
    arrow.visible = true;
    outcome = '';
    ui?.res.set('', '');
  };

  const exp = new Exp({
    title: PANOK.title,
    line: PANOK.line,
    desc: PANOK.desc,
    // 배 뒤 오른쪽 위에서 비스듬히 내려다본다(위층 갑판의 화포 자리와 뗏목이 함께 보이고 왼쪽·오른쪽 노가 화면과 같다)
    view: { pos: fr.W(0.75, top + 2.05, 1.85), target: fr.W(0, top + 0.15, -0.08) },
    orbit: [1.2, 5],
    build: (_x: ExperienceCtx, pp: ExpPanel) => {
      easy = true;
      pp.text(E.how);
      levelRow(pp, E.easy, E.normal, (e) => {
        easy = e;
      });
      const r0 = el('div', 'wh-row');
      pp.body.appendChild(r0);
      const bPlace = btn(r0, E.place, place);
      const g = el('div', 'wh-grid2');
      pp.body.appendChild(g);
      const sides: [0 | 1, 1 | -1][] = [[0, 1], [0, -1], [1, 1], [1, -1]];
      E.strokes.forEach((t, i) => btn(g, t, () => stroke(sides[i]![0], sides[i]![1])));
      const r1 = el('div', 'wh-row');
      pp.body.appendChild(r1);
      const bFire = btn(r1, E.fire, fire, true);
      btn(r1, UI.demo, () => {
        reset();
        demoQ = [
          [0.3, place],
          [1.2, () => stroke(0, 1)],
          [1.2, () => stroke(1, -1)],
          [1.0, () => stroke(0, 1)],
          [0.0, () => stroke(1, -1)],
          [1.8, fire]
        ];
        demoT = 0;
        ui?.res.set('info', E.demo);
      });
      btn(r1, UI.reset, reset);
      const chip = el('p', 'mk-exp-note', E.size);
      pp.body.appendChild(chip);
      const res = resultLine(pp.body);
      ui = { res, place: bPlace, fire: bFire };
      reset();
      setHook('__whPanok', hook);
    },
    after: (_x, pp) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'), ' ', noteEl('size'));
      pp.body.appendChild(n);
      pp.text(PANOK.photoNote, 'mk-exp-note');
      infoInto(pp, { ...STATIONS[s.id], desc: [] }, C_COLOR);
    },
    exit: () => {
      ui = null;
      setHook('__whPanok', null);
      reset();
    }
  });

  const hook = {
    state: () => ({ placed, headingDeg: +(hd / DEG).toFixed(1), x: +px.toFixed(2), z: +pz.toFixed(2), nL, nR, ...geomDeg(), outcome, result, flying: !!flight }),
    set fast(v: number) {
      fast = v;
    },
    place,
    stroke,
    fire,
    reset
  };
  const geomDeg = (): { errDeg: number; dist: number } => {
    const g = geom();
    return { errDeg: +(g.err / DEG).toFixed(1), dist: +g.dist.toFixed(2) };
  };

  addStation(c, { id: s.id, title: PANOK.title, pos: [fr.W(0, 0, 1.3)[0], fr.W(0, 0, 1.3)[2]], exp, reach: 2.6, bubbleY: top + 1.2, verb: '뗏목 맞히기' });

  return {
    update(dt, t) {
      const d = Math.min(dt, 0.05) * fast;
      if (demoQ.length) {
        demoT += d;
        if (demoT >= demoQ[0]![0]) {
          const [, f] = demoQ.shift()!;
          demoT = 0;
          f();
        }
      }
      // 배 자세
      px = ease(px, tx, d, 5);
      pz = ease(pz, tz, d, 5);
      hd = ease(hd, th, d, 5);
      ship.position.set(px, wy - 0.06 + Math.sin(t * 2) * 0.003, pz);
      ship.rotation.y = hd;
      // 노
      for (let i = 0; i < 2; i++) {
        const a = anim[i]!;
        a.t += d;
        oarSet[i]!.position.z = a.t < 0.5 ? a.dir * -0.05 * Math.sin((Math.PI * a.t) / 0.5) : 0;
      }
      // 총통 놓기
      if (gunDrop < 1) {
        gunDrop = Math.min(1, gunDrop + d * 3);
        gun.position.y = 0.5 + (1 - gunDrop) * 0.2;
      }
      pGun.visible = !placed;
      pCheon.visible = placed;
      guide.visible = easy;
      // 날아가는 화살
      if (flight) {
        flight.t += d / 0.9;
        const u = Math.min(1, flight.t);
        arrow.position.lerpVectors(flight.a, flight.b, u);
        arrow.position.y += 0.22 * Math.sin(Math.PI * u);
        const nx = flight.b.x - flight.a.x;
        const nz = flight.b.z - flight.a.z;
        arrow.rotation.set(0, Math.atan2(-nz, nx), -0.4 * Math.cos(Math.PI * u));
        if (flight.t >= 1) {
          arrow.visible = false;
          const k = flight.kind;
          if (flight.hit) hitT = 0;
          else {
            splash.position.copy(flight.b);
            splash.position.y = wy + 0.005;
            splash.visible = true;
            splashT = 0;
          }
          outcome = k;
          result = (E as unknown as Record<string, string>)[k === 'success' ? 'success' : k]!;
          ui?.res.set(k === 'success' ? 'ok' : 'bad', result);
          flight = null;
        }
      }
      if (hitT < 1) {
        hitT += d / 0.8;
        raft.rotation.z = 0.2 * Math.sin(hitT * 18) * (1 - hitT);
      } else raft.rotation.z = 0;
      if (splash.visible) {
        splashT += d;
        splash.scale.setScalar(1 + splashT * 3);
        if (splashT > 0.6) splash.visible = false;
      }
      for (const p of [pUpper, pLower, pOar, pGun, pCheon, pPara]) p.update();
    },
    dispose() {
      setHook('__whPanok', null);
    }
  };
}

function foamM(c: Ctx): THREE.Material {
  return c.P.get('wh:foam', () => new THREE.MeshStandardMaterial({ color: 0xe9f4fb, roughness: 0.6 }));
}
