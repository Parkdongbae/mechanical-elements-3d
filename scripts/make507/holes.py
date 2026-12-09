# -*- coding: utf-8 -*-
"""틀(구멍 뚫린 테두리) 구멍 방향 — 위아래(두께 방향)로 뚫린 구멍인지, 옆으로 뚫린 구멍인지.

눕힌 틀의 구멍은 모두 위아래가 아니다(Studio 2.0 부품 자료로 확인, 아래 FRAMES 표):
  5×7 틀(64179)          긴 변 1·3·5·7번과 네 모서리만 위아래, 긴 변 2·4·6번·짧은 변 2·3·4번은 옆 구멍.
  7×11 틀(39794)·11×15 틀(39790)·11×15 판(65817)·11×19 판(39369)
                          네 변 모두 홀수 번이 위아래, 짝수 번이 옆 구멍.
빔·T 빔·L 빔·꺾인 빔은 구멍이 모두 한 방향(빔 면에 수직)이라 이 검사가 필요 없다.

표는 이 파일에 박아 둔다(다른 컴퓨터에는 Studio 가 없음). Studio 자료와 맞는지는
  python scripts/make507/holes.py        # Studio 자료가 있으면 표와 대조
로 확인한다.

좌표: 번호 파일(items/nNNN.py)의 틀 좌표 mm — x 오른쪽, y 안쪽(뒤), z 위.

쓰는 법(items/nNNN.py):
    import holes as H
    F = H.Frame('frame5x7')                       # 눕힌 5×7 틀, 왼쪽 아래 구멍 (0,0), 윗면 z 0 (짧은 변이 x)
    F.hole('오른변', 3)      → (32, 16, -4)        # 구멍 가운데(두께 가운데)
    F.hole_dir('오른변', 3)  → 'z'                 # 'z' = 위아래, 'x'/'y' = 그 방향 옆 구멍
    F.dir_at((32, 16))      → 'z'
    def check():
        return [..., F.check_row([("발 핀", (0, 0), "z"), ("T 빔 핀", ("아랫변", 2), "y")]), ...]
"""
import numpy as np

STUD = 8.0
THICK = 8.0          # 틀 두께 mm (LDraw 20 LDU)

# 구멍 방향 표 — 틀을 눕혀 위에서 본 그림(짧은 변 = 가로 i, 긴 변 = 세로 j). 윗줄이 j 가 가장 큰 변(윗변), 아랫줄이 j = 0(아랫변).
#   O = 위아래(두께 방향) 구멍, - = 가로(i, 짧은 변 방향) 옆 구멍, | = 세로(j, 긴 변 방향) 옆 구멍, . = 구멍 없음(가운데 빈 곳)
FRAMES = {
    'frame5x7': dict(dat='64179.dat', grid=[
        'O|||O',
        '-...-',
        'O...O',
        '-...-',
        'O...O',
        '-...-',
        'O|||O',
    ]),
    'frame7x11': dict(dat='39794.dat', grid=[
        'O|O|O|O',
        '-.....-',
        'O.....O',
        '-.....-',
        'O.....O',
        '-.....-',
        'O.....O',
        '-.....-',
        'O.....O',
        '-.....-',
        'O|O|O|O',
    ]),
    'frame11x15': dict(dat='39790.dat', grid=[
        'O|O|O|O|O|O',
        '-.........-',
        'O.........O',
        '-.........-',
        'O.........O',
        '-.........-',
        'O.........O',
        '-.........-',
        'O.........O',
        '-.........-',
        'O.........O',
        '-.........-',
        'O.........O',
        '-.........-',
        'O|O|O|O|O|O',
    ]),
}
# 11×15 판(65817)·11×19 판(39369)도 테두리 구멍은 11×15 틀과 같은 규칙(가운데에 다른 구멍·돌기가 있어 가운데는 표에 넣지 않음)
FRAMES['panel11x15'] = dict(dat='65817.dat', grid=FRAMES['frame11x15']['grid'], rim_only=True)
FRAMES['plate_big'] = dict(dat='39369.dat', grid=['O|O|O|O|O|O'] + ['-.........-', 'O.........O'] * 8 + ['-.........-', 'O|O|O|O|O|O'],
                           rim_only=True)

SIDE_NAMES = ('아랫변', '윗변', '왼변', '오른변')


def size(key):
    g = FRAMES[key]['grid']
    return len(g[0]), len(g)            # (nx 짧은 변 구멍 수, ny 긴 변 구멍 수)


