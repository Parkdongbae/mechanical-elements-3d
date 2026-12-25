// steam-rainhill 「레인힐 시험과 로켓호」 — 네모 받침 위: 뒤쪽에 로켓호 단면 모형(속이 비치는 보일러 통 + 가는 연기 관 25개, 화실, 비스듬한 실린더,
// 막대로 크랭크를 돌리는 큰 바퀴, 굴뚝의 증기), 앞쪽에 시험 길 두 줄(갑·을 연습용 기관차). 단순하게 그린 모형(크기 근거 없음). 값 표 T1-114 ~ T1-128.
// 체험 둘(창 위 고르기):
//   「기관차 고르기」: 갑·을을 같은 길에서 달려 보고(표가 채워짐) 하나를 고른다. 갑 → failFast, 을 → success + 로켓호 카드.
//   「로켓호의 보일러」: 관의 수(1~25)와 굴뚝 증기 뿜기. 관이 한두 개 → failFew, 증기를 안 뿜음 → failNoBlast, 25개 + 뿜기 → success.
//   로켓호 증기 뿜기는 J-01 한 문장만 쓴다(더 달리면 더 세지는 되먹임 이야기는 쓰지 않는다).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { type Ctx, type Part, type TagBag, Exp, ensureCss, el, resultLine, infoInto, light, plinthFor, ease, B_COLOR, GAS } from '../common';
import { RAINHILL, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { BOX, CYL, pc, bakeMesh, instanced, unitRod, wheelPieces, stage, put, bar, legend, tabs, levelsIn, btn, ensureBCss } from './kit';

const R = RAINHILL;
const zR = -0.3; // 로켓호 놓인 줄(받침 지역 좌표)
const LANE_Z = [0.3, 0.62];
const X0 = -1.0;
const X1 = 1.0;

/** 가는 관 25개의 자리(굴 단면의 y,z) — 한가운데 1 + 6 + 12 + 6 */
const TUBES: [number, number][] = (() => {
  const out: [number, number][] = [[0, 0]];
  for (const [n, r] of [
    [6, 0.04],
    [12, 0.08],
    [6, 0.115]
  ] as const) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (r > 0.1 ? 0.5 : 0);
      out.push([Math.sin(a) * r, Math.cos(a) * r]);
    }
  }
  return out;
})();

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowB);
  const M = c.M;
  const { st, mv } = stage(c, s, top);

  // ── 움직이지 않는 것(로켓호 몸) ──
  const barrelY = 0.52;
  const wy = 0.27;
  const bx = 0.2; // 통 가운데 x
  // 속이 비치는 보일러 통 + 쇠띠
  put(st, new THREE.CylinderGeometry(0.15, 0.15, 1.1, 32, 1, true), M.glass, bx, barrelY, zR, 0, 0, Math.PI / 2);
  for (const bxx of [-0.34, 0.2, 0.74]) put(st, new THREE.TorusGeometry(0.152, 0.012, 6, 28), M.brass, bxx, barrelY, zR, 0, Math.PI / 2, 0);
  // 통 앞 뚜껑(굴뚝 쪽, 작은 그릇 꼴)과 굴뚝
  put(st, CYL(0.15, 0.03, 28), M.brass, 0.745, barrelY, zR, 0, 0, Math.PI / 2);
  put(st, CYL(0.045, 0.4, 14), M.ironDark, 0.66, barrelY + 0.34, zR);
  put(st, CYL(0.062, 0.05, 14, 0.045), M.ironDark, 0.66, barrelY + 0.55, zR);
  // 화실(두 겹 판 사이에 물 — 바깥 판은 구리빛, 안쪽 불빛 창)
  put(st, BOX(0.4, 0.62, 0.4), M.copper, -0.54, 0.62, zR);
  put(st, BOX(0.28, 0.1, 0.02), M.fire, -0.54, 0.45, zR + 0.205);
  put(st, BOX(0.42, 0.04, 0.42), M.brassDark, -0.54, 0.95, zR);
  // 비스듬한 실린더(양옆)
  const D = new THREE.Vector2(Math.cos(-Math.PI / 6), Math.sin(-Math.PI / 6));
  const A = new THREE.Vector2(-0.36, 0.55);
  for (const sz of [-1, 1]) {
    const mid = A.clone().addScaledVector(D, 0.15);
    put(st, CYL(0.05, 0.3, 14), M.ironDark, mid.x, mid.y, zR + sz * 0.235, 0, 0, -Math.PI * (2 / 3));
  }
  // 굴대(앞뒤)와 시험 길(두 줄)
  put(st, CYL(0.015, 0.46, 8), M.iron, 0.45, wy, zR, Math.PI / 2, 0, 0);
  put(st, CYL(0.012, 0.46, 8), M.iron, -0.52, 0.13, zR, Math.PI / 2, 0, 0);
  for (const lz of LANE_Z) {
    for (const dz of [-0.08, 0.08]) put(st, BOX(2.3, 0.025, 0.025), M.rail, 0, 0.03, lz + dz);
    for (let sx = -1.1; sx <= 1.12; sx += 0.2) put(st, BOX(0.05, 0.02, 0.24), M.sleeper, sx, 0.01, lz);
  }
  // 로켓호 밑 레일
  for (const dz of [-0.2, 0.2]) put(st, BOX(2.1, 0.025, 0.03), M.rail, 0, 0.0125, zR + dz);
  for (let sx = -0.95; sx <= 0.96; sx += 0.19) put(st, BOX(0.06, 0.02, 0.34), M.sleeper, sx, 0.01, zR);
  // 도착 선(체크 무늬 띠)
  for (let i = 0; i < 6; i++) put(st, BOX(0.05, 0.004, 0.09), i % 2 ? M.white : M.coal, X1 + 0.1, 0.022, 0.2 + i * 0.09 + 0.04);

  // ── 움직이는 것 ──
  const rocket = new THREE.Group();
  rocket.position.set(0, 0, zR);
  mv.add(rocket);
  const wheels = instanced(c, wheelPieces(0.27, 0.03, 0x2c2f2d, 0xd9a441, { pin: 0xb8bcc0, pinAt: 0.09, pinLen: 0.08 }), 4, 0.5, 0.5);
  rocket.add(wheels);
  // 피스톤 막대(0)와 연결 막대(1) — 같은 모양을 두 번 그린다
  const rods = instanced(c, unitRod([{ x: 0, z: -0.235, r: 0.014, color: 0xb8bcc0 }, { x: 0, z: 0.235, r: 0.014, color: 0xb8bcc0 }]), 2, 0.8, 0.35);
  rocket.add(rods);
  const rd = new THREE.Object3D();
  const setRodI = (i: number, ax: number, ay: number, bx: number, by: number): void => {
    rd.position.set(ax, ay, 0);
    rd.rotation.set(0, 0, Math.atan2(by - ay, bx - ax) - Math.PI / 2);
    rd.scale.set(1, Math.hypot(bx - ax, by - ay), 1);
    rd.updateMatrix();
    rods.setMatrixAt(i, rd.matrix);
  };
  // 피스톤(몸통 안 판) — 막대 끝에 같이 움직이는 작은 판
  const tubeMat = new THREE.MeshStandardMaterial({ color: 0xc87a45, metalness: 0.7, roughness: 0.35, emissive: 0xff6a20, emissiveIntensity: 0 });
  const tubes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.013, 0.013, 1.0, 8).rotateZ(Math.PI / 2), tubeMat, TUBES.length);
  tubes.frustumCulled = false;
  const tm = new THREE.Matrix4();
  TUBES.forEach(([ty, tz], i) => {
    tm.makeTranslation(bx, barrelY + ty, tz);
    tubes.setMatrixAt(i, tm);
  });
  tubes.instanceMatrix.needsUpdate = true;
  rocket.add(tubes);
  const puffs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 10, 8), M.steamMat, 8);
  puffs.frustumCulled = false;
  rocket.add(puffs);
  // 갑·을 연습용 기관차(둘 다 같은 길에서 달린다)
  const racer = (col: number): THREE.Mesh =>
    bakeMesh(c, [
      pc(BOX(0.3, 0.07, 0.13), 0x2c2f2d, 0, 0.09, 0),
      pc(CYL(0.052, 0.2, 14), col, 0.04, 0.16, 0, 0, 0, Math.PI / 2),
      pc(CYL(0.02, 0.1, 10), 0x26282a, 0.12, 0.25, 0),
      pc(BOX(0.1, 0.1, 0.12), col, -0.1, 0.16, 0),
      pc(CYL(0.035, 0.03, 10), 0xb8bcc0, -0.05, 0.05, 0.075, Math.PI / 2, 0, 0),
      pc(CYL(0.035, 0.03, 10), 0xb8bcc0, 0.08, 0.05, 0.075, Math.PI / 2, 0, 0),
      pc(CYL(0.035, 0.03, 10), 0xb8bcc0, -0.05, 0.05, -0.075, Math.PI / 2, 0, 0),
      pc(CYL(0.035, 0.03, 10), 0xb8bcc0, 0.08, 0.05, -0.075, Math.PI / 2, 0, 0)
    ]);
  const racers = [racer(0xc8553a), racer(0x3b78b8)];
  racers.forEach((m, i) => {
    m.position.set(X0, 0, LANE_Z[i]!);
    m.visible = false;
    mv.add(m);
  });
  // 갑·을 표지(작은 판)
  tags.add(R.title, [x, top + 1.55, z - 0.05], { yaw: s.yaw, color: B_COLOR });
  tags.add(R.expPick.names[0]!, [x + (X0 - 0.2) * Math.cos(s.yaw), top + 0.17, z + (LANE_Z[0]! + 0.08) * Math.cos(s.yaw)], { yaw: s.yaw, color: 0xc8553a });
  tags.add(R.expPick.names[1]!, [x + (X0 - 0.2) * Math.cos(s.yaw), top + 0.17, z + (LANE_Z[1]! + 0.08) * Math.cos(s.yaw)], { yaw: s.yaw, color: 0x3b78b8 });
  light(c, [x, 5.6, z + 2.2], [x, top + 0.5, z], { intensity: 170, angle: 0.36, lens: 'warm', color: GAS });

  // ── 상태 ──
  let inExp = false;
  let tab = 0;
  let easy = true;
  let demoT = -1;
  let theta = 0;
  let nTubes = 25;
  let blast = true;
  let fireK = 1;
  let steamK = 1;
  let raceT = -1;
  let raced = false;
  let evalAt = -1;
  let res: ReturnType<typeof resultLine> | null = null;
  let barSteam: ReturnType<typeof bar> | null = null;
  let barFire: ReturnType<typeof bar> | null = null;
  let tip: HTMLElement | null = null;
  let cells: HTMLElement[][] = [];
  let hintBox: HTMLElement | null = null;
  let rocketCard: HTMLElement | null = null;
  let sliderT: { set(v: number): void } | null = null;
  let blastBtn: HTMLButtonElement | null = null;
  let pickBtns: HTMLButtonElement[] = [];

  const fires = (): number => (blast ? 1 : 0.45);
  const steamOf = (): number => (nTubes / 25) * (0.35 + 0.65 * fires());
  const paintBoiler = (): void => {
    fireK = fires();
    steamK = steamOf();
    barFire?.set(fireK, '');
    barSteam?.set(steamK, '');
    if (tip) tip.textContent = easy ? R.expBoiler.whyTubes : '';
    if (blastBtn) {
      blastBtn.textContent = `${R.expBoiler.blast} · ${blast ? UI.onOff[0] : UI.onOff[1]}`;
      blastBtn.classList.toggle('sb-btn-on', blast);
    }
  };
  const evalBoiler = (): void => {
    const X = R.expBoiler;
    if (nTubes <= 2) res?.set('bad', X.failFew);
    else if (!blast) res?.set('bad', X.failNoBlast);
    else if (nTubes === 25) res?.set('ok', X.success);
    else res?.set('info', X.whyTubes);
  };
  const touchBoiler = (): void => {
    res?.set('', '');
    evalAt = 0.5;
    paintBoiler();
  };
  const fillTable = (n: number): void => {
    const X = R.expPick;
    X.rows.forEach((row, i) => {
      const done = cells[i];
      if (!done || n < 1) return;
      done[0]!.textContent = `${row.time}${X.units[0]}`;
      done[1]!.textContent = `${row.coal}${X.units[1]}`;
      done[2]!.textContent = `${row.water}${X.units[2]}`;
      done[3]!.textContent = row.finished ? X.yes : X.no;
    });
    if (hintBox) {
      hintBox.innerHTML = '';
      if (easy) X.hints.forEach((h) => hintBox!.appendChild(el('div', '', h)));
    }
  };
  const startRace = (): void => {
    raceT = 0;
    raced = false;
    res?.set('', '');
    if (rocketCard) rocketCard.textContent = '';
    cells.flat().forEach((e) => (e.textContent = '—'));
    if (hintBox) hintBox.innerHTML = '';
    pickBtns.forEach((b) => b.classList.remove('sb-btn-on'));
  };

  const renderPick = (host: HTMLElement, p: ExpPanel): void => {
    const X = R.expPick;
    levelsIn(p, host, UI.levels, [X.easy, X.normal], easy, (e) => {
      easy = e;
      if (raced) fillTable(1);
    });
    host.appendChild(el('p', '', X.how));
    const tbl = el('table', 'sb-tbl');
    const head = el('tr');
    head.appendChild(el('th', '', ''));
    X.cols.forEach((cl) => head.appendChild(el('th', '', cl)));
    tbl.appendChild(head);
    cells = [];
    X.names.forEach((nm) => {
      const tr = el('tr');
      tr.appendChild(el('th', '', nm));
      const row: HTMLElement[] = [];
      for (let i = 0; i < 4; i++) {
        const td = el('td', '', '—');
        tr.appendChild(td);
        row.push(td);
      }
      cells.push(row);
      tbl.appendChild(tr);
    });
    host.appendChild(tbl);
    hintBox = el('div', 'st-tip');
    host.appendChild(hintBox);
    const row = el('div', 'st-row');
    btn(row, X.run, () => { demoT = -1; startRace(); }, true);
    host.appendChild(row);
    host.appendChild(noteEl('practice'));
    const pickRow = el('div', 'st-grid2');
    pickBtns = X.names.map((nm, i) => {
      const b = btn(pickRow, fill(X.pick, { 수: nm }), () => {
        if (!raced) {
          res?.set('info', X.runFirst);
          return;
        }
        pickBtns.forEach((q, k) => q.classList.toggle('sb-btn-on', k === i));
        if (i === 1) {
          res?.set('ok', X.success);
          if (rocketCard) rocketCard.textContent = X.rocketCard;
        } else {
          res?.set('bad', X.failFast);
          if (rocketCard) rocketCard.textContent = '';
        }
      });
      return b;
    });
    host.appendChild(pickRow);
    res = resultLine(host);
    rocketCard = el('div', 'st-tip');
    host.appendChild(rocketCard);
    const row2 = el('div', 'st-row');
    btn(row2, UI.demo, () => { startRace(); demoT = 0; if (hintBox) hintBox.textContent = X.demoLine; });
    btn(row2, UI.reset, () => { demoT = -1; raceT = -1; raced = false; res?.set('', ''); if (rocketCard) rocketCard.textContent = ''; cells.flat().forEach((e) => (e.textContent = '—')); if (hintBox) hintBox.innerHTML = ''; pickBtns.forEach((b) => b.classList.remove('sb-btn-on')); });
    host.appendChild(row2);
  };

  const renderBoiler = (host: HTMLElement, p: ExpPanel): void => {
    const X = R.expBoiler;
    levelsIn(p, host, UI.levels, [X.easy, X.normal], easy, (e) => {
      easy = e;
      paintBoiler();
    });
    host.appendChild(el('p', '', X.how));
    sliderT = p.slider({ label: X.tubes, min: 1, max: 25, step: 1, value: nTubes, format: (v) => String(v), onInput: (v) => { nTubes = v; demoT = -1; touchBoiler(); } });
    blastBtn = btn(host, X.blast, () => { blast = !blast; demoT = -1; touchBoiler(); });
    blastBtn.style.width = '100%';
    barSteam = bar(host, X.steamBar);
    barFire = bar(host, X.fireBar);
    tip = el('div', 'st-tip');
    host.appendChild(tip);
    host.appendChild(noteEl('exp'));
    res = resultLine(host);
    const row2 = el('div', 'st-row');
    btn(row2, UI.demo, () => { nTubes = 1; blast = false; sliderT?.set(1); paintBoiler(); res?.set('', ''); demoT = 0; if (tip) tip.textContent = X.demoLine; });
    btn(row2, UI.reset, () => { demoT = -1; nTubes = 25; blast = true; sliderT?.set(25); res?.set('', ''); paintBoiler(); });
    host.appendChild(row2);
    paintBoiler();
  };

  const exp = new Exp({
    title: R.title,
    line: R.line,
    desc: R.desc,
    view: { pos: [x + 0.4, top + 1.9, z + 3.7 * Math.cos(s.yaw)], target: [x + 0.4, top + 0.3, z] },
    orbit: [1.4, 5.5],
    build: (_x: ExperienceCtx, p) => {
      ensureCss();
      ensureBCss();
      inExp = true;
      tab = 0;
      raceT = -1;
      raced = false;
      nTubes = 25;
      blast = true;
      tabs(p, [R.expPick.title, R.expBoiler.title], (i, host) => {
        tab = i;
        demoT = -1;
        res = null;
        raceT = -1;
        if (i === 0) renderPick(host, p);
        else renderBoiler(host, p);
      });
      p.body.appendChild(noteEl('simple'));
    },
    after: (_x, p) => {
      legend(p.body, Object.values(R.labels));
      infoInto(p, STATIONS[R.id], B_COLOR);
    },
    update: (dt) => {
      if (evalAt >= 0) {
        evalAt -= dt;
        if (evalAt < 0) {
          evalAt = -1;
          evalBoiler();
        }
      }
      if (demoT < 0) return;
      const before = demoT;
      demoT += dt;
      const at = (t: number): boolean => before < t && demoT >= t;
      if (tab === 1) {
        if (at(0.6)) {
          nTubes = 12;
          blast = false;
          sliderT?.set(12);
          paintBoiler();
          evalAt = 0.2;
        }
        if (at(3.2)) {
          blast = true;
          paintBoiler();
          evalAt = 0.2;
        }
        if (at(5.8)) {
          nTubes = 25;
          sliderT?.set(25);
          paintBoiler();
          evalAt = 0.2;
        }
        if (demoT > 9) demoT = -1;
      } else {
        // 기관차 고르기 시범: 달린 뒤 표를 보고 끝까지 달린 「을」을 골라 성공으로 끝낸다
        if (at(5.2) && raced) pickBtns[1]?.click();
        if (demoT > 6) demoT = -1;
      }
    },
    exit: () => {
      inExp = false;
      demoT = -1;
      res = null;
      raceT = -1;
      barSteam = barFire = null;
      tip = null;
      cells = [];
      hintBox = rocketCard = null;
      sliderT = null;
      blastBtn = null;
      pickBtns = [];
      evalAt = -1;
      nTubes = 25;
      blast = true;
    }
  });
  c.kit.station({ id: R.id, title: R.title, pos: [x + Math.sin(s.yaw) * 1.4, z + Math.cos(s.yaw) * 1.4], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.6, experience: exp, desc: STATIONS[R.id].desc });

  // ── 크랭크와 막대 맞추기(미끄럼 크랭크) ──
  const Wc = new THREE.Vector2(0.45, wy);
  const crankR = 0.09;
  const conL = 0.5;
  const rodL = 0.26;
  const tmp = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const ps = new THREE.Vector3();
  const setWheels = (th: number): void => {
    const set = (i: number, wx: number, wz: number, ang: number, k: number): void => {
      q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), ang);
      tmp.compose(ps.set(wx, wy * (k > 0.9 ? 1 : 0.48), wz), q, sc.set(k, k, 1));
      wheels.setMatrixAt(i, tmp);
    };
    set(0, 0.45, -0.2, th, 1);
    set(1, 0.45, 0.2, th, 1);
    set(2, -0.52, -0.2, th * (0.27 / 0.13), 0.48);
    set(3, -0.52, 0.2, th * (0.27 / 0.13), 0.48);
    wheels.instanceMatrix.needsUpdate = true;
    // 크랭크 핀 → 십자머리
    const P = new THREE.Vector2(Wc.x + crankR * Math.cos(th), Wc.y + crankR * Math.sin(th));
    const w = P.clone().sub(A);
    const wd = w.dot(D);
    const perp2 = w.lengthSq() - wd * wd;
    const u = wd - Math.sqrt(Math.max(0, conL * conL - perp2));
    const C = A.clone().addScaledVector(D, u);
    const Pst = A.clone().addScaledVector(D, u - rodL);
    setRodI(0, Pst.x, Pst.y, C.x, C.y);
    setRodI(1, C.x, C.y, P.x, P.y);
    rods.instanceMatrix.needsUpdate = true;
  };
  setWheels(0);

  const dummy = new THREE.Object3D();
  return {
    update(dt, t) {
      const boilerTab = inExp && tab === 1;
      const idle = !inExp;
      const nT = idle ? 25 : boilerTab ? nTubes : 25;
      const bl = idle ? true : boilerTab ? blast : true;
      const fire = bl ? 1 : 0.45;
      const stm = idle ? 1 : boilerTab ? steamK : 0.8;
      const omega = idle ? 1.6 : boilerTab ? 0.8 + 6 * stm : 2.2;
      theta += dt * omega;
      setWheels(theta);
      tubes.count = nT;
      tubeMat.emissiveIntensity = ease(tubeMat.emissiveIntensity, 0.15 + 1.4 * fire * (0.4 + nT / 40), dt, 5);
      // 굴뚝의 증기: 뿜으면 많이·빠르게
      const rate = bl ? 0.9 + stm * 0.8 : 0.35;
      const cnt = bl ? 8 : 2;
      puffs.count = cnt;
      for (let i = 0; i < 8; i++) {
        const ph = (t * rate + i / cnt) % 1;
        dummy.position.set(0.66 + ph * 0.22 + Math.sin(i * 2.3) * 0.03, barrelY + 0.62 + ph * 0.62, Math.sin(i * 1.7 + ph * 2) * 0.05);
        const k = (0.5 + ph * 1.8) * (bl ? 0.55 + stm * 0.5 : 0.45) * (1 - ph * ph * ph * 0.85);
        dummy.scale.setScalar(Math.max(0.01, k));
        dummy.updateMatrix();
        puffs.setMatrixAt(i, dummy.matrix);
      }
      puffs.instanceMatrix.needsUpdate = true;
      // 갑·을 달리기
      racers.forEach((m) => (m.visible = inExp && tab === 0));
      if (raceT >= 0) {
        raceT += dt;
        const L = X1 - X0;
        const a = Math.min(raceT, 1.9) / 1.9;
        const posA = X0 + L * 0.62 * (a * (2 - a)); // 갑: 빠르게 나가다 62% 에서 멈춤
        const b = Math.min(1, raceT / 4);
        const posB = X0 + L * b;
        racers[0]!.position.x = posA;
        racers[1]!.position.x = posB;
        if (raceT > 4.2) {
          raceT = -1;
          raced = true;
          fillTable(1);
        }
      } else if (!raced) {
        racers[0]!.position.x = X0;
        racers[1]!.position.x = X0;
      }
    },
    dispose() {
      exp.exit();
    }
  };
}
