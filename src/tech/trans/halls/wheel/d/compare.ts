// wheel-compare 쓰임이 다른 길들(작업자 d/) — 네모 받침. 뒤: 「쓰임이 다름」 판(탈것마다 힘을 얻는 길·알맞은 곳), 가운데: 힘의 줄기(사람·짐승 → 바람 → 불로 물을 끓임), 앞: 배 길이 견줌 물판.
// 조작: ① 탈것을 고르고 힘을 얻는 길을 짝지으면 판의 줄이 채워진다 ② 배 막대를 눌러 긴 것부터 늘어놓으면 배가 왼쪽 끝을 맞춰 옮겨 가 길이가 견줘 보인다. 시범·처음부터.
// 갈래: 짝이 틀림(그 탈것의 힘 글) / 가장 긴 배를 먼저 안 고름(fail) / 차례대로 놓음(success). 배 길이 막대·모형은 값 표(T1-030·033)의 가운데 값에 견준 것.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type TagBag, Exp, Board, addStation, boxPlinth, light, rigid, el, btn, resultLine, levelRow, infoInto, setHook, tag, Marker, D_COLOR } from '../common';
import { COMPARE, UI } from '../data';
import type { Slot } from '../zone';
import { frameOf, bake, wheelDisc, viewOf } from '../b/local';
import { FONT, roundRect } from '../../../../../musk/kit/text';

const H = 0.8;
/** 모형 배 길이(통나무배 · 혼자 젓는 떼배 · 제주도 떼배), 1 m → 0.145 */
const LEN = [0.36, 0.36, 0.94];
/** 처음 놓인 줄(섞어 둠)과 줄의 앞뒤 자리 */
const HOME_LANE = [0, 1, 2];
const LANE_Z = [0.33, 0.53, 0.73];
const HOME_X = 0.55;
const LEFT = -1.08;
/** 짝 고르기에서 힘 글이 놓이는 차례 */
const POWER_ORDER = [2, 0, 3, 1];

