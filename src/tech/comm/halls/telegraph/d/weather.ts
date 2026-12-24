// telegraph-weather 날씨 소식을 모아요 — 지도 탁자 위 관측소 열두 곳(상징), 한 줄로 이어진 전신선, 중앙 전신국, 날씨 판.
// 모형 규칙: 선은 한 줄이라 한 번에 한 곳의 소식만 지나간다(지나는 동안 선이 호박색으로 켜지고 다른 곳은 기다림 표시).
// 관측소 수는 상징(실제는 약 150명 — D.weather.mapNote). 「첫 일기도」라고 말하지 않는다.

import * as THREE from 'three';
import { type Ctx, type TagBag, Board, deskPlinth, light, ease, D_COLOR, WARM } from '../common';
import { D } from '../data';
import { TX } from '../a/text';
import { Exp2, statusBox, btnRow, addPhotos, polyPath, PolyCurve, polyWire } from '../a/ui';
import type { Part } from '../a/volta';
import { sixCard } from '../../../../shared/sixCard';
import { note3d, noteEl } from '../../../../shared/note';
import { mergeStatic } from '../../../../../musk/kit/merge';
import { FONT } from '../../../../../musk/kit/text';
import { pickOn } from '../common';
import { COMM_PHOTOS } from '../../../photos';
import { photoFrame, photosFor } from '../../../../shared/photo';

const T = D.weather;
const X = 24.8;
const Z = -6.8;
const DESK = 0.9;
const N = T.exp.count;
const MW = 1.9;
const MH = 1.18;
const SYM = ['sun', 'cloud', 'rain', 'sun', 'rain', 'cloud', 'cloud', 'sun', 'rain', 'sun', 'cloud', 'rain'] as const;
type Sym = (typeof SYM)[number];
const SYM_NAME: Record<Sym, string> = { sun: T.exp.sunny, cloud: T.exp.cloud, rain: T.exp.rain };

// 지도 위 자리(탁자 좌표 u: 서→동 −0.95~0.95, v: 북→남 −0.59~0.59)
const WIRE_PTS: [number, number][] = [
  [-0.78, -0.32],
  [0.62, -0.32],
  [0.8, -0.32],
  [0.8, 0.32],
  [0.62, 0.32],
  [-0.78, 0.32]
];
const ST: [number, number][] = [];
for (let i = 0; i < 6; i++) ST.push([-0.7 + i * 0.26, -0.32]);
for (let i = 0; i < 6; i++) ST.push([0.6 - i * 0.26, 0.32]);
const OFFICE: [number, number] = [0.8, 0];