def own_dir(key, i, j):
    """틀 제 격자에서 구멍 (i, j) 방향: 'n'(두께) / 'i' / 'j' / None"""
    nx, ny = size(key)
    if not (0 <= i < nx and 0 <= j < ny):
        return None
    c = FRAMES[key]['grid'][ny - 1 - j][i]
    return {'O': 'n', '-': 'i', '|': 'j'}.get(c)


_AX = {'x': np.array([1.0, 0, 0]), 'y': np.array([0, 1.0, 0]), 'z': np.array([0, 0, 1.0])}


def vec(d):
    """'x' '+x' '-y' … 또는 벡터 → 단위 벡터(틀 좌표)"""
    if isinstance(d, str):
        s = -1.0 if d.startswith('-') else 1.0
        return s * _AX[d.lstrip('+-')]
    v = np.asarray(d, float)
    return v / np.linalg.norm(v)


def axis_name(v):
    """벡터 → 'x'|'y'|'z' (축과 나란하지 않으면 None)"""
    v = np.abs(vec(v))
    k = int(np.argmax(v))
    return 'xyz'[k] if v[k] > 1 - 1e-6 else None


class Frame:
    """놓인 틀 하나.
    at = 구멍 (0,0)의 가운데(틀 두께 가운데, mm), i = 짧은 변 쪽 구멍 번호가 늘어나는 방향, j = 긴 변 쪽.
    기본값 = 눕힌 틀, 왼쪽 아래 구멍 (0,0), 윗면 z 0, 짧은 변이 x·긴 변이 y (031 과 같음).
    세운 틀 예: Frame('frame5x7', at=(0, 0, 4), i='+x', j='+z')  → 앞에서 보이게 세움(구멍 축 = y)."""

    def __init__(self, key='frame5x7', at=(0.0, 0.0, -THICK / 2), i='+x', j='+y'):
        if key not in FRAMES:
            raise KeyError(f'holes.FRAMES 에 없는 틀: {key}')
        self.key = key
        self.at = np.asarray(at, float)
        self.u, self.v = vec(i), vec(j)
        if abs(self.u @ self.v) > 1e-9:
            raise ValueError('i 와 j 는 서로 직각이어야 해요')
        self.n = np.cross(self.u, self.v)
        self.nx, self.ny = size(key)

    # ── 자리 ──
    def xyz(self, i, j):
        return self.at + STUD * (i * self.u + j * self.v)

    def center(self):
        """틀 가운데(LDraw 부품 원점) mm"""
        return self.xyz((self.nx - 1) / 2, (self.ny - 1) / 2)

    def dir(self, i, j):
        """구멍 (i, j) 의 축: 'x'|'y'|'z' / None"""
        d = own_dir(self.key, i, j)
        return None if d is None else axis_name({'n': self.n, 'i': self.u, 'j': self.v}[d])

    def _edges(self):
        """네 변 → [(i, j) 차례] (번호 1 부터). 눕힌 틀: 아랫변 = 앞(작은 y), 왼변 = 왼쪽(작은 x), 번호는 왼→오, 앞→뒤.
        세운 틀: 아랫변 = 아래(작은 z), 번호는 왼→오(작은 x 또는 작은 y 부터)·아래→위."""
        nx, ny = self.nx, self.ny
        edges = {'i0': [(0, j) for j in range(ny)], 'i1': [(nx - 1, j) for j in range(ny)],
                 'j0': [(i, 0) for i in range(nx)], 'j1': [(i, ny - 1) for i in range(nx)]}
        up = axis_name(self.n) == 'z'
        if up:
            low, side = np.array([0, 1.0, 0]), np.array([1.0, 0, 0])       # 아래 = −y, 왼 = −x
        else:
            low = np.array([0, 0, 1.0])
            side = np.array([1.0, 0, 0]) if abs(self.n[0]) < 0.5 else np.array([0, 1.0, 0])
        out = {}
        mids = {k: np.mean([self.xyz(*p) for p in v], axis=0) for k, v in edges.items()}
        ks = sorted(mids, key=lambda k: mids[k] @ low)
        bot, top = ks[0], ks[-1]
        rest = sorted([k for k in mids if k not in (bot, top)], key=lambda k: mids[k] @ side)
        for name, k, along in (('아랫변', bot, side), ('윗변', top, side), ('왼변', rest[0], low), ('오른변', rest[1], low)):
            out[name] = sorted(edges[k], key=lambda p: self.xyz(*p) @ along)
        return out

    def ij(self, side, n):
        """('왼변', 3) → (i, j)"""
        e = self._edges()
        if side not in e:
            raise KeyError(f'변 이름은 {SIDE_NAMES} 중 하나: {side}')
        if not 1 <= n <= len(e[side]):
            raise ValueError(f'{side} 은 1~{len(e[side])}번까지 있어요: {n}')
        return e[side][n - 1]

    def hole(self, side, n):
        return self.xyz(*self.ij(side, n))

    def hole_dir(self, side, n):
        return self.dir(*self.ij(side, n))

    # ── 세운 틀·돌린 틀 좌표 도우미 ──
    def world(self, p):
        """틀 「제 좌표」(이 틀을 기본 자세로 눕혔다고 볼 때의 mm: 구멍 (0,0) = (0, 0), 윗면 z 0, 밑면 z −8) → 틀 좌표.
        세운 틀도 눕힌 틀처럼 생각해 자리를 적을 수 있다. 「윗면」은 n = i × j 쪽 면.
        예) S = Frame('frame5x7', at=(0, 0, 4), i='+x', j='+z')  →  S.world((16, 8, 0)) = 구멍 (2, 1) 의 앞(−y) 면 가운데"""
        x, y = p[0], p[1]
        z = p[2] if len(p) > 2 else -THICK / 2
        return self.at + x * self.u + y * self.v + (z + THICK / 2) * self.n

    def local(self, q):
        """틀 좌표 → 틀 「제 좌표」(world 의 거꾸로)"""
        w = np.asarray(q, float) - self.at
        return np.array([w @ self.u, w @ self.v, w @ self.n - THICK / 2])

    def out(self, side, n, dist, d=None):
        """구멍 (side, n) 가운데에서 구멍 축을 따라 dist mm 간 점. 방향 d('+y' 등)를 안 주면 구멍 축의 + 쪽.
        예) 세운 틀 앞으로 반쯤 나온 핀 가운데: F.out('윗변', 3, 4, '-y')"""
        c = self.hole(side, n)
        if d is None:
            d = '+' + self.hole_dir(side, n)
        return c + vec(d) * dist

    def holes_all(self):
        """[(가운데, 축 단위 벡터)] — 표에 있는 모든 구멍(겹침 검사용)"""
        out = []
        for i in range(self.nx):
            for j in range(self.ny):
                d = self.dir(i, j)
                if d is not None:
                    out.append((self.xyz(i, j), _AX[d]))
        return out

    def names(self, i, j):
        """(i, j) → ['왼변 1번', '아랫변 1번'] (모서리는 두 이름)"""
        return [f'{s} {k + 1}번' for s, ps in self._edges().items() for k, p in enumerate(ps) if p == (i, j)]

    def find(self, p, d=None, reach=12.0):
        """점 p(틀 좌표, (x, y) 또는 (x, y, z))에 있는 구멍 (i, j).
        (x, y) 둘만 주면 눕힌 틀에서 위에서 본 자리로 찾는다.
        (x, y, z) 와 방향 d 를 주면 축이 d 인 구멍 가운데 그 축 위에 p 가 있는(가운데에서 reach mm 안) 것을 찾는다 —
        옆 구멍에 반쯤 꽂힌 핀의 가운데처럼 구멍 가운데에서 벗어난 점도 된다."""
        p = np.asarray(p, float)
        best = None
        for i in range(self.nx):
            for j in range(self.ny):
                if own_dir(self.key, i, j) is None:
                    continue
                c = self.xyz(i, j)
                if len(p) == 2:
                    if np.linalg.norm(c[:2] - p) < 0.5:
                        return (i, j)
                    continue
                w = p - c
                if d is None:
                    if np.linalg.norm(w) < 0.5:
                        return (i, j)
                    continue
                a = vec(d)
                along = w @ a
                if np.linalg.norm(w - along * a) < 0.5 and abs(along) <= reach:
                    if best is None or abs(along) < best[0]:
                        best = (abs(along), (i, j))
        return best[1] if best else None

    def dir_at(self, p):
        """점(구멍 가운데, 2D 또는 3D)의 구멍 방향 'x'|'y'|'z' / None(구멍 없음)"""
        q = self.find(p)
        return None if q is None else self.dir(*q)

    # ── 검사 ──
    def check(self, inserts):
        """inserts = [(이름, 자리, 꽂는 방향)] — 자리는 (x, y) / (x, y, z) / ('왼변', 3), 방향은 'x'|'y'|'z'.
        세로로 꽂는 것은 세로(위아래) 구멍에만, 옆으로 꽂는 것은 그 방향 옆 구멍에만. 틀린 것 글 목록을 돌려준다."""
        bad = []
        for name, where, d in inserts:
            d = d.lstrip('+-')
            if isinstance(where, tuple) and isinstance(where[0], str):
                q = self.ij(*where)
            else:
                q = self.find(where) or (self.find(where, d) if len(where) == 3 else None)
            if q is None:
                bad.append(f'{name} {tuple(round(float(v), 1) for v in where)}: 그 자리에 틀 구멍이 없음')
                continue
            got = self.dir(*q)
            if got != d:
                kind = '위아래 구멍' if got == 'z' and axis_name(self.n) == 'z' else f'{got} 방향 구멍'
                bad.append(f'{name} ({"·".join(self.names(*q))}): {kind}인데 {d} 방향으로 꽂음')
        return bad

    def check_row(self, inserts, label='세로로 꽂는 축·핀은 세로 구멍에만, 옆 핀은 그 방향 옆 구멍에만'):
        """check() 목록에 바로 넣는 한 줄 (이름, 통과, 설명)"""
        bad = self.check(inserts)
        if bad:
            return (label, False, '; '.join(bad))
        nz = sum(1 for _, _, d in inserts if d.lstrip('+-') == axis_name(self.n))
        return (label, True, f'{len(inserts)}곳 모두 맞음(두께 방향 {nz}곳, 옆 구멍 {len(inserts) - nz}곳)')


