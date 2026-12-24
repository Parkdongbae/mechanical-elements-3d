// signal-compare 이 소식은 어느 방법으로?: 탁자 위 네 방법의 작은 모형(봉수·파발·비둘기·완목 신호탑)과 소식 카드 넷.
// 카드를 고르고 맞는 방법(단추 또는 탁자의 모형)을 눌러요. 아래에는 「얼마나 멀리·날씨에 약한가·글을 얼마나 자세히」를 말로 나란히 놓은 표가 있어요(숫자로 겨루지 않음).
import * as THREE from 'three';
import { type Ctx, type TagBag, Board, C_COLOR, Demo, addNote, addStation, creamBack, inkCss, levelChoice, light, pickOn, subHead, woodPlinth } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { TX } from './text';
import { PExp, statusTop, type Part, box, cyl, loc, mesh, panelView, stand } from './util';
import { type Shape, TowerSet, addTowerBody, MAST_TOP } from './tower';
import { FONT } from '../../../../../musk/kit/text';

const S = TEXT.compare;
const SLOT = SLOTS['signal-compare']!;
const MX = [-1.15, -0.4, 0.4, 1.15];
const TOP = 0.05;

export function buildCompare(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const yaw = SLOT.yaw;
  const PH = 0.85;
  woodPlinth(c, px, pz, 1.6, 0.75, PH, yaw);
  const { st, dyn } = stand(c, px, PH, pz, yaw);
  const M = c.M;
  box(3.2, 0.04, 1.4, M.woodLight, 0, 0.02, 0, st);
  // 칸막이 네 칸(황동 띠)
  for (const x of [-0.78, 0, 0.78]) box(0.02, 0.02, 1.3, M.brass, x, 0.05, 0, st);

  // 1 봉수: 돌 대 + 불
  cyl(0.13, 0.17, 0.34, M.stone, MX[0]!, TOP + 0.17, -0.05, st, 12);
  cyl(0.09, 0.09, 0.03, M.stoneDark, MX[0]!, TOP + 0.35, -0.05, st, 12);
  const flame = mesh(new THREE.ConeGeometry(0.07, 0.2, 10), M.fire, MX[0]!, TOP + 0.47, -0.05, dyn);
  flame.scale.setScalar(0.35);
  // 2 파발: 길 + 참 표 + 문서 가방
  box(0.5, 0.012, 0.9, M.earth, MX[1]!, TOP + 0.006, 0, st);
  box(0.04, 0.4, 0.04, M.wood, MX[1]! - 0.18, TOP + 0.2, -0.3, st);
  box(0.16, 0.1, 0.02, M.woodLight, MX[1]! - 0.18, TOP + 0.38, -0.3, st);
  const bag = mesh(
    new THREE.BoxGeometry(0.14, 0.1, 0.07),
    M.cloth,
    MX[1]!,
    TOP + 0.08,
    0.3,
    dyn
  );
  // 3 비둘기: 집 + 새
  box(0.04, 0.32, 0.04, M.wood, MX[2]!, TOP + 0.16, -0.1, st);
  box(0.2, 0.16, 0.16, M.woodLight, MX[2]!, TOP + 0.38, -0.1, st);
  const roofP = box(0.26, 0.04, 0.22, M.roof, MX[2]!, TOP + 0.48, -0.1, st);
  roofP.rotation.z = 0.1;
  const bird = new THREE.Group();
  bird.position.set(MX[2]!, TOP + 0.12, 0.3);
  const bm = c.P.get('sg:bird', () => new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.8 }));
  mesh(new THREE.SphereGeometry(0.05, 10, 8), bm, 0, 0, 0, bird).scale.set(1.4, 0.9, 1);
  mesh(new THREE.BoxGeometry(0.14, 0.01, 0.07), bm, 0, 0.02, 0, bird);
  dyn.add(bird);
  // 4 완목 신호탑
  const TS = 0.55;
  addTowerBody(c, st, MX[3]!, TOP, -0.05, TS);
  const tw = new TowerSet(c, [[MX[3]!, TOP, -0.05]], TS);
  dyn.add(tw.group);

  // 맞히기용 투명 판(눌러 고르기) — 그리기에는 나오지 않는다
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hits: THREE.Mesh[] = MX.map((x, i) => {
    const h = mesh(new THREE.BoxGeometry(0.7, 0.8, 1.0), hitMat, x, TOP + 0.4, 0, dyn);
    h.userData.method = i;
    return h;
  });

  // 소식 카드 판
  const cur = { i: -1, done: [false, false, false, false] };
  const board = new Board(1024, 220, 3.0, 0.64, (g, w, h) => {
    creamBack(g, w, h, c.bright);
    g.fillStyle = inkCss(c.bright);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 52px ${FONT}`;
    const txt = cur.i < 0 ? TX.cardTitle : S.cards[cur.i]!.t;
    // 두 줄로 나눔
    const half = Math.ceil(txt.length / 2);
    if (txt.length > 18) {
      const k = txt.indexOf(' ', half) > 0 ? txt.indexOf(' ', half) : half;
      g.fillText(txt.slice(0, k), w / 2, h * 0.34);
      g.fillText(txt.slice(k).trim(), w / 2, h * 0.7);
    } else g.fillText(txt, w / 2, h * 0.5);
  });
  board.mesh.position.set(0, 1.2, -0.62);
  dyn.add(board.mesh);
  box(3.1, 1.3, 0.05, M.wood, 0, 0.65, -0.66, st);

  // 옮겨 가는 쪽지(카드를 놓으면 모형으로 날아감)
  const token = mesh(new THREE.BoxGeometry(0.1, 0.012, 0.07), M.hanji, 0, TOP + 0.6, 0.55, dyn);
  token.visible = false;
  const act = { t: -1, m: 0 };
  const startAct = (m: number): void => {
    act.t = 0;
    act.m = m;
    token.visible = true;
    token.position.set(0, TOP + 0.7, 0.6);
  };

  MX.forEach((x, i) => tags.add(S.methods[i]!, loc(px, PH, pz, yaw, x, 0.82, 0.55), { yaw, color: C_COLOR }));
  light(c, [px + Math.sin(yaw) * 2.0, 3.9, pz + Math.cos(yaw) * 2.0], [px, PH + 0.5, pz], { intensity: 160, angle: 0.55, lens: 'warm' });

  // ── 체험 ──
  const stt = { lv: 0 as 0 | 1, busy: false };
  const demo = new Demo();
  let ui: null | { status: ReturnType<typeof statusTop>; cardBtns: HTMLButtonElement[]; mBtns: HTMLButtonElement[]; count: HTMLElement } = null;
  let offPick: (() => void) | null = null;

  const paint = (): void => {
    if (!ui) return;
    ui.cardBtns.forEach((b, i) => {
      b.classList.toggle('mk-btn-primary', i === cur.i);
      b.disabled = cur.done[i]!;
      b.style.opacity = cur.done[i] ? '0.55' : '1';
    });
    const n = cur.done.filter(Boolean).length;
    ui.count.textContent = TX.doneCards(n);
  };
  const pickCard = (i: number): void => {
    if (!ui || cur.done[i]) return;
    cur.i = i;
    board.redraw();
    ui.status.set(TX.pickMethod, 'info');
    paint();
  };
  const pickMethod = (m: number): void => {
    if (!ui) return;
    if (cur.i < 0) {
      ui.status.set(TX.pickCard, 'bad');
      return;
    }
    const card = S.cards[cur.i]!;
    if (card.answer === m) {
      cur.done[cur.i] = true;
      stt.busy = true;
      startAct(m);
      const n = cur.done.filter(Boolean).length;
      ui.status.set(n === 4 ? `${card.why} ${S.ok}` : `${TX.placed(S.methods[m]!)} ${card.why}`, 'ok');
      cur.i = -1;
      board.redraw();
      paint();
    } else {
      let msg = TX.badGeneric;
      if (cur.i === 1 && m === 3) msg = S.badNightTower;
      else if (cur.i === 0 && m === 0) msg = S.badDetailFire;
      else if (cur.i === 2 && m === 1) msg = S.badNoLineRelay;
      else if (cur.i === 0 && m === 3) msg = TX.badGeneric;
      ui.status.set(msg, 'bad');
    }
  };
  const resetAll = (): void => {
    demo.stop();
    cur.i = -1;
    cur.done = [false, false, false, false];
    stt.busy = false;
    act.t = -1;
    token.visible = false;
    flame.scale.setScalar(0.35);
    bag.position.set(MX[1]!, TOP + 0.08, 0.3);
    bird.position.set(MX[2]!, TOP + 0.12, 0.3);
    tw.set(0, [0, 0, 0]);
    board.redraw();
    paint();
  };
  const startDemo = (): void => {
    if (!ui) return;
    resetAll();
    const order: [number, number][] = [[0, 1], [1, 0], [2, 2], [3, 3]];
    const steps: { at: number; run: () => void }[] = [];
    order.forEach(([ci, mi], k) => {
      steps.push({ at: 0.3 + k * 3.0, run: () => pickCard(ci) });
      steps.push({ at: 1.5 + k * 3.0, run: () => pickMethod(mi) });
    });
    steps.push({ at: 13, run: () => ui?.status.set(TEXT.ui.demoEnd, 'info') });
    demo.start(steps);
  };

  const exp = new PExp(
    {
      title: S.title,
      line: S.line,
      desc: S.desc,
      view: panelView(px, PH, pz, yaw, 4.1, 1.4, 0.05, 0.5),
      viewPhone: panelView(px, PH, pz, yaw, 4.6, 1.6, 0, 0.5),
      more: S.more,
      notes: ['simple'],
      orbit: [1.6, 6.5],
      build(x, p) {
        const status = statusTop(p);
        status.set(TX.pickCard, 'info');
        levelChoice(
          p,
          (lv) => {
            stt.lv = lv;
            fillMethods();
          },
          0
        );
        subHead(p, TX.cardTitle);
        const cards = document.createElement('div');
        cards.style.cssText = 'display:grid;gap:6px;margin:6px 0;';
        p.body.appendChild(cards);
        const cardBtns = S.cards.map((cd, i) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'mk-btn';
          b.style.textAlign = 'left';
          b.textContent = `${i + 1}. ${cd.t}`;
          b.addEventListener('click', () => pickCard(i));
          cards.appendChild(b);
          return b;
        });
        const count = document.createElement('div');
        count.className = 'mk-exp-note';
        p.body.appendChild(count);
        subHead(p, TX.pickMethod);
        const methods = document.createElement('div');
        methods.style.cssText = 'display:grid;grid-template-columns:1fr;gap:6px;margin:6px 0;';
        p.body.appendChild(methods);
        const mBtns: HTMLButtonElement[] = [];
        function fillMethods(): void {
          methods.style.gridTemplateColumns = stt.lv === 0 ? "1fr" : "1fr 1fr";
          methods.innerHTML = '';
          mBtns.length = 0;
          S.methods.forEach((m, i) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'mk-btn';
            b.style.textAlign = 'left';
            const row = TX.compareRows[i]!;
            b.innerHTML = `<b>${m}</b>${stt.lv === 0 ? `<br><small style="opacity:.85">${[row[3], row[2]].filter(Boolean).join(' · ')}</small>` : ''}`;
            b.addEventListener('click', () => pickMethod(i));
            methods.appendChild(b);
            mBtns.push(b);
          });
        }
        fillMethods();
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:6px;margin:6px 0;';
        const mk = (label: string, f: () => void): void => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'mk-btn';
          b.style.flex = '1';
          b.textContent = label;
          b.addEventListener('click', f);
          row.appendChild(b);
        };
        mk(TEXT.ui.demo, () => (demo.running ? (demo.stop(), resetAll()) : startDemo()));
        mk(TEXT.ui.reset, () => {
          resetAll();
          status.set(TX.pickCard, 'info');
        });
        p.body.appendChild(row);
        // 나란히 보기 표
        subHead(p, TX.tableTitle);
        const tbl = document.createElement('table');
        tbl.style.cssText = 'width:100%;border-collapse:collapse;font-size:13px;line-height:1.4;';
        const head = document.createElement('tr');
        TX.compareHeads.forEach((h) => {
          const th = document.createElement('th');
          th.textContent = h;
          th.style.cssText = 'text-align:left;padding:4px 5px;border-bottom:2px solid currentColor;opacity:.9;';
          head.appendChild(th);
        });
        tbl.appendChild(head);
        TX.compareRows.forEach((r) => {
          const tr = document.createElement('tr');
          r.forEach((v, k) => {
            const td = document.createElement('td');
            td.textContent = v;
            td.style.cssText = `padding:4px 5px;border-bottom:1px solid rgba(127,127,127,0.35);vertical-align:top;${k === 0 ? 'font-weight:800;' : ''}`;
            tr.appendChild(td);
          });
          tbl.appendChild(tr);
        });
        p.body.appendChild(tbl);
        p.text(TX.compareNote, 'mk-exp-note');
        addNote(p, 'shrunk');
        ui = { status, cardBtns, mBtns, count };
        paint();
        offPick = pickOn(c, hits, (h) => pickMethod(h.object.userData.method as number));
        void x;
      },
      update(dt) {
        tw.update(dt);
        demo.update(dt);
        // 쪽지 옮기기·모형 움직임
        if (act.t >= 0) {
          act.t += dt;
          const k = Math.min(1, act.t / 0.8);
          const tx = MX[act.m]!;
          token.position.set(tx * k, TOP + 0.7 - 0.3 * k, 0.6 - 0.6 * k);
          if (act.t > 0.8) token.visible = false;
          if (act.t > 0.8) {
            const a = act.t - 0.8;
            if (act.m === 0) flame.scale.setScalar(0.35 + Math.min(0.65, a * 1.4) + Math.sin(a * 14) * 0.05);
            if (act.m === 1) bag.position.set(MX[1]!, TOP + 0.08 + Math.abs(Math.sin(a * 6)) * 0.05, 0.3 - Math.min(0.6, a * 0.5));
            if (act.m === 2) bird.position.set(MX[2]! + Math.min(1.2, a * 1.0), TOP + 0.12 + Math.min(0.4, a * 0.3), 0.3 - Math.min(0.5, a * 0.4));
            if (act.m === 3 && a < 0.1) tw.set(0, [0, 90, 90] as Shape);
            if (a > 2.2) {
              act.t = -1;
              stt.busy = false;
              // 다음 카드를 위해 모형을 되돌린다
              flame.scale.setScalar(0.35);
              bag.position.set(MX[1]!, TOP + 0.08, 0.3);
              bird.position.set(MX[2]!, TOP + 0.12, 0.3);
              tw.set(0, [0, 0, 0]);
            }
          }
        }
      },
      exit() {
        offPick?.();
        offPick = null;
        resetAll();
        ui = null;
      }
    },
    S.id
  );
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 2.8, bubbleY: 2.3 });
  void MAST_TOP;
  return {
    stations: 1,
    update(dt) {
      tw.update(dt);
    }
  };
}
