// radio-bands 방송국마다 다른 번호 — 연습 방송국 셋(번호 나누기)과 전파 종류별 닿는 곳(멀리 보내기) 모형.
// 값: 우리나라 AM 방송 540~1,584킬로헤르츠, FM 88~108메가헤르츠(V2-135·136), 단파는 약 100~300 km 높이 전리층에서 반사돼 수천 km까지(V2-128),
// 중파는 산·건물에 가려도 잘 들리고 초단파는 가리면 잘 안 들림(V2-126·127). 방송국 번호·섞임 정도는 연습용(체험용 숫자)이다.
// 단파가 산 뒤 가까운 곳에 닿는지는 값 표에 없어 그 칸을 아예 보이지 않는다(판정).

import * as THREE from 'three';
import { type Ctx, type TagBag, Board, C_COLOR, OK_COLOR, BAD_COLOR, clamp01, light, statusLine, subHead, levelChoice, Demo, woodPlinth, WaveRings, WAVE } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { CX } from './text';
import { Exp3, type Part, box, cyl, loc, mesh, panelView, setRod, stand } from './util';
import { Tuner } from './synth';
import { FONT } from '../../../../../musk/kit/text';

const S = TEXT.bands;
const T = CX.bands;
const SLOT = SLOTS['radio-bands']!;
const PH = 0.8;
const FMIN = 540;
const FMAX = 1584;
const COLORS = ['#e0903a', '#2fb3a8', '#a77be0'];
const HEX = [0xe0903a, 0x2fb3a8, 0xa77be0];
const START_EASY = [700, 700, 1100];
const START_NORMAL = [1000, 1040, 1300];

type Pt = [number, number, number];
/** 전파 종류별 길(가운데 선, 모형 좌표) — 막히면 끝 점에서 멈춘다 */
const PATHS: { pts: Pt[]; block: boolean }[] = [
  // 중파: 땅을 따라 산 위를 넘어 산 뒤까지, 바다 앞에서 약해진다
  { pts: [[-0.8, 0.5, 0.3], [-0.45, 0.2, 0.3], [-0.12, 0.5, 0.3], [0.25, 0.14, 0.3], [0.62, 0.1, 0.3]], block: false },
  // 단파: 하늘로 올라 전리층에서 되돌아 바다 건너에 내려온다
  { pts: [[-0.8, 0.5, 0.3], [-0.2, 1.17, 0.3], [0.45, 1.17, 0.3], [1.05, 0.2, 0.3]], block: false },
  // 초단파: 곧게 가다 산에 가려 멈춘다
  { pts: [[-0.8, 0.5, 0.3], [-0.5, 0.42, 0.3], [-0.24, 0.34, 0.3]], block: true }
];
/** 닿는가: [산 뒤, 먼 곳] — null 은 값 표에 없어 견주지 않음 */
// 값 표(V2-126~128)에 있는 것만: 중파는 산 뒤 ○(V2-126), 단파는 먼 곳 ○(V2-128), 초단파는 산 뒤 ×(V2-127).
// 「중파·초단파는 먼 곳에 닿지 않는다」는 값 표에 근거가 없어 보이지 않는다(null).
const REACH: (boolean | null)[][] = [
  [true, null],
  [null, true],
  [false, null]
];

