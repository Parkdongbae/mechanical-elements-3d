// wheel-sail-how 돛과 용골과 키(작업자 c/) — 둥근 받침 위 물 쟁반에 작은 돛배(뱃머리가 보는 사람 반대쪽 −z, 보는 사람은 키잡이 자리).
// 두 갈래 조작(위 선택): ① 센터보드·돛 — 바람 방향·돛 각도 슬라이더 + 센터보드 내리기/올리기 → 돛의 힘이 「앞으로 가는 몫」과 「옆으로 미는 몫」으로 나뉘어 화살표로 보이고,
//   센터보드가 올라가 있으면 배가 옆으로 미끄러지는 것이 물결무늬(떠다니는 거품 점)의 흐름으로 보인다. ② 키 손잡이 — 손잡이를 왼쪽·오른쪽으로 밀면 키 판이 반대로 돌고 배꼬리가 밀려 뱃머리가 반대로 돈다.
// 단순한 모형: 돛이 만드는 힘은 돛 면에 수직인 평판 모형(바람은 늘 오른쪽 뒤·앞 쪽에서), 속도·미끄러짐은 체험용 숫자.
// 검증 훅 window.__whKeel.

import * as THREE from 'three';
import type { ExperienceCtx } from '../../../../../musk/types';
import type { ExpPanel } from '../../../../../musk/kit/ui';
import { noteEl } from '../../../../shared/note';
import { type Ctx, type Part, type TagBag, Exp, addStation, plinthFor, light, rigid, tag, el, btn, resultLine, infoInto, setHook, photoOnStand, ease, rng, C_COLOR } from '../common';
import { SAILHOW, STATIONS, UI } from '../data';
import type { Slot } from '../zone';
import { Frame, Arrow, Pin, hullGeo, woodDS, box } from './kit';

const T = SAILHOW.pins;
const DEG = Math.PI / 180;

