// telegraph-printing 글자를 찍는 전신기(휴스) — 보내는 쪽 글자 바퀴와 받는 쪽 찍는 바퀴, 두 바퀴를 잇는 전선, 종이 띠.
// 모형 규칙(단순하게 그린 모형): 두 바퀴 둘레에는 같은 순서로 글자가 새겨져 있고 같은 방향으로 돈다.
// 보낼 글자가 보내는 바퀴의 찍는 자리(앞쪽 끝)에 올 때 신호가 나가고, 신호가 받는 쪽에 닿은 순간 찍는 바퀴의 찍는 자리에 와 있는 글자가 종이에 찍힌다.
// 받는 바퀴 빠르기를 보내는 바퀴와 거의 같게(±3 %) 맞추면 바퀴가 서로 맞물려 같은 글자가 찍힌다. 누름쇠·손잡이 이름표는 쓰지 않는다(판정).

import * as THREE from 'three';
import { type Ctx, type TagBag, Board, deskPlinth, light, wire, ease, D_COLOR, WARM } from '../common';
import { D } from '../data';
import { TX } from '../a/text';
import { Exp2, statusBox, btnRow, addPhotos } from '../a/ui';
import type { Part } from '../a/volta';
import { Explode, explodeSlider } from '../../../../shared/explode';
import { note3d, noteEl } from '../../../../shared/note';
import { FONT } from '../../../../../musk/kit/text';
import { COMM_PHOTOS } from '../../../photos';
import { photoFrame, photosFor } from '../../../../shared/photo';

const T = D.printing;
const X = 24.8;
const Z = 6.8;
const DESK = 0.9;
const NCH = 28;
const DTH = (Math.PI * 2) / NCH;
const R = 0.27;
const WHY = DESK + 0.12;
const SWX = X - 0.62;
const RWX = X + 0.62;
const WZ = Z - 0.08;
const REV = 3.6; // 한 바퀴 걸리는 초(체험용 속도)
const LET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const TAPE_N = 22;