export function buildWeather(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  const M = c.M;
  deskPlinth(c, X, Z, 1.05, 0.7, DESK, 0, true);
  const topY = DESK + 0.002;
  const wx = (u: number): number => X + u;
  const wz = (v: number): number => Z + v;

  // ── 지도(그림판, 탁자 위에 눕힘) ──
  const map = new Board(
    1024,
    640,
    MW,
    MH,
    (g, w, h) => {
      g.fillStyle = c.bright ? '#e7dcc0' : '#2a2216';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = c.bright ? 'rgba(120,90,50,0.35)' : 'rgba(255,230,180,0.18)';
      g.lineWidth = 2;
      for (let i = 1; i < 8; i++) {
        g.beginPath();
        g.moveTo((w / 8) * i, 0);
        g.lineTo((w / 8) * i, h);
        g.stroke();
      }
      for (let i = 1; i < 5; i++) {
        g.beginPath();
        g.moveTo(0, (h / 5) * i);
        g.lineTo(w, (h / 5) * i);
        g.stroke();
      }
      // 땅덩이(상징)
      g.fillStyle = c.bright ? '#cbd4a0' : '#3b4527';
      g.beginPath();
      g.moveTo(w * 0.04, h * 0.2);
      g.bezierCurveTo(w * 0.2, h * 0.02, w * 0.5, h * 0.1, w * 0.8, h * 0.04);
      g.bezierCurveTo(w * 0.96, h * 0.12, w * 0.98, h * 0.5, w * 0.9, h * 0.9);
      g.bezierCurveTo(w * 0.6, h * 0.98, w * 0.3, h * 0.92, w * 0.08, h * 0.88);
      g.bezierCurveTo(w * 0.01, h * 0.6, w * 0.02, h * 0.4, w * 0.04, h * 0.2);
      g.fill();
    },
    c.bright ? 0.05 : 0.45
  );
  (map.mesh.material as THREE.MeshStandardMaterial).color.setScalar(c.bright ? 0.5 : 1);
  map.mesh.rotation.x = -Math.PI / 2;
  map.mesh.position.set(X, topY + 0.004, Z);
  k.root.add(map.mesh);

  // ── 한 줄 전신선(기둥 + 선) ──
  const wirePts3 = WIRE_PTS.map(([u, v]) => [wx(u), topY + 0.1, wz(v)] as [number, number, number]);
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x8a5a2e, metalness: 0.7, roughness: 0.4, emissive: 0x000000 });
  const wireG = polyWire(wirePts3, 0.007, wireMat);
  mergeStatic(wireG);
  k.root.add(wireG);
  const wireLen = polyPath(wirePts3);
  const poleGeo = new THREE.CylinderGeometry(0.008, 0.01, 0.1, 6);
  for (let i = 0; i + 1 < WIRE_PTS.length; i++) {
    const [u0, v0] = WIRE_PTS[i]!;
    const [u1, v1] = WIRE_PTS[i + 1]!;
    const n = Math.max(1, Math.round(Math.hypot(u1 - u0, v1 - v0) / 0.26));
    for (let j = 0; j <= n; j++) {
      const p = new THREE.Mesh(poleGeo, M.woodDark);
      p.position.set(wx(u0 + ((u1 - u0) * j) / n), topY + 0.05, wz(v0 + ((v1 - v0) * j) / n));
      c.statics.add(p);
    }
  }
  // 관측소 작은 집(상자 + 지붕) — 선 바깥쪽
  const houseBody = new THREE.BoxGeometry(0.085, 0.06, 0.07);
  const houseRoof = new THREE.ConeGeometry(0.062, 0.04, 4);
  ST.forEach(([u, v], i) => {
    const out = v < 0 ? -1 : 1;
    const b = new THREE.Mesh(houseBody, M.white);
    b.position.set(wx(u), topY + 0.03, wz(v + out * 0.13));
    const r = new THREE.Mesh(houseRoof, M.brassDark);
    r.position.set(wx(u), topY + 0.08, wz(v + out * 0.13));
    r.rotation.y = Math.PI / 4;
    c.statics.add(b, r);
    // 집과 선을 잇는 짧은 줄
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.13, 4), M.copper);
    t.rotation.x = Math.PI / 2;
    t.position.set(wx(u), topY + 0.1, wz(v + out * 0.065));
    c.statics.add(t);
    tags.add(String(i + 1), [wx(u), DESK + 0.24, wz(v + out * 0.13)], { color: D_COLOR });
  });
  // 중앙 전신국(스미소니언 건물을 닮은 상징 모형: 몸체 + 탑 셋)
  const ox = wx(OFFICE[0] + 0.12);
  const oz = wz(OFFICE[1]);
  const red = c.P.get('tg:sandstone', () => new THREE.MeshStandardMaterial({ color: 0xa4543a, roughness: 0.85 }));
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.34), red);
  body.position.set(ox, topY + 0.06, oz);
  c.statics.add(body);
  for (const dz of [-0.13, 0, 0.13]) {
    const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, dz === 0 ? 0.22 : 0.17, 10), red);
    tw.position.set(ox, topY + 0.06 + (dz === 0 ? 0.11 : 0.085), oz + dz);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.05, 10), M.iron);
    cap.position.set(ox, topY + 0.12 + (dz === 0 ? 0.23 : 0.17) - 0.03, oz + dz);
    c.statics.add(tw, cap);
  }
  const tap = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.12, 4), M.copper);
  tap.rotation.z = Math.PI / 2;
  tap.position.set(wx(OFFICE[0]) + 0.06, topY + 0.1, oz);
  c.statics.add(tap);
  const L = T.labels;
  tags.add(L.office, [ox, DESK + 0.52, oz], { color: D_COLOR });
  tags.add(L.station, [wx(-0.7), DESK + 0.36, wz(-0.55)], { color: D_COLOR });
  tags.add(L.line, [wx(0.0), DESK + 0.2, wz(0)], { color: D_COLOR });
  const sm = note3d('shrunk', c.bright, 0.06);
  sm.position.set(X - 0.85, DESK + 0.1, Z + 0.78);
  k.root.add(sm);
  const sm2 = note3d(T.mapNote, c.bright, 0.05);
  sm2.position.set(X + 0.15, DESK + 0.1, Z + 0.86);
  k.root.add(sm2);

  // ── 관측소 단추(전등 12개 — 한 번에 그림, 누르면 소식을 보냄) ──
  const lampGeo = new THREE.SphereGeometry(0.03, 12, 8);
  const lamps = new THREE.InstancedMesh(lampGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), N);
  lamps.frustumCulled = false;
  k.root.add(lamps);
  const lampPos = ST.map(([u, v]) => new THREE.Vector3(wx(u), topY + 0.15, wz(v + (v < 0 ? -0.13 : 0.13))));
  const col = (hex: number): THREE.Color => new THREE.Color(hex);
  const cIdle = col(0x7a5a38);
  const cWait = col(0xffb341);
  const cSend = col(0x4ad37a);
  const cDone = col(0x6aa7ff);

  // ── 중앙 날씨 판(세운 그림판) ──
  const done: (Sym | null)[] = Array(N).fill(null);
  const board = new Board(
    1024,
    640,
    1.5,
    0.94,
    (g, w, h) => {
      g.fillStyle = c.bright ? '#f1e8d0' : '#1a150d';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#8fb062';
      g.fillRect(0, 0, w, 12);
      g.font = `900 40px ${FONT}`;
      g.fillStyle = c.bright ? '#2b1d0e' : '#fff3d6';
      g.textBaseline = 'top';
      g.fillText(L.office, 28, 24);
      const cw = (w - 56) / 4;
      const ch = (h - 110) / 3;
      for (let i = 0; i < N; i++) {
        const x = 28 + (i % 4) * cw;
        const y = 90 + Math.floor(i / 4) * ch;
        g.strokeStyle = c.bright ? 'rgba(80,60,30,0.5)' : 'rgba(255,230,180,0.3)';
        g.lineWidth = 3;
        g.strokeRect(x + 6, y + 6, cw - 12, ch - 12);
        g.font = `800 26px ${FONT}`;
        g.fillStyle = c.bright ? '#6b5a3a' : '#bba883';
        g.fillText(String(i + 1), x + 16, y + 14);
        const s = done[i];
        if (!s) continue;
        const cx = x + cw / 2;
        const cy = y + ch / 2 + 6;
        if (s === 'sun') {
          g.fillStyle = '#f2b632';
          g.beginPath();
          g.arc(cx, cy, 30, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = '#f2b632';
          g.lineWidth = 5;
          for (let a = 0; a < 8; a++) {
            g.beginPath();
            g.moveTo(cx + Math.cos((a * Math.PI) / 4) * 40, cy + Math.sin((a * Math.PI) / 4) * 40);
            g.lineTo(cx + Math.cos((a * Math.PI) / 4) * 54, cy + Math.sin((a * Math.PI) / 4) * 54);
            g.stroke();
          }
        } else {
          g.fillStyle = s === 'cloud' ? '#cfd6dd' : '#9fb1c4';
          for (const [dx, dy, r] of [[-26, 8, 24], [0, -6, 32], [28, 8, 24]] as [number, number, number][]) {
            g.beginPath();
            g.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
            g.fill();
          }
          g.fillRect(cx - 28, cy + 8, 56, 24);
          if (s === 'rain') {
            g.strokeStyle = '#3a78d8';
            g.lineWidth = 5;
            for (const dx of [-24, 0, 24]) {
              g.beginPath();
              g.moveTo(cx + dx, cy + 38);
              g.lineTo(cx + dx - 8, cy + 58);
              g.stroke();
            }
          }
        }
        g.font = `800 24px ${FONT}`;
        g.fillStyle = c.bright ? '#2b1d0e' : '#fff3d6';
        g.fillText(SYM_NAME[s], x + cw - 70, y + ch - 44);
      }
    },
    0.7
  );
  (board.mesh.material as THREE.MeshStandardMaterial).color.setScalar(c.bright ? 0.6 : 1);
  board.mesh.position.set(X, DESK + 0.98, Z - 0.9);
  board.mesh.rotation.x = -0.12;
  k.root.add(board.mesh);
  const bf = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1.0, 0.04), M.woodDark);
  bf.position.set(X, DESK + 0.98, Z - 0.94);
  bf.rotation.x = -0.12;
  c.statics.add(bf);
  const legs = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 0.05), M.woodDark);
  legs.position.set(X, DESK + 0.25, Z - 0.88);
  void legs;

  light(c, [X, 5.6, Z + 1.6], [X, 1.0, Z - 0.2], { intensity: 170, angle: 0.5, lens: 'warm', color: WARM });
  for (const ph of photosFor(COMM_PHOTOS, T.id)) {
    const f = photoFrame('comm', ph, { width: 0.9, bright: c.bright });
    if (f) {
      f.position.set(X + 2.2, 1.8, -13.85);
      k.root.add(f);
    }
  }

  // ── 신호 알갱이(선을 따라 달리는 빛) ──
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), M.current);
  dot.visible = false;
  k.root.add(dot);
  const tapS = (i: number): number => {
    // 선 위에서 i 번 관측소 아래 점의 길이 위치(0~1)
    const [u, v] = ST[i]!;
    let acc = 0;
    for (let s = 0; s + 1 < WIRE_PTS.length; s++) {
      const a = WIRE_PTS[s]!;
      const b = WIRE_PTS[s + 1]!;
      const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (Math.abs(a[1] - v) < 1e-6 && Math.abs(b[1] - v) < 1e-6 && u >= Math.min(a[0], b[0]) - 1e-6 && u <= Math.max(a[0], b[0]) + 1e-6) return (acc + Math.abs(u - a[0])) / total;
      acc += seg;
    }
    return 0;
  };
  let total = 0;
  for (let s = 0; s + 1 < WIRE_PTS.length; s++) total += Math.hypot(WIRE_PTS[s + 1]![0] - WIRE_PTS[s]![0], WIRE_PTS[s + 1]![1] - WIRE_PTS[s]![1]);
  const officeS = ((): number => {
    let acc = 0;
    for (let s = 0; s + 1 < WIRE_PTS.length; s++) {
      const a = WIRE_PTS[s]!;
      const b = WIRE_PTS[s + 1]!;
      if (a[0] === 0.8 && b[0] === 0.8) return (acc + Math.abs(OFFICE[1] - a[1])) / total;
      acc += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    return 0.5;
  })();
  const curve: PolyCurve = wireLen;
  void curve;

  // ── 상태 ──
  type St = 'idle' | 'wait' | 'send' | 'done';
  const state: St[] = Array(N).fill('idle');
  let active = false;
  let mode = 0;
  let sending = -1;
  let prog = 0;
  let dur = 1;
  let from = 0;
  let to = 0;
  let freeMsgT = 0;
  let demo = false;
  let demoT = 0;
  let demoI = 0;
  let ui: { status: ReturnType<typeof statusBox>; card: { set(big: string, title: string, note?: string): void }; btns: HTMLButtonElement[] } | null = null;
  let stopPick: (() => void) | null = null;
  const matrix = new THREE.Matrix4();

  function refreshUi(): void {
    if (!ui) return;
    ui.card.set(sending >= 0 ? `${sending + 1}` : '—', T.exp.using, sending >= 0 ? '' : T.exp.free);
    ui.btns.forEach((b, i) => {
      const s = state[i]!;
      b.textContent = s === 'done' ? `${i + 1} ${SYM_NAME[done[i]!]}` : String(i + 1);
      b.classList.toggle('is-on', s === 'done');
      b.style.opacity = s === 'wait' ? '0.65' : '';
    });
  }

  function press(i: number): void {
    if (!active) return;
    if (state[i] === 'done') return;
    if (sending >= 0) {
      if (i !== sending) {
        state[i] = 'wait';
        ui?.status.set(T.exp.fail, 'bad');
      }
      return;
    }
    sending = i;
    state[i] = 'send';
    prog = 0;
    from = tapS(i);
    to = officeS;
    const len = Math.abs(to - from) * total;
    dur = len / (mode === 0 ? 0.75 : 1.0) + 0.15;
    ui?.status.set(`${T.exp.using} · ${i + 1}`, 'info');
    refreshUi();
  }

  function finish(): void {
    const i = sending;
    sending = -1;
    done[i] = SYM[i]!;
    state[i] = 'done';
    for (let j = 0; j < N; j++) if (state[j] === 'wait') state[j] = 'wait';
    board.redraw();
    const n = state.filter((s) => s === 'done').length;
    if (n >= N) ui?.status.set(T.exp.success, 'ok');
    else {
      ui?.status.set(mode === 0 ? `${T.exp.free} · ${n}/${N}` : `${n}/${N}`, 'info');
      freeMsgT = 0;
    }
    refreshUi();
  }

  function reset(): void {
    demo = false;
    sending = -1;
    state.fill('idle');
    done.fill(null);
    board.redraw();
    dot.visible = false;
    wireMat.emissive.setHex(0x000000);
    ui?.status.set(mode === 0 ? T.exp.easy : T.exp.normal, 'info');
    refreshUi();
  }

  const exp = new Exp2({
    title: T.exp.title,
    line: T.line,
    desc: T.desc,
    view: { pos: [X + 0.2, 2.5, Z + 3.0], target: [X + 0.1, 1.15, Z - 0.2] },
    orbit: [1.2, 6],
    build(x, p) {
      active = true;
      mode = 0;
      p.choices(TX.levels, (i) => {
        mode = i;
        reset();
      });
      const status = statusBox(p, T.exp.easy);
      const cardh = p.card();
      cardh.set('—', T.exp.using, T.exp.free);
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin:6px 0;';
      const btns: HTMLButtonElement[] = [];
      for (let i = 0; i < N; i++) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mk-btn';
        b.style.cssText = 'padding:8px 2px;font-size:13px;';
        b.textContent = String(i + 1);
        b.addEventListener('click', () => !demo && press(i));
        grid.appendChild(b);
        btns.push(b);
      }
      p.body.appendChild(grid);
      btnRow(p, [
        {
          label: TX.demo,
          primary: true,
          onClick: () => {
            reset();
            demo = true;
            demoI = 0;
            demoT = 0.3;
            status.set(T.exp.demo, 'info');
          }
        },
        { label: TX.again, onClick: () => reset() }
      ]);
      p.body.appendChild(noteEl('shrunk'));
      ui = { status, card: cardh, btns };
      stopPick = pickOn(c, [lamps], (hit) => {
        if (hit.instanceId !== undefined && !demo) press(hit.instanceId);
      });
      void x;
      reset();
    },
    tail(_x, p) {
      sixCard(p.body, T.six, { mode: 'fold' });
      const d = p.text(T.mapNote, 'mk-exp-note');
      void d;
      p.text(T.more, 'mk-exp-note');
      addPhotos(p, T.id);
    },
    exit() {
      active = false;
      stopPick?.();
      stopPick = null;
      sending = -1;
      state.fill('idle');
      done.fill(null);
      board.redraw();
      dot.visible = false;
      wireMat.emissive.setHex(0x000000);
      ui = null;
      demo = false;
    }
  });

  k.station({ id: T.id, title: T.title, pos: [X, Z], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.2, bubbleY: 2.4, experience: exp });
  void tags;

  return {
    update(dt, t) {
      // 전등 색
      const blink = 0.5 + 0.5 * Math.sin(t * 9);
      for (let i = 0; i < N; i++) {
        const s = active ? state[i]! : 'idle';
        const colr = s === 'send' ? cSend : s === 'done' ? cDone : s === 'wait' ? cWait.clone().multiplyScalar(0.25 + 0.75 * blink) : cIdle;
        matrix.makeTranslation(lampPos[i]!);
        lamps.setMatrixAt(i, matrix);
        lamps.setColorAt(i, colr);
      }
      lamps.instanceMatrix.needsUpdate = true;
      if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
      if (!active) return;
      if (demo) {
        demoT -= dt;
        if (demoT <= 0 && sending < 0) {
          if (demoI < N) press(demoI++);
          else demo = false;
          demoT = 0.15;
        }
      }
      if (sending >= 0) {
        prog = Math.min(1, prog + dt / dur);
        const u = from + (to - from) * Math.min(1, prog);
        const p3 = wireLen.getPoint(u);
        dot.position.copy(p3);
        dot.visible = true;
        wireMat.emissive.setHex(0x8a4a0a);
        if (prog >= 1) {
          dot.visible = false;
          wireMat.emissive.setHex(0x000000);
          finish();
        }
      } else {
        dot.visible = false;
        wireMat.emissive.setHex(0x000000);
        freeMsgT = ease(freeMsgT, 1, dt, 1);
      }
    }
  };
}
