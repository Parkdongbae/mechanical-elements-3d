// telegraph-korea 우리나라의 전신 — 탁자 위 한반도 지도(상징, 거리 숫자 없음), 서로전선·남로전선, 도시 여덟 곳, 전신 기둥.
// 체험 「전신선 따라가기」: 선을 고르고 그 선의 도시를 차례로 눌러 신호를 보낸다. 틀리면 거쳐 갈 도시를 알려 준다.
// 한글 모스 부호표는 그림·글로 보이지 않는다(판정). 서로전선 완공 달·거리 숫자는 쓰지 않는다.

import * as THREE from 'three';
import { type Ctx, type TagBag, Board, deskPlinth, light, pickOn, ease, WARM } from '../common';
import { D, fill } from '../data';
import { TX } from '../a/text';
import { Exp2, statusBox, btnRow, addPhotos, PolyCurve } from '../a/ui';
import type { Part } from '../a/volta';
import { sixCard } from '../../../../shared/sixCard';
import { note3d } from '../../../../shared/note';
import { FONT } from '../../../../../musk/kit/text';
import { COMM_PHOTOS } from '../../../photos';
import { photoFrame, photosFor } from '../../../../shared/photo';

const T = D.korea;
const X = 28.6;
const Z = -8.6;
const DESK = 0.9;
const MW = 1.0;
const MH = 1.52;
const PW = 640;
const PH = 976;
const LL = (lon: number, lat: number): [number, number] => [(lon - 124.0) / 5.9, (40.9 - lat) / 7.2];

const COAST: [number, number][] = [
  [124.4, 40.1], [124.8, 39.8], [125.3, 39.6], [125.4, 39.0], [125.1, 38.6], [125.6, 37.9], [126.2, 37.7], [126.6, 37.75], [126.6, 37.4], [126.7, 37.0],
  [126.45, 36.9], [126.15, 36.7], [126.5, 36.2], [126.6, 35.95], [126.5, 35.5], [126.3, 35.0], [126.4, 34.5], [126.5, 34.3], [127.1, 34.4], [127.6, 34.6],
  [128.0, 34.85], [128.6, 34.9], [129.0, 35.1], [129.35, 35.5], [129.45, 36.0], [129.4, 36.6], [129.1, 37.3], [128.9, 37.75], [128.5, 38.3], [128.2, 38.6],
  [127.6, 39.0], [127.45, 39.4], [127.8, 39.7], [128.2, 40.3], [128.3, 40.8], [124.0, 40.9], [124.0, 40.1]
];
const CL = T.labels;
const CITY: Record<string, [number, number]> = {
  [CL.seoul]: LL(126.98, 37.57),
  [CL.incheon]: LL(126.7, 37.46),
  [CL.pyongyang]: LL(125.75, 39.02),
  [CL.uiju]: LL(124.55, 40.2),
  [CL.gongju]: LL(127.12, 36.45),
  [CL.jeonju]: LL(127.15, 35.82),
  [CL.daegu]: LL(128.6, 35.87),
  [CL.busan]: LL(129.07, 35.18)
};
const NAMES = [CL.seoul, CL.incheon, CL.pyongyang, CL.uiju, CL.gongju, CL.jeonju, CL.daegu, CL.busan];
const BRANCH = new Set([CL.incheon, CL.pyongyang, CL.uiju]);
const ROUTES = [T.routes.west, T.routes.south];
const LINE_NAME = [T.exp.west, T.exp.south];
const josa = (w: string): string => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 !== 0 ? '을' : '를');