const idxAt = (psi: number): number => ((Math.round(14 + psi / DTH) % NCH) + NCH) % NCH;
const wrapPi = (a: number): number => ((((a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;

function wheelTexture(bright: boolean, sel: number): THREE.CanvasTexture {
  const S = 1024;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  g.fillStyle = bright ? '#efe3c2' : '#2a2216';
  g.beginPath();
  g.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = bright ? '#8a6a30' : '#c9a24a';
  g.lineWidth = 10;
  g.beginPath();
  g.arc(S / 2, S / 2, S / 2 - 8, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(S / 2, S / 2, S * 0.26, 0, Math.PI * 2);
  g.stroke();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i < NCH; i++) {
    const a = i * DTH;
    const rt = S * 0.38;
    g.save();
    g.translate(S / 2 + Math.sin(a) * rt, S / 2 - Math.cos(a) * rt);
    g.rotate(a + Math.PI);
    if (i < 26) {
      g.font = `900 ${i === sel ? 112 : 96}px ${FONT}`;
      g.fillStyle = i === sel ? '#e0561d' : bright ? '#2b1d0e' : '#fff3d6';
      g.fillText(LET[i]!, 0, 0);
    } else {
      g.fillStyle = bright ? '#8a6a30' : '#c9a24a';
      g.beginPath();
      g.arc(0, 0, 10, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function buildPrinting(c: Ctx, tags: TagBag): Part {
  const k = c.kit;
  const M = c.M;
  const root = new THREE.Group();
  root.name = 'telegraph:printing';
  k.root.add(root);
  deskPlinth(c, X, Z, 1.2, 0.66, DESK, 0, true);

  // 바퀴 둘(둘레에 글자가 새겨진 판 + 놋쇠 테 + 굄대)
  function makeWheel(cx: number, withSel: boolean): { grp: THREE.Group; face: THREE.Group; mat: THREE.MeshBasicMaterial; setSel(i: number): void } {
    const grp = new THREE.Group();
    grp.position.set(cx, WHY, WZ);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.12, 14), M.woodDark);
    stand.position.y = -0.065;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.012, 6, 56), M.brass);
    rim.rotation.x = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.04, 12), M.brass);
    hub.position.y = 0.012;
    const face = new THREE.Group();
    let tex = wheelTexture(c.bright, -1);
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    mat.color.setScalar(c.bright ? 0.95 : 0.8);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(R, 64), mat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.002;
    face.add(disc);
    grp.add(stand, rim, hub, face);
    const thick = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.02, 56), M.brassDark);
    thick.position.y = -0.011;
    grp.add(thick);
    root.add(grp);
    return {
      grp,
      face,
      mat,
      setSel(i: number): void {
        if (!withSel) return;
        tex.dispose();
        tex = wheelTexture(c.bright, i);
        mat.map = tex;
        mat.needsUpdate = true;
      }
    };
  }
  const sw = makeWheel(SWX, true);
  const rw = makeWheel(RWX, false);
  // 찍는 자리 표시(두 바퀴 앞쪽 끝의 작은 화살촉)
  for (const cx of [SWX, RWX]) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.05, 4), M.iron);
    m.rotation.x = Math.PI / 2;
    m.rotation.z = Math.PI;
    m.position.set(cx, WHY + 0.015, WZ + R + 0.055);
    m.rotation.set(-Math.PI / 2, 0, 0);
    c.statics.add(m);
  }
  // 두 바퀴를 잇는 전선과 신호 알갱이
  const wireTube = wire([SWX + R + 0.02, WHY + 0.03, WZ], [RWX - R - 0.02, WHY + 0.03, WZ], 0.007, M.copper, 0.0, 4);
  c.statics.add(wireTube);
  const wireMark = new THREE.Group();
  wireMark.position.set(X, WHY + 0.03, WZ);
  root.add(wireMark);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), M.current);
  dot.visible = false;
  root.add(dot);
  // 찍는 망치(받는 쪽 찍는 자리 위)
  const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.03), M.iron);
  hammer.position.set(RWX, WHY + 0.12, WZ + R + 0.0);
  root.add(hammer);
  // 종이 띠 통(두루마리) + 종이 띠(그림판)
  const tapeG = new THREE.Group();
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 20), M.paper);
  roll.rotation.z = Math.PI / 2;
  roll.position.set(RWX + 0.46, DESK + 0.06, Z + 0.4);
  const rollEnd = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.012, 20), M.brassDark);
  rollEnd.rotation.z = Math.PI / 2;
  rollEnd.position.set(RWX + 0.54, DESK + 0.06, Z + 0.4);
  tapeG.add(roll, rollEnd);
  root.add(tapeG);
  const printed: { ch: string; ok: boolean }[] = [];
  const tape = new Board(
    2048,
    160,
    1.5,
    0.117,
    (g, w, h) => {
      g.fillStyle = c.bright ? '#f3e6c4' : '#e8dab4';
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(80,60,30,0.35)';
      g.fillRect(0, 0, w, 6);
      g.fillRect(0, h - 6, w, 6);
      const slot = w / TAPE_N;
      const shown = printed.slice(-TAPE_N);
      g.font = `900 100px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      shown.forEach((p, i) => {
        g.fillStyle = p.ok ? '#1d1a16' : '#c23a2e';
        g.fillText(p.ch, w - (shown.length - i - 0.5) * slot, h / 2 + 4);
      });
    },
    1.0
  );
  tape.mesh.rotation.x = -Math.PI / 2;
  tape.mesh.position.set(RWX + 0.4 - 0.75, DESK + 0.006, Z + 0.4);
  tapeG.add(tape.mesh);
  // 이름표
  const L = T.labels;
  tags.add(L.sendWheel, [SWX, WHY + 0.5, WZ], { color: D_COLOR });
  tags.add(L.printWheel, [RWX, WHY + 0.5, WZ], { color: D_COLOR });
  tags.add(L.wire, [X, WHY + 0.2, WZ], { color: D_COLOR });
  const sm = note3d('simple', c.bright, 0.06);
  sm.position.set(X - 0.85, DESK + 0.1, Z + 0.55);
  root.add(sm);
  // 맞는 빠르기 표시등(쉬움에서만)
  const lampMat = new THREE.MeshBasicMaterial({ color: 0x2fcf6a, toneMapped: false });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), lampMat);
  lamp.position.set(RWX, WHY + 0.34, WZ);
  lamp.visible = false;
  root.add(lamp);
  light(c, [X, 5.6, Z + 1.4], [X, 1.0, Z], { intensity: 180, angle: 0.5, lens: 'warm', color: WARM });
  for (const ph of photosFor(COMM_PHOTOS, T.id)) {
    const f = photoFrame('comm', ph, { width: 0.9, bright: c.bright });
    if (f) {
      f.position.set(X + 2.0, 1.8, 13.85);
      f.rotation.y = Math.PI;
      k.root.add(f);
    }
  }

  const ex = new Explode(
    [
      { obj: sw.grp, dir: [-1, 0, 0], dist: 0.34, label: L.sendWheel, labelOffset: [0, 0.22, 0] },
      { obj: rw.grp, dir: [1, 0, 0], dist: 0.34, label: L.printWheel, labelOffset: [0, 0.22, 0] },
      { obj: tapeG, dir: [0, 0, 1], dist: 0.3 },
      { obj: wireMark, label: L.wire, labelOffset: [0, 0.14, 0] }
    ],
    { bright: c.bright, color: D_COLOR, labelH: 0.05 }
  );
  root.add(ex.labels);

  // ── 상태 ──
  let active = false;
  let mode = 0;
  let psiS = 0;
  let psiR = 0;
  let ratio = 1;
  let selected = -1;
  let armed = -1;
  let prevIdx = 0;
  let sig = -1; // 신호가 달리는 중이면 0~1
  let sentCh = '';
  let hitIdx = 0;
  let hamT = 0;
  let wordI = 0;
  let word = T.words[0]!;
  let pIdx = 0;
  let demo = false;
  let demoStep = 0;
  let demoT = 0;
  let spreadK = 0;
  let ui: { status: ReturnType<typeof statusBox>; keys: HTMLButtonElement[]; speed: { set(v: number): void }; target: HTMLElement } | null = null;

  const locked = (): boolean => Math.abs(ratio - 1) <= 0.03;

  function showWord(): void {
    if (!ui) return;
    ui.target.textContent = `${TX.printTarget}: ${word.split('').map((ch, i) => (i < pIdx ? `[${ch}]` : ch)).join(' ')}`;
  }
  function pick(i: number): void {
    selected = i;
    sw.setSel(i);
    ui?.keys.forEach((b, j) => b.classList.toggle('is-on', j === i));
  }
  function startSend(): void {
    if (selected < 0) {
      ui?.status.set(TX.printSelect, 'info');
      return;
    }
    armed = selected;
    sentCh = LET[selected]!;
    prevIdx = 14 + psiS / DTH;
    ui?.status.set(TX.printWait, 'info');
  }
  function arrive(): void {
    const ri = hitIdx;
    const ch = ri < 26 ? LET[ri]! : '·';
    const ok = ch === sentCh;
    printed.push({ ch, ok });
    tape.redraw();
    hamT = 1;
    if (ok) {
      if (sentCh === word[pIdx]) pIdx++;
      showWord();
      if (pIdx >= word.length) ui?.status.set(`${T.exp.success} · ${T.exp.complete}`, 'ok');
      else ui?.status.set(T.exp.success, 'ok');
    } else {
      const slow = ratio < 1;
      ui?.status.set(slow ? T.exp.failSlow : T.exp.failFast, 'bad');
    }
  }
  function reset(): void {
    printed.length = 0;
    tape.redraw();
    pIdx = 0;
    armed = -1;
    sig = -1;
    dot.visible = false;
    pick(-1);
    showWord();
  }
  function setRatioUi(v: number): void {
    ratio = v / 100;
    ui?.speed.set(v);
  }

  const exp = new Exp2({
    title: T.exp.title,
    line: T.line,
    desc: T.desc,
    view: { pos: [X + 0.1, 2.35, Z + 2.5], target: [X + 0.1, 0.98, Z] },
    orbit: [1.2, 6],
    build(_x, p) {
      active = true;
      mode = 0;
      demo = false;
      ratio = 0.84;
      psiR = psiS - 1.1;
      p.choices(TX.levels, (i) => {
        mode = i;
        ratio = i === 0 ? 0.84 : 1.16;
        psiR = psiS - (i === 0 ? 1.1 : -1.1);
        ui?.speed.set(Math.round(ratio * 100));
        reset();
        ui?.status.set(i === 0 ? T.exp.easy : T.exp.normal, 'info');
      });
      const status = statusBox(p, T.exp.easy);
      const target = document.createElement('div');
      target.className = 'mk-exp-text';
      target.style.fontWeight = '800';
      p.body.appendChild(target);
      p.choices(
        T.words,
        (i) => {
          wordI = i;
          word = T.words[i]!;
          pIdx = 0;
          showWord();
        },
        wordI
      );
      p.text(T.exp.pick, 'mk-exp-note');
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(9,1fr);gap:4px;margin:4px 0 8px;';
      const keys: HTMLButtonElement[] = [];
      for (let i = 0; i < 26; i++) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mk-btn';
        b.textContent = LET[i]!;
        b.style.cssText = 'padding:7px 0;font-size:13px;';
        b.addEventListener('click', () => !demo && pick(i));
        grid.appendChild(b);
        keys.push(b);
      }
      p.body.appendChild(grid);
      btnRow(p, [{ label: T.exp.send, primary: true, onClick: () => !demo && startSend() }]);
      const speed = p.slider({
        label: T.exp.speed,
        min: 70,
        max: 130,
        step: 1,
        value: Math.round(ratio * 100),
        format: (v) => `${v}%`,
        ends: T.exp.speedEnds as unknown as [string, string],
        onInput: (v) => {
          if (!demo) ratio = v / 100;
        }
      });
      btnRow(p, [
        {
          label: TX.demo,
          onClick: () => {
            reset();
            demo = true;
            demoStep = 0;
            demoT = 0.2;
            setRatioUi(80);
            status.set(T.exp.demo, 'info');
          }
        },
        { label: TX.again, onClick: () => reset() }
      ]);
      explodeSlider(p, ex);
      p.body.appendChild(noteEl('simple'));
      ui = { status, keys, speed, target };
      showWord();
    },
    tail(_x, p) {
      p.text(T.also, 'mk-exp-note');
      p.text(T.more, 'mk-exp-note');
      addPhotos(p, T.id);
    },
    exit() {
      active = false;
      demo = false;
      ratio = 1;
      armed = -1;
      sig = -1;
      dot.visible = false;
      printed.length = 0;
      tape.redraw();
      pick(-1);
      pIdx = 0;
      ex.set(0, true);
      ui = null;
      lamp.visible = false;
    }
  });
  k.station({ id: T.id, title: T.title, pos: [X, Z], object: new THREE.Group(), pedestal: 'none', collide: 0, spot: false, reach: 3.2, bubbleY: 2.4, experience: exp });

  const a = new THREE.Vector3(SWX + R + 0.02, WHY + 0.03, WZ);
  const b = new THREE.Vector3(RWX - R - 0.02, WHY + 0.03, WZ);
  return {
    update(dt) {
      ex.update(dt);
      const W = (Math.PI * 2) / REV;
      psiS += W * dt;
      const eff = locked() ? 1 : ratio;
      psiR += W * eff * dt;
      if (locked()) psiR -= wrapPi(psiR - psiS) * (1 - Math.exp(-3 * dt));
      sw.face.rotation.y = psiS;
      rw.face.rotation.y = psiR;
      lamp.visible = active && mode === 0 && locked();
      if (active && armed >= 0 && sig < 0) {
        const cur = ((14 + psiS / DTH) % NCH + NCH) % NCH;
        const pv = ((prevIdx % NCH) + NCH) % NCH;
        const crossed = cur >= pv ? armed >= pv && armed < cur : armed >= pv || armed < cur;
        prevIdx = cur;
        if (crossed) {
          sig = 0;
          hitIdx = idxAt(psiR);
          armed = -1;
        }
      }
      if (sig >= 0) {
        sig += dt / 0.3;
        dot.visible = true;
        dot.position.lerpVectors(a, b, Math.min(1, sig));
        if (sig >= 1) {
          sig = -1;
          dot.visible = false;
          arrive();
        }
      }
      hamT = Math.max(0, hamT - dt * 5);
      hammer.position.y = WHY + 0.03 + 0.09 * (1 - Math.sin(Math.min(1, hamT) * Math.PI));
      if (demo) {
        demoT -= dt;
        if (demoT <= 0 && sig < 0 && armed < 0) {
          if (demoStep === 0) {
            pick(LET.indexOf('M'));
            startSend();
            demoT = 4.5;
          } else if (demoStep === 1) {
            setRatioUi(100);
            demoT = 1.2;
          } else if (demoStep === 2) {
            startSend();
            demoT = 3;
          } else demo = false;
          demoStep++;
        }
      }
      spreadK = ex.value;
      void spreadK;
      void ease;
    }
  };
}