export function buildCompare(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const f = frameOf(c, s);
  boxPlinth(c, f.X, f.Z, 1.45, 0.9, H, true, M.glowD, s.yaw);
  const box = (w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    return m;
  };

  // ── 정적: 힘의 줄기 세 장면 + 화살표 + 물판 ──
  const st = new THREE.Group();
  f.root.add(st);
  const mz = -0.12;
  // 사람·짐승: 수레를 끄는 소
  const cx = -0.98;
  st.add(box(0.28, 0.04, 0.18, M.woodLight, cx - 0.14, H + 0.14, mz));
  for (const dz of [-0.11, 0.11]) {
    const w = wheelDisc(c, 0.1, true);
    w.rotation.y = Math.PI / 2;
    w.position.set(cx - 0.14, H + 0.1, mz + dz);
    st.add(w);
  }
  st.add(box(0.24, 0.015, 0.015, M.woodDark, cx + 0.1, H + 0.14, mz + 0.06), box(0.24, 0.015, 0.015, M.woodDark, cx + 0.1, H + 0.14, mz - 0.06));
  st.add(box(0.18, 0.1, 0.1, M.oak, cx + 0.25, H + 0.14, mz), box(0.07, 0.065, 0.07, M.oak, cx + 0.37, H + 0.18, mz));
  for (const dz of [-0.028, 0.028]) st.add(box(0.012, 0.04, 0.012, M.paper, cx + 0.38, H + 0.232, mz + dz));
  for (const dx of [0.19, 0.31]) for (const dz of [-0.035, 0.035]) st.add(box(0.025, 0.09, 0.025, M.oak, cx + dx, H + 0.045, mz + dz));
  // 바람: 돛배
  st.add(box(0.34, 0.07, 0.13, M.wood, 0, H + 0.07, mz), box(0.016, 0.34, 0.016, M.woodDark, 0, H + 0.27, mz), box(0.012, 0.23, 0.2, M.canvas, 0.015, H + 0.3, mz), box(0.44, 0.012, 0.22, M.water, 0, H + 0.02, mz));
  for (let k = 0; k < 3; k++) st.add(box(0.12, 0.008, 0.008, M.glowC, -0.24 - (k % 2) * 0.05, H + 0.24 + k * 0.07, mz));
  // 불 → 물 → 증기
  const sx = 0.98;
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.34, 20), M.iron);
  boiler.rotation.z = Math.PI / 2;
  boiler.position.set(sx, H + 0.18, mz);
  const chim = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.16, 12), M.ironDark);
  chim.position.set(sx + 0.11, H + 0.34, mz);
  st.add(boiler, chim, box(0.36, 0.06, 0.18, M.stoneDark, sx, H + 0.03, mz), box(0.14, 0.035, 0.012, M.glowB, sx - 0.06, H + 0.075, mz + 0.092));
  for (const x of [-0.49, 0.49]) {
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.08, 10), M.brass);
    head.rotation.z = -Math.PI / 2;
    head.position.set(x + 0.08, H + 0.13, mz);
    st.add(box(0.13, 0.022, 0.022, M.brass, x - 0.01, H + 0.13, mz), head);
  }
  st.add(box(2.6, 0.012, 0.54, M.water, 0, H + 0.006, 0.52));
  // 판 받침 기둥
  for (const x of [-0.8, 0.8]) st.add(box(0.035, 0.5, 0.035, M.woodDark, x, H + 0.25, -0.72));
  f.tag(tags, COMPARE.line3[0]!, -0.98, H + 0.36, mz, D_COLOR);
  f.tag(tags, COMPARE.line3[1]!, 0, H + 0.53, mz, D_COLOR);
  // 김이 이름표를 뚫고 지나가지 않게 하나는 솥 앞 아래, 하나는 김 위에
  f.tag(tags, COMPARE.line3[2]!, 0.98, H + 0.07, mz + 0.24, D_COLOR);
  f.tag(tags, COMPARE.line3Next, 0.98, H + 0.68, mz + 0.02, D_COLOR);
  bake(c, f, st);

  // ── 쓰임이 다름 판 ──
  const W = COMPARE.wall;
  const matched = [false, false, false, false];
  const board = new Board(
    1024,
    470,
    2.2,
    1.01,
    (g, w, h) => {
      g.fillStyle = '#1d1830';
      roundRect(g, 0, 0, w, h, 20);
      g.fill();
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      g.fillStyle = '#c9bdfb';
      g.font = `800 40px ${FONT}`;
      g.fillText(COMPARE.wallTitle, 28, 42);
      W.forEach((r, i) => {
        const y = 82 + i * 83;
        g.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.1)';
        const rh = i === W.length - 1 ? 124 : 78; // 마지막 줄(돛배)은 글이 길어 두 줄 자리
        g.fillRect(16, y, w - 32, rh);
        g.fillStyle = '#f7f0e2';
        g.font = `800 32px ${FONT}`;
        g.fillText(r.name, 28, y + rh / 2);
        g.font = `700 27px ${FONT}`;
        if (!matched[i]) {
          g.fillStyle = '#8d84b0';
          g.fillText('？', 290, y + rh / 2);
          return;
        }
        g.fillStyle = '#ffd59a';
        g.fillText(r.power, 290, y + 22);
        g.fillStyle = '#e6e0f5';
        // 긴 글은 두 줄로
        const words = r.use.split(' ');
        let line = '';
        const lines: string[] = [];
        for (const wd of words) {
          const next = line ? `${line} ${wd}` : wd;
          if (g.measureText(next).width > w - 320 && line) {
            lines.push(line);
            line = wd;
          } else line = next;
        }
        lines.push(line);
        if (lines.length === 1) g.fillText(lines[0]!, 290, y + 56);
        else {
          g.fillText(lines[0]!, 290, y + 62);
          g.fillText(lines.slice(1).join(' '), 290, y + 98);
        }
      });
    },
    0.85
  );
  board.mesh.position.set(0, H + 1.13, -0.72);
  f.root.add(board.mesh);

  // ── 배 셋 ──
  const B = COMPARE.lengths.boats;
  const boats = LEN.map((len, k) => {
    const g = new THREE.Group();
    if (k === 0) {
      // 통나무배: 속을 판 통나무
      g.add(box(len - 0.06, 0.035, 0.09, M.wood, 0, 0.02, 0));
      for (const dz of [-0.045, 0.045]) g.add(box(len - 0.06, 0.035, 0.018, M.woodDark, 0, 0.055, dz));
      for (const sg of [-1, 1]) {
        const end = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.07, 6), M.woodDark);
        end.rotation.z = (-sg * Math.PI) / 2;
        end.position.set(sg * (len / 2 - 0.035), 0.04, 0);
        g.add(end);
      }
    } else {
      // 떼배: 통나무를 엮은 것
      for (let i = 0; i < 4; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, len, 8), M.woodLight);
        log.rotation.z = Math.PI / 2;
        log.position.set(0, 0.022, -0.057 + i * 0.038);
        g.add(log);
      }
      for (const x of [-len * 0.35, len * 0.35]) g.add(box(0.025, 0.012, 0.17, M.rope, x, 0.045, 0));
      if (k === 2) g.add(box(0.014, 0.2, 0.014, M.woodDark, 0.05, 0.14, 0), box(0.008, 0.12, 0.13, M.canvas, 0.06, 0.17, 0), box(0.05, 0.05, 0.015, M.woodDark, -len / 2 + 0.02, 0.035, 0));
    }
    rigid([g]);
    g.position.set(HOME_X, H + 0.014, LANE_Z[HOME_LANE[k]!]!);
    f.root.add(g);
    const b = B[k]!;
    const easyTag = tag(`${b.name} · ${b.len}`, 0.058, D_COLOR);
    const normTag = tag(b.len, 0.058, D_COLOR);
    for (const t of [easyTag, normTag]) {
      t.position.set(0, 0.045, 0.02);
      t.rotation.x = -0.9;
      t.geometry.computeBoundingBox();
      g.add(t);
    }
    normTag.visible = false;
    return { g, easyTag, normTag };
  });

  light(c, f.W(0, 5.4, 2.2), [f.X, H, f.Z], { intensity: 150, angle: 0.36 });

  // ── 상태 ──
  const marker = new Marker(0.09);
  let selName = -1;
  let order: number[] = [];
  let easy = true;
  let fast = 1;
  let demo = -1;
  let demoT = 0;
  let outcome: '' | 'pair' | 'wrong' | 'success' | 'fail' = '';
  let lastResult = '';
  let ui: { res: ReturnType<typeof resultLine>; names: HTMLButtonElement[]; powers: HTMLButtonElement[]; bars: HTMLButtonElement[] } | null = null;

  const say = (kind: 'ok' | 'bad' | 'info', text: string): void => {
    lastResult = text;
    ui?.res.set(kind, text);
  };
  const paint = (): void => {
    boats.forEach((b) => {
      b.easyTag.visible = easy;
      b.normTag.visible = !easy;
    });
    if (!ui) return;
    ui.names.forEach((b, i) => {
      b.classList.toggle('sel', i === selName);
      b.classList.toggle('done', matched[i]!);
    });
    ui.powers.forEach((b, i) => (b.style.opacity = matched[POWER_ORDER[i]!] ? '0.45' : ''));
    ui.bars.forEach((b, k) => {
      const t = b.querySelector('span')!;
      t.textContent = easy ? `${B[k]!.name} · ${B[k]!.len}` : B[k]!.len;
      const r = order.indexOf(k);
      b.classList.toggle('done', r >= 0);
    });
  };
  const pickName = (i: number): void => {
    if (matched[i]) return;
    selName = i;
    paint();
  };
  const pickPower = (i: number): void => {
    if (selName < 0 || matched[selName]) {
      if (!matched.every(Boolean)) say('info', COMPARE.wallHow);
      return;
    }
    const row = W[selName]!;
    if (i === selName) {
      matched[i] = true;
      outcome = 'pair';
      board.redraw();
      say('ok', `${row.name} · ${row.power}`);
      selName = -1;
    } else {
      outcome = 'wrong';
      say('bad', `${COMPARE.wrongPair} ${row.name} · ${row.power}`);
    }
    paint();
  };
  const pickBoat = (k: number): void => {
    if (order.includes(k)) return;
    marker.hide();
    if (order.length === 0 && k !== 2) {
      outcome = 'fail';
      say('bad', COMPARE.lengths.fail);
      marker.at(f.root, [HOME_X, H + 0.04, LANE_Z[HOME_LANE[k]!]!], 0, true);
      return;
    }
    order.push(k);
    if (order.length === 3) {
      outcome = 'success';
      say('ok', COMPARE.lengths.success);
    } else {
      ui?.res.set('', '');
      lastResult = '';
    }
    paint();
  };
  const reset = (): void => {
    selName = -1;
    order = [];
    matched.fill(false);
    demo = -1;
    outcome = '';
    lastResult = '';
    marker.hide();
    board.redraw();
    ui?.res.set('', '');
    paint();
  };
  const startDemo = (): void => {
    reset();
    demo = 0;
    demoT = 0.3;
  };

  const exp = new Exp({
    title: COMPARE.title,
    line: COMPARE.line,
    desc: COMPARE.desc,
    view: viewOf(s, H, 4.1, 2.0, 0.35, 0.45),
    orbit: [1.2, 5],
    build: (_x: ExperienceCtx, pp: ExpPanel) => {
      easy = true;
      pp.body.appendChild(el('div', 'wh-sec', COMPARE.wallTitle));
      pp.text(COMPARE.wallHow);
      const nr = el('div', 'wh-pick');
      const names = W.map((r, i) => {
        const b = el('button', '', r.name);
        b.type = 'button';
        b.addEventListener('click', () => pickName(i));
        nr.appendChild(b);
        return b;
      });
      pp.body.appendChild(nr);
      const pr = el('div', 'wh-grid2');
      const powers = POWER_ORDER.map((i) => btn(pr, W[i]!.power, () => pickPower(i)));
      pp.body.appendChild(pr);
      pp.body.appendChild(el('div', 'wh-sec', COMPARE.lengths.title));
      pp.text(COMPARE.lengths.how);
      levelRow(pp, COMPARE.lengths.easy, COMPARE.lengths.normal, (e) => {
        easy = e;
        reset();
      });
      const bars = B.map((_b, k) => {
        const b = el('button', 'mk-btn');
        b.type = 'button';
        b.style.cssText = 'display:block;width:100%;margin:4px 0;text-align:left';
        const bar = el('i');
        bar.style.cssText = `display:block;height:8px;border-radius:4px;background:#e0a040;width:${Math.round((LEN[k]! / LEN[2]!) * 100)}%`;
        b.append(el('span'), bar);
        b.addEventListener('click', () => pickBoat(k));
        pp.body.appendChild(b);
        return b;
      });
      const res = resultLine(pp.body);
      const r = el('div', 'wh-row');
      pp.body.appendChild(r);
      btn(r, UI.demo, startDemo);
      btn(r, UI.reset, reset);
      ui = { res, names, powers, bars };
      setHook('__whCompare', hook);
      reset();
    },
    after: (_x, pp) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'));
      pp.body.appendChild(n);
      pp.body.appendChild(el('div', 'wh-sec', COMPARE.now.title));
      pp.text([...COMPARE.now.lines]);
      infoInto(pp, { id: COMPARE.id, title: COMPARE.title, line: COMPARE.line, desc: [], more: COMPARE.more }, D_COLOR);
    },
    exit: () => {
      ui = null;
      setHook('__whCompare', null);
      easy = true;
      reset();
    }
  });

  const hook = {
    state: () => ({ sel: selName, matched: [...matched], order: [...order], outcome, result: lastResult, done: order.length === 3 && matched.every(Boolean) }),
    set fast(v: number) {
      fast = v;
    },
    name: pickName,
    power: pickPower,
    boat: pickBoat,
    demo: startDemo,
    reset
  };

  addStation(c, { id: COMPARE.id, title: COMPARE.title, pos: [f.X + f.fx * 1.4, f.Z + f.fz * 1.4], exp, reach: 2.6, bubbleY: H + 1.6, verb: '견줘 보기' });
  paint();

  // 증기 김(움직임)
  const puffs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 8, 6), M.white, 5);
  puffs.frustumCulled = false;
  f.root.add(puffs);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();

  return {
    update(dt, t) {
      const d = dt * fast;
      marker.update(t);
      for (let i = 0; i < 5; i++) {
        const u = (t * 0.45 + i / 5) % 1;
        const sc = (0.5 + u) * (1 - u * u);
        m4.compose(new THREE.Vector3(sx + 0.11 + u * 0.1, H + 0.43 + u * 0.14, mz), q, new THREE.Vector3(sc, sc, sc));
        puffs.setMatrixAt(i, m4);
      }
      puffs.instanceMatrix.needsUpdate = true;
      if (demo >= 0) {
        demoT -= d;
        if (demoT <= 0) {
          demoT = 0.9;
          if (demo < 4) {
            pickName(demo);
            pickPower(demo);
          } else if (demo < 7) pickBoat([2, 0, 1][demo - 4]!);
          demo = demo < 6 ? demo + 1 : -1;
        }
      }
      boats.forEach((b, k) => {
        const r = order.indexOf(k);
        const tx = r >= 0 ? LEFT + LEN[k]! / 2 : HOME_X;
        const tz = r >= 0 ? LANE_Z[r]! : LANE_Z[HOME_LANE[k]!]!;
        const a = 1 - Math.exp(-5 * d);
        b.g.position.x += (tx - b.g.position.x) * a;
        b.g.position.z += (tz - b.g.position.z) * a;
        // 이름표는 배 끝 옆에 둔다(줄끼리 겹치지 않게). 처음 자리의 긴 배만 왼쪽
        const side = k === 2 && r < 0 ? -1 : 1;
        for (const t of [b.easyTag, b.normTag]) t.position.x = side * (LEN[k]! / 2 + t.geometry.boundingBox!.max.x + 0.02);
      });
    },
    dispose() {
      setHook('__whCompare', null);
    }
  };
}
