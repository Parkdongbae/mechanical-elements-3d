// sky-compare 「견줌: 뜨는 방법이 달라요」(견줌 벽 「그때 → 지금」) — 받침 위에 막대가 자라는 견줌 벽: 라이트 형제의 네 번의 비행(1903년 12월 17일) 기록을 두 묶음의 막대로 세운다.
//   왼쪽 네 막대 = 날아간 거리(약 37 · 약 53 · 약 61 · 약 260 m), 오른쪽 네 막대 = 걸린 시간(12 · 약 12 · 15 · 59초) — 모두 한 근거(T2-127, T2-129 ~ T2-131)에서 나온 값끼리만 나란히 놓았다.
// 막대는 체험을 열 때와 「다시 보기」를 누를 때 바닥에서 자라난다(높이 = 값 ÷ 가장 큰 값). 세상에서는 다 자란 모습이다.
// 체험 둘(견줌 벽의 세 글 — 뜨는 방법 · 네 번의 비행 · 제트 여객기 — 은 창 위 탭에서 읽는다):
//  ① 네 번의 비행 견주기: 첫째와 넷째를 견주어 「무엇이 달라졌나」를 세 가지 중에서 고른다(거리·시간이 늘었다 = 성공 /
//     비행기가 바뀌었다 · 조종한 사람이 같았다 = 실패 까닭 글).
//  ② 뜨는 방법 짝 맞추기: 수송 수단 다섯 개를 알맞은 설명에 짝지어 「확인하기」(열기구 틀림 · 제트 비행기 틀림 · 그 밖의 틀림 = 실패 까닭 글, 모두 맞으면 성공).
//  쉬움: 첫째·넷째 막대가 밝게 보이고 짝 맞추기에 힌트가 보인다. 보통: 막대가 같은 밝기이고 힌트가 없다. 시범은 현재 체험을 알아서 끝까지 풀어 성공 글로 끝난다.
// 견줌은 우열이 아니라 쓰임이 다르다는 것으로(판정). 다음 관(우주의 관)은 나가는 패널이 안내한다.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import { type Ctx, type Part, type TagBag, Exp, el, resultLine, levelRow, infoInto, light, slotView, clamp01, D_COLOR } from '../common';
import { COMPARE, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { base, register, devState, ensureDCss, btnRow, shuffled } from './kit';

const E = COMPARE.exp;
const DIST = [37, 53, 61, 260];
const TIME = [12, 12, 15, 59];
const NAMES = ['첫째', '둘째', '셋째', '넷째'];
const DIST_TX = ['37', '53', '61', '260'];
const TIME_TX = ['12', '12', '15', '59'];
const BAR_W = 0.17;
const GAP = 0.27;
const H_MAX = 0.95;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const b = base(c, s);
  const { top, root, fixed } = b;
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): void => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    fixed.add(o);
  };
  // 벽(뒤 판) · 두 묶음의 바닥 띠
  add(new THREE.BoxGeometry(2.4, 1.3, 0.04), M.blockDark, 0, 0.65 + 0.02, -0.5);
  for (const gx of [-0.62, 0.62]) add(new THREE.BoxGeometry(1.1, 0.02, 0.34), M.steelDark, gx, 0.01, 0);
  add(new THREE.BoxGeometry(0.012, 1.1, 0.01), M.steel, 0, 0.6, -0.47);

  // 막대(한 번에 그림): 0 ~ 3 거리, 4 ~ 7 시간
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.1 }), 8);
  bars.frustumCulled = false;
  root.add(bars);
  const bx = (i: number): number => (i < 4 ? -0.62 : 0.62) + ((i % 4) - 1.5) * GAP;
  const hv = (i: number): number => (i < 4 ? (DIST[i]! / 260) * H_MAX : (TIME[i - 4]! / 59) * H_MAX);

  // 이름표(정적 한 판)
  const T = (text: string, lx: number, ly: number, lz: number): void => tags.add(text, b.W(lx, ly, lz), { yaw: s.yaw, color: D_COLOR });
  T(E.distHead, -0.62, 1.25, 0.1);
  T(E.timeHead, 0.62, 1.25, 0.1);
  // 이름은 막대 앞 바닥 띠 가장자리에, 값은 막대 꼭대기 위에(짧은 막대가 이름표에 가리지 않게)
  for (let i = 0; i < 4; i++) {
    T(NAMES[i]!, bx(i), 0.05, 0.6);
    T(DIST_TX[i]!, bx(i), hv(i) + 0.08, 0.0);
    T(NAMES[i]!, bx(i + 4), 0.05, 0.6);
    T(TIME_TX[i]!, bx(i + 4), hv(i + 4) + 0.08, 0.0);
  }
  tags.add(COMPARE.title, b.W(0, 1.6, 0), { yaw: s.yaw, color: D_COLOR });
  const c0 = b.W(0, 0, 0);
  light(c, [c0[0] + b.fx * 2.2, 5.2, c0[2] + b.fz * 2.2], [c0[0], top + 0.6, c0[2]], { intensity: 170, angle: 0.42 });

  // ───── 상태 ─────
  let easy = true;
  let mode = 0;
  let grow = 1;
  let growTo = 1;
  let wallI = 1;
  let demoT = -1;
  let res: ReturnType<typeof resultLine> | null = null;
  let tip: HTMLElement | null = null;
  let wallText: HTMLElement | null = null;
  let wallCh: { set(i: number): void } | null = null;
  let qCh: { set(i: number): void } | null = null;
  let segCh: { set(i: number): void } | null = null;
  const secs: HTMLElement[] = [];
  const selects: HTMLSelectElement[] = [];
  const rows: HTMLElement[] = [];
  const hintEls: HTMLElement[] = [];
  const colD = new THREE.Color(0x6aa8f0);
  const colT = new THREE.Color(0xffc040);
  const dim = new THREE.Color(0x56606c);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const wayOrder = shuffled(E.ways.length, 9);
  const showMode = (): void => {
    secs.forEach((w, i) => (w.style.display = i === mode ? '' : 'none'));
    res?.set('', '');
  };
  const reset = (): void => {
    mode = 0;
    demoT = -1;
    wallI = 1;
    segCh?.set(0);
    wallCh?.set(1);
    qCh?.set(-1);
    selects.forEach((sel) => (sel.value = '-1'));
    rows.forEach((r) => r.classList.remove('bad'));
    showMode();
    showWall();
    grow = 0;
    if (tip) tip.textContent = '';
  };
  const showWall = (): void => {
    if (wallText) wallText.textContent = COMPARE.wall[wallI]!.text;
  };
  const judgeMatch = (): void => {
    const ans = selects.map((sel) => Number(sel.value));
    const bad = ans.map((v, i) => v !== i);
    rows.forEach((r, i) => r.classList.toggle('bad', bad[i]!));
    if (!bad.some((v) => v)) res?.set('ok', E.success);
    else if (ans[0] !== 0) res?.set('bad', E.failBalloon);
    else if (ans[3] !== 3) res?.set('bad', E.failJet);
    else res?.set('bad', E.failOther);
  };
  const exp = new Exp({
    title: COMPARE.title,
    line: COMPARE.line,
    desc: COMPARE.desc,
    view: ((v) => ({ pos: v.pos, target: b.W(0, 0.55, 0) }))(slotView(s, top, 3.6, 1.45)),
    orbit: [1.4, 6.5],
    build: (_x: ExperienceCtx, p) => {
      ensureDCss();
      levelRow(p, E.easy, E.normal, (e) => {
        easy = e;
        reset();
      });
      segCh = p.choices(E.seg, (i) => {
        demoT = -1;
        mode = i;
        showMode();
      });
      const section = (fn: () => void): void => {
        const before = new Set(Array.from(p.body.children));
        fn();
        const w = el('div', 'sk-sec');
        for (const e of Array.from(p.body.children)) if (!before.has(e)) w.appendChild(e);
        p.body.appendChild(w);
        secs.push(w);
      };
      section(() => {
        p.text(E.howA);
        wallCh = p.choices(
          COMPARE.wall.map((w) => w.title),
          (i) => {
            wallI = i;
            showWall();
          },
          1
        );
        wallText = el('p', 'mk-exp-text');
        p.body.appendChild(wallText);
        p.button(E.replay, () => {
          demoT = -1;
          grow = 0;
        });
        p.body.appendChild(el('div', 'sk-sec2', E.q));
        qCh = p.choices(
          E.qs,
          (i) => {
            demoT = -1;
            if (i === 0) res?.set('ok', E.qOk);
            else res?.set('bad', i === 1 ? E.qFailPlane : E.qFailPilot);
          },
          -1
        );
      });
      section(() => {
        p.text(E.how);
        E.things.forEach((th, i) => {
          const row = el('div', 'sk-pair');
          const lab = el('div', '', th);
          const h = el('div', 'mk-exp-note', E.hints[i]!);
          hintEls.push(h);
          lab.appendChild(h);
          const sel = el('select');
          sel.appendChild(new Option(E.pick, '-1'));
          for (const wi of wayOrder) sel.appendChild(new Option(E.ways[wi]!, String(wi)));
          sel.addEventListener('change', () => {
            demoT = -1;
            row.classList.remove('bad');
            res?.set('', '');
          });
          selects.push(sel);
          rows.push(row);
          row.append(lab, sel);
          p.body.appendChild(row);
        });
        p.button(
          E.check,
          () => {
            demoT = -1;
            judgeMatch();
          },
          true
        );
      });
      tip = el('div', 'sk-tip');
      p.body.appendChild(tip);
      res = resultLine(p.body);
      btnRow(p, [
        [
          UI.demo,
          () => {
            // 시범은 지금 보고 있는 체험(네 번의 비행 / 짝 맞추기)을 그대로 풀어 보인다
            const m = mode;
            reset();
            mode = m;
            segCh?.set(m);
            showMode();
            demoT = 0;
            if (tip) tip.textContent = E.demo;
          }
        ],
        [UI.reset, reset]
      ]);
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('simple'), ' ', noteEl('size'));
      p.body.appendChild(n);
      reset();
    },
    after: (_x, p) => infoInto(p, STATIONS[COMPARE.id], D_COLOR),
    update: (dt) => {
      hintEls.forEach((h) => (h.style.display = easy ? '' : 'none'));
      if (demoT < 0) return;
      const prev = demoT;
      demoT += dt;
      const hit = (a: number): boolean => prev < a && demoT >= a;
      if (mode === 0) {
        if (hit(2.8)) {
          qCh?.set(0);
          res?.set('ok', E.qOk);
          demoT = -1;
        }
      } else {
        for (let k = 0; k < selects.length; k++)
          if (hit(0.6 + k * 0.7)) {
            selects[k]!.value = String(k);
          }
        if (hit(0.6 + selects.length * 0.7 + 0.6)) {
          judgeMatch();
          demoT = -1;
        }
      }
    },
    exit: () => {
      demoT = -1;
      growTo = 1;
      grow = 1;
    }
  });
  register(c, s, b, { title: COMPARE.title, desc: COMPARE.desc, exp, bubble: 1.9 });
  devState('__skyCompare', () => ({ easy, mode, wallI, grow: Math.round(grow * 100) / 100, answers: selects.map((x) => x.value), res: res?.kind() ?? '', text: res?.el.textContent ?? '' }));
  return {
    update(dt) {
      grow += (growTo - grow) * Math.min(1, dt * 0.9) + dt * 0.12;
      if (grow > 1) grow = 1;
      for (let i = 0; i < 8; i++) {
        const k = clamp01(grow);
        const h = hv(i) * (1 - (1 - k) ** 3);
        dummy.position.set(bx(i), 0.0, 0.0);
        dummy.scale.set(BAR_W, Math.max(0.004, h), BAR_W);
        dummy.updateMatrix();
        bars.setMatrixAt(i, dummy.matrix);
        const first = i % 4 === 0 || i % 4 === 3;
        col.copy(i < 4 ? colD : colT);
        if (easy && mode === 0 && !first) col.lerp(dim, 0.55);
        bars.setColorAt(i, col);
      }
      bars.instanceMatrix.needsUpdate = true;
      if (bars.instanceColor) bars.instanceColor.needsUpdate = true;
    },
    dispose() {
      exp.exit();
    }
  };
}
