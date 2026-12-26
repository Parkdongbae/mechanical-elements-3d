// bench-real 실체도 — 받침 위에 부품 모양 그대로의 실체도(건전지 홀더·스위치·저항기·발광 다이오드), 뒤 그림판에 번호가 붙은 회로도.
// 체험: 실체도의 부품이 회로도의 몇 번인지 짝을 찾는다. 맞을 때마다 그 부품에서 나가는 선이 하나 이어지고, 넷을 다 이으면 스위치로 켠다.
// 보통에서는 회로도를 다른 방향으로 그린다(자리가 아니라 기호를 보게).

import { type Ctx, type Part, StationLab, boxG, el, frameOf, light, photoStand, plinth, register, schemBoard, A_COLOR } from '../common';
import { E_REAL as E, STATIONS, SYM, UI, fill } from '../data';
import { SLOTS } from '../zone';
import { INK, dot, text } from '../sym';
import { hostOf } from '../gear';
import { Rig, type Wire } from '../rig';

const IDS = ['bat', 'sw', 'res', 'led'];
/** 부품마다의 회로도 번호(0부터) */
const NUM = [[2, 0, 3, 1], [1, 3, 0, 2]];
const Y = 0.07;
const X1 = 0.98;
const ZB = -0.08;
const ZF = 0.44;
/** 짝을 찾은 차례대로 이어지는 선(전지 + → 스위치 → 저항기 → 발광 다이오드 → 전지 −) */
const WIRES: Wire[] = [
  { a: 'bat.b', b: 'sw.b', path: [[0.33, Y, ZF], [X1, Y, ZF], [X1, Y, ZB], [0.8, Y, ZB]] },
  { a: 'sw.a', b: 'res.b', path: [[0.6, Y, ZB], [0.16, Y, ZB]] },
  { a: 'res.a', b: 'led.a', path: [[-0.16, Y, ZB], [-0.58, Y, ZB]] },
  { a: 'led.b', b: 'bat.a', path: [[-0.82, Y, ZB], [-X1, Y, ZB], [-X1, Y, ZF], [-0.33, Y, ZF]] }
];

