// steam-mine-why 「탄광에 물이 차올라요」 — 네모 받침 위 「깊어지는 탄광」 단면 모형(단순하게 그린 모형): 땅 단면, 갱도, 차오르는 물,
// 땅 위에는 고른 장치(세이버리의 장치 / 뉴커먼의 기관)가 선다. 값 표 T1-059 ~ T1-062.
// 체험 「물이 차오르는 탄광」: 탄광 깊이 손잡이(층 1~5, 체험용)를 올리고, 장치 카드를 골라 「물 퍼내기」.
//   세이버리의 장치는 1층(낮은 높이)에서만 물을 올리고(lowOk), 더 깊으면 failSavery(T1-061). 장치 없이 누르면 failIdle(T1-059).
//   뉴커먼의 기관으로 3층보다 깊은 탄광의 물을 퍼내면 성공. 쉬움: 깊이마다 맞는 장치가 반짝인다.

import * as THREE from 'three';
import { type Ctx, type Part, type TagBag, Exp, ensureCss, el, resultLine, levelRow, infoInto, light, plinthFor, canvasTex, ease, A_COLOR, GAS } from '../common';
import { MINE, STATIONS, UI, fill } from '../data';
import type { Slot } from '../zone';
import { noteEl } from '../../../../shared/note';
import { FONT } from '../../../../../musk/kit/text';

const MI = MINE;
/** 단면 판 크기(m) */
const BW = 2.1;
const BH = 1.25;
const BD = 0.5;

