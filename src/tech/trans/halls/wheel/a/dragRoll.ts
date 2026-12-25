// wheel-drag-roll 끌기와 굴리기(주인) — 네모 받침 위 나무 바닥 판, 돌 짐 상자, 끄는 줄과 힘을 재는 저울(용수철이 늘어남).
// 네 방법(바닥에 끌기 / 굴림대 / 바퀴 / 굴대에 기름)으로 같은 거리를 끌고, 줄에 걸리는 힘을 저울과 막대로 견준다.
// 쉬움: 다음 방법이 반짝이고 넷을 차례로 끌면 성공. 보통: 넷을 끌어 본 뒤 힘이 많이 드는 것부터 차례로 눌러 순서 맞히기.
// 실패·안내 갈래: 바닥에 끌기(가장 큼) / 굴림대가 뒤로 빠졌는데 3초 안에 옮기지 않음 / 기름 없는 바퀴(기름 안내) / 순서 틀림.
// 힘 값은 체험용 숫자(끌기 1.0, 굴림대 0.25, 바퀴 0.12, 기름 0.07 × 무게 0.6·1·1.5) — 실제 마찰값이 아니다(값 표 T1-001~003 은 「훨씬 작아요」만).

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type TagBag, Exp, addStation, boxPlinth, light, rigid, el, btn, resultLine, levelRow, infoInto, slotView, Marker, setHook, A_COLOR } from '../common';
import { DRAG, UI, fill } from '../data';
import type { Slot } from '../zone';

const FORCE = [1.0, 0.25, 0.12, 0.07];
const WMUL = [0.6, 1, 1.5];
const TRACK = 2.0;
const X0 = -0.85;
const X1 = 0.55;