export function buildBands(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const yaw = SLOT.yaw;
  woodPlinth(c, px, pz, 1.25, 0.55, PH, yaw);
  const { st, dyn } = stand(c, px, PH, pz, yaw);
  const M = c.M;
  const grass = c.P.get('rd:grass', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x8fae6a : 0x3f5a35, roughness: 0.95 }));
  const rock = c.P.get('rd:mountain', () => new THREE.MeshStandardMaterial({ color: c.bright ? 0x9a9488 : 0x59554c, roughness: 0.95, flatShading: true }));
  const skyBand = c.P.get('rd:iono', () => new THREE.MeshBasicMaterial({ color: 0x7aa8ff, transparent: true, opacity: c.bright ? 0.28 : 0.38, depthWrite: false, side: THREE.DoubleSide }));

  // ── 정적: 땅·바다·산·건물·송신탑 셋 ──
  box(2.5, 0.04, 1.0, M.woodLight, 0, 0.02, 0, st);
  box(1.55, 0.06, 0.96, grass, -0.46, 0.07, 0, st);
  box(0.9, 0.04, 0.96, M.sea, 0.7, 0.06, 0, st);
  box(0.42, 0.06, 0.96, grass, 1.1, 0.07, 0, st);
  const mt = mesh(new THREE.ConeGeometry(0.3, 0.5, 6), rock, -0.14, 0.3, 0.3, st);
  mt.rotation.y = 0.5;
  mesh(new THREE.ConeGeometry(0.2, 0.32, 6), rock, 0.06, 0.23, 0.0, st).rotation.y = 0.2;
  // 건물(작은 상자들)
  for (const [x, z, w, h, d] of [[-0.12, -0.25, 0.14, 0.26, 0.12], [0.08, -0.28, 0.12, 0.18, 0.12], [0.2, -0.22, 0.1, 0.12, 0.12]] as number[][]) box(w!, h!, d!, c.bright ? M.paper : M.iron, x!, 0.1 + h! / 2, z!, st);
  // 송신탑 셋(나란히)
  const mast = (x: number, hex: number): void => {
    cyl(0.01, 0.014, 0.5, M.iron, x, 0.1 + 0.25, 0.3, st, 6);
    box(0.08, 0.012, 0.012, M.iron, x, 0.1 + 0.4, 0.3, st);
    const lamp = mesh(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshBasicMaterial({ color: hex, toneMapped: false }), x, 0.1 + 0.52, 0.3, st);
    void lamp;
  };
  mast(-0.95, HEX[0]!);
  mast(-0.8, HEX[1]!);
  mast(-0.65, HEX[2]!);
  // 받는 집 둘(산 뒤·먼 곳)
  const houseMat = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: 0x6a6258, emissive: 0x000000, roughness: 0.6 });
  const nearMat = houseMat();
  const farMat = houseMat();
  const nearH = mesh(new THREE.BoxGeometry(0.12, 0.1, 0.1), nearMat, 0.36, 0.15, 0.3, dyn);
  const farH = mesh(new THREE.BoxGeometry(0.12, 0.1, 0.1), farMat, 1.08, 0.15, 0.3, dyn);
  mesh(new THREE.ConeGeometry(0.09, 0.07, 4), M.rust, 0.36, 0.235, 0.3, st).rotation.y = Math.PI / 4;
  mesh(new THREE.ConeGeometry(0.09, 0.07, 4), M.rust, 1.08, 0.235, 0.3, st).rotation.y = Math.PI / 4;
  void nearH;
  void farH;
  // 전리층 띠(하늘 위, 실제보다 낮고 크게 그린 것)
  const iono = mesh(new THREE.PlaneGeometry(2.5, 0.9), skyBand, 0, 1.28, 0.05, dyn);
  iono.rotation.x = -Math.PI / 2;
  const ionoEdge = box(2.5, 0.012, 0.012, M.glowD, 0, 1.28, -0.4, st);
  void ionoEdge;

  // ── 움직이는 것: 길(막대)과 달리는 점, 퍼지는 고리(고른 방송국) ──
  const pathRods: THREE.Mesh[][] = PATHS.map((p, i) => {
    const arr: THREE.Mesh[] = [];
    for (let k = 0; k + 1 < p.pts.length; k++) {
      const r = mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 5), M.wave, 0, 0, 0, dyn);
      setRod(r, p.pts[k]!, p.pts[k + 1]!);
      r.visible = false;
      arr.push(r);
    }
    void i;
    return arr;
  });
  const dot = mesh(new THREE.SphereGeometry(0.026, 10, 8), M.glowD, 0, 0, 0, dyn);
  dot.visible = false;
  const rings = new WaveRings(WAVE, 6, 0.03);
  rings.mesh.position.set(-0.8, 0.62, 0.3);
  rings.reach = 0.55;
  rings.speed = 0.4;
  rings.every = 0.7;
  dyn.add(rings.mesh);

  // 이름표
  const TG = S.tags;
  // 탑 셋이 0.15 m 간격이라 이름표 셋을 따로 달면 겹친다 — 한 장으로
  tags.add(TG.towersAll, loc(px, PH, pz, yaw, -0.8, 0.86, 0.3), { yaw, color: C_COLOR });
  tags.add(TG.ionosphere, loc(px, PH, pz, yaw, 0.2, 1.4, 0.3), { yaw, color: C_COLOR });
  tags.add(TG.mountain, loc(px, PH, pz, yaw, -0.3, 0.6, 0.36), { yaw, color: C_COLOR });
  tags.add(TG.building, loc(px, PH, pz, yaw, 0.26, 0.36, -0.22), { yaw, color: C_COLOR });
  tags.add(T.far, loc(px, PH, pz, yaw, 1.08, 0.46, 0.3), { yaw, color: C_COLOR });
  tags.add(T.mountain, loc(px, PH, pz, yaw, 0.36, 0.46, 0.3), { yaw, color: C_COLOR });
  light(c, [px, 4.2, pz + Math.cos(yaw) * 1.8], [px, PH + 0.6, pz], { intensity: 150, angle: 0.5, lens: 'warm', color: 0xffe2c0 });

  // 번호 칸 그림판(3D 판 위에도 보임)
  const board = new Board(1024, 360, 1.26, 0.443, () => {}, c.bright ? 0.15 : 0.6); // 밝은 모드에서 하얗게 날아가지 않게
  board.mesh.position.set(0, 0.58, -0.52);
  dyn.add(board.mesh);
  box(1.34, 0.5, 0.04, M.frame, 0, 0.58, -0.555, st);

  const st2 = {
    active: false,
    lv: 0 as 0 | 1,
    f: [...START_EASY],
    listen: 0,
    kind: -1,
    reachShown: [null, null] as (boolean | null)[],
    done: false,
    farDone: false,
    prog: 0,
    msg: '',
    pulse: 0
  };
  let status: ReturnType<typeof statusLine> | null = null;
  let sliders: { set(v: number): void }[] = [];
  let specCv: HTMLCanvasElement | null = null;
  let meters: { mix: { set(k: number, t?: string): void } } | null = null;
  let reachBox: HTMLElement | null = null;
  let askBox: HTMLElement | null = null;
  let kindCtl: { set(i: number): void; el: HTMLElement } | null = null;
  let listenCtl: { set(i: number): void } | null = null;
  let tuner: Tuner | null = null;
  const demo = new Demo();

  const wid = (): number => (st2.lv === 0 ? 20 : 12);
  const pair = (i: number, j: number): number => {
    const d = Math.abs(st2.f[i]! - st2.f[j]!) / wid();
    return 1 / (1 + d * d);
  };
  const mixOf = (i: number): number => {
    let m = 0;
    for (let j = 0; j < 3; j++) if (j !== i) m = Math.max(m, pair(i, j));
    return m;
  };
  const maxMix = (): number => Math.max(mixOf(0), mixOf(1), mixOf(2));

  const setMsg = (t: string, k: 'ok' | 'bad' | 'info'): void => {
    if (st2.msg === t) return;
    st2.msg = t;
    status?.set(t, k);
  };

  const drawBoard = (): void => {
    board.setDraw((g, w, h) => {
      g.fillStyle = c.bright ? '#f6ecd6' : '#1c1610';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9a24a';
      g.lineWidth = 8;
      g.strokeRect(4, 4, w - 8, h - 8);
      const x0 = 50;
      const x1 = w - 50;
      const xOf = (f: number): number => x0 + ((f - FMIN) / (FMAX - FMIN)) * (x1 - x0);
      g.strokeStyle = c.bright ? '#6b5a3a' : '#cdb98c';
      g.fillStyle = g.strokeStyle;
      g.lineWidth = 3;
      g.font = `700 26px ${FONT}`;
      g.textAlign = 'center';
      for (let f = 600; f <= 1500; f += 100) {
        g.beginPath();
        g.moveTo(xOf(f), h - 70);
        g.lineTo(xOf(f), h - 54);
        g.stroke();
        g.fillText(String(f), xOf(f), h - 28);
      }
      g.textAlign = 'left';
      g.fillText('kHz', x1 - 40, 36);
      for (let i = 0; i < 3; i++) {
        const x = xOf(st2.f[i]!);
        g.fillStyle = COLORS[i]!;
        g.fillRect(x - 10, 60 + i * 6, 20, h - 140 - i * 6);
        g.beginPath();
        g.arc(x, 60 + i * 6, 22, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#10100c';
        g.font = `900 24px ${FONT}`;
        g.textAlign = 'center';
        g.fillText(['가', '나', '다'][i]!, x, 69 + i * 6);
      }
      const mx = maxMix();
      if (mx > 0.1) {
        g.fillStyle = '#e0574a';
        g.font = `800 32px ${FONT}`;
        g.textAlign = 'center';
        g.fillText(T.sameAlert, w / 2, 40);
      }
    });
  };
  const drawSpec = (): void => {
    if (!specCv) return;
    const g = specCv.getContext('2d')!;
    const W = specCv.width;
    const H = specCv.height;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(127,127,127,0.18)';
    g.fillRect(0, 0, W, H);
    const xOf = (f: number): number => 20 + ((f - FMIN) / (FMAX - FMIN)) * (W - 40);
    g.font = '700 16px sans-serif';
    g.textAlign = 'center';
    g.fillStyle = 'rgba(127,127,127,0.9)';
    for (let f = 600; f <= 1500; f += 300) g.fillText(String(f), xOf(f), H - 6);
    for (let i = 0; i < 3; i++) {
      const x = xOf(st2.f[i]!);
      g.fillStyle = COLORS[i]!;
      g.fillRect(x - 6, 14 + i * 4, 12, H - 40 - i * 4);
      g.beginPath();
      g.arc(x, 14 + i * 4, 12, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#10100c';
      g.font = '900 15px sans-serif';
      g.fillText(['가', '나', '다'][i]!, x, 19 + i * 4);
    }
  };

  const refresh = (): void => {
    drawBoard();
    drawSpec();
    const mx = maxMix();
    meters?.mix.set(clamp01(mx), '');
    if (!st2.active) return;
    if (mx > 0.35) setMsg(S.exp.same, 'bad');
    else if (mx > 0.1) setMsg(`${S.exp.same}`, 'bad');
    else if (!st2.done) {
      st2.done = true;
      setMsg(S.exp.ok, 'ok');
    }
    if (mx > 0.1) st2.done = false;
    if (tuner?.on) updateTuner();
  };

  const updateTuner = (): void => {
    const lv = [0, 0, 0];
    for (let i = 0; i < 3; i++) lv[i] = i === st2.listen ? 1 : pair(st2.listen, i) * 0.9;
    tuner?.set(lv, 0);
  };

  const showReach = (): void => {
    if (!reachBox) return;
    reachBox.replaceChildren();
    if (st2.kind < 0) return;
    const row = document.createElement('div');
    // 값 표에 없는 칸(단파가 산 뒤에 닿는가)은 「—」로 두지 않고 아예 보이지 않는다(판정)
    const cells = ([T.mountain, T.far] as string[]).map((label, i) => [label, REACH[st2.kind]![i]!] as const).filter(([, r]) => r !== null);
    row.style.cssText = `display:grid;grid-template-columns:repeat(${cells.length},1fr);gap:6px;margin:6px 0;`;
    cells.forEach(([label, r]) => {
      const d = document.createElement('div');
      d.className = 'mk-exp-text';
      const col = r ? '#4cc47a' : '#e0574a';
      d.style.cssText = `padding:8px 10px;border-radius:8px;border-left:5px solid ${col};background:rgba(127,127,127,0.12);font-weight:800;`;
      d.textContent = `${label}: ${r ? T.reach[0] : T.reach[1]}`;
      row.appendChild(d);
    });
    reachBox.appendChild(row);
  };

  const pickKind = (k: number): void => {
    st2.kind = k;
    st2.prog = 0;
    kindCtl?.set(k);
    showReach();
    if (k === 1) {
      st2.farDone = true;
      setMsg(S.exp.okFar, 'ok');
    } else if (k === 0) setMsg(S.exp.badFar, 'bad');
    else setMsg(`${T.kinds[2]} — ${T.mountain}: ${T.reach[1]}`, 'info');
  };

  const buildAsk = (): void => {
    if (!askBox) return;
    askBox.replaceChildren();
    const h = document.createElement('div');
    h.className = 'mk-exp-text';
    h.style.fontWeight = '800';
    h.textContent = S.exp.taskNormal;
    askBox.appendChild(h);
    const row = document.createElement('div');
    row.className = 'mk-exp-seg';
    T.answers.forEach((o, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = o;
      b.addEventListener('click', () => {
        pickKind(i);
        st2.msg = '';
        if (i === T.farAnswer) setMsg(S.exp.okFar, 'ok');
        else setMsg(S.exp.badFar, 'bad');
      });
      row.appendChild(b);
    });
    askBox.appendChild(row);
  };

  const reset = (): void => {
    demo.stop();
    st2.f = [...(st2.lv === 0 ? START_EASY : START_NORMAL)];
    st2.kind = -1;
    st2.done = false;
    st2.farDone = false;
    st2.msg = '';
    sliders.forEach((s, i) => s.set(st2.f[i]!));
    showReach();
    if (askBox) askBox.replaceChildren();
    if (st2.lv === 1) buildAsk();
    kindCtl?.el.querySelectorAll('button').forEach((b) => b.classList.remove('is-on'));
    refresh();
    if (!st2.msg) setMsg(S.exp.same, 'bad');
  };

  const exp = new Exp3({
    id: S.id,
    title: S.title,
    line: S.line,
    desc: S.desc,
    also: S.also,
    more: S.more,
    notes: ['practice', 'bigger', 'simple'],
    get view() {
      return panelView(px, PH + 0.4, pz, yaw, 3.6, 1.0, 0.12);
    },
    get viewPhone() {
      return panelView(px, PH + 0.5, pz, yaw, 3.7, 1.0, 0);
    },
    orbit: [1.8, 6.5],
    build(x, p) {
      st2.active = true;
      tuner = new Tuner();
      levelChoice(p, (lv) => {
        st2.lv = lv;
        sliders.forEach((s) => void s);
        reset();
      }, st2.lv);
      status = statusLine(p);
      subHead(p, S.exp.split);
      specCv = document.createElement('canvas');
      specCv.width = 420;
      specCv.height = 96;
      Object.assign(specCv.style, { width: '100%', maxWidth: '420px', height: 'auto', display: 'block', borderRadius: '8px' });
      p.body.appendChild(specCv);
      sliders = [];
      for (let i = 0; i < 3; i++) {
        const s = p.slider({
          label: `${T.sliders[i]} ${T.freqs[0]}`,
          min: FMIN,
          max: FMAX,
          step: 5,
          value: st2.f[i]!,
          format: (v) => `${v} ${T.freqs[1]}`,
          ends: [`${FMIN}`, `${FMAX}`],
          onInput: (v) => {
            demo.stop();
            const val = st2.lv === 0 ? Math.round(v / 100) * 100 : v;
            st2.f[i] = val;
            if (st2.lv === 0) s.set(val);
            st2.msg = '';
            refresh();
          }
        });
        sliders.push(s);
      }
      meters = { mix: p.meter(T.mix) };
      subHead(p, '듣기');
      listenCtl = p.choices(T.sliders, (i) => {
        st2.listen = i;
        tuner?.start();
        updateTuner();
      }, st2.listen);
      subHead(p, S.exp.far);
      p.text(T.kindHint, 'mk-exp-note');
      kindCtl = p.choices(T.kinds, (i) => pickKind(i), -1);
      kindCtl.el.querySelectorAll('button').forEach((b) => b.classList.remove('is-on'));
      reachBox = document.createElement('div');
      p.body.appendChild(reachBox);
      askBox = document.createElement('div');
      p.body.appendChild(askBox);
      p.button(TEXT.ui.demo, () => startDemo());
      p.button(TEXT.ui.reset, () => reset());
      void x;
      reset();
    },
    update(dt, t) {
      void t;
      demo.update(dt);
      st2.pulse += dt;
      rings.emitting = true;
      rings.update(dt);
      tuner?.update(dt);
      // 길 그리기(고른 종류만)
      for (let i = 0; i < 3; i++) for (const r of pathRods[i]!) r.visible = st2.kind === i;
      if (st2.kind >= 0) {
        const path = PATHS[st2.kind]!;
        const segs: number[] = [];
        let total = 0;
        for (let k = 0; k + 1 < path.pts.length; k++) {
          const a = new THREE.Vector3(...path.pts[k]!);
          const b = new THREE.Vector3(...path.pts[k + 1]!);
          segs.push(a.distanceTo(b));
          total += segs[k]!;
        }
        st2.prog = (st2.prog + dt * 0.5) % 1.4;
        const u = Math.min(1, st2.prog / 1.0) * total;
        let acc = 0;
        for (let k = 0; k < segs.length; k++) {
          if (u <= acc + segs[k]! || k === segs.length - 1) {
            const a = new THREE.Vector3(...path.pts[k]!);
            const b = new THREE.Vector3(...path.pts[k + 1]!);
            dot.position.lerpVectors(a, b, clamp01((u - acc) / segs[k]!));
            break;
          }
          acc += segs[k]!;
        }
        dot.visible = st2.prog < 1.15;
      } else dot.visible = false;
      // 받는 집 불빛
      const rn = st2.kind >= 0 ? REACH[st2.kind]![0] : null;
      const rf = st2.kind >= 0 ? REACH[st2.kind]![1] : null;
      const blink = 0.5 + 0.5 * Math.sin(st2.pulse * 6);
      nearMat.emissive.setHex(rn ? 0x2fa860 : rn === false && st2.kind >= 0 ? 0x802020 : 0x000000);
      nearMat.emissiveIntensity = rn !== null && st2.kind >= 0 ? 0.5 + 0.5 * blink : 0;
      farMat.emissive.setHex(rf ? 0x2fa860 : rf === false && st2.kind >= 0 ? 0x802020 : 0x000000);
      farMat.emissiveIntensity = rf !== null && st2.kind >= 0 ? 0.5 + 0.5 * blink : 0;
    },
    exit() {
      st2.active = false;
      demo.stop();
      tuner?.stop();
      tuner = null;
      rings.emitting = false;
      rings.clear();
      for (const arr of pathRods) for (const r of arr) r.visible = false;
      dot.visible = false;
      nearMat.emissiveIntensity = 0;
      farMat.emissiveIntensity = 0;
      status = null;
      specCv = null;
      meters = null;
      reachBox = null;
      askBox = null;
      kindCtl = null;
      listenCtl = null;
      sliders = [];
    }
  });

  function startDemo(): void {
    reset();
    status?.set(S.exp.demo, 'info');
    const steps: { at: number; run: () => void }[] = [];
    const target = [700, 1000, 1300];
    target.forEach((v, i) =>
      steps.push({
        at: 0.5 + i * 1.2,
        run: () => {
          st2.f[i] = v;
          sliders[i]?.set(v);
          refresh();
        }
      })
    );
    steps.push({ at: 4.6, run: () => pickKind(1) });
    steps.push({ at: 10, run: () => status?.set(TEXT.ui.demoEnd, 'info') });
    demo.start(steps);
  }

  c.kit.station({ id: S.id, title: S.title, pos: [px, pz], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.0, bubbleY: 2.1, experience: exp });
  void OK_COLOR;
  void BAD_COLOR;
  void listenCtl;
  return {
    stations: 1,
    update() {},
    dispose() {
      tuner?.stop();
    }
  };
}