export function build(c: Ctx, s: Slot, tags: TagBag): Part {
  const [x, z] = s.pos;
  const top = plinthFor(c, s, c.M.glowA);
  const M = c.M;
  const g = new THREE.Group();
  g.position.set(x, top, z);
  g.rotation.y = s.yaw;
  c.kit.root.add(g);
  const stat = new THREE.Group();
  g.add(stat);
  // 땅 단면 판(앞면에 땅 켜·석탄 켜 무늬)
  const face = canvasTex(512, 320, (q) => {
    const layers = ['#6b4f34', '#5b4330', '#4a3a2c', '#3c3128', '#2f2823'];
    layers.forEach((col, i) => {
      q.fillStyle = col;
      q.fillRect(0, 20 + i * 60, 512, 60);
    });
    q.fillStyle = '#4f8a3a';
    q.fillRect(0, 0, 512, 22);
    q.fillStyle = '#121212';
    for (let i = 0; i < 4; i++) q.fillRect(0, 62 + i * 60, 512, 9);
    q.strokeStyle = 'rgba(255,255,255,0.18)';
    q.lineWidth = 2;
    for (let i = 1; i <= 5; i++) {
      q.beginPath();
      q.moveTo(330, 20 + i * 60);
      q.lineTo(512, 20 + i * 60);
      q.stroke();
    }
    q.fillStyle = 'rgba(255,255,255,0.65)';
    q.font = `800 22px ${FONT}`;
    q.textAlign = 'right';
    for (let i = 1; i <= 5; i++) q.fillText(fill(UI.floor, { 수: i }), 500, 14 + i * 60);
  });
  const faceMat = new THREE.MeshStandardMaterial({ map: face, roughness: 0.9 });
  const block = new THREE.Mesh(new THREE.BoxGeometry(BW, BH, BD), M.stone);
  block.position.set(0, BH / 2, 0);
  stat.add(block);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), faceMat);
  front.position.set(0, BH / 2, BD / 2 + 0.002);
  g.add(front);
  // 갱도(어두운 홈) — 깊이에 따라 길어짐
  const sx = -0.25;
  const shaftW = 0.26;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(shaftW, 1, 0.02), new THREE.MeshBasicMaterial({ color: 0x0a0b0d }));
  const water = new THREE.Mesh(new THREE.BoxGeometry(shaftW - 0.03, 1, 0.025), new THREE.MeshStandardMaterial({ color: 0x3f86b0, emissive: 0x1f5a8a, emissiveIntensity: 0.5, roughness: 0.2 }));
  g.add(shaft, water);
  // 땅 위 장치 둘(고른 것만 보임)
  const savery = new THREE.Group();
  savery.add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), M.copper));
  savery.children[0]!.position.set(sx + 0.3, BH + 0.16, 0.05);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 8), M.copper);
  pipe.position.set(sx, BH - 0.1, 0.12);
  const pipe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8), M.copper);
  pipe2.rotation.z = Math.PI / 2;
  pipe2.position.set(sx + 0.15, BH + 0.15, 0.12);
  const sbox = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.2), M.brick);
  sbox.position.set(sx + 0.3, BH + 0.07, 0.05);
  savery.add(pipe, pipe2, sbox);
  g.add(savery);
  const newc = new THREE.Group();
  const house = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.36), M.brick);
  house.position.set(sx + 0.42, BH + 0.25, 0);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.33, 0.18, 4), M.brickDark);
  roof.rotation.y = Math.PI / 4;
  roof.position.set(sx + 0.42, BH + 0.59, 0);
  const chim = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.45, 8), M.brickDark);
  chim.position.set(sx + 0.6, BH + 0.72, -0.08);
  newc.add(house, roof, chim);
  const beam = new THREE.Group();
  beam.position.set(sx + 0.24, BH + 0.52, 0.05);
  const bm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.05), M.wood);
  bm.position.x = -0.12;
  beam.add(bm);
  newc.add(beam);
  g.add(newc);
  const pumpRod = new THREE.Mesh(new THREE.BoxGeometry(0.018, 1, 0.018), M.wood);
  g.add(pumpRod);
  stat.traverse((o) => o.updateMatrix());
  // 이름표
  tags.add(MI.title, [x, top + BH + 0.95, z + 0.06], { yaw: s.yaw, color: A_COLOR });
  light(c, [x, 5.6, z + 2.4], [x, top + 0.7, z], { intensity: 160, angle: 0.38, lens: 'warm', color: GAS });

  // 상태
  let depth = 1;
  let device: 0 | 1 | -1 = 1; // 걷는 동안은 뉴커먼의 기관이 물을 퍼냄
  let level = 0.5;
  let pumping = false;
  let easy = true;
  let inExp = false;
  let demoT = -1;
  let res: ReturnType<typeof resultLine> | null = null;
  let meter: { set(k: number, text?: string): void } | null = null;
  let devBtns: HTMLButtonElement[] = [];
  let slider: { set(v: number): void } | null = null;
  let tip: HTMLElement | null = null;
  let t0 = 0;

  const shaftH = (): number => 0.15 + 0.2 * depth;
  const paint = (): void => {
    devBtns.forEach((b, i) => {
      b.classList.toggle('is-on', device === i);
      const good = depth === 1 ? i === 0 : i === 1;
      b.classList.toggle('st-blink', easy && good && device !== i);
    });
  };
  const resetAll = (): void => {
    depth = 1;
    device = -1;
    level = 0.4;
    pumping = false;
    slider?.set(1);
    res?.set('', '');
    if (tip) tip.textContent = '';
    paint();
  };
  const pump = (): void => {
    if (device < 0) {
      pumping = false;
      res?.set('bad', MI.exp.failIdle);
      return;
    }
    if (device === 0 && depth > 1) {
      pumping = false;
      res?.set('bad', MI.exp.failSavery);
      return;
    }
    pumping = true;
    t0 = 0;
    res?.set('', '');
  };

  const exp = new Exp({
    title: MI.title,
    line: MI.line,
    desc: MI.desc,
    view: { pos: [x + 0.6, top + 1.7, z + 3.1], target: [x + 0.45, top + 0.75, z] },
    orbit: [1.4, 5],
    build: (_x, p) => {
      ensureCss();
      inExp = true;
      levelRow(p, MI.exp.easy, MI.exp.normal, (e) => {
        easy = e;
        paint();
      });
      p.text(MI.exp.how);
      slider = p.slider({
        label: MI.exp.depth,
        min: 1,
        max: 5,
        step: 1,
        value: 1,
        format: (v) => fill(UI.floor, { 수: v }),
        onInput: (v) => {
          depth = v;
          pumping = false;
          res?.set('', '');
          paint();
        }
      });
      const row = el('div', 'st-grid2');
      devBtns = MI.exp.devices.map((t, i) => {
        const b = el('button', 'mk-btn', t);
        b.type = 'button';
        b.addEventListener('click', () => {
          device = i as 0 | 1;
          pumping = false;
          res?.set('', '');
          paint();
        });
        row.appendChild(b);
        return b;
      });
      p.body.appendChild(row);
      const go = p.button(MI.exp.pump, () => {
        demoT = -1;
        pump();
      }, true);
      go.style.width = '100%';
      meter = p.meter(MI.exp.level);
      p.body.appendChild(noteEl('exp'));
      tip = el('div', 'st-tip');
      p.body.appendChild(tip);
      res = resultLine(p.body);
      const r2 = el('div', 'st-row');
      const demo = el('button', 'mk-btn', UI.demo);
      demo.type = 'button';
      demo.addEventListener('click', () => {
        resetAll();
        demoT = 0;
        if (tip) tip.textContent = MI.exp.demoLine;
      });
      const again = el('button', 'mk-btn', UI.reset);
      again.type = 'button';
      again.addEventListener('click', () => {
        demoT = -1;
        resetAll();
      });
      r2.append(demo, again);
      p.body.appendChild(r2);
      p.body.appendChild(noteEl('simple'));
      resetAll();
    },
    after: (_x, p) => infoInto(p, STATIONS[MI.id], A_COLOR),
    update: (dt) => {
      if (demoT < 0) return;
      const before = demoT;
      demoT += dt;
      const at = (t: number): boolean => before < t && demoT >= t;
      if (at(0.3)) {
        device = 0;
        paint();
      }
      if (at(0.8)) pump();
      if (at(4.2)) {
        depth = 4;
        slider?.set(4);
        pumping = false;
        paint();
      }
      if (at(5.0)) pump();
      if (at(7.6)) {
        device = 1;
        paint();
      }
      if (at(8.2)) pump();
      if (demoT > 14) demoT = -1;
    },
    exit: () => {
      inExp = false;
      demoT = -1;
      device = 1;
      depth = 3;
      res = null;
      meter = null;
      devBtns = [];
      slider = null;
      tip = null;
    }
  });
  c.kit.station({ id: MI.id, title: MI.title, pos: [x + Math.sin(s.yaw) * 1.5, z + Math.cos(s.yaw) * 1.5], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 2.6, bubbleY: top + 1.6, experience: exp, desc: STATIONS[MI.id].desc });

  let shown = shaftH();
  return {
    update(dt, t) {
      // 물: 펌프가 없으면 차오르고, 맞는 장치가 퍼내면 내려간다
      if (inExp) {
        if (pumping) {
          level = Math.max(0, level - dt * 0.22);
          t0 += dt;
          if (level <= 0.02) {
            pumping = false;
            if (device === 1 && depth >= 3) res?.set('ok', MI.exp.success);
            else res?.set('info', MI.exp.lowOk);
          }
        } else if (!res || res.kind() !== 'ok') level = Math.min(1, level + dt * 0.04);
        meter?.set(level, `${Math.round(level * 100)}%`);
      } else {
        // 걷는 동안: 3층 탄광에서 뉴커먼의 기관이 물을 천천히 퍼냈다 차올랐다
        depth = 3;
        device = 1;
        level = 0.35 + 0.3 * Math.sin(t * 0.25);
      }
      shown = ease(shown, shaftH(), dt, 4);
      const sTop = BH - 0.02;
      shaft.scale.y = shown;
      shaft.position.set(sx, sTop - shown / 2, BD / 2 + 0.012);
      const wh = Math.max(0.005, shown * level);
      water.scale.y = wh;
      water.position.set(sx, sTop - shown + wh / 2, BD / 2 + 0.02);
      savery.visible = device === 0;
      newc.visible = device === 1;
      const working = device === 1 && (inExp ? pumping : true);
      const a = working ? Math.sin(t * 3) * 0.18 : 0;
      beam.rotation.z = a;
      pumpRod.visible = device === 1;
      const rodTop = BH + 0.5 - a * 0.12;
      const rodLen = shown + 0.5;
      pumpRod.scale.y = rodLen;
      pumpRod.position.set(sx, rodTop - rodLen / 2, BD / 2 + 0.03);
    },
    dispose() {
      exp.exit();
    }
  };
}