# ═════════════ Studio 자료와 대조(이 파일을 직접 돌릴 때만) ═════════════
def _from_studio(key):
    """Studio 부품 자료에서 구멍 방향 격자를 읽는다(제 좌표: X = 짧은 변, Z = 긴 변, Y = 두께)."""
    import os
    import sys
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'steps'))
    import ldraw as L
    nx, ny = size(key)
    got = {}
    for c, d in L.holes(FRAMES[key]['dat']):
        k = int(np.argmax(np.abs(d)))
        if k == 1:
            i, j = c[0] / 20 + (nx - 1) / 2, c[2] / 20 + (ny - 1) / 2
            t = 'n'
        elif k == 0:
            i, j = None, c[2] / 20 + (ny - 1) / 2
            t = 'i'
        else:
            i, j = c[0] / 20 + (nx - 1) / 2, None
            t = 'j'
        if t == 'i':
            if abs(j - round(j)) > 1e-6:
                continue
            j = int(round(j))
            i = 0 if c[0] < 0 else nx - 1
        elif t == 'j':
            if abs(i - round(i)) > 1e-6:
                continue
            i = int(round(i))
            j = 0 if c[2] < 0 else ny - 1
        else:
            if abs(i - round(i)) > 1e-6 or abs(j - round(j)) > 1e-6:
                continue
            i, j = int(round(i)), int(round(j))
        got.setdefault((i, j), set()).add(t)
    return got