export function buildKorea(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  const M = c.M;
  deskPlinth(c, X, Z, 0.66, 0.84, DESK, 0, true);
  void tags;
  const top = DESK + 0.002;
  const toWorld = (uv: [number, number]): THREE.Vector3 => new THREE.Vector3(X + (uv[0] - 0.5) * MW, top + 0.012, Z + (uv[1] - 0.5) * MH);

  // ── 지도 그림판 ──
  let route = -1; // 고른 선(0 서로, 1 남로)
  let prog = 0; // 눌러서 닿은 도시 수
  const reached = new Set<string>();
  const map = new Board(
    PW,
    PH,
    MW,
    MH,
    (g, w, h) => {
      g.fillStyle = c.bright ? '#bcd7e0' : '#16252d';
      g.fillRect(0, 0, w, h);
      g.beginPath();
      COAST.forEach(([lo, la], i) => {
        const [u, v] = LL(lo, la);
        if (i === 0) g.moveTo(u * w, v * h);
        else g.lineTo(u * w, v * h);
      });
      g.closePath();
      g.fillStyle = c.bright ? '#e3d8b8' : '#3a3523';
      g.fill();
      g.strokeStyle = c.bright ? '#8a7a50' : '#a99a68';
      g.lineWidth = 4;
      g.stroke();
      // 두 전신선(옅게) — 인천 가지 포함
      const seg = (names: string[], color: string, wd: number, dash: number[]): void => {
        g.strokeStyle = color;
        g.lineWidth = wd;
        g.setLineDash(dash);
        g.beginPath();
        names.forEach((n, i) => {
          const [u, v] = CITY[n]!;
          if (i === 0) g.moveTo(u * w, v * h);
          else g.lineTo(u * w, v * h);
        });
        g.stroke();
        g.setLineDash([]);
      };
      seg([CL.seoul, CL.incheon], c.bright ? 'rgba(90,70,40,0.45)' : 'rgba(255,230,180,0.35)', 4, [8, 8]);
      seg(T.routes.west, c.bright ? 'rgba(140,70,30,0.55)' : 'rgba(255,170,90,0.5)', 5, [12, 10]);
      seg(T.routes.south, c.bright ? 'rgba(30,110,120,0.55)' : 'rgba(110,210,220,0.5)', 5, [12, 10]);
      // 눌러서 이은 부분(밝게)
      if (route >= 0 && prog > 1) seg(ROUTES[route]!.slice(0, prog), '#ffb341', 10, []);
      g.font = `800 34px ${FONT}`;
      g.textAlign = 'center';
      for (const n of NAMES) {
        const [u, v] = CITY[n]!;
        const on = reached.has(n);
        g.fillStyle = on ? '#ffb341' : c.bright ? '#4a3c20' : '#e9dcbc';
        g.beginPath();
        g.arc(u * w, v * h, on ? 15 : 11, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = c.bright ? '#2b1d0e' : '#fff3d6';
        g.textBaseline = 'top';
        g.fillText(n, u * w + (n === CL.seoul ? 44 : 0), v * h + 20);
        if (on && BRANCH.has(n)) {
          g.font = `800 26px ${FONT}`;
          g.fillStyle = '#d0562d';
          g.fillText(T.labels.office, u * w + (n === CL.seoul ? 44 : 0), v * h + 58);
          g.font = `800 34px ${FONT}`;
        }
      }
      g.font = `800 30px ${FONT}`;
      g.fillStyle = c.bright ? '#8a4a20' : '#ffaa6a';
      g.textAlign = 'left';
      g.fillText(T.labels.west, 26, 28);
      g.fillStyle = c.bright ? '#1f6f78' : '#7fd8e0';
      g.fillText(T.labels.south, 26, 70);
    },
    c.bright ? 0.05 : 0.5
  );
  (map.mesh.material as THREE.MeshStandardMaterial).color.setScalar(c.bright ? 0.5 : 1);
  map.mesh.rotation.x = -Math.PI / 2;
  map.mesh.position.set(X, top + 0.004, Z);
  k.root.add(map.mesh);

  // 기둥(두 선 + 인천 가지를 따라)
  const poleG = new THREE.CylinderGeometry(0.007, 0.009, 0.09, 6);
  const polyLines: string[][] = [[CL.seoul, CL.incheon], T.routes.west, T.routes.south];
  for (const names of polyLines)
    for (let i = 0; i + 1 < names.length; i++) {
      const a = toWorld(CITY[names[i]!]!);
      const b = toWorld(CITY[names[i + 1]!]!);
      const n = Math.max(1, Math.round(a.distanceTo(b) / 0.13));
      for (let j = 0; j < n; j++) {
        const p = new THREE.Mesh(poleG, M.woodDark);
        p.position.lerpVectors(a, b, j / n);
        p.position.y = top + 0.045;
        c.statics.add(p);
      }
    }
  // 도시 불 단추(여덟 개, 한 번에 그림) + 분국 집(눌러서 닿으면 솟음)
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), NAMES.length);
  lamps.frustumCulled = false;
  k.root.add(lamps);
  const houseGeo = new THREE.BoxGeometry(0.06, 0.045, 0.05);
  houseGeo.translate(0, 0.0225, 0);
  const houses = new THREE.InstancedMesh(houseGeo, M.white, NAMES.length);
  houses.frustumCulled = false;
  k.root.add(houses);
  const cityPos = NAMES.map((n) => toWorld(CITY[n]!));
  const hs = NAMES.map(() => 0);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), M.current);
  dot.visible = false;
  k.root.add(dot);
  const sm = note3d(T.mapNote, c.bright, 0.06);
  sm.position.set(X, DESK + 0.1, Z + 0.98);
  k.root.add(sm);
  light(c, [X, 5.6, Z + 2.2], [X, 1.0, Z], { intensity: 180, angle: 0.4, lens: 'warm', color: WARM });
  for (const ph of photosFor(COMM_PHOTOS, T.id)) {
    const f = photoFrame('comm', ph, { width: 0.9, bright: c.bright });
    if (f) {
      f.position.set(X + 1.5, 1.8, -13.85);
      k.root.add(f);
    }
  }

  // ── 상태 ──
  let active = false;
  let mode = 0;
  let demo = false;
  let demoT = 0;
  let demoI = 0;
  let travel: { a: THREE.Vector3; b: THREE.Vector3; t: number } | null = null;
  let ui: { status: ReturnType<typeof statusBox>; btns: HTMLButtonElement[]; lineSeg: { set(i: number): void } } | null = null;
  let stopPick: (() => void) | null = null;
  const m4 = new THREE.Matrix4();
  const colIdle = new THREE.Color(0x7a5a38);
  const colOn = new THREE.Color(0xffb341);
  const colNext = new THREE.Color(0x4ad37a);

  function redraw(): void {
    map.redraw();
    ui?.btns.forEach((b, i) => b.classList.toggle('is-on', reached.has(NAMES[i]!)));
  }
  function reset(keepRoute = true): void {
    prog = 0;
    reached.clear();
    travel = null;
    dot.visible = false;
    if (!keepRoute) route = -1;
    redraw();
  }
  function setRoute(i: number): void {
    route = i;
    reset();
    ui?.lineSeg.set(i);
    ui?.status.set(mode === 0 ? `${LINE_NAME[i]} — ${T.exp.how}` : LINE_NAME[i]!, 'info');
  }
  function press(city: string): void {
    if (!active) return;
    if (route < 0) {
      ui?.status.set(T.exp.how, 'info');
      return;
    }
    const r = ROUTES[route]!;
    if (prog >= r.length) return;
    const want = r[prog]!;
    if (city !== want) {
      ui?.status.set(T.exp.wrong.replace(/\{[a-z]+\}를/, `${want}${josa(want)}`), 'bad');
      return;
    }
    if (prog > 0) travel = { a: toWorld(CITY[r[prog - 1]!]!), b: toWorld(CITY[city]!), t: 0 };
    reached.add(city);
    prog++;
    redraw();
    if (prog >= r.length) ui?.status.set(fill(T.exp.done, { line: LINE_NAME[route]! }), 'ok');
    else ui?.status.set(fill(T.exp.ok, { city }), 'ok');
  }

  const exp = new Exp2({
    title: T.exp.title,
    line: T.line,
    desc: T.desc,
    view: { pos: [X + 0.5, 3.1, Z + 2.3], target: [X, 0.95, Z + 0.05] },
    orbit: [1.2, 6],
    build(_x, p) {
      active = true;
      mode = 0;
      route = -1;
      demo = false;
      reset(false);
      p.choices(TX.levels, (i) => {
        mode = i;
        reset();
        ui?.status.set(T.exp.how, 'info');
      });
      const status = statusBox(p, T.exp.how);
      const lineSeg = p.choices(
        [T.exp.west, T.exp.south],
        (i) => {
          if (!demo) setRoute(i);
        },
        -1
      );
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin:6px 0;';
      const btns: HTMLButtonElement[] = NAMES.map((n) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mk-btn';
        b.textContent = n;
        b.addEventListener('click', () => !demo && press(n));
        grid.appendChild(b);
        return b;
      });
      p.body.appendChild(grid);
      btnRow(p, [
        {
          label: TX.demo,
          primary: true,
          onClick: () => {
            demo = true;
            demoI = 0;
            demoT = 0.2;
            reset(false);
            status.set(T.exp.demo, 'info');
          }
        },
        { label: TX.again, onClick: () => { demo = false; reset(); } }
      ]);
      ui = { status, btns, lineSeg };
      stopPick = pickOn(c, [lamps], (hit) => {
        if (hit.instanceId !== undefined && !demo) press(NAMES[hit.instanceId]!);
      });
    },
    tail(_x, p) {
      sixCard(p.body, T.six, { mode: 'fold' });
      p.text(T.mapNote, 'mk-exp-note');
      p.text(T.more, 'mk-exp-note');
      addPhotos(p, T.id);
    },
    exit() {
      active = false;
      demo = false;
      stopPick?.();
      stopPick = null;
      reset(false);
      ui = null;
    }
  });
  k.station({ id: T.id, title: T.title, pos: [X, Z], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.2, bubbleY: 2.4, experience: exp });

  const demoSeq: { line: number; city: string }[] = [
    ...T.routes.west.map((city) => ({ line: 0, city })),
    ...T.routes.south.map((city) => ({ line: 1, city }))
  ];
  void PolyCurve;
  return {
    update(dt) {
      // 불 단추와 분국 집
      NAMES.forEach((n, i) => {
        const on = active && reached.has(n);
        const next = active && route >= 0 && prog < ROUTES[route]!.length && ROUTES[route]![prog] === n;
        const cc = on ? colOn : next && mode === 0 ? colNext : colIdle;
        m4.makeTranslation(cityPos[i]!.x, top + 0.04, cityPos[i]!.z);
        lamps.setMatrixAt(i, m4);
        lamps.setColorAt(i, cc);
        hs[i] = ease(hs[i]!, on && BRANCH.has(n) ? 1 : 0, dt, 8);
        m4.makeScale(hs[i]! + 0.001, hs[i]! + 0.001, hs[i]! + 0.001);
        m4.setPosition(cityPos[i]!.x + 0.045, top + 0.01, cityPos[i]!.z);
        houses.setMatrixAt(i, m4);
      });
      lamps.instanceMatrix.needsUpdate = true;
      if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
      houses.instanceMatrix.needsUpdate = true;
      if (!active) return;
      if (travel) {
        travel.t = Math.min(1, travel.t + dt / 0.55);
        dot.visible = true;
        dot.position.lerpVectors(travel.a, travel.b, travel.t);
        dot.position.y += 0.05;
        if (travel.t >= 1) {
          travel = null;
          dot.visible = false;
        }
      }
      if (demo) {
        demoT -= dt;
        if (demoT <= 0 && !travel) {
          const s = demoSeq[demoI];
          if (!s) demo = false;
          else {
            if (route !== s.line) setRoute(s.line);
            press(s.city);
            demoI++;
          }
          demoT = 0.75;
        }
      }
    }
  };
}
