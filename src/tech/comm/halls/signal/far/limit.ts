// signal-semaphore-limit 탑 열다섯 개를 지나는 신호: 탑 15개 줄(줄여 그림) 위로 신호(팔 모양)가 한 탑씩 옮겨 가요.
// 맑은 낮에는 끝까지 닿고, 안개·밤에는 다음 탑이 팔을 볼 수 없어 끊기고, 틀리게 읽은 탑이 있으면 틀린 모양이 이어져요. 탑 사이 거리 숫자는 쓰지 않는다.
import * as THREE from 'three';
import { type Ctx, type TagBag, Board, BAD_COLOR, C_COLOR, Demo, addNote, addStation, hangPhoto, levelChoice, light, subHead, woodPlinth } from '../common';
import { TEXT } from '../data';
import { SLOTS } from '../zone';
import { TX } from './text';
import { PExp, statusTop, type Part, box, btnRow, easelAt, loc, mesh, panelView, stand } from './util';
import { type Shape, TowerSet, addTowerBody, MAST_TOP, sameShape } from './tower';

const S = TEXT.semLimit;
const SLOT = SLOTS['signal-semaphore-limit']!;
const N = 15;
const SC = 0.42;
const SEND = TX.book[0]!; // 「소식」
const WRONG = TX.book[1]!; // 틀리게 읽으면 「안녕」 모양이 돼요
const MID = 7;