export function buildReal(c: Ctx): Part {
  const t = STATIONS['bench-real'];
  const s = SLOTS['bench-real'];
  const f = frameOf(c, s, plinth(c, s, t));
  f.S(boxG(2.3, 0.02, 0.86, 0, 0.01, 0.2), c.M.pcb);
  const rig = new Rig(c, hostOf(f), { pool: c.beads, frame: f.g.matrixWorld, cap: 80 });
  rig.cells('bat', 2, 0, ZF, SYM.battery);
  const knife = rig.knife('sw', 0.7, ZB, SYM.sw);
  rig.res('res', 0, ZB, 100, SYM.res);
  rig.led('led', -0.7, ZB, SYM.led);
  for (const [k, x, z] of [['battery', 0, 0.6], ['sw', 0.7, 0.07], ['res', 0, 0.07], ['led', -0.7, 0.07]] as const) f.label(t.labels[k]!, x, 0.05, z);
  const S = { n: 0, turned: false, judged: false };
  const nums = (): number[] => NUM[S.turned ? 1 : 0]!;
  const board = schemBoard(c, f, -0.3, 1.5, 0.76, (g, W) => {
    text(g, t.labels.plan!, W / 2, 38, 30, INK, 'center', W - 60);
    // 보통: 반 바퀴 돌려 그린다(전지가 위로 간다)
    const p = (x: number, z: number): [number, number] => {
      const u = S.turned ? -x : x;
      const v = S.turned ? ZB + ZF - z : z;
      return [W / 2 + u * 400, 148 + ((v - ZB) / (ZF - ZB)) * 250];
    };
    rig.plan(g, p, { a: 58, lw: 7, bare: true, wires: WIRES });
    IDS.forEach((id, i) => {
      const a = rig.terms[`${id}.a`]!;
      const b = rig.terms[`${id}.b`]!;
      const [x, y] = p((a[0] + b[0]) / 2, a[2]);
      const up = y > 270;
      // 발광 다이오드는 빛 화살표에 닿지 않게 조금 더 뗀다
      const cy = up ? y - 70 : y + (id === 'led' ? 84 : 66);
      g.fillStyle = i < S.n ? '#2f9468' : '#8a58c0';
      dot(g, x, cy, 25);
      text(g, String(nums()[i]! + 1), x, cy + 2, 32, '#ffffff', 'center', 0, 900);
    });
  }, { y: 0.8, lz: -0.55 });
  photoStand(c, f, { lx: 1.02, width: 0.62, lz: -0.55 });
  light(c, [s.pos[0], 5.2, s.pos[1] - 3.4], [s.pos[0], 1.1, s.pos[1]], { angle: 0.4 });

  const wire = (n: number): void => {
    S.n = n;
    rig.setWires(WIRES.slice(0, n));
  };
  let ask: HTMLElement | null = null;
  let picks: ReturnType<StationLab['pick']> | null = null;
  let sw: HTMLButtonElement | null = null;
  const pick = (l: StationLab, i: number): void => {
    if (S.n >= 4) return;
    // 선은 스위치를 끈 채로 잇는다
    knife.want = false;
    if (i !== nums()[S.n]) return l.fail(fill(E.bad, { 이름: E.names[nums().indexOf(i)]! }), E.hint[S.n]!);
    wire(S.n + 1);
    if (S.n < 4) l.say('ok', E.right);
    else l.info(E.joined);
  };
  const toggle = (l: StationLab): void => {
    knife.want = !knife.want;
    S.judged = false;
    if (knife.want && S.n < 4) l.fail(E.early);
    else l.wipe();
  };
  const lab: StationLab = new StationLab(c, {
    t,
    color: A_COLOR,
    view: f.view(2.5, 1.5, 0.4),
    orbit: [1.1, 5],
    how: E.how,
    notes: ['simple', 'bigger'],
    ui(l, host) {
      ask = el('div', 'bn-goal');
      host.appendChild(ask);
      picks = l.pick(host, '', E.nums, 'num', (i) => pick(l, i), '22%');
      sw = l.btn('', 'sw', () => toggle(l));
      l.row(host, sw);
    },
    paint() {
      if (ask) ask.textContent = S.n < 4 ? fill(E.ask, { 이름: E.names[S.n]! }) : knife.want ? E.lit : E.joined;
      picks?.list.forEach((b, i) => {
        const done = nums().indexOf(i) < S.n;
        b.classList.toggle('done', done);
        b.disabled = done;
      });
      if (sw) {
        sw.textContent = knife.want ? UI.swOff : UI.swOn;
        sw.classList.toggle('bn-on', knife.want);
      }
      board.sync([S.n, S.turned, knife.want, rig.version].join());
    },
    reset(l) {
      Object.assign(S, { turned: !l.easy, judged: false });
      knife.snap(false);
      wire(0);
    },
    demo(l) {
      for (let i = 0; i < 4; i++) l.after(1.2 + i * 1.6, () => pick(l, nums()[i]!));
      l.after(8, () => toggle(l));
      l.after(12.5, () => l.demoEnd());
    },
    idle() {
      Object.assign(S, { turned: false, judged: true });
      wire(4);
      knife.snap(true);
      board.sync('idle');
    },
    closed() {
      ask = sw = null;
      picks = null;
    },
    state: () => ({ n: S.n, want: nums()[S.n], on: knife.want, closed: knife.closed, lit: rig.I('led') > 0, beads: rig.live, full: rig.full,i: rig.I('led') })
  });
  lab.s.idle();
  register(c, f, lab, 1.45);
  f.label(t.labels.real!, 0, 0.05, 0.72);
  let hold = 0;
  return {
    update(dt0) {
      const dt = lab.step(dt0);
      rig.update(dt);
      board.sync(lab.isOpen() ? [S.n, S.turned, knife.want, rig.version].join() : `idle${rig.version}`);
      if (!lab.isOpen() || S.judged || !(rig.I('led') > 0)) {
        hold = 0;
        return;
      }
      hold += dt;
      if (hold < 0.6) return;
      S.judged = true;
      lab.win(E.ok, E.why, E.whyBad);
    }
  };
}
