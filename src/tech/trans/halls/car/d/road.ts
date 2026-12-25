// car-road 「길과 신호」 — 네모 받침 위 작은 네거리 모형(가로 길·세로 길, 신호등 둘, 기다리는 차들) 위에 경부고속도로 판(서울 ~ 부산, 「1970년 모두 열렸을 때 428 km」, 인물·기림 없음).
// 체험: 두 길의 신호(빨강·노랑·초록)를 각각 정하고 「차 보내기」. 초록인 길의 차만 지나간다. 두 길을 함께 초록으로 두면 「서로 길이 겹쳐요」 알림(차는 서 있고 부딪히는 장면 없음).
// 신호등은 연도·「처음」 없이 원리만(J2-04). 경부고속도로는 값 표 T2-081 ~ T2-084.
//   쉬움: 한 길을 초록으로 하면 다른 길은 자동으로 빨강. 보통: 두 길의 신호를 따로 정하고, 한쪽 길에 차가 더 많다.
//   실패 갈래: 두 길 함께 초록(failBoth) · 차가 없는 길만 계속 초록(failLong) · 두 길 모두 서 있음(failStop).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, Board, el, levelRow, infoInto, slotView, tag, ease, clamp01, D_COLOR } from '../common';
import { ROAD, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { FONT, css, roundRect } from '../../../../../musk/kit/text';
import { makeBase, seal, box, cyl, labels, registerStation, lod, resultScroll } from '../c/base';

const STOP = 0.3;
const GAP = 0.17;
type Sig = 0 | 1 | 2;

function carGeo(): THREE.BufferGeometry {
  const a = new THREE.BoxGeometry(0.14, 0.045, 0.08);
  a.translate(0, 0.045, 0);
  const b = new THREE.BoxGeometry(0.07, 0.04, 0.07);
  b.translate(-0.01, 0.085, 0);
  const w = [-0.04, 0.04].flatMap((x) => [-0.04, 0.04].map((z) => {
    const q = new THREE.CylinderGeometry(0.022, 0.022, 0.016, 10);
    q.rotateX(Math.PI / 2);
    q.translate(x, 0.022, z);
    return q;
  }));
  const geos = [a, b, ...w].map((q) => (q.index ? q.toNonIndexed() : q));
  for (const q of geos) {
    q.deleteAttribute('uv');
  }
  return mergeGeometries(geos, false)!;
}

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const b = makeBase(c, s, M.glowD);
  const { g, fixed, top } = b;

  // ── 네거리: 가로 길(x) · 세로 길(z) ──
  fixed.add(box(2.4, 0.012, 1.5, M.asphalt, 0, 0.006, 0));
  fixed.add(box(2.5, 0.016, 0.34, M.steelDark, 0, 0.008, 0.05));
  fixed.add(box(0.34, 0.016, 1.54, M.steelDark, 0, 0.008, 0.0));
  // 건널목 그림(네거리 둘레 흰 줄)과 가운데 점선
  for (let k = 0; k < 6; k++) {
    for (const sx of [-1, 1]) fixed.add(box(0.03, 0.002, 0.04, M.white, sx * 0.4, 0.018, -0.1 + k * 0.05 + 0.0));
    fixed.add(box(0.05, 0.002, 0.012, M.white, -1.18 + k * 0.1, 0.018, 0.05));
    fixed.add(box(0.05, 0.002, 0.012, M.white, 0.26 + k * 0.1, 0.018, 0.05));
  }
  for (let k = 0; k < 5; k++) fixed.add(box(0.012, 0.002, 0.05, M.white, 0, 0.018, -0.72 + k * 0.1));
  fixed.add(box(0.012, 0.002, 0.05, M.white, 0, 0.018, 0.34));
  fixed.add(box(0.012, 0.002, 0.05, M.white, 0, 0.018, 0.44));
  fixed.add(box(0.012, 0.002, 0.05, M.white, 0, 0.018, 0.54));
  fixed.add(box(0.012, 0.002, 0.05, M.white, 0, 0.018, 0.64));
  fixed.add(box(0.012, 0.002, 0.05, M.white, 0, 0.018, 0.74));
  // 멈춤선: 가로 길(왼쪽 접근로) · 세로 길(뒤 접근로)
  fixed.add(box(0.022, 0.003, 0.15, M.white, -STOP + 0.06, 0.019, 0.05 + 0.075));
  fixed.add(box(0.15, 0.003, 0.022, M.white, -0.075, 0.019, -STOP + 0.04));
  // 신호등 둘: 가로 길용(왼쪽 앞), 세로 길용(오른쪽 뒤)
  const mkPole = (x: number, z: number): void => {
    fixed.add(cyl(0.012, 0.36, M.steelDark, x, 0.18, z, 'y', 8));
    fixed.add(box(0.075, 0.2, 0.05, M.can, x, 0.4, z));
  };
  const LA: [number, number] = [-STOP - 0.04, 0.28];
  const LB: [number, number] = [0.26, -STOP - 0.04];
  mkPole(...LA);
  mkPole(...LB);

  // 신호 등(켜짐 정도를 바꾸는 재질 여섯)
  const lampCols = [0xff3b2a, 0xffc21a, 0x2fd36a];
  const lampMats: THREE.MeshStandardMaterial[][] = [LA, LB].map(() => lampCols.map((cc) => new THREE.MeshStandardMaterial({ color: 0x222222, emissive: cc, emissiveIntensity: 0.1, roughness: 0.3 })));
  [LA, LB].forEach((p, i) => {
    lampCols.forEach((_, k) => {
      const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.0155, 14), lampMats[i]![k]!);
      lamp.position.set(p[0], 0.4 + 0.058 - k * 0.058, p[1] + 0.0255);
      g.add(lamp);
    });
  });

  // 차(가로 길 4 + 세로 길 3)
  const geo = carGeo();
  const matEW = M.red;
  const matNS = M.blue;
  const carsEW: THREE.Mesh[] = [];
  const carsNS: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(geo, matEW);
    g.add(m);
    carsEW.push(m);
  }
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(geo, matNS);
    m.rotation.y = Math.PI / 2;
    g.add(m);
    carsNS.push(m);
  }

  // 알림 판(「서로 길이 겹쳐요」) + 붉은 칸
  const alert = tag(ROAD.signal.overlap, 0.06, 0xff4a30);
  alert.position.set(0, 0.62, 0.05);
  alert.visible = false;
  g.add(alert);
  const hazMat = new THREE.MeshBasicMaterial({ color: 0xff3a24, transparent: true, opacity: 0.6, depthWrite: false });
  const haz = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), hazMat);
  haz.rotation.x = -Math.PI / 2;
  haz.position.set(0, 0.024, 0.0);
  haz.visible = false;
  g.add(haz);

  // ── 경부고속도로 판(길 위에 높이 선다) ──
  const hw = new Board(1700, 360, 2.2, 0.466, (q, w, h) => {
    q.fillStyle = '#17202a';
    roundRect(q, 0, 0, w, h, 26);
    q.fill();
    q.fillStyle = css(D_COLOR);
    q.fillRect(0, 0, 16, h);
    q.font = `900 46px ${FONT}`;
    q.fillStyle = '#fbefe6';
    q.textAlign = 'left';
    q.textBaseline = 'top';
    q.fillText(ROAD.highway.title, 44, 24);
    const ay = 190;
    q.strokeStyle = '#59b8ff';
    q.lineWidth = 12;
    q.beginPath();
    q.moveTo(150, ay);
    q.lineTo(w - 150, ay);
    q.stroke();
    q.fillStyle = css(D_COLOR);
    for (const x of [150, w - 150]) {
      q.beginPath();
      q.arc(x, ay, 22, 0, Math.PI * 2);
      q.fill();
    }
    q.font = `800 40px ${FONT}`;
    q.fillStyle = '#fbefe6';
    q.textAlign = 'center';
    q.fillText(ROAD.labels.seoul, 150, ay + 34);
    q.fillText(ROAD.labels.busan, w - 150, ay + 34);
    q.font = `900 52px ${FONT}`;
    q.fillStyle = css(D_COLOR);
    q.fillText(ROAD.highway.km, w / 2, ay - 66);
  });
  hw.mesh.position.set(0, 1.02, -0.7);
  g.add(hw.mesh);
  for (const sx of [-1.1, 1.1]) fixed.add(box(0.04, 1.0, 0.04, M.steelDark, sx, 0.5, -0.72));

  labels(b, [
    { text: ROAD.labels.light, pos: [LA[0] + 0.0, 0.7, LA[1]], color: D_COLOR },
    { text: ROAD.labels.cross, pos: [0.0, 0.07, 0.62], color: D_COLOR }
  ], 0.034);
  tags.add(ROAD.title, b.W(0, top + 1.72, -0.7), { yaw: s.yaw, color: D_COLOR });
  seal(b);

  // ── 상태: 기다리는 차(길마다), 지나간 차 ──
  let easy = true;
  const sig: Sig[] = [0, 0]; // [가로, 세로] 0 빨강 · 1 노랑 · 2 초록
  const queue = [3, 3]; // 기다리는 차
  const passed = [0, 0];
  let sent: { road: number; idx: number; t: number }[] = [];
  let alertT = -1;
  let res: ReturnType<typeof resultScroll> | null = null;
  let cnt: HTMLElement | null = null;
  let segs: { set(i: number): void }[] = [];
  let demoQ: (() => void)[] = [];
  let demoT = 0;
  const start = (): void => {
    if (easy) {
      queue[0] = 3;
      queue[1] = 3;
    } else {
      queue[0] = 4;
      queue[1] = 2;
    }
  };
  start();
  const total = (): number => queue[0]! + queue[1]!;
  const homeAt = (q: number): number => -STOP - 0.06 - q * GAP;
  const exitAt = (i: number): number => STOP + 0.06 + i * GAP;
  /** 가로 길 차는 앞쪽 줄(z), 세로 길 차는 왼쪽 줄(x)로 다닌다 */
  const LANE_Z = 0.135;
  const LANE_X = -0.085;
  const layout = (): void => {
    [carsEW, carsNS].forEach((cars, road) => {
      const all = road === 0 ? (easy ? 3 : 4) : easy ? 3 : 2;
      cars.forEach((m, i) => {
        m.visible = i < all;
        if (i >= all) return;
        let p: number;
        const mv = sent.find((q) => q.road === road && q.idx === i);
        if (i < passed[road]!) p = exitAt(i);
        else if (mv) {
          const k = clamp01(mv.t / 1.1);
          const e = k * k * (3 - 2 * k);
          const h = homeAt(i - passed[road]!);
          p = h + (exitAt(i) - h) * e;
        } else p = homeAt(i - passed[road]!);
        if (road === 0) m.position.set(p, 0.014, LANE_Z);
        else m.position.set(LANE_X, 0.014, p);
      });
    });
  };
  const waitText = (): string => `${ROAD.signal.waitLabel} ${ROAD.signal.roads[0]} ${queue[0]}${ROAD.signal.cars} · ${ROAD.signal.roads[1]} ${queue[1]}${ROAD.signal.cars}`;
  const paintLamps = (): void => {
    for (let r = 0; r < 2; r++) {
      const light = sig[r]!;
      // 가로 길(0) = 가로 길 신호등 LA, 세로 길(1) = LB (lampMats 순서와 같다)
      for (let k = 0; k < 3; k++) lampMats[r]![k]!.emissiveIntensity = (light === 0 && k === 0) || (light === 1 && k === 1) || (light === 2 && k === 2) ? 2.4 : 0.1;
    }
    haz.visible = alertT >= 0;
    alert.visible = alertT >= 0;
    if (cnt) cnt.textContent = waitText();
    segs[0]?.set(sig[0]!);
    segs[1]?.set(sig[1]!);
  };
  const reset = (): void => {
    sig[0] = 0;
    sig[1] = 0;
    passed[0] = 0;
    passed[1] = 0;
    sent = [];
    alertT = -1;
    start();
    res?.set('', '');
    layout();
    paintLamps();
  };
  const setSig = (road: number, v: Sig, fromUser = true): void => {
    sig[road] = v;
    if (easy && v === 2 && fromUser) {
      const o = 1 - road;
      sig[o] = 0;
    }
    paintLamps();
  };
  const send = (): void => {
    if (sent.length) return;
    const g0 = sig[0] === 2;
    const g1 = sig[1] === 2;
    if (g0 && g1) {
      alertT = 0;
      paintLamps();
      res?.set('bad', ROAD.signal.failBoth);
      return;
    }
    if (!g0 && !g1) {
      res?.set('bad', ROAD.signal.failStop);
      return;
    }
    const road = g0 ? 0 : 1;
    if (queue[road]! <= 0) {
      res?.set('bad', ROAD.signal.failLong);
      return;
    }
    let k = 0;
    const n = queue[road]!;
    for (let i = 0; i < n; i++) {
      sent.push({ road, idx: passed[road]! + i, t: -k * 0.35 });
      k++;
    }
    queue[road] = 0;
    res?.set('', '');
  };

  const exp = new Exp({
    title: ROAD.title,
    line: ROAD.line,
    desc: ROAD.desc,
    view: slotView(s, top, 3.3, 1.45),
    orbit: [1.4, 5],
    build: (_x: ExperienceCtx, p) => {
      levelRow(p, ROAD.signal.easy, ROAD.signal.normal, (e) => {
        easy = e;
        reset();
      });
      p.text(ROAD.signal.how);
      segs = [];
      for (let r = 0; r < 2; r++) {
        p.body.appendChild(el('p', 'cr-sec', ROAD.signal.roads[r]!));
        segs.push(
          p.choices(ROAD.signal.states, (i) => {
            demoQ = [];
            setSig(r, i as Sig);
          }, sig[r]!)
        );
      }
      cnt = el('p', 'cr-count');
      p.body.appendChild(cnt);
      p.text(ROAD.signal.rule, 'mk-exp-note');
      const row = el('div', 'cr-row');
      const go = el('button', 'mk-btn mk-btn-primary', ROAD.signal.send);
      go.type = 'button';
      go.addEventListener('click', () => {
        demoQ = [];
        send();
      });
      row.append(go);
      p.body.appendChild(row);
      res = resultScroll(p.body);
      const r2 = el('div', 'cr-row');
      const dm = el('button', 'mk-btn', UI.demo);
      dm.type = 'button';
      dm.addEventListener('click', () => {
        reset();
        res?.set('info', ROAD.signal.demo);
        demoQ = [() => setSig(0, 2, false), send, () => setSig(0, 0, false), () => setSig(1, 2, false), send];
        demoT = 0;
      });
      const again = el('button', 'mk-btn', UI.reset);
      again.type = 'button';
      again.addEventListener('click', () => {
        demoQ = [];
        reset();
      });
      r2.append(dm, again);
      p.body.appendChild(r2);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      reset();
    },
    after: (_x, p) => infoInto(p, STATIONS[ROAD.id], D_COLOR),
    update: (dt) => {
      if (demoQ.length && !sent.length) {
        demoT += dt;
        if (demoT > 0.9) {
          demoT = 0;
          demoQ.shift()!();
        }
      }
    },
    exit: () => {
      demoQ = [];
      reset();
    }
  });
  registerStation(c, b, exp, top + 1.7, ROAD.title, ROAD.desc);
  layout();
  paintLamps();

  return {
    update(dt) {
      lod(c, b, 12);
      if (alertT >= 0) {
        alertT += dt;
        hazMat.opacity = 0.35 + 0.3 * Math.sin(alertT * 12);
        if (alertT > 2.2) {
          alertT = -1;
          paintLamps();
        }
      }
      if (sent.length) {
        for (const m of sent) m.t += dt;
        // 다 지나갔으면 정리한다
        if (sent.every((m) => m.t >= 1.1)) {
          const road = sent[0]!.road;
          passed[road] = passed[road]! + sent.length;
          sent = [];
          layout();
          if (total() === 0) res?.set('ok', ROAD.signal.success);
          else if (res?.kind() !== 'bad') res?.set('info', ROAD.signal.next);
          paintLamps();
        }
        layout();
      }
      void ease;
    },
    dispose() {
      exp.exit();
    }
  };
}