export function buildDragRoll(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const [X, Z] = s.pos;
  const H = 0.8;
  boxPlinth(c, X, Z, 1.35, 0.75, H, true, M.glowA);
  // 바닥 판(정적)
  const board = new THREE.Mesh(new THREE.BoxGeometry(TRACK + 0.3, 0.04, 0.5), M.woodLight);
  board.position.set(X - 0.15, H + 0.02, Z);
  c.statics.add(board);
  for (const dz of [-0.2, 0.2]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(TRACK + 0.3, 0.015, 0.02), M.woodDark);
    rail.position.set(X - 0.15, H + 0.047, Z + dz);
    c.statics.add(rail);
  }
  // 저울 받침(정적): 오른쪽 끝 기둥
  const sx = X + 1.05;
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.08), M.woodDark);
  post.position.set(sx, H + 0.21, Z);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.2), M.brass);
  plate.position.set(sx - 0.02, H + 0.3, Z);
  c.statics.add(post, plate);

  const top = H + 0.04;
  // 움직이는 묶음
  const root = new THREE.Group();
  root.position.set(X, 0, Z);
  c.kit.root.add(root);
  // 짐 상자 + 굴대·바퀴 짝(바퀴 모드에서 보임)
  const load = new THREE.Group();
  root.add(load);
  const box = new THREE.Group();
  const stone = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.3), M.stone);
  stone.position.y = 0.11;
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.03, 0.31), M.rope);
  strap.position.y = 0.16;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 12), M.iron);
  ring.position.set(0.19, 0.1, 0);
  ring.rotation.y = Math.PI / 2;
  box.add(stone, strap, ring);
  rigid([box]);
  load.add(box);
  // 바퀴 둘 + 굴대(돎)
  const wheels: THREE.Group[] = [];
  const axleMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 10), M.oak);
  axleMesh.rotation.x = Math.PI / 2;
  const oilRings: THREE.Mesh[] = [];
  const wr = 0.09;
  for (const dz of [-0.19, 0.19]) {
    const w = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(wr, wr, 0.04, 20), M.wood);
    disc.rotation.x = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 10), M.woodDark);
    hub.rotation.x = Math.PI / 2;
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.012, wr * 1.6, 0.045), M.woodDark);
    w.add(disc, hub, mark);
    rigid([w]);
    w.position.set(0, wr, dz);
    load.add(w);
    wheels.push(w);
    const oil = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.01, 6, 14), M.oil);
    oil.position.set(0, wr, dz * 1.18);
    load.add(oil);
    oilRings.push(oil);
  }
  axleMesh.position.set(0, wr, 0);
  load.add(axleMesh);
  // 굴림대 셋(굴림대 모드에서 보임) — 판 위에 따로 놓여 상자 아래를 지나간다
  const rr = 0.04;
  const rollers: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, 0.44, 12), M.wood);
    r.rotation.x = Math.PI / 2;
    r.position.y = top + rr;
    root.add(r);
    rollers.push(r);
  }
  // 줄: 상자 고리에서 저울 고리까지
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 6), M.rope);
  root.add(rope);
  // 저울 용수철(늘어남) + 바늘
  // 용수철: x 방향 나선(오른쪽 끝이 저울판에 붙고, 힘만큼 왼쪽으로 늘어난다)
  const SPR = 0.14;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * Math.PI * 2 * 8;
    pts.push(new THREE.Vector3(-SPR + (i / 96) * SPR, Math.sin(a) * 0.028, Math.cos(a) * 0.028));
  }
  const spring = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.005, 5, false), M.iron);
  spring.position.set(sx - X - 0.05, top + 0.2, 0);
  root.add(spring);
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.06, 0.01), M.red);
  root.add(needle);
  const marker = new Marker(0.07);

  // 제목은 받침 앞면에(위에 띄우면 끌려가는 짐을 가린다)
  tags.add(DRAG.title, [X, H - 0.16, Z + 0.78], { yaw: s.yaw, color: A_COLOR });
  tags.add(DRAG.part, [X, H - 0.32, Z + 0.78], { yaw: s.yaw, color: A_COLOR });
  const L = DRAG.labels;
  tags.add(L.board, [X - 0.9, H + 0.1, Z + 0.33], { yaw: s.yaw, color: A_COLOR });
  tags.add(L.scale, [sx, H + 0.55, Z + 0.15], { yaw: s.yaw, color: A_COLOR });
  tags.add(L.rope, [X + 0.5, H + 0.52,Z + 0.15], { yaw: s.yaw, color: A_COLOR });
  light(c, [X, 5.4, Z + 2.2], [X, H, Z], { intensity: 150, angle: 0.36 });

  // ───── 상태 ─────
  const E = DRAG.exp;
  let method = 0;
  let weight = 1;
  let p = 0; // 0 X0 → 1 X1
  let mode: 'idle' | 'pull' | 'stuck' | 'done' | 'fail' = 'idle';
  let stuckT = 0;
  let rollerMoved = false;
  let force = 0;
  let shownForce = 0;
  let easy = true;
  let fast = 1;
  let demo = false;
  let demoStep = 0;
  const tried: (number | null)[] = [null, null, null, null];
  let rankMode = false;
  let ranked: number[] = [];
  let succeeded = false;
  let lastResult = '';
  let ui: {
    res: ReturnType<typeof resultLine>;
    tip: HTMLElement;
    count: HTMLElement;
    mbtn: HTMLButtonElement[];
    bars: HTMLElement[];
    pull: HTMLButtonElement;
    move: HTMLButtonElement;
    rank: HTMLButtonElement;
  } | null = null;

  const rollerX = [X0 - 0.12, X0 + 0.02, X0 + 0.16];
  const resetPose = (): void => {
    p = 0;
    mode = 'idle';
    rollerMoved = false;
    stuckT = 0;
    rollerX[0] = X0 - 0.12;
    rollerX[1] = X0 + 0.02;
    rollerX[2] = X0 + 0.16;
    marker.hide();
  };

  const pose = (): void => {
    spring.scale.set(1 + shownForce * 2.4, 1, 1);
    const bx = X0 + (X1 - X0) * p;
    const wheelMode = method >= 2;
    const rollMode = method === 1;
    const lift = wheelMode ? wr * 2 - 0.02 : rollMode ? rr * 2 : 0;
    load.position.set(bx, top, 0);
    box.position.y = lift;
    for (const w of wheels) {
      w.visible = wheelMode;
      w.rotation.z = -((bx - X0) / wr);
    }
    axleMesh.visible = wheelMode;
    for (const o of oilRings) o.visible = method === 3;
    rollers.forEach((r, i) => {
      r.visible = rollMode;
      r.position.x = rollerX[i]!;
      r.rotation.y = 0;
      r.rotation.z = -(rollerX[i]! / rr);
    });
    // 줄: 고리 → 저울
    const a = new THREE.Vector3(bx + 0.21, top + lift + 0.1, 0);
    const b = new THREE.Vector3(spring.position.x - SPR * spring.scale.x, top + 0.2, 0);
    const d = b.clone().sub(a);
    rope.position.copy(a).add(b).multiplyScalar(0.5);
    rope.scale.set(1, Math.max(0.01, d.length()), 1);
    rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    spring.scale.set(1 + shownForce * 2.4, 1, 1);
    needle.position.set(sx - X - 0.055, top + 0.2 + 0.09 - Math.min(1.5, shownForce) * 0.1, 0.105);
  };

  const name = (i: number): string => E.methods[i]!;
  const paintBars = (): void => {
    if (!ui) return;
    const max = Math.max(...tried.map((v) => v ?? 0), 0.01);
    ui.bars.forEach((b, i) => {
      const v = tried[i];
      b.classList.toggle('off', v == null);
      b.classList.toggle('most', v != null && v === max && tried.filter((t) => t != null).length > 1);
      (b.querySelector('b') as HTMLElement).style.width = `${v == null ? 0 : Math.max(4, (v / 1.5) * 100)}%`;
    });
    const n = tried.filter((t) => t != null).length;
    ui.count.textContent = fill(E.tried, { 수: n });
    ui.mbtn.forEach((b, i) => {
      b.classList.toggle('sel', i === method && !rankMode);
      b.classList.toggle('done', rankMode ? ranked.includes(i) : tried[i] != null && i !== method);
      b.classList.toggle('wh-blink', easy && !rankMode && mode !== 'pull' && i === tried.findIndex((t) => t == null));
    });
    ui.rank.style.display = !easy && n === 4 && !succeeded ? '' : 'none';
    ui.move.style.display = mode === 'stuck' ? '' : 'none';
    ui.move.classList.toggle('wh-blink', mode === 'stuck');
    ui.pull.disabled = mode === 'pull' || mode === 'stuck';
  };

  const result = (kind: 'ok' | 'bad' | 'info', text: string): void => {
    lastResult = text;
    ui?.res.set(kind, text);
  };

  const finishPull = (): void => {
    mode = 'done';
    const f = FORCE[method]! * WMUL[weight]!;
    tried[method] = +f.toFixed(3);
    if (method === 0) result('bad', E.failDrag);
    else if (method === 1) result('ok', E.rollerOk);
    else if (method === 2) {
      result('ok', E.wheelOk);
      if (ui) ui.tip.textContent = E.failOil;
    } else result('ok', E.oilOk);
    const n = tried.filter((t) => t != null).length;
    if (easy && n === 4 && !succeeded) {
      succeeded = true;
      result('ok', E.success);
    }
    paintBars();
  };

  const startPull = (): void => {
    if (mode === 'pull' || mode === 'stuck') return;
    resetPose();
    mode = 'pull';
    if (ui) ui.tip.textContent = '';
    ui?.res.set('info', E.pulling);
    paintBars();
  };

  const pick = (i: number): void => {
    if (rankMode) {
      // 순서 맞히기: 남은 것 중 가장 큰 것을 골라야
      const left = [0, 1, 2, 3].filter((k) => !ranked.includes(k));
      const best = left.reduce((a, b) => ((tried[a] ?? 0) >= (tried[b] ?? 0) ? a : b));
      if (ranked.includes(i)) return;
      if (i !== best) {
        result('bad', fill(E.rankWrong, { 고른것: name(i) }));
        ui?.mbtn[i]?.classList.add('bad');
        setTimeout(() => ui?.mbtn[i]?.classList.remove('bad'), 700);
        return;
      }
      ranked.push(i);
      if (ranked.length === 4) {
        rankMode = false;
        succeeded = true;
        result('ok', E.success);
      } else result('info', ranked.map(name).join(' → '));
      paintBars();
      return;
    }
    if (mode === 'pull' || mode === 'stuck') return;
    method = i;
    resetPose();
    shownForce = 0;
    paintBars();
  };

  const exp = new Exp({
    title: DRAG.title,
    line: DRAG.line,
    desc: DRAG.desc,
    view: slotView(s, H, 2.4, 1.2),
    orbit: [1.2, 5],
    build: (_x: ExperienceCtx, pp: ExpPanel) => {
      easy = true;
      succeeded = false;
      rankMode = false;
      ranked = [];
      tried.fill(null);
      method = 0;
      weight = 1;
      resetPose();
      shownForce = 0;
      pp.text(E.how);
      levelRow(pp, E.easy, E.normal, (e) => {
        easy = e;
        succeeded = false;
        rankMode = false;
        ranked = [];
        tried.fill(null);
        ui?.res.set('', '');
        paintBars();
      });
      pp.body.appendChild(el('div', 'wh-sec', E.weightLabel));
      pp.choices(E.weights, (i) => {
        weight = i;
        resetPose();
        tried.fill(null);
        succeeded = false;
        paintBars();
      }, 1);
      const pick0 = el('div', 'wh-pick');
      const mbtn = E.methods.map((m, i) => {
        const b = el('button', '', m);
        b.type = 'button';
        b.addEventListener('click', () => pick(i));
        pick0.appendChild(b);
        return b;
      });
      pp.body.appendChild(pick0);
      const row = el('div', 'wh-row');
      pp.body.appendChild(row);
      const pull = btn(row, E.pull, startPull, true);
      const move = btn(row, E.moveRoller, () => {
        if (mode !== 'stuck') return;
        rollerMoved = true;
        rollerX[0] = X0 + (X1 - X0) * p + 0.3;
        mode = 'pull';
        marker.hide();
        ui?.res.set('info', E.pulling);
        paintBars();
      });
      const rank = btn(row, E.rankStart, () => {
        rankMode = true;
        ranked = [];
        result('info', E.rank);
        paintBars();
      });
      btn(row, UI.demo, () => {
        demo = true;
        demoStep = 0;
        tried.fill(null);
        method = 0;
        resetPose();
        result('info', E.demo);
      });
      const count = el('div', 'wh-count');
      pp.body.appendChild(count);
      const bars = el('div', 'wh-bars');
      pp.body.appendChild(el('div', 'wh-sec', E.bar));
      const barEls = E.methods.map((m) => {
        const r = el('div', 'wh-bar off');
        r.append(el('span', '', m));
        const i = el('i');
        i.appendChild(el('b'));
        r.appendChild(i);
        bars.appendChild(r);
        return r;
      });
      pp.body.appendChild(bars);
      const res = resultLine(pp.body);
      const tip = el('div', 'wh-tip');
      pp.body.appendChild(tip);
      ui = { res, tip, count, mbtn, bars: barEls, pull, move, rank };
      paintBars();
      setHook('__whDrag', hook);
    },
    after: (_x, pp) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'));
      pp.body.appendChild(n);
      infoInto(pp, { id: DRAG.id, title: DRAG.title, line: DRAG.line, desc: [], six: DRAG.six, also: DRAG.also, more: DRAG.more }, A_COLOR);
    },
    update: () => {},
    exit: () => {
      ui = null;
      demo = false;
      setHook('__whDrag', null);
      resetPose();
      method = 0;
      shownForce = 0;
      pose();
    }
  });

  const hook = {
    state: () => ({ method, weight, p: +p.toFixed(3), mode, force: +force.toFixed(3), tried: [...tried], rankMode, ranked: [...ranked], succeeded, easy, result: lastResult }),
    set fast(v: number) {
      fast = v;
    },
    pick,
    pull: startPull,
    move: () => ui?.move.click(),
    weight: (i: number) => {
      weight = i;
    },
    level: (e: boolean) => {
      easy = e;
    },
    rank: () => ui?.rank.click()
  };

  addStation(c, { id: DRAG.id, title: DRAG.title, pos: [X, Z + 1.3], exp, reach: 2.6, bubbleY: 2.2, verb: '끌어 보기' });
  pose();

  return {
    update(dt, t) {
      const d = dt * fast;
      marker.update(t);
      if (demo && ui && (mode === 'idle' || mode === 'done')) {
        if (mode === 'done') demoStep++;
        if (demoStep < 4) {
          method = demoStep;
          startPull();
        } else {
          demo = false;
          succeeded = true;
          result('ok', E.success);
          paintBars();
        }
      }
      if (mode === 'pull') {
        const speed = method === 0 ? 0.22 : 0.4;
        p = Math.min(1, p + d * speed);
        force = FORCE[method]! * WMUL[weight]! * (0.92 + 0.08 * Math.sin(t * 14));
        // 굴림대: 상자 뒤로 빠진 굴림대(상자 뒤 끝보다 뒤)가 생기면 멈춤
        if (method === 1) {
          const bx = X0 + (X1 - X0) * p;
          for (let i = 0; i < 3; i++) {
            // 굴림대는 상자 속도의 반으로 앞으로 굴러간다
            rollerX[i] = rollerX[i]! + (d * speed * (X1 - X0)) / 2;
          }
          const back = bx - 0.18;
          const out = rollerX.findIndex((rx) => rx < back - 0.02);
          if (out >= 0 && rollerMoved) rollerX[out] = bx + 0.16; // 한 번 옮긴 뒤로는 저절로 앞으로
          else if (out >= 0 && p > 0.3) {
            mode = 'stuck';
            stuckT = 0;
            marker.at(root, [rollerX[out]!, top + 0.12, 0.26]);
            result('info', E.rollerOut);
            paintBars();
            if (demo) setTimeout(() => ui?.move.click(), 600 / fast);
          }
        }
        if (p >= 1) finishPull();
      } else if (mode === 'stuck') {
        stuckT += d;
        force = FORCE[0]! * WMUL[weight]! * 0.6;
        if (stuckT > 3) {
          mode = 'fail';
          marker.hide();
          result('bad', E.failRoller);
          paintBars();
        }
      } else force = 0;
      shownForce += (force - shownForce) * Math.min(1, d * 8);
      pose();
    },
    dispose() {
      setHook('__whDrag', null);
    }
  };
}