export function buildLimit(c: Ctx, tags: TagBag): Part {
  const [px, pz] = SLOT.pos;
  const yaw = SLOT.yaw;
  const PH = 0.85;
  woodPlinth(c, px, pz, 2.3, 0.75, PH, yaw);
  const { st, dyn } = stand(c, px, PH, pz, yaw);
  const M = c.M;
  box(4.5, 0.05, 1.4, M.grass, 0, 0.025, 0, st);
  // 길(줄여 그린 탑 줄을 이은 흙길)
  box(4.3, 0.012, 0.16, M.earth, 0, 0.055, 0.35, st);
  const xs = Array.from({ length: N }, (_, i) => -2.0 + (i * 4.0) / (N - 1));
  const zs = xs.map((_, i) => (i % 2 ? 0.12 : -0.12));
  xs.forEach((x, i) => addTowerBody(c, st, x, 0.05, zs[i]!, SC));
  const armMat = new THREE.MeshStandardMaterial({ color: 0xf2e8d2, roughness: 0.9 });
  const towers = new TowerSet(c, xs.map((x, i) => [x, 0.05, zs[i]!] as [number, number, number]), SC, undefined, armMat);
  dyn.add(towers.group);

  // 하늘 판(낮/밤)
  const night = { v: false };
  const sky = new Board(1024, 256, 4.5, 1.12, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    if (night.v) {
      gr.addColorStop(0, '#0b1224');
      gr.addColorStop(1, '#27304a');
    } else {
      gr.addColorStop(0, '#8fc0e6');
      gr.addColorStop(1, '#dff0f8');
    }
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    if (night.v) {
      g.fillStyle = '#fff6d8';
      for (let i = 0; i < 40; i++) g.fillRect(((i * 197) % w) | 0, ((i * 71) % (h * 0.8)) | 0, 3, 3);
      g.beginPath();
      g.arc(w * 0.86, h * 0.28, 26, 0, Math.PI * 2);
      g.fill();
    } else {
      g.fillStyle = '#ffe9a0';
      g.beginPath();
      g.arc(w * 0.86, h * 0.28, 34, 0, Math.PI * 2);
      g.fill();
    }
  }, c.bright ? 0.9 : 0.6);
  sky.mesh.position.set(0, 0.66, -0.66);
  dyn.add(sky.mesh);

  // 안개(탑 7~9번 둘레) — 켜면 보임
  const fogMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, transparent: true, opacity: 0.62, roughness: 1, depthWrite: false });
  const fog = new THREE.Group();
  for (let i = 5; i <= 8; i++) mesh(new THREE.SphereGeometry(0.27, 14, 10), fogMat, xs[i]!, 0.05 + 0.3, zs[i]!, fog);
  fog.visible = false;
  dyn.add(fog);
  // 끊긴 탑 표시
  const cutMat = c.P.get('sg:cutMark', () => new THREE.MeshStandardMaterial({ color: BAD_COLOR, emissive: BAD_COLOR, emissiveIntensity: 1.2 }));
  const cutMark = mesh(new THREE.ConeGeometry(0.06, 0.12, 4), cutMat, 0, 0, 0, dyn);
  cutMark.rotation.x = Math.PI;
  cutMark.visible = false;

  const tg = (t: string, i: number, y = 0.62): void => tags.add(t, loc(px, PH, pz, yaw, xs[i]!, y, zs[i]! + 0.3), { yaw, color: C_COLOR });
  tg(S.tags.paris, 0);
  tg(S.tags.lille, N - 1);
  tg(S.tags.towers, MID, 0.8);

  easelAt(c, (p, y) => hangPhoto(c, S.id, p, y, 0.75), px, pz, yaw, 2.55, 0.15);
  light(c, [px + Math.sin(yaw) * 2.4, 3.9, pz + Math.cos(yaw) * 2.4], [px, PH + 0.6, pz], { intensity: 170, angle: 0.55, lens: 'cool', color: 0xf0f4ff });

  // ── 체험 ──
  const stt = { lv: 0 as 0 | 1, fog: false, night: false, wrongRead: false, busy: false, cut: -1, asked: false };
  const seq = new Demo();
  const demo = new Demo();
  let ui: null | {
    status: ReturnType<typeof statusTop>;
    bar: { set(k: number, t?: string): void };
    weatherRow: HTMLElement;
    ask: HTMLElement;
    pickW: { set(i: number): void };
    pickT: { set(i: number): void };
    miBtn: HTMLButtonElement;
  } = null;
  const sendShape = SEND.s as Shape;
  const wrongShape = WRONG.s as Shape;

  const clearTowers = (): void => {
    for (let i = 0; i < N; i++) towers.set(i, [0, 0, 0]);
    cutMark.visible = false;
  };
  const applyWorld = (): void => {
    night.v = stt.night;
    sky.redraw();
    fog.visible = stt.fog;
    armMat.color.set(stt.night ? 0x35322e : 0xf2e8d2);
  };
  const reset = (): void => {
    seq.stop();
    stt.busy = false;
    stt.cut = -1;
    stt.asked = false;
    clearTowers();
    if (ui) {
      ui.bar.set(0, '');
      ui.ask.style.display = 'none';
    }
  };
  const blockAt = (): number => (stt.night ? 1 : stt.fog ? 6 : -1);
  const send = (): void => {
    if (!ui || stt.busy) return;
    reset();
    stt.busy = true;
    ui.status.set(TX.sent, 'info');
    const cut = blockAt();
    const steps: { at: number; run: () => void }[] = [];
    let shape: Shape = sendShape;
    let lastOk = -1;
    for (let i = 0; i < N; i++) {
      if (cut >= 0 && i >= cut) break;
      const here: Shape = stt.wrongRead && i === MID ? wrongShape : shape;
      shape = here;
      steps.push({
        at: 0.3 + i * 0.42,
        run: () => {
          towers.set(i, here);
          ui?.bar.set((i + 1) / N, '');
        }
      });
      lastOk = i;
    }
    const end = 0.3 + (lastOk + 1) * 0.42 + 0.9;
    steps.push({
      at: end,
      run: () => {
        stt.busy = false;
        if (!ui) return;
        if (cut >= 0) {
          stt.cut = cut;
          cutMark.position.set(xs[cut]!, 0.05 + MAST_TOP * SC + 0.3, zs[cut]!);
          if (stt.lv === 1) {
            ui.status.set(`${S.badSight} ${TX.cutAsk}`, 'bad');
            ui.ask.style.display = 'grid';
          } else {
            cutMark.visible = true;
            ui.status.set(`${TX.cutAt(cut + 1)} ${S.badSight}`, 'bad');
          }
          return;
        }
        ui.bar.set(1, S.timeBar);
        const got = TX.book.find((b) => sameShape(towers.get(N - 1), b.s as Shape));
        if (got && got.n === SEND.n) ui.status.set(S.ok, 'ok');
        else ui.status.set(`${S.badRead} ${TX.wrongArrived(got ? got.w : '?')}`, 'bad');
      }
    });
    seq.start(steps);
  };
  const setWorld = (fog: boolean, nightV: boolean, wrong: boolean): void => {
    stt.fog = fog;
    stt.night = nightV;
    stt.wrongRead = wrong;
    applyWorld();
    if (ui) {
      ui.pickW.set(fog ? 1 : 0);
      ui.pickT.set(nightV ? 1 : 0);
      ui.miBtn.textContent = wrong ? TX.misreadOn : S.misread;
      ui.miBtn.classList.toggle('mk-btn-primary', wrong);
    }
  };
  const startDemo = (): void => {
    if (!ui) return;
    reset();
    setWorld(false, false, false);
    demo.start([
      { at: 0.1, run: send },
      { at: 8.6, run: () => setWorld(true, false, false) },
      { at: 8.9, run: send },
      { at: 15.6, run: () => setWorld(false, false, true) },
      { at: 15.9, run: send },
      { at: 24.8, run: () => { setWorld(false, false, false); ui?.status.set(`${S.badRead} ${TEXT.ui.demoEnd}`, 'info'); } }
    ]);
  };

  const exp = new PExp(
    {
      title: S.title,
      line: S.line,
      desc: S.desc,
      view: panelView(px, PH, pz, yaw, 5.4, 1.5, 0.08, 0.35),
      viewPhone: panelView(px, PH, pz, yaw, 5.6, 1.3, 0, 0.35),
      six: S.six,
      notes: ['shrunk'],
      more: S.more,
      orbit: [2.2, 8],
      build(x, p) {
        const status = statusTop(p);
        status.set(TX.hintLimit, 'info');
        levelChoice(
          p,
          (lv) => {
            stt.lv = lv;
            if (ui) ui.weatherRow.style.display = lv === 1 ? 'block' : 'none';
            reset();
            setWorld(false, false, false);
            status.set(lv === 1 ? TX.hintLimitHard : TX.hintLimit, 'info');
          },
          0
        );
        const weatherRow = document.createElement('div');
        weatherRow.style.display = 'none';
        p.body.appendChild(weatherRow);
        const prevBody = p.body;
        // 날씨·낮밤 고르기는 보통에서만 — 단추는 p.body 에 만든 뒤 weatherRow 로 옮긴다
        const mark = prevBody.childElementCount;
        subHead(p, TX.weather);
        const pickW = p.choices([TEXT.ui.clear, TEXT.ui.fog], (i) => setWorld(i === 1, stt.night, stt.wrongRead));
        subHead(p, TX.time);
        const pickT = p.choices([TEXT.ui.day, TEXT.ui.night], (i) => setWorld(stt.fog, i === 1, stt.wrongRead));
        while (prevBody.childElementCount > mark) weatherRow.appendChild(prevBody.children[mark]!);
        const [sendBtn, miBtn] = btnRow(p, [
          { label: S.send, onClick: send, primary: true },
          { label: S.misread, onClick: () => setWorld(stt.fog, stt.night, !stt.wrongRead) }
        ]) as [HTMLButtonElement, HTMLButtonElement];
        void sendBtn;
        const bar = p.meter(TX.timeBar);
        addNote(p, 'faster');
        const ask = document.createElement('div');
        ask.style.cssText = 'display:none;grid-template-columns:repeat(5,1fr);gap:4px;margin:6px 0;';
        for (let i = 0; i < N; i++) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'mk-btn';
          b.textContent = TX.towerNo(i + 1);
          b.addEventListener('click', () => {
            if (stt.cut < 0 || !ui) return;
            const ok = i === stt.cut;
            if (ok) cutMark.visible = true;
            ui.status.set(ok ? TX.cutRight : TX.cutWrong, ok ? 'ok' : 'bad');
          });
          ask.appendChild(b);
        }
        p.body.appendChild(ask);
        btnRow(p, [
          {
            label: TEXT.ui.demo,
            onClick: () => {
              if (demo.running) {
                demo.stop();
                reset();
              } else startDemo();
            }
          },
          {
            label: TEXT.ui.reset,
            onClick: () => {
              demo.stop();
              reset();
              setWorld(false, false, false);
              status.set(stt.lv ? TX.hintLimitHard : TX.hintLimit, 'info');
            }
          }
        ]);
        ui = { status, bar, weatherRow, ask, pickW, pickT, miBtn };
        void x;
      },
      update(dt) {
        towers.update(dt);
        seq.update(dt);
        demo.update(dt);
      },
      exit() {
        demo.stop();
        reset();
        stt.lv = 0;
        setWorld(false, false, false);
        ui = null;
      }
    },
    S.id
  );
  addStation(c, { id: S.id, title: S.title, pos: [px, pz], exp, reach: 3.2, bubbleY: 2.3 });
  return {
    stations: 1,
    update(dt) {
      towers.update(dt);
    }
  };
}