export function buildSailHow(c: Ctx, s: Slot, tags: TagBag): Part {
  const M = c.M;
  const top = plinthFor(c, s, M.glowC);
  const fr = new Frame(c, s, top);
  fr.plaque(tags, SAILHOW.title, SAILHOW.part, 1.1 + 0.012, C_COLOR);
  const wy = top + 0.3; // 물 윗면(깊이가 있는 둥근 수조라야 물속의 센터보드·키가 옆에서 보인다)

  // 수조: 짙은 바닥 + 반투명 물
  const water2 = c.P.get('wh:water2', () => new THREE.MeshStandardMaterial({ color: 0x2a78b0, metalness: 0.1, roughness: 0.2, transparent: true, opacity: 0.45, depthWrite: false }));
  const bed = new THREE.Mesh(new THREE.CylinderGeometry(0.97, 0.97, 0.012, 40), c.P.get('wh:seabed', () => new THREE.MeshStandardMaterial({ color: 0x1d4d6e, roughness: 0.9 })));
  bed.position.set(0, top + 0.008, 0);
  fr.stat.add(bed);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.955, 0.012, 6, 56), M.woodDark); // 수조 테
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, top + 0.3, 0);
  fr.stat.add(rim);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.29, 40), water2);
  disc.position.set(...fr.W(0, top + 0.155, 0));
  disc.renderOrder = 2;
  c.kit.root.add(disc);
  const foamMat = c.P.get('wh:foam', () => new THREE.MeshStandardMaterial({ color: 0xe9f4fb, roughness: 0.6 }));
  const NF = 16;
  const foam = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.004, 0.012), foamMat, NF);
  foam.frustumCulled = false;
  fr.root.add(foam);
  const rnd = rng(77);
  const fp: [number, number][] = [];
  for (let i = 0; i < NF; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * 0.85;
    fp.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  fr.bake();

  // ───── 배 ─────
  const boat = new THREE.Group();
  boat.position.set(0, wy - 0.035, 0);
  fr.root.add(boat);
  const hullG = new THREE.Group();
  hullG.add(new THREE.Mesh(hullGeo({ L: 0.72, B: 0.24, D: 0.11, flat: 0.4, rise: 0.04, lift: 0.01, deck: true }), woodDS(c, 'wh:woodDS', 0x8a5a32)));
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.56, 8), M.oak);
  mast.position.set(0, 0.38, -0.1);
  hullG.add(mast);
  rigid([hullG]);
  boat.add(hullG);

  // 돛(마스트 둘레로 돎): 삼각 돛 + 아래 활대
  const sailG = new THREE.Group();
  sailG.position.set(0, 0.2, -0.1);
  const tri = new THREE.Shape();
  tri.moveTo(0, 0);
  tri.lineTo(0.36, 0);
  tri.lineTo(0, 0.42);
  tri.closePath();
  const sg = new THREE.ShapeGeometry(tri);
  sg.rotateY(-Math.PI / 2);
  const sailMesh = new THREE.Mesh(sg, M.canvas);
  sailG.add(sailMesh, box(0.01, 0.01, 0.37, M.oak, 0, 0, 0.18));
  rigid([sailG]);
  boat.add(sailG);

  // 센터보드(물속 넓은 판, 올리면 몸통 안으로)
  const cb = new THREE.Group();
  cb.position.set(0, 0.0, 0.0);
  cb.add(box(0.022, 0.24, 0.2, M.woodDark, 0, -0.1, 0));
  rigid([cb]);
  boat.add(cb);

  // 키 + 키 손잡이(뒷마루의 기둥 둘레로 함께 돎)
  const rud = new THREE.Group();
  rud.position.set(0, 0.1, 0.34);
  rud.add(box(0.014, 0.2, 0.1, M.woodDark, 0, -0.09, 0.05), box(0.014, 0.014, 0.24, M.oak, 0, 0.02, -0.12));
  const tipA = new THREE.Object3D();
  tipA.position.set(0, 0.02, -0.24);
  rud.add(tipA);
  rigid([rud], [tipA]);
  boat.add(rud);

  // 화살표: 앞으로 가는 몫(파랑) · 옆으로 미는 몫(빨강) · 바람(하늘색, 물 쟁반 둘레 바깥)
  const mkAr = (col: number, w: number): { g: THREE.Group; a: Arrow } => {
    const g = new THREE.Group();
    const a = new Arrow(col, w);
    g.add(a.mesh);
    return { g, a };
  };
  const fwd = mkAr(0x4aa3ff, 0.03);
  fwd.g.position.set(0, 0.36, -0.1);
  fwd.g.rotation.y = Math.PI / 2;
  const sid = mkAr(0xff6a50, 0.03);
  sid.g.position.set(0, 0.4, -0.1);
  boat.add(fwd.g, sid.g);
  const windA = mkAr(0x9fe3ff, 0.05);
  windA.a.set(0.45);
  windA.g.position.y = wy + 0.12;
  fr.root.add(windA.g);
  const tFwd = tag(SAILHOW.keel.fwd, 0.055, 0x4aa3ff);
  const tSide = tag(SAILHOW.keel.side, 0.055, 0xff6a50);
  fr.root.add(tFwd, tSide);

  // 부품 이름표(따라다님)
  const pins = [new Pin(fr, T.sail, sailMesh, C_COLOR, 0.06, 0.4, -0.2), new Pin(fr, T.board, cb, C_COLOR, 0.055, -0.12, 0.42), new Pin(fr, T.rudder, rud, C_COLOR, 0.06, -0.1, -0.3), new Pin(fr, T.tiller, tipA, C_COLOR, 0.055, 0.28, 0.24)];

  photoOnStand(c, s, 0, top + 1.3, -1.45, 0.95, 0);
  light(c, fr.W(0, 5.4, 2.2), fr.W(0, top, 0), { intensity: 150, angle: 0.34 });

  // ───── 상태 ─────
  const K = SAILHOW.keel;
  const Tl = SAILHOW.tiller;
  let mode = 0;
  let easy = true;
  let fast = 1;
  let boardDown = false;
  let windFrom = 90;
  let sailDeg = 45;
  let heading = 0; // boat.rotation.y(양수 = 뱃머리가 왼쪽으로)
  let tillerSet = 0; // −1 왼쪽 · 0 · +1 오른쪽
  let tillerPos = 0;
  let task = 0;
  let boardY = 0;
  let fwdV = 0;
  let sideV = 0;
  let steady = 0;
  let outcome = '';
  let result = '';
  let demo = -1;
  let demoT = 0;
  let tillerDone = false;
  let ui: { res: ReturnType<typeof resultLine>; keelBox: HTMLElement; tilBox: HTMLElement; taskEl: HTMLElement; board: HTMLButtonElement; tl: HTMLButtonElement; tr: HTMLButtonElement; help: HTMLElement; how: HTMLElement; wsl: { set(v: number): void }; ssl: { set(v: number): void } } | null = null;

  const forces = (): void => {
    const b = windFrom * DEG;
    // 바람이 흘러가는 쪽(보트 틀: 오른쪽 +x, 뱃머리 −z), 바람은 오른쪽에서만
    const d = new THREE.Vector2(-Math.sin(b), Math.cos(b));
    const psi = sailDeg * DEG;
    const n = new THREE.Vector2(Math.cos(psi), Math.sin(psi));
    // 바람이 돛 뒷면으로 넘어가면(양수) 돛이 펄럭일 뿐 힘을 만들지 못한다 — 바람 오는 쪽으로 미는 힘은 없다
    const dn = Math.min(0, d.dot(n));
    const F = n.clone().multiplyScalar(dn); // 돛 면에 수직인 힘
    fwdV = Math.max(0, F.y * -1);
    sideV = F.x;
  };

  const paint = (): void => {
    if (!ui) return;
    ui.board.textContent = boardDown ? K.up : K.down;
    ui.board.classList.toggle('wh-on', boardDown);
    ui.tl.classList.toggle('wh-on', tillerSet === -1);
    ui.tr.classList.toggle('wh-on', tillerSet === 1);
    ui.keelBox.style.display = mode === 0 ? '' : 'none';
    ui.tilBox.style.display = mode === 1 ? '' : 'none';
    ui.how.textContent = mode === 0 ? K.how : Tl.how;
    ui.help.textContent = mode === 0 ? (easy ? K.easy : K.normal) : easy ? Tl.easy : Tl.normal;
    ui.taskEl.textContent = Tl.tasks[task]! + (easy ? ' — ' + SAILHOW.six.use[1] : '');
  };

  const clearResult = (): void => {
    outcome = '';
    result = '';
    steady = 0;
    tillerDone = false;
    ui?.res.set('', '');
  };

  const reset = (): void => {
    heading = 0;
    tillerSet = 0;
    boardDown = false;
    windFrom = 90;
    sailDeg = 45;
    ui?.wsl.set(windFrom);
    ui?.ssl.set(sailDeg);
    demo = -1;
    clearResult();
    paint();
  };

  const setMode = (m: number): void => {
    mode = m;
    heading = 0;
    tillerSet = 0;
    demo = -1;
    clearResult();
    paint();
  };

  const exp = new Exp({
    title: SAILHOW.title,
    line: SAILHOW.line,
    desc: SAILHOW.desc,
    view: { pos: fr.W(0.9, top + 1.75, 2.1), target: fr.W(0, top + 0.3, 0) },
    orbit: [1.2, 5],
    build: (_x: ExperienceCtx, pp: ExpPanel) => {
      easy = true;
      mode = 0;
      pp.choices(SAILHOW.modes, (i) => setMode(i), 0);
      const how = pp.text('');
      pp.choices(UI.levels, (i) => {
        easy = i === 0;
        paint();
      });
      const help = el('p', 'mk-exp-note');
      pp.body.appendChild(help);
      // ① 센터보드·돛
      const keelBox = el('div');
      pp.body.appendChild(keelBox);
      const hold = pp.body;
      const mkSl = (o: Parameters<ExpPanel['slider']>[0]): { set(v: number): void } => {
        const sl = pp.slider(o);
        keelBox.appendChild(sl.el);
        return sl;
      };
      const wsl = mkSl({ label: K.wind, min: 45, max: 180, step: 5, value: windFrom, format: (v) => `${v}도`, ends: SAILHOW.windEnds, onInput: (v) => ((windFrom = v), clearResult()) });
      const ssl = mkSl({ label: K.sail, min: 0, max: 90, step: 5, value: sailDeg, format: (v) => `${v}도`, ends: SAILHOW.sailEnds, onInput: (v) => ((sailDeg = v), clearResult()) });
      void hold;
      const rowK = el('div', 'wh-row');
      keelBox.appendChild(rowK);
      const board = btn(rowK, K.down, () => {
        boardDown = !boardDown;
        clearResult();
        paint();
      });
      btn(rowK, UI.demo, () => {
        windFrom = 90;
        sailDeg = 45;
        wsl.set(90);
        ssl.set(45);
        boardDown = false;
        clearResult();
        demo = 0;
        demoT = 0;
        ui?.res.set('info', K.demo);
        paint();
      });
      btn(rowK, UI.reset, reset);
      // ② 키 손잡이
      const tilBox = el('div');
      pp.body.appendChild(tilBox);
      const taskEl = el('div', 'wh-tip');
      tilBox.appendChild(taskEl);
      const rowT = el('div', 'wh-row');
      tilBox.appendChild(rowT);
      const tl = btn(rowT, Tl.left, () => {
        tillerSet = tillerSet === -1 ? 0 : -1;
        clearResult();
        paint();
      });
      const tr = btn(rowT, Tl.right, () => {
        tillerSet = tillerSet === 1 ? 0 : 1;
        clearResult();
        paint();
      });
      const rowT2 = el('div', 'wh-row');
      tilBox.appendChild(rowT2);
      btn(rowT2, UI.demo, () => {
        heading = 0;
        clearResult();
        demo = 10;
        demoT = 0;
        task = 0;
        paint();
      });
      btn(rowT2, UI.reset, () => {
        heading = 0;
        tillerSet = 0;
        clearResult();
        paint();
      });
      const res = resultLine(pp.body);
      ui = { res, keelBox, tilBox, taskEl, board, tl, tr, help, how: how.querySelector('p') ?? how, wsl, ssl };
      paint();
      setHook('__whKeel', hook);
    },
    after: (_x, pp) => {
      const n = el('p', 'mk-exp-note');
      n.append(noteEl('exp'), ' ', noteEl('simple'));
      pp.body.appendChild(n);
      infoInto(pp, { ...STATIONS[s.id], desc: [] }, C_COLOR);
    },
    exit: () => {
      ui = null;
      setHook('__whKeel', null);
      mode = 0;
      heading = 0;
      tillerSet = 0;
      boardDown = false;
      windFrom = 90;
      sailDeg = 45;
      demo = -1;
      outcome = result = '';
    }
  });

  const hook = {
    state: () => ({ mode, boardDown, windFrom, sailDeg, fwd: +fwdV.toFixed(2), side: +sideV.toFixed(2), headingDeg: +((heading / DEG) | 0), tiller: tillerSet, task, outcome, result, demo }),
    set fast(v: number) {
      fast = v;
    },
    setMode,
    board: (b: boolean) => {
      boardDown = b;
      clearResult();
      paint();
    },
    wind: (v: number) => {
      windFrom = v;
      ui?.wsl.set(v);
      clearResult();
    },
    sail: (v: number) => {
      sailDeg = v;
      ui?.ssl.set(v);
      clearResult();
    },
    tiller: (v: number) => {
      tillerSet = v;
      clearResult();
      paint();
    },
    reset
  };

  addStation(c, { id: s.id, title: SAILHOW.title, pos: [fr.W(0, 0, 1.4)[0], fr.W(0, 0, 1.4)[2]], exp, reach: 2.6, bubbleY: top + 1.2, verb: '움직여 보기' });

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3(1, 1, 1);
  const p3 = new THREE.Vector3();

  return {
    update(dt) {
      const d = Math.min(dt, 0.05) * fast;
      // 시범
      if (demo >= 0 && demo < 10) {
        demoT += d;
        if (demo === 0 && demoT > 3.5) {
          boardDown = true;
          demo = 1;
          paint();
        } else if (demo === 1 && demoT > 7.5) demo = -1;
      } else if (demo >= 10) {
        demoT += d;
        if (demo === 10 && demoT > 0.4) {
          tillerSet = -1;
          demo = 11;
          paint();
        } else if (demo === 11 && demoT > 5) demo = -1;
      }
      forces();
      // 속도(체험용 숫자)
      let vf = 0;
      let vs = 0;
      if (mode === 0) {
        vf = fwdV * 0.3 * (boardDown ? 1 : 0.6);
        vs = sideV * 0.3 * (boardDown ? 0.06 : 1.1);
      } else {
        vf = 0.28;
        tillerPos = ease(tillerPos, tillerSet, d, 6);
        heading += tillerPos * 0.9 * d; // 손잡이 왼쪽(−1) → 뱃머리 오른쪽(heading 음수)
      }
      // 물 위의 거품 점: 배가 가는 반대쪽으로 흘러간다
      const ch = Math.cos(heading);
      const sh = Math.sin(heading);
      const vx = vs * ch + -vf * sh;
      const vz = -vs * sh + -vf * ch;
      for (let i = 0; i < NF; i++) {
        const p = fp[i]!;
        p[0] -= vx * d;
        p[1] -= vz * d;
        if (Math.hypot(p[0], p[1]) > 0.88) {
          p[0] *= -0.97;
          p[1] *= -0.97;
        }
        p3.set(p[0], wy + 0.003, p[1]);
        m4.compose(p3, q, sc);
        foam.setMatrixAt(i, m4);
      }
      foam.instanceMatrix.needsUpdate = true;
      // 배 모습
      boat.rotation.y = heading;
      sailG.rotation.y = mode === 0 ? -sailDeg * DEG : -45 * DEG;
      boardY = ease(boardY, boardDown ? 0 : 0.26, d, 6);
      cb.position.y = boardY;
      cb.visible = boardY < 0.2;
      rud.rotation.y = -tillerPos * 0.5; // 손잡이 끝이 왼쪽으로 가면 키 판 뒤끝은 오른쪽으로
      const showArrows = mode === 0;
      fwd.a.set(fwdV > 0.02 ? 0.05 + 0.4 * fwdV : 0);
      sid.a.set(Math.abs(sideV) > 0.02 ? 0.05 + 0.4 * Math.abs(sideV) : 0);
      sid.g.rotation.y = sideV < 0 ? Math.PI : 0;
      fwd.g.visible = sid.g.visible = showArrows;
      // 화살표가 없으면 이름표도 숨긴다
      tFwd.visible = showArrows && easy && fwdV > 0.02;
      tSide.visible = showArrows && easy && Math.abs(sideV) > 0.02;
      const wb = windFrom * DEG;
      windA.g.visible = showArrows;
      // 바람 화살표: 바람이 오는 쪽(오른쪽 위 둘레)에서 가운데로
      const sx = Math.sin(wb) * 0.98;
      const sz = -Math.cos(wb) * 0.98;
      windA.g.position.set(sx, wy + 0.12, sz);
      windA.g.rotation.y = Math.atan2(-Math.cos(wb), -Math.sin(wb));
      // 화살표 이름표 위치
      tFwd.position.set(0.3, wy + 0.42, -0.1 - (0.05 + 0.4 * fwdV) - 0.12);
      tSide.position.set(sideV < 0 ? -(0.05 + 0.4 * Math.abs(sideV)) - 0.2 : 0.25, wy + 0.38, -0.1);
      for (const p of pins) p.update();
      // 결과 판정
      if (ui) {
        if (mode === 0) {
          steady += d;
          if (steady > 1.2 && demo !== 0) {
            if (Math.abs(sideV) > 0.25 && !boardDown) {
              outcome = 'fail';
              result = K.fail;
              ui.res.set('bad', K.fail);
            } else if (Math.abs(sideV) > 0.25 && boardDown && fwdV > 0.15) {
              outcome = 'success';
              result = K.success;
              ui.res.set('ok', K.success);
            } else {
              // 돛이 바람을 못 받음 / 옆으로만 밂 / 뒷바람 — 성공·실패가 아닌 안내
              const force = Math.hypot(fwdV, sideV);
              outcome = force < 0.25 ? 'slack' : Math.abs(sideV) > 0.25 ? 'sideOnly' : 'run';
              result = outcome === 'slack' ? K.slack : outcome === 'sideOnly' ? K.sideOnly : K.run;
              ui.res.set('info', result);
            }
          }
        } else if (!tillerDone) {
          const turn = -heading; // 양수 = 뱃머리가 오른쪽
          if (Math.abs(turn) > 0.45) {
            const wantRight = task === 0;
            const ok = wantRight ? turn > 0 : turn < 0;
            tillerDone = true;
            outcome = ok ? 'success' : 'fail';
            result = ok ? Tl.success : Tl.fail;
            ui.res.set(ok ? 'ok' : 'bad', result);
            if (ok) task = 1 - task;
            paint();
          }
        }
      }
    },
    dispose() {
      setHook('__whKeel', null);
    }
  };
}
