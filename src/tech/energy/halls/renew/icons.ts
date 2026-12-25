// 카드 그림(캔버스) — 이름으로 고른다. 글자·상표 없음, 단순한 그림만.

type C2 = CanvasRenderingContext2D;

function blob(g: C2, pts: [number, number][], fill: string, stroke = ''): void {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = 4;
    g.stroke();
  }
}
const disc = (g: C2, x: number, y: number, r: number, fill: string): void => {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
};

const ICONS: Record<string, (g: C2, x: number, y: number, r: number) => void> = {
  석탄(g, x, y, r) {
    for (const [dx, dy, k] of [[-0.5, 0.45, 0.55], [0.5, 0.45, 0.55], [0, 0.4, 0.6], [-0.1, -0.35, 0.6]] as const)
      blob(g, [0, 1, 2, 3, 4, 5].map((i) => [x + dx * r + Math.cos(i * 1.05 + dx) * r * k, y + dy * r + Math.sin(i * 1.05 + dx) * r * k]), '#23262b', '#565d66');
  },
  석유(g, x, y, r) {
    g.fillStyle = '#4a5560';
    g.fillRect(x - r * 0.62, y - r * 0.95, r * 1.24, r * 1.9);
    g.fillStyle = '#8b98a5';
    for (const k of [-0.95, -0.35, 0.25, 0.85]) g.fillRect(x - r * 0.7, y + r * k, r * 1.4, r * 0.12);
  },
  천연가스(g, x, y, r) {
    g.strokeStyle = '#7b8792';
    g.lineWidth = r * 0.12;
    for (const k of [-0.55, 0, 0.55]) {
      g.beginPath();
      g.moveTo(x + k * r, y);
      g.lineTo(x + k * r, y + r);
      g.stroke();
    }
    disc(g, x, y - r * 0.1, r * 0.82, '#b9c6d0');
    g.fillStyle = '#7b8792';
    g.fillRect(x - r * 0.82, y - r * 0.16, r * 1.64, r * 0.12);
  },
  태양(g, x, y, r) {
    g.strokeStyle = '#f2a91c';
    g.lineWidth = r * 0.14;
    g.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      g.beginPath();
      g.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
      g.lineTo(x + Math.cos(a) * r * 1.05, y + Math.sin(a) * r * 1.05);
      g.stroke();
    }
    disc(g, x, y, r * 0.58, '#ffc93a');
  },
  바람(g, x, y, r) {
    g.strokeStyle = '#4aa6cf';
    g.lineWidth = r * 0.17;
    g.lineCap = 'round';
    for (const [dy, len] of [[-0.45, 0.7], [0.05, 1], [0.55, 0.6]] as const) {
      g.beginPath();
      g.moveTo(x - r, y + dy * r);
      g.lineTo(x - r + len * r * 1.5, y + dy * r);
      g.arc(x - r + len * r * 1.5, y + dy * r - r * 0.24, r * 0.24, Math.PI / 2, -Math.PI * 0.8, true);
      g.stroke();
    }
  },
  물(g, x, y, r) {
    g.beginPath();
    g.moveTo(x, y - r);
    g.bezierCurveTo(x + r * 0.35, y - r * 0.35, x + r * 0.75, y, x + r * 0.75, y + r * 0.35);
    g.arc(x, y + r * 0.35, r * 0.75, 0, Math.PI);
    g.bezierCurveTo(x - r * 0.75, y, x - r * 0.35, y - r * 0.35, x, y - r);
    g.fillStyle = '#3d9bdc';
    g.fill();
  },
  지열(g, x, y, r) {
    g.fillStyle = '#8a6a48';
    g.fillRect(x - r, y + r * 0.15, r * 2, r * 0.4);
    g.fillStyle = '#e2552d';
    g.fillRect(x - r, y + r * 0.55, r * 2, r * 0.45);
    g.strokeStyle = '#9aa7b1';
    g.lineWidth = r * 0.13;
    g.lineCap = 'round';
    for (const k of [-0.5, 0, 0.5]) {
      g.beginPath();
      g.moveTo(x + k * r, y);
      g.bezierCurveTo(x + (k - 0.25) * r, y - r * 0.35, x + (k + 0.25) * r, y - r * 0.6, x + k * r, y - r * 0.95);
      g.stroke();
    }
  },
  바이오(g, x, y, r) {
    g.strokeStyle = '#4c7d33';
    g.lineWidth = r * 0.12;
    g.beginPath();
    g.moveTo(x, y + r);
    g.lineTo(x, y - r * 0.2);
    g.stroke();
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(x, y + r * 0.35);
      g.quadraticCurveTo(x + s * r * 0.2, y - r * 0.55, x + s * r, y - r * 0.6);
      g.quadraticCurveTo(x + s * r * 0.95, y + r * 0.25, x, y + r * 0.35);
      g.fillStyle = '#63ab3d';
      g.fill();
    }
  },
  '헌 종이'(g, x, y, r) {
    for (const [dx, dy, c] of [[-0.18, 0.12, '#d3c7ae'], [0, 0, '#e4dac4'], [0.18, -0.12, '#f4eee0']] as const) {
      g.fillStyle = c;
      g.strokeStyle = '#a3967c';
      g.lineWidth = 4;
      g.fillRect(x + (dx - 0.6) * r, y + (dy - 0.75) * r, r * 1.2, r * 1.5);
      g.strokeRect(x + (dx - 0.6) * r, y + (dy - 0.75) * r, r * 1.2, r * 1.5);
    }
    g.fillStyle = '#b8ab90';
    for (let i = 0; i < 4; i++) g.fillRect(x - r * 0.25, y + (i * 0.28 - 0.6) * r, r * 0.85, r * 0.08);
  },
  유리병(g, x, y, r) {
    g.fillStyle = 'rgba(110,180,170,.85)';
    g.fillRect(x - r * 0.18, y - r, r * 0.36, r * 0.6);
    g.beginPath();
    g.roundRect(x - r * 0.45, y - r * 0.45, r * 0.9, r * 1.45, r * 0.18);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.6)';
    g.fillRect(x - r * 0.3, y - r * 0.2, r * 0.12, r * 0.9);
  },
  나뭇조각(g, x, y, r) {
    for (const [dx, dy, a] of [[-0.2, 0.45, 0.1], [0.15, 0, -0.35], [-0.1, -0.45, 0.25]] as const) {
      g.save();
      g.translate(x + dx * r, y + dy * r);
      g.rotate(a);
      g.fillStyle = '#b57e45';
      g.fillRect(-r * 0.75, -r * 0.17, r * 1.5, r * 0.34);
      disc(g, r * 0.75, 0, r * 0.17, '#e3bb84');
      g.restore();
    }
  },
  '음료 캔'(g, x, y, r) {
    g.fillStyle = '#c6ccd2';
    g.fillRect(x - r * 0.42, y - r * 0.9, r * 0.84, r * 1.8);
    g.fillStyle = '#7f98b0';
    g.fillRect(x - r * 0.5, y - r * 0.65, r, r * 1.3);
    g.fillStyle = '#e8ecef';
    g.fillRect(x - r * 0.3, y - r * 0.5, r * 0.14, r);
  },
  '마른 풀'(g, x, y, r) {
    g.strokeStyle = '#c69a35';
    g.lineWidth = r * 0.09;
    g.lineCap = 'round';
    for (let i = -4; i <= 4; i++) {
      g.beginPath();
      g.moveTo(x + i * r * 0.07, y + r);
      g.quadraticCurveTo(x + i * r * 0.08, y, x + i * r * 0.23, y - r * (0.95 - Math.abs(i) * 0.06));
      g.stroke();
    }
    g.fillStyle = '#8a5a2a';
    g.fillRect(x - r * 0.38, y + r * 0.3, r * 0.76, r * 0.16);
  },
  '헌 나무 상자'(g, x, y, r) {
    g.fillStyle = '#c08c50';
    g.fillRect(x - r * 0.85, y - r * 0.65, r * 1.7, r * 1.4);
    g.strokeStyle = '#7d5427';
    g.lineWidth = r * 0.08;
    g.strokeRect(x - r * 0.85, y - r * 0.65, r * 1.7, r * 1.4);
    for (const k of [-0.2, 0.28]) {
      g.beginPath();
      g.moveTo(x - r * 0.85, y + k * r);
      g.lineTo(x + r * 0.85, y + k * r);
      g.stroke();
    }
  }
};

/** 이름에 맞는 그림(가운데 x·y, 반지름 r) */
export function cardIcon(g: CanvasRenderingContext2D, name: string, x: number, y: number, r: number): void {
  g.save();
  ICONS[name]?.(g, x, y, r);
  g.restore();
}