def verify():
    ok = True
    for key, spec in FRAMES.items():
        try:
            got = _from_studio(key)
        except Exception as e:      # Studio 가 없는 컴퓨터
            print(f'{key}: Studio 자료를 읽지 못함({e}) — 건너뜀')
            continue
        nx, ny = size(key)
        bad = []
        for i in range(nx):
            for j in range(ny):
                rim = i in (0, nx - 1) or j in (0, ny - 1)
                if spec.get('rim_only') and not rim:
                    continue
                want = own_dir(key, i, j)
                g = got.get((i, j), set())
                if (want is None and g) or (want is not None and g != {want}):
                    bad.append(f'({i},{j}) 표 {want} / 자료 {sorted(g)}')
        print(f'{key} ({spec["dat"]}, {nx}×{ny}):', '표와 자료가 같음' if not bad else '다름 ' + '; '.join(bad))
        ok = ok and not bad
    # 기본 자세 확인(031): 오른변 3번 = (32, 16) 세로, 아랫변 2번 = y 방향 옆 구멍
    F = Frame('frame5x7')
    assert tuple(F.hole('오른변', 3)) == (32.0, 16.0, -4.0) and F.hole_dir('오른변', 3) == 'z'
    assert F.hole_dir('아랫변', 2) == 'y' and F.hole_dir('왼변', 2) == 'x' and F.dir_at((0, 0)) == 'z'
    return ok


if __name__ == '__main__':
    raise SystemExit(0 if verify() else 1)
