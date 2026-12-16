# 100 급속 귀환 크랭크(홈 지레)(구멍판 방식) — 크랭크 핀이 지레의 긴 홈 안을 미끄러져 지레를 흔든다. 갈 때는 천천히, 올 때는 빨리 돌아온다.
# 3D 모델 src/mm507/models/m100.ts(kit/k098.ts 의 QUICK100), 설계표 docs/mm507-sheets/100.md. 좌표 mm: x 오른쪽, y 위, z 앞(뒤판 앞면 z = 0, 뒤판 z −6~0).
# 원본 구성(그대로): 크랭크 1개(축 + 팔 끝 핀) + 홈 지레 1개(받침축 둘레로 흔들림, 받침축 너머로 꼬리 막대). 크랭크가 뒤, 지레가 앞, 핀이 앞으로 솟아 홈에 든다.
#   받침축은 크랭크 원 밖(축 사이 거리가 크랭크 반지름의 1.9배)이라 지레는 한 바퀴 돌지 않고 ±32° 흔들린다. 책 그림에 미끄럼대는 없고 꼬리 막대가 공구대로 이어질 뿐이다.
# 모델과 다른 곳은 GUIDE.simplify 에 적었다: 축을 구멍 격자로 옮김(축 사이 거리 51 mm), 핀은 부품과 한 몸 핀(지름 8)에 머리를 달아 지레가 앞으로 빠지지 않게 하고,
#   그 머리에 꼬치 손잡이를 꽂는다. 지레의 홈 끝에는 머리가 지나가는 큰 구멍을 내어 크랭크에 걸 수 있게 했다(크랭크가 도는 동안 핀은 거기까지 가지 않는다).
import io
import math
from functools import lru_cache

import manifold3d as mf
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import core as K

NO = 100
NAME = "급속 귀환 크랭크(홈 지레)"
MODEL = "m100"
DEG = math.pi / 180

# ── 원본(모델 × 50 mm) ──
MODEL_R = 0.58 * 50                     # 크랭크 반지름 29
MODEL_D = math.hypot(1.10, 0.13) * 50   # 축 사이 거리 55.4
MODEL_SWING = 31.58                     # 지레 반각
MODEL_GO, MODEL_BACK = 243.2, 116.8     # 갈 때(천천히)·올 때(빨리) 크랭크 각
MODEL_RATIO = 2.081
MODEL_TAIL = 0.88 * 50                  # 꼬리 막대 길이 44
MODEL_C = (-0.55 * 50, 1.5 * 50)        # 모델의 크랭크 축 (−27.5, 75)
MODEL_P = (0.55 * 50, 1.63 * 50)        # 모델의 받침축 (27.5, 81.5)

# ── 구멍판 위 자리 ──
HC, HP = "I9", "N10"
CX, CY = K.hole(HC)                     # 크랭크 축 (−20, 100)
PX, PY = K.hole(HP)                     # 지레 받침축 (30, 110)
DIST = math.hypot(PX - CX, PY - CY)     # 50.99
R_C = 27.0                              # 크랭크 반지름(모델 29, 축 사이 거리가 줄어든 만큼 같은 비로 줄임)
S_MIN, S_MAX = DIST - R_C, DIST + R_C   # 핀이 받침축에서 가장 가깝고 먼 거리
PLAY = 0.5                              # 두 축 꼬치 놀음이 거리에 더하는 최대(한쪽 0.25 × 2)

# ── 핀·홈·지레 ──
PIN_D = 8.0                             # 한 몸 핀 지름
PIN_GAP = 0.3                           # 핀과 홈 사이 한쪽 틈(구멍이 0.15~0.2 작게 나오는 프린터에서도 끼지 않게)
SLOT_W = PIN_D + 2 * PIN_GAP            # 홈 폭
HEAD_R = 6.0                            # 핀 머리 반지름(홈 폭보다 커서 지레가 앞으로 빠지지 않음)
KEY_R = HEAD_R + 0.5                    # 머리가 지나가는 큰 구멍 반지름
BAR_W = 14.0                            # 지레 폭
END_R = 9.0                             # 큰 구멍 둘레 둥근 끝 반지름(살 2.5)
HUB_R = 7.0
TAIL_L, TAIL_W = MODEL_TAIL, 10.0       # 꼬리 막대
S_IN = S_MIN - 3.0                      # 홈 안쪽 끝 반원 중심(받침축에서)
S_KEY = 88.0                            # 큰 구멍 중심
HAND_LEN = 30
FINGER_D, FINGER_LEN = 16.0, 15.0        # 손가락 굵기 원기둥이 꼬치 끝 15 mm 를 감쌈
BITE = 8.0                              # 손잡이 꼬치가 머리에 물리는 깊이

# ── 앞뒤 z(뒤판 앞면 = 0) ──
T_C = 4.0                               # 크랭크 판
Z_RC = (4.2, 6.2)                       # 크랭크 축 고리
Z_LH = 0.3                              # 지레 허브 뒷면(뒤판 앞 0.3)
Z_L0, Z_L1 = 7.8, 11.8                  # 지레 판
Z_RP = (12.1, 14.1)                     # 받침축 고리
Z_H0 = 12.3                             # 핀 머리 아랫면(지레 앞 0.5)
HEAD_H, CONE_H = 9.0, 2.0
Z_H1 = Z_H0 + HEAD_H                    # 21.3
Z_HOLE = Z_H1 - BITE                    # 13.3
SK_C = (15, -8.0, 7.0)                  # 크랭크 축 꼬치: 길이, 뒤끝 z, 앞끝 z
SK_P = (25, -8.0, 17.0)                 # 받침축 꼬치
TIP = Z_HOLE + HAND_LEN                 # 손잡이 꼬치 끝 43.3
TAIL_LOW_H, TAIL_HIGH_H = ("R8", "R9"), "Q13"     # 꼬리 끝이 가장 낮은(두 구멍 사이)·가장 높은 자리에 가까운 구멍(check 에서 입체로 확인)
TAIL_LOW_TXT = f"{TAIL_LOW_H[0]}과 {TAIL_LOW_H[1]} 구멍 사이"

MU, MU_BAD = 0.3, 0.5
TAIL_LOAD = 0.5                         # 꼬리 끝이 위로 갈 때(자르는 쪽) 버텨야 하는 힘 N(약 50 g)
RHO_PLA = 1.24e-3                       # g/mm³(속이 꽉 찬 PLA, 안전 쪽)
SIG_LAYER = 12.0                        # 층 사이 허용 응력 N/mm²


# ═════════════════ 도우미 ═════════════════
def pol(r, deg, c=(0.0, 0.0)):
    return (c[0] + r * math.cos(deg * DEG), c[1] + r * math.sin(deg * DEG))


def circ(r, c=(0.0, 0.0), n=64):
    return Point(*c).buffer(r, n)


def _cyl(r, z0, z1, x=0.0, y=0.0, n=48):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _sk(x, y, z0, z1):
    return _cyl(K.SKEWER_D / 2, z0, z1, x, y, 32)


def _ring(x, y, z0, t=2.0):
    return _cyl(K.RING_OD / 2, z0, z0 + t, x, y, 48) - _cyl(K.RING_D / 2, z0 - 1, z0 + t + 1, x, y, 48)


def vol(m):
    return float(m.volume())


def _watertight(m):
    import trimesh
    data = trimesh.exchange.stl.export_stl(K.to_mesh(m))
    return bool(trimesh.load(io.BytesIO(data), file_type="stl", process=True).is_watertight)


def _place(m):
    b = m.bounding_box()
    return m.translate((-(b[0] + b[3]) / 2, -(b[1] + b[4]) / 2, -b[2]))


def _bb_hit(a, b):
    p, q = a.bounding_box(), b.bounding_box()
    return all(p[k] < q[k + 3] and q[k] < p[k + 3] for k in range(3))


# ═════════════════ 크랭크(판 + 한 몸 핀 + 머리) ═════════════════
def crank_plan():
    """크랭크 판(축이 원점, 핀은 +x R_C): 축 쪽 둥근 끝 + 팔 + 핀 쪽 둥근 끝"""
    g = unary_union([K.stadium((0.0, 0.0), (R_C, 0.0), BAR_W)])
    return g.difference(K.turn_hole()).buffer(0)


@lru_cache(None)
def crank_local():
    """크랭크(축이 원점, 핀이 +x, 조립 z). 판 z 0~4, 핀 가운데 지름 8, 머리(아래가 45° 비탈) z 12.3~21.3, 머리 위에서 꼬치 구멍"""
    plate = K.prism(crank_plan(), 0.0, T_C)
    shank = _cyl(PIN_D / 2, T_C - 1.0, Z_H0 + 0.5, R_C, 0.0, 48)
    cone = mf.Manifold.cylinder(CONE_H, PIN_D / 2, HEAD_R, 48).translate((R_C, 0.0, Z_H0))
    head = _cyl(HEAD_R, Z_H0 + CONE_H, Z_H1, R_C, 0.0, 48)
    m = plate + shank + cone + head
    return m - K.prism(K.fit_hole(R_C, 0.0), Z_HOLE, Z_H1 + 1)


def pin_xy(th):
    return (CX + R_C * math.cos(th * DEG), CY + R_C * math.sin(th * DEG))


def crank_solid(th):
    return crank_local().rotate((0, 0, th)).translate((CX, CY, 0.0))


def crank_print():
    return _place(crank_local())


def hand_solid(th):
    x, y = pin_xy(th)
    return _sk(x, y, Z_HOLE, TIP)


# ═════════════════ 홈 지레 ═════════════════
def lever_plan():
    """지레 윤곽(받침축이 원점, 홈 쪽이 −x, 꼬리가 +x): 허브 + 폭 14 막대 + 큰 구멍 둘레 둥근 끝 + 꼬리 막대"""
    g = unary_union([circ(HUB_R), K.stadium((0.0, 0.0), (-S_KEY, 0.0), BAR_W), circ(END_R, (-S_KEY, 0.0)),
                     K.stadium((0.0, 0.0), (TAIL_L, 0.0), TAIL_W)])
    return g.buffer(0)


def slot_plan():
    """홈(끝 반원 중심 S_IN) + 큰 구멍(S_KEY)"""
    return unary_union([K.stadium((-S_IN, 0.0), (-S_KEY, 0.0), SLOT_W), circ(KEY_R, (-S_KEY, 0.0))]).buffer(0)


@lru_cache(None)
def lever_cut_plan():
    return lever_plan().difference(slot_plan()).difference(K.turn_hole()).buffer(0)


@lru_cache(None)
def lever_local():
    """지레(받침축이 원점, 조립 z): 판 z 7.8~11.8 + 뒤로 난 허브 z 0.3~7.8"""
    plate = K.prism(lever_cut_plan(), Z_L0, Z_L1)
    hub = K.prism(circ(HUB_R).difference(K.turn_hole()).buffer(0), Z_LH, Z_L0 + 0.5)
    return plate + hub


def arm_deg(th, pin=None):
    """받침축에서 핀으로 가는 방향(도) = 지레 홈 쪽이 가리키는 방향"""
    x, y = pin or pin_xy(th)
    return math.degrees(math.atan2(y - PY, x - PX))


def lever_solid(a):
    """a = 받침축에서 큰 구멍 쪽으로 가는 방향(도)"""
    return lever_local().rotate((0, 0, a - 180.0)).translate((PX, PY, 0.0))


def lever_print():
    return _place(lever_local().rotate((180.0, 0.0, 0.0)))


def state(th, dc=(0.0, 0.0), dp=(0.0, 0.0)):
    """크랭크 각 th 일 때 움직이는 부품. dc/dp = 크랭크 축·받침축 꼬치 놀음(mm)으로 축이 옮겨진 만큼"""
    x, y = pin_xy(th)
    x, y = x + dc[0], y + dc[1]
    a = math.degrees(math.atan2(y - (PY + dp[1]), x - (PX + dp[0])))
    return [("크랭크", crank_solid(th).translate((dc[0], dc[1], 0.0))),
            ("지레", lever_solid(a).translate((dp[0], dp[1], 0.0))),
            ("손잡이 꼬치", hand_solid(th).translate((dc[0], dc[1], 0.0)))]


@lru_cache(None)
def statics():
    s = [("크랭크 축 꼬치", _sk(CX, CY, SK_C[1], SK_C[2])), ("크랭크 축 고리", _ring(CX, CY, Z_RC[0], Z_RC[1] - Z_RC[0])),
         ("받침축 꼬치", _sk(PX, PY, SK_P[1], SK_P[2])), ("받침축 고리", _ring(PX, PY, Z_RP[0], Z_RP[1] - Z_RP[0]))]
    holes = None
    for h in (HC, HP):
        c = _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, *K.hole(h), 32)
        holes = c if holes is None else holes + c
    s.append(("뒤판", mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BOARD_Y[1] - K.BOARD_Y[0], K.BOARD_T)).translate((K.BOARD_X[0], K.BOARD_Y[0], -K.BOARD_T)) - holes))
    s.append(("바닥판", mf.Manifold.cube((K.BOARD_X[1] - K.BOARD_X[0], K.BASE_TOP, 60.0)).translate((K.BOARD_X[0], 0.0, -K.BOARD_T))))
    return s


# ═════════════════ 실제 윤곽으로 움직임 재기 ═════════════════
@lru_cache(None)
def _sections():
    """크랭크 핀 단면(축이 원점, 핀이 +x)과 지레 홈 단면(받침축이 원점)을 입체에서 잘라 얻는다"""
    sc = K.D.man_slice(crank_local(), 8.0)
    pins = [p for p in (sc.geoms if hasattr(sc, "geoms") else [sc]) if p.distance(Point(R_C, 0.0)) < 1.0]
    pin0 = max(pins, key=lambda p: p.area)
    sl = K.D.man_slice(lever_local(), 9.8)
    plate = max((sl.geoms if hasattr(sl, "geoms") else [sl]), key=lambda p: p.area)
    holes = [Polygon(r) for r in plate.interiors if Polygon(r).distance(Point(-S_KEY, 0.0)) < 1.0]
    slot0 = max(holes, key=lambda p: p.area)
    return pin0, slot0


def pin_poly(th, dc=(0.0, 0.0)):
    pin0, _ = _sections()
    return affinity.translate(affinity.rotate(pin0, th, origin=(0, 0)), CX + dc[0], CY + dc[1])


def slot_poly_at(a, dp=(0.0, 0.0)):
    _, slot0 = _sections()
    return affinity.translate(affinity.rotate(slot0, a - 180.0, origin=(0, 0)), PX + dp[0], PY + dp[1])


def lever_angle(th):
    """크랭크 단면에서 잰 핀 중심으로 정한 지레 방향(도)"""
    c = pin_poly(th).centroid
    return math.degrees(math.atan2(c.y - PY, c.x - PX))


@lru_cache(None)
def swing_table():
    """크랭크 각 0.05도마다 지레 방향(펼친 각)"""
    th = np.arange(0.0, 360.0, 0.05)
    a = np.degrees(np.unwrap(np.radians([lever_angle(t) for t in th])))
    return th, a


def phases():
    """지레 방향이 늘어나는(꼬리 끝이 올라가는) 크랭크 각 범위: (시작, 끝, 올라가는 각, 내려가는 각, 반각)"""
    th, a = swing_table()
    i0, i1 = int(a.argmin()), int(a.argmax())
    up = (th[i1] - th[i0]) % 360.0
    return float(th[i0]), float(th[i1]), float(up), 360.0 - float(up), float((a.max() - a.min()) / 2)


# ═════════════════ 힘(압력각·마찰·손 힘) ═════════════════
@lru_cache(None)
def _mass():
    lev = K.to_mesh(lever_local())
    cr = K.to_mesh(crank_local() + hand_solid(0.0).translate((-CX, -CY, 0.0)))
    return dict(lev=(float(lev.volume) * RHO_PLA / 1000 * 9.81, np.array(lev.center_mass)),
                cr=(float(cr.volume) * RHO_PLA / 1000 * 9.81, np.array(cr.center_mass)))   # 무게(N), 무게중심(로컬 mm)


def _rot(v, deg):
    c, s = math.cos(deg * DEG), math.sin(deg * DEG)
    return np.array([v[0] * c - v[1] * s, v[0] * s + v[1] * c])


def dynamics(th, mu, d=1, load=TAIL_LOAD):
    """크랭크 각 th, 돌리는 방향 d(+1 반시계, −1 시계)에서 준정적으로 푼 힘.
    핀이 홈 벽을 미는 힘 F(N), 압력각(벽 수직 방향과 핀 움직임 사이 각, 도), 손잡이를 미는 힘 H(N), 핀이 홈 안에서 미끄러지는 빠르기와 지레 돌림의 비
    load: 꼬리 끝이 위로 갈 때(지레 방향이 늘어날 때) 꼬리 끝(받침축에서 44 mm)에 걸리는 막는 힘(N)"""
    p = np.array(pin_xy(th))
    P = np.array([PX, PY])
    q = p - P
    rho = float(np.hypot(*q))
    u = q / rho
    n = np.array([-u[1], u[0]])
    et = np.array([-math.sin(th * DEG), math.cos(th * DEG)])
    v = d * R_C * et
    vn, vu = float(v @ n), float(v @ u)
    sig = 1.0 if vn >= 0 else -1.0               # 지레 돌림 방향(+ 는 지레가 반시계 = 꼬리 끝 위로)
    sv = 1.0 if vu >= 0 else -1.0                # 핀이 홈 바깥쪽으로 미끄러지는 방향
    pa = math.degrees(math.acos(min(1.0, abs(vn) / R_C)))
    rs = K.SKEWER_D / 2
    Rp = PIN_D / 2                               # 핀 반지름 4
    Wl, cl = _mass()["lev"]
    a = math.degrees(math.atan2(u[1], u[0]))
    dx = float(_rot(np.array([cl[0], cl[1]]), a - 180.0)[0])          # 무게중심의 받침축에서 가로 거리
    tg = -Wl * dx                                # 지레 무게의 돌림힘(반시계 +)
    tl = -load * TAIL_L if sig > 0 else 0.0      # 자르는 쪽(꼬리 끝 위)에서만 막음
    best = None
    for sf in (sig, -sig):
        den = rho - mu * Rp * sv - sig * sf * mu * rs * math.sqrt(1 + mu * mu)
        F = (sig * mu * rs * Wl - tl - tg) / den
        if F * sf >= -1e-12:
            best = (F, den)
            break
    if best is None:
        return dict(F=float("inf"), H=float("inf"), pa=pa, den=den, rho=rho)
    F, den = best
    fr = -(F * n + mu * abs(F) * sv * u)         # 크랭크가 핀에서 받는 힘(반작용)
    qc = p - np.array([CX, CY])
    tr = float(qc[0] * fr[1] - qc[1] * fr[0])
    Wc, cc = _mass()["cr"]
    dxc = float(_rot(np.array([cc[0], cc[1]]), th)[0])
    tgc = -Wc * dxc
    Hh = (mu * rs * np.hypot(*fr) - d * (tr + tgc)) / (R_C - mu * rs)   # 손잡이(핀 자리)를 미는 힘
    return dict(F=abs(F), H=Hh, pa=pa, den=den, rho=rho, fr=float(np.hypot(*fr)), sig=sig)


def force_scan(mu, d=1, step=1.0):
    rows = [dynamics(t, mu, d) for t in np.arange(0.0, 360.0, step)]
    return rows


# ═════════════════ 부품 표 ═════════════════
PARTS = [
    dict(file="100-crank.stl", label="크랭크(판 + 한 몸 핀 + 머리, 머리 위에 손잡이 꼬치 구멍)", count=1, make=crank_print,
         pose="판 뒷면을 바닥에 놓고 핀과 머리가 위로 서게 뽑아요(머리 아랫면은 45도로 기울어 있어서 받침은 필요 없어요)"),
    dict(file="100-lever.stl", label="홈 지레(긴 홈 + 끝의 큰 구멍 + 꼬리 막대, 한 몸)", count=1, make=lever_print,
         pose="판 앞면을 바닥에 놓고 뒤로 튀어나온 둥근 통이 위로 서게 뽑아요(받침은 필요 없어요)"),
]
SKEWERS = [
    dict(len=15, count=1, use="크랭크 축(크랭크가 이 둘레를 돌아요)", at=[HC]),
    dict(len=25, count=1, use="지레 받침축(지레가 이 둘레로 흔들려요)", at=[HP]),
    dict(len=HAND_LEN, count=1, use="손잡이(크랭크 핀 머리 위 구멍에 꼭 끼워요)", at=[]),
]
RINGS = {2: 2}
BUY = []


def _hole_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    return Point(*xy).distance(sec.boundary) if not sec.contains(Point(*xy)) else 0.0


def _pin_r(m, z, xy):
    sec = K.D.man_slice(m, z)
    near = [p for p in (sec.geoms if hasattr(sec, "geoms") else [sec]) if p.distance(Point(*xy)) < 1.0]
    return math.sqrt(sum(p.area for p in near) / math.pi)


def _outer_r(m, z, xy):
    """구멍이 있어도 바깥 윤곽만으로 잰 반지름"""
    sec = K.D.man_slice(m, z)
    near = [Polygon(p.exterior) for p in (sec.geoms if hasattr(sec, "geoms") else [sec]) if Polygon(p.exterior).distance(Point(*xy)) < 1.0]
    return math.sqrt(sum(p.area for p in near) / math.pi)


def overlaps(thetas, **kw):
    """부품 쌍마다 따로 겹친 부피. 움직이는 부품끼리, 움직이는 부품과 고정된 것(꼬치·고리·뒤판·바닥판)"""
    st = statics()
    bad, worst, n = [], 0.0, 0
    for th in thetas:
        mv = state(th, **kw)
        for i in range(len(mv)):
            for j in range(i + 1, len(mv)):
                v = vol(mv[i][1] ^ mv[j][1]) if _bb_hit(mv[i][1], mv[j][1]) else 0.0
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{th:g}도 {mv[i][0]}·{mv[j][0]} {v:.2f}")
            for sn, sm in st:
                v = vol(mv[i][1] ^ sm) if _bb_hit(mv[i][1], sm) else 0.0
                n += 1
                worst = max(worst, v)
                if v > 0.01:
                    bad.append(f"{th:g}도 {mv[i][0]}·{sn} {v:.2f}")
    return bad, worst, n


TH0 = 115.0                                     # 그림·조립 단계에 쓰는 자세(모델 그림과 같은 자세, 핀이 왼쪽 위)


def assembly_path(th=TH0):
    """지레를 크랭크에 거는 길: 큰 구멍을 핀 머리 위에 두고 내려놓은 뒤 홈 쪽으로 밀어 받침축 자리까지. 받침축 꼬치는 아직 없음(마지막에 앞에서 꽂음)"""
    a = arm_deg(th)
    u = np.array([math.cos(a * DEG), math.sin(a * DEG)])
    p = np.array(pin_xy(th))
    rho = float(np.hypot(p[0] - PX, p[1] - PY))
    cr = crank_solid(th)
    others = [(n_, m) for n_, m in statics() if n_ in ("크랭크 축 꼬치", "크랭크 축 고리", "뒤판", "바닥판")]
    worst, where = 0.0, ""
    base = lever_local().rotate((0, 0, a - 180.0))
    start = p - S_KEY * u
    for lat in ((0.0, 0.0), (0.3, 0.0), (-0.3, 0.0), (0.0, 0.3), (0.0, -0.3)):
        for dz in np.arange(14.0, -0.01, -1.0):          # 내려놓기
            lv = base.translate((start[0] + lat[0], start[1] + lat[1], dz))
            for nm, m in [("크랭크", cr)] + others:
                v = vol(lv ^ m) if _bb_hit(lv, m) else 0.0
                if v > worst:
                    worst, where = v, f"내려놓기 {nm}"
    for dz in (0.0, 0.3):
        for s in np.arange(0.0, S_KEY - rho + 1e-9, 2.0).tolist() + [S_KEY - rho]:      # 밀어 넣기
            q = start + s * u
            lv = base.translate((q[0], q[1], dz))
            for nm, m in [("크랭크", cr)] + others:
                v = vol(lv ^ m) if _bb_hit(lv, m) else 0.0
                if v > worst:
                    worst, where = v, f"밀어 넣기 {nm}"
    fin = lever_solid(a)
    ins = vol(fin ^ _sk(PX, PY, SK_P[1], SK_P[2]))
    return worst, where, ins, S_KEY - rho


def _pull_off(th=TH0):
    """다 끼운 뒤 지레를 앞으로 들어 보면: 0.3 mm 는 받침축 고리가 막기 전까지 자유, 더 들면 고리와 핀 머리가 막음"""
    cr = crank_solid(th)
    lv = lever_solid(arm_deg(th))
    out = [(dz, vol(lv.translate((0, 0, dz)) ^ cr)) for dz in (0.0, 0.3, 0.6, 1.5, 2.0)]
    a_ = arm_deg(th)
    tilt = []
    for kind, eps in (("앞뒤로", 0.4), ("앞뒤로", -0.4), ("옆으로", 0.4), ("옆으로", -0.4)):     # 머리가 막기 전까지(끝에서 0.5 mm 남짓) 둥근 통 놀음이 만드는 기울기
        rx, ry = (0.0, eps) if kind == "앞뒤로" else (eps, 0.0)
        loc = lever_local().translate((0, 0, -4.0)).rotate((rx, ry, 0.0)).rotate((0, 0, a_ - 180.0)).translate((PX, PY, 4.0))
        tilt.append((kind, eps, vol(loc ^ cr)))
    return out, tilt


def crank_tilt():
    """크랭크를 꼬치·고리·뒤판 사이에서 기울여 보며(네 방향, 앞뒤로 0.6 mm·옆으로 0.1 mm 까지 자리를 바꿔도 되는 가장 좋은 자리를 찾아) 겹침 0.01 세제곱 mm 이하로 기울일 수 있는 가장 큰 각(도)"""
    cr = crank_local()
    ring = _cyl(K.RING_OD / 2, Z_RC[0], Z_RC[1], 0, 0, 48) - _cyl(K.RING_D / 2, Z_RC[0] - 1, Z_RC[1] + 1, 0, 0, 48)
    sk = _sk(0.0, 0.0, SK_C[1], SK_C[2])
    board = mf.Manifold.cube((60.0, 60.0, K.BOARD_T)).translate((-30.0, -30.0, -K.BOARD_T)) - _cyl(K.FIT_D / 2, -K.BOARD_T - 1, 1, 0, 0, 32)
    best = 0.0
    for phi in (0.0, 45.0, 90.0, 135.0):
        ok_t = 0.0
        for th in np.arange(0.0, 6.0, 0.1):
            ok = False
            for dz in np.arange(0.0, 0.61, 0.05):
                for dx in (-0.1, 0.0, 0.1):
                    m = cr.rotate((0, 0, -phi)).rotate((th, 0, 0)).rotate((0, 0, phi)).translate((dx, 0.0, dz))
                    if vol(m ^ sk) <= 0.01 and vol(m ^ ring) <= 0.01 and vol(m ^ board) <= 0.01:
                        ok = True
                        break
                if ok:
                    break
            if not ok:
                break
            ok_t = float(th)
        best = max(best, ok_t)
    return best


def reversal_slack():
    """방향을 바꾸는 두 자리(꼬리 끝이 가장 낮을 때·가장 높을 때)에서, 지레를 그 자리에 세워 둔 채 핀이 홈 벽에 닿지 않고 움직일 수 있는 크랭크 각 범위(도, 단면 윤곽으로 잼)와,
    한 바퀴 내내 핀과 홈 틈 때문에 지레가 이상적인 자리에서 벗어날 수 있는 가장 큰 각(도)"""
    th0, th1, _, _, _ = phases()
    wins = []
    for t_ext in (th0, th1):
        slot = slot_poly_at(lever_angle(t_ext)).buffer(-1e-3)
        lo = hi = 0.0
        for sgn in (1.0, -1.0):
            d = 0.0
            while d < 40.0 and slot.contains(pin_poly(t_ext + sgn * (d + 0.25))):
                d += 0.25
            if sgn > 0:
                hi = d
            else:
                lo = d
        wins.append(lo + hi)
    worst = 0.0
    for t in np.arange(0.0, 360.0, 5.0):
        ideal, pp = lever_angle(t), pin_poly(t)
        for sgn in (1.0, -1.0):
            lo_, hi_ = 0.0, 5.0
            for _ in range(18):
                mid = (lo_ + hi_) / 2
                if slot_poly_at(ideal + sgn * mid).contains(pp):
                    lo_ = mid
                else:
                    hi_ = mid
            worst = max(worst, lo_)
    return wins, worst


# ═════════════════ 검사 ═════════════════
def check():
    rows = []
    th0, th1, up, dn, half = phases()
    # 1. 자리
    names = [K.name_of(*K.hole(h)) for h in (HC, HP)]
    rows.append(K.row("꼬치 자리가 모두 뒤판 구멍 위, 두 축은 같은 높이가 아니고 받침축이 크랭크 원 밖", all(names) and names == [HC, HP] and DIST > R_C,
                      f"크랭크 축 {HC}, 받침축 {HP}. 모델은 크랭크 축 ({MODEL_C[0]:.1f}, {MODEL_C[1]:.1f}), 받침축 ({MODEL_P[0]:.1f}, {MODEL_P[1]:.1f})라 "
                      f"{math.hypot(CX - MODEL_C[0], CY - MODEL_C[1]):.1f} mm·{math.hypot(PX - MODEL_P[0], PY - MODEL_P[1]):.1f} mm 옮겼고, "
                      f"축 사이 {DIST:.1f} mm 는 크랭크 반지름 {R_C:g} mm 의 {DIST / R_C:.2f}배(모델 {MODEL_D / MODEL_R:.2f}배)"))
    # 2. 원본과 같은 구성·비(실제 윤곽으로 재기)
    ratio = up / dn
    ok2 = abs(half - MODEL_SWING) < 1.0 and abs(up - MODEL_GO) < 2.0 and abs(dn - MODEL_BACK) < 2.0 and abs(ratio - MODEL_RATIO) / MODEL_RATIO < 0.03 \
        and abs(TAIL_L - MODEL_TAIL) < 1e-9
    rows.append(K.row("원본과 같은 급속 귀환: 지레 흔들림, 갈 때·올 때 크랭크 각, 시간 비", ok2,
                      f"크랭크 단면에서 잰 핀 중심으로 지레 방향을 0.05도마다 재면 한쪽으로 {half:.2f}도씩 흔들려요(모델 {MODEL_SWING:g}). "
                      f"꼬리 끝이 천천히 올라가는 동안 크랭크는 반시계로 {th0:.1f}도에서 {th1:.1f}도까지 {up:.1f}도, 빨리 내려오는 동안 {dn:.1f}도 "
                      f"(모델 {MODEL_GO:g}도·{MODEL_BACK:g}도). 가는 각 나누기 오는 각 = {ratio:.3f}(모델 {MODEL_RATIO}). 꼬리 막대 길이 {TAIL_L:g} mm(모델과 같음), "
                      f"꼬리 끝이 오가는 곧은 거리 {2 * TAIL_L * math.sin(half * DEG):.1f} mm"))
    # 3. 핀이 홈 안, 한 바퀴 이어 돌리기, 홈 벽이 지레를 미는지
    inside, hit, drift = [], [], 0.0
    for k in range(5):
        for th in np.arange(0.0, 360.0, 1.0):
            t_ = th + 360.0 * k
            a = lever_angle(t_)
            sp = slot_poly_at(a)
            pp = pin_poly(t_)
            inside.append(sp.contains(pp))
            if k == 0 and int(th) % 5 == 0:
                hit.append(all(not slot_poly_at(a + e).contains(pin_poly(t_)) for e in (-2.0, 2.0)))
            drift = max(drift, abs(((a - lever_angle(th) + 180) % 360) - 180))
    rows.append(K.row("크랭크를 5바퀴 이어 돌려도 핀이 늘 홈 안, 지레는 한 바퀴마다 같은 자리로 돌아오고, 지레를 2도 틀면 핀이 홈 벽에 부딪힘", all(inside) and all(hit) and drift < 1e-6,
                      f"단면 윤곽으로 1도마다 1800자세 모두 핀이 홈 안, 5도마다 {len(hit)}자세에서 지레를 양쪽으로 2도 틀면 핀이 홈 벽에 닿아 지레를 밀어요. "
                      f"한 바퀴 뒤 지레 방향 어긋남 {drift:.1e}도(어긋남이 쌓이지 않음)"))
    # 4. 겹침(입체)
    t_near = math.degrees(math.atan2(PY - CY, PX - CX))                # 핀이 받침축에 가장 가까운 크랭크 각
    t_far = t_near + 180.0                                             # 가장 먼 크랭크 각
    sel = [th for th in np.arange(0.0, 360.0, 15.0)] + [th0, th1, th0 + 1, th1 - 1, t_near, t_far]
    bad, wv, cnt = overlaps(sel)
    rows.append(K.row(f"부품 쌍마다 따로 겹침 0(크랭크·지레·손잡이 꼬치 ↔ 서로·꼬치·고리·뒤판·바닥판, {len(sel)}자세)".replace("↔", "와"), not bad,
                      "; ".join(bad[:5]) if bad else f"{cnt}쌍을 재어 겹친 부피 최대 {wv:.4f} 세제곱 mm(두 지레 끝 자리 포함)"))
    # 5. 꼬치 놀음
    pl = (K.TURN_D - K.SKEWER_D) / 2
    worst5, bad5 = 0.0, []
    sel5 = [th0, th1, t_near, t_far, 0.0, 90.0, 180.0, 270.0, th0 + 40.0, th1 + 40.0]
    for dc in ((pl, 0), (-pl, 0), (0, pl), (0, -pl)):
        for dp in ((pl, 0), (-pl, 0), (0, pl), (0, -pl)):
            b_, w_, _ = overlaps(sel5, dc=dc, dp=dp)
            worst5 = max(worst5, w_)
            bad5 += b_
    ends = []
    for th in (t_near, t_far):
        for dc in ((pl, 0), (-pl, 0), (0, pl), (0, -pl)):
            for dp in ((pl, 0), (-pl, 0), (0, pl), (0, -pl)):
                x, y = pin_xy(th)
                x, y = x + dc[0], y + dc[1]
                ends.append(math.hypot(x - (PX + dp[0]), y - (PY + dp[1])))
    s_lo, s_hi = min(ends), max(ends)
    slot_in = S_IN - SLOT_W / 2
    ok5 = not bad5 and s_lo - PIN_D / 2 > slot_in + 1.0 and S_KEY - s_hi > KEY_R - HEAD_R + 5.0
    rows.append(K.row("꼬치 놀음(두 축 꼬치가 구멍 안에서 위아래·좌우 0.25 mm 어긋남)에서도 겹침 0, 핀이 홈 끝에 닿지 않음", ok5,
                      f"{4 * 4 * len(sel5)}가지 자세에서 겹침 최대 {worst5:.4f} 세제곱 mm. 놀음까지 더하면 핀이 받침축에서 {s_lo:.1f}~{s_hi:.1f} mm 사이를 오가요(가장 가까울 때와 먼 때): "
                      f"안쪽 홈 끝(받침축에서 {slot_in:.1f})까지 {s_lo - PIN_D / 2 - slot_in:.1f} mm 남고, 머리가 지나가는 큰 구멍 중심까지 {S_KEY - s_hi:.1f} mm 남아요(머리가 지나가려면 {KEY_R - HEAD_R:.1f} mm 안이어야 함)"))
    # 6. 힘과 끼임
    rep = []
    ok6 = True
    for mu in (MU, MU_BAD):
        for d in (1, -1):
            r_ = force_scan(mu, d)
            Fm, Hm = max(x["F"] for x in r_), max(x["H"] for x in r_)
            dmin = min(x["den"] for x in r_)
            ok6 &= math.isfinite(Fm) and math.isfinite(Hm) and dmin > 0.5 * S_MIN and Hm < 3.0
            rep.append((mu, d, Fm, Hm, dmin))
    pa_all = max(x["pa"] for x in force_scan(MU, 1, 0.5))
    mid = [dynamics(t, MU, 1)["pa"] for t in np.arange(th0 + 20, th1 - 20, 5.0)]
    jam = {mu: mu * (PIN_D / 2 + K.SKEWER_D / 2 * math.sqrt(1 + mu * mu)) / S_MIN for mu in (MU, MU_BAD)}
    rows.append(K.row("지레 축 마찰·홈 벽 마찰(0.3, 0.5)에서 끼지 않고 손으로 돌리는 힘 3 뉴턴 아래(꼬리 끝에 0.5 뉴턴을 버티며)", ok6 and max(jam.values()) < 0.5,
                      "손잡이를 미는 힘 최대: " + ", ".join(f"마찰 {mu:g} {'반시계' if d > 0 else '시계'} {Hm:.2f} 뉴턴(홈 벽 미는 힘 {Fm:.2f})" for mu, d, Fm, Hm, _ in rep)
                      + f". 핀이 받침축에 가장 가까운 {S_MIN:.1f} mm 자리에서, 홈 벽 마찰과 받침축 마찰이 막는 돌림힘은 핀이 미는 돌림힘의 마찰 0.3 일 때 {jam[MU]:.2f}배, 0.5 일 때 {jam[MU_BAD]:.2f}배(1배 이상이면 끼임). "
                      f"핀이 홈 벽을 미는 방향과 핀이 도는 방향 사이 각(압력각)은 한 바퀴에서 늘 바뀌고 지레가 끝에 닿는 두 자리에서 약 {pa_all:.0f}도(그때 지레는 멈췄다 방향을 바꿔요), "
                      f"천천히 가는 가운데 구간에서는 {min(mid):.0f}~{max(mid):.0f}도. 지레 끝에서는 핀이 홈을 따라 미끄러지기만 해서 힘이 거의 들지 않아요"))
    # 7. 핀·지레 앞뒤 빠짐
    po, tilt = _pull_off()
    ok7 = all(v <= 0.01 for dz, v in po if dz <= 0.6) and all(v > 0.3 for dz, v in po if dz >= 1.5) and all(v <= 0.01 for _, _, v in tilt)
    rows.append(K.row("지레가 통째로 0.3·0.6 mm 들려도 핀이 박히지 않고, 1.5 mm 이상은 머리가 막아 앞으로 빠지지 않음", ok7,
                      "다 끼운 지레를 앞으로 들면 핀 머리와 겹침: " + ", ".join(f"{dz:g} mm 에서 {v:.2f}" for dz, v in po)
                      + f" 세제곱 mm(받침축 고리는 지레 앞 {Z_RP[0] - Z_L1:g} mm, 머리 아랫면은 지레 앞 {Z_H0 - Z_L1:g} mm 위(비탈이라 조금 더 들려야 걸려요)). "
                      f"지레를 둥근 통 가운데 둘레로 앞뒤·옆으로 0.4도씩 기울여도(받침축에서 78 mm 떨어진 끝이 0.5 mm 남짓 오르내림) 크랭크 판·핀과 겹침 {max(v for _, _, v in tilt):.4f} 세제곱 mm"))
    # 8. 머리가 큰 구멍을 못 지나감 + 조립 길
    w8, where8, ins, slide = assembly_path()
    rows.append(K.row("조립 길(입체): 큰 구멍을 머리 위에 내려놓고 홈 쪽으로 밀어 받침축 자리까지, 걸리는 데 없음", w8 <= 0.01 and ins <= 0.01,
                      f"큰 구멍을 머리에 내려놓는 길(위 14 mm 에서 끝까지, 좌우 0.3 mm 어긋남 포함)과 {slide:.1f} mm 밀어 넣는 길에서 크랭크·꼬치·고리·뒤판과 겹침 최대 {w8:.4f} 세제곱 mm. "
                      f"받침축 꼬치는 마지막에 앞에서 둥근 통의 구멍으로 꽂아요(겹침 {ins:.4f})"))
    # 9. 핀 굽힘
    arm = (Z_HOLE + HAND_LEN - FINGER_LEN / 2) - T_C
    sig = 10.0 * arm / (math.pi * PIN_D ** 3 / 32)
    pin_dep = min(sig, 1e9)
    rows.append(K.row("손잡이를 옆으로 10 뉴턴 밀어도 세워 뽑은 핀 뿌리의 층 사이 응력이 12 메가파스칼 아래", sig < SIG_LAYER,
                      f"손으로 잡는 곳(손잡이 꼬치 끝 15 mm 의 가운데)은 크랭크 판에서 {arm:.1f} mm 위, 핀 지름 {PIN_D:g} mm 에서 응력 {pin_dep:.1f} 메가파스칼(허용 {SIG_LAYER:g})"))
    # 10. 손잡이
    tip = TIP
    grip0 = tip - FINGER_LEN
    dmin, hfree, worst10 = 9e9, 9e9, ""
    st_other = [(n_, m_) for n_, m_ in statics()]
    for th in np.arange(0.0, 360.0, 10.0):
        x, y = pin_xy(th)
        finger = _cyl(FINGER_D / 2, grip0, tip, x, y, 48)
        free = _sk(x, y, Z_H1, tip)
        for nm, m in [(n_, m_) for n_, m_ in state(th) if n_ not in ("손잡이 꼬치", "크랭크")] + st_other:   # 손잡이를 받치는 크랭크는 뺀다
            d_ = float(finger.min_gap(m, 40.0))
            hfree = min(hfree, float(free.min_gap(m, 40.0)))
            if d_ < dmin:
                dmin, worst10 = d_, f"{nm}({th:.0f}도)"
    embed = BITE
    hole_r = _hole_r(crank_local(), Z_HOLE + 2.0, (R_C, 0.0))
    rows.append(K.row("손잡이: 머리에 8 mm 이상 물린 꼬치, 크랭크 반지름이 축에서 18 mm 이상, 끝이 뒤판 앞 60 mm 이내, 손가락(지름 16 mm 원기둥이 꼬치 끝 15 mm 를 감쌈)이 지레·고리·꼬치·뒤판·바닥판에서 12 mm 이상(36자세)",
                      embed >= 8 and R_C >= 18 and tip <= 60 and dmin >= 12 and hfree >= 3 and abs(hole_r - K.FIT_D / 2) < 0.06,
                      f"꼬치 {HAND_LEN} mm 중 {embed:g} mm 가 머리 구멍(지름 {2 * hole_r:.2f}, 꼭 끼움)에 물리고 끝은 뒤판 앞 {tip:.1f} mm. "
                      f"손잡이 자리가 축에서 {R_C:g} mm. 손가락 굵기 원기둥(지름 {FINGER_D:g}, 꼬치 끝 {FINGER_LEN:g} mm 둘레, 뒤판 앞 {grip0:.1f}~{tip:.1f} mm)은 한 바퀴 내내 가장 가까운 부품({worst10})에서 {dmin:.1f} mm 떨어짐, "
                      f"꼬치가 머리 위로 나온 부분 전체로는 {hfree:.1f} mm 이상(지레·고리·꼬치는 모두 뒤판 앞 {Z_RP[1] + 3:.0f} mm 아래)"))
    # 11. 구멍·핀 치수
    hr = {"크랭크 축(도는)": (_hole_r(crank_local(), 1.5, (0, 0)), K.TURN_D / 2),
          "지레 받침축(도는)": (_hole_r(lever_local(), 3.0, (0, 0)), K.TURN_D / 2),
          "손잡이(꼭 낌)": (hole_r, K.FIT_D / 2)}
    ok11 = all(abs(a - b) < 0.06 and a > K.SKEWER_D / 2 for a, b in hr.values())
    pr = _pin_r(crank_local(), 8.0, (R_C, 0))
    slot_w = 2 * _hole_r(lever_local(), 9.8, (-(S_IN + S_KEY) / 2, 0))
    key_r = _hole_r(lever_local(), 9.8, (-S_KEY, 0))
    head_r = _outer_r(crank_local(), Z_H1 - 1.0, (R_C, 0))
    ok11 &= abs(2 * pr - PIN_D) < 0.1 and abs(slot_w - SLOT_W) < 0.1 and PIN_GAP - 0.06 <= (slot_w - 2 * pr) / 2 <= PIN_GAP + 0.06 and head_r > slot_w / 2 + 1.0 and key_r - head_r >= 0.4
    rows.append(K.row("꼬치·핀이 구멍에 들어감(부품을 잘라 구멍과 핀을 따로 잼), 머리는 홈보다 넓고 큰 구멍보다 좁음", ok11,
                      ", ".join(f"{k} 지름 {2 * a:.2f}" for k, (a, b) in hr.items()) + f" — 꼬치 지름 {K.SKEWER_D:g}. 핀 지름 {2 * pr:.2f}, 홈 폭 {slot_w:.2f}(틈 한쪽 {(slot_w - 2 * pr) / 2:.2f}), "
                      f"머리 지름 {2 * head_r:.2f}(홈보다 {head_r - slot_w / 2:.1f} mm 씩 넓어 걸림), 큰 구멍 지름 {2 * key_r:.2f}(머리보다 {key_r - head_r:.1f} mm 씩 넓음)"))
    # 12. 머리가 큰 구멍에 닿지 않음(크랭크가 도는 동안)
    far = min(S_KEY - max(math.hypot(pin_xy(t)[0] - PX, pin_xy(t)[1] - PY) for t in np.arange(0, 360, 1.0)) - PLAY, 99)
    rows.append(K.row("크랭크가 도는 동안 핀 머리가 큰 구멍 가까이 가지 않아 지레가 빠지지 않음", far > KEY_R - HEAD_R + 5.0,
                      f"핀이 받침축에서 가장 멀 때(놀음 {PLAY:g} mm 더해) 큰 구멍 중심까지 {far:.1f} mm 남음(머리가 빠지려면 {KEY_R - HEAD_R:.1f} mm 안이어야 함)"))
    # 13. z 쌓기
    okz = abs(Z_RC[0] - T_C) <= 0.3 + 1e-9 and Z_L0 - Z_RC[1] >= 1.0 and SK_C[2] - Z_RC[1] >= 0.5 and Z_L0 - SK_C[2] >= 0.5 \
        and Z_LH >= 0.3 - 1e-9 and abs(Z_RP[0] - Z_L1) <= 0.3 + 1e-9 and SK_P[2] - Z_RP[1] >= 2.0 and Z_H0 - Z_L1 >= 0.5 - 1e-9 \
        and Z_RP[0] - Z_L1 >= 0.3 - 1e-9 and Z_H0 - Z_RP[0] >= 0.0
    rows.append(K.row("앞뒤(z) 쌓기: 크랭크 판과 고리, 지레와 받침축 고리, 핀 머리가 서로 맞고 꼬치가 고리 앞으로 나옴", okz,
                      f"크랭크 판 {0:g}~{T_C:g}, 크랭크 축 고리 {Z_RC[0]:g}~{Z_RC[1]:g}, 꼬치 끝 {SK_C[2]:g}; 지레 뒤 통 {Z_LH:g}~{Z_L0:g}(뒤판 앞 {Z_LH:g}), 지레 판 {Z_L0:g}~{Z_L1:g}"
                      f"(크랭크 고리·꼬치 끝 위로 {Z_L0 - SK_C[2]:.1f} mm 떠서 지레가 크랭크 축 위를 지나감); 받침축 고리 {Z_RP[0]:g}~{Z_RP[1]:g}, 꼬치 끝 {SK_P[2]:g}; "
                      f"핀 머리 {Z_H0:g}~{Z_H1:g}(지레 앞 {Z_H0 - Z_L1:g} mm), 손잡이 꼬치 끝 {TIP:.1f}"))
    # 14. 꼬치
    ok14 = all(s["len"] % 5 == 0 for s in SKEWERS) and abs(SK_C[0] - (SK_C[2] - SK_C[1])) < 1e-9 and abs(SK_P[0] - (SK_P[2] - SK_P[1])) < 1e-9 \
        and max(SK_C[2], SK_P[2]) <= 40 and SK_C[1] >= -K.BOARD_T - 2.0 and min(s["len"] for s in SKEWERS) >= 15
    rows.append(K.row("꼬치 길이 5 mm 단위(15 mm 이상), 받침 꼬치는 뒤판 앞으로 40 mm 이내", ok14,
                      f"크랭크 축 {SK_C[0]} mm(뒤로 2 mm 나오게, 앞으로 {SK_C[2]:g}), 받침축 {SK_P[0]} mm(앞으로 {SK_P[2]:g}), 손잡이 {HAND_LEN} mm(머리 위로 {HAND_LEN - BITE:g} mm 나옴)"))
    # 15. 살 두께
    walls = {"크랭크 판": K.min_wall(crank_plan()), "크랭크 머리(꼬치 구멍 둘레, 비탈 윗부분)": K.min_wall(K.D.man_slice(crank_local(), Z_HOLE + 0.2)),
             "크랭크 머리(위)": K.min_wall(K.D.man_slice(crank_local(), Z_H1 - 1.0)), "지레 판(홈·큰 구멍 둘레)": K.min_wall(lever_cut_plan()),
             "지레 뒤 통": K.min_wall(K.D.man_slice(lever_local(), 3.0)), "꼬리 막대": TAIL_W}
    walls = {k: v for k, v in walls.items() if v is not None}
    rows.append(K.row("살 두께 2 mm 이상", min(walls.values()) >= K.MIN_WALL - 1e-6, ", ".join(f"{k} {v:.1f}" for k, v in walls.items())))
    # 16. 출력
    rep16, ok16 = [], True
    for p_ in PARTS:
        tm = K.to_mesh(p_["make"]())
        nz, ar, zc = tm.face_normals[:, 2], tm.area_faces, tm.triangles_center[:, 2]
        a = float(ar[(nz < -0.72) & (zc > 0.05)].sum())
        ok16 &= a < 40.0
        rep16.append(f"{p_['file'][4:-4]} {a:.0f}")
    rows.append(K.row("서포트 없이 뽑힘(뽑는 자세에서 아래를 보는 가파른 면이 거의 없음)", ok16, "넓이(제곱 mm): " + ", ".join(rep16)))
    wt = {p_["file"][4:-4]: _watertight(p_["make"]()) for p_ in PARTS}
    rows.append(K.row("STL 이 물샐틈없음(STL 로 저장했다 다시 읽어 봄)", all(wt.values()), ", ".join(f"{k} {'예' if v else '아니오'}" for k, v in wt.items())))
    sz = []
    for p_ in PARTS:
        b = p_["make"]().bounding_box()
        sz.append((p_["file"][4:-4], max(b[3] - b[0], b[4] - b[1]), b[2]))
    rows.append(K.row("부품이 256 mm 출력판 안, 바닥 z = 0", all(s <= K.BED - 6 and abs(z_) < 1e-6 for _, s, z_ in sz), ", ".join(f"{n_} {s:.0f}" for n_, s, _ in sz) + " mm"))
    # 17. 무대 안
    xs0, xs1, ys0, ys1 = 1e9, -1e9, 1e9, -1e9
    for th in np.arange(0.0, 360.0, 10.0):
        for nm, m in state(th):
            b = m.bounding_box()
            xs0, xs1, ys0, ys1 = min(xs0, b[0]), max(xs1, b[3]), min(ys0, b[1]), max(ys1, b[4])
    rows.append(K.row("무대 안(바닥판 위·뒤판 안)", ys0 > K.BASE_TOP + 5 and xs0 > K.BOARD_X[0] and xs1 < K.BOARD_X[1] and ys1 < K.BOARD_Y[1],
                      f"가로 {xs0:.0f}~{xs1:.0f}(뒤판 {K.BOARD_X[0]:.0f}~{K.BOARD_X[1]:.0f}), 세로 {ys0:.0f}~{ys1:.0f}(바닥판 위 {K.BASE_TOP:g}, 뒤판 위 {K.BOARD_Y[1]:g})"))
    # 18. 거꾸로 돌리면
    seq = [(-t) % 360.0 for t in np.arange(0.0, 360.0, 0.05)]            # 시계 방향으로 한 바퀴(같은 시간 간격)
    ang = np.degrees(np.unwrap(np.radians([lever_angle(t) for t in seq])))
    da = np.diff(ang)
    t_up, t_dn = int((da > 0).sum()), int((da < 0).sum())
    fwd = swing_table()[1]
    df = np.diff(fwd)
    f_up, f_dn = int((df > 0).sum()), int((df < 0).sum())
    rows.append(K.row("거꾸로(시계 방향) 돌리면 빠른 쪽과 느린 쪽이 서로 바뀜", t_dn > t_up and f_up > f_dn and abs(t_up / t_dn - dn / up) < 0.02,
                      f"반시계: 꼬리 끝이 올라가는 시간 {f_up * 0.05:.1f}도, 내려가는 시간 {f_dn * 0.05:.1f}도(올라가는 쪽이 느림). "
                      f"시계: 올라가는 시간 {t_up * 0.05:.1f}도, 내려가는 시간 {t_dn * 0.05:.1f}도(올라가는 쪽이 빨라짐). 지레가 한 번 오가는 크기와 길은 같고 빠르기만 바뀌어요"))
    # 19. 방향을 바꿀 때 핀과 홈 틈 때문에 덜컥거리는 헛걸음
    wins, dev = reversal_slack()
    tail_err = TAIL_L * math.sin(dev * DEG)
    th0_, th1_ = phases()[0], phases()[1]
    e_lo, e_hi = tail_end(arm_deg(th0_)), tail_end(arm_deg(th1_))
    near = lambda p_: (f"{K.COLS[int(round((p_[0] - K.X0) / K.PITCH))]}{int(round((p_[1] - K.Y0) / K.PITCH)) + 1}",
                       math.hypot(p_[0] - (K.X0 + K.PITCH * round((p_[0] - K.X0) / K.PITCH)), p_[1] - (K.Y0 + K.PITCH * round((p_[1] - K.Y0) / K.PITCH))))
    (n_lo, d_lo), (n_hi, d_hi) = near(e_lo), near(e_hi)
    rows.append(K.row("방향을 바꾸는 곳의 덜컥거림이 작음: 핀과 홈 틈(한쪽 0.3 mm) 때문에 지레가 서 있어도 되는 크랭크 각 20도 이하, 꼬리 끝이 이상적인 자리에서 벗어나는 길이 1 mm 이하(단면 윤곽으로 잼)",
                      max(wins) <= 20.0 and tail_err <= 1.0 and n_hi == TAIL_HIGH_H and d_hi < 6.0 and all(math.hypot(e_lo[0] - K.hole(h_)[0], e_lo[1] - K.hole(h_)[1]) < 6.0 for h_ in TAIL_LOW_H),
                      f"꼬리 끝이 가장 낮은 자리와 가장 높은 자리에서 핀이 홈 벽에 닿지 않고 크랭크가 도는 각 {wins[0]:.1f}도·{wins[1]:.1f}도(한 바퀴의 {max(wins) / 3.6:.0f}퍼센트 아래). "
                      f"한 바퀴 내내 틈 때문에 지레가 이상적인 자리에서 벗어날 수 있는 가장 큰 각 {dev:.2f}도(꼬리 끝에서 {tail_err:.2f} mm). "
                      f"학생 글의 눈금 구멍: 꼬리 끝이 가장 낮을 때 {TAIL_LOW_H[0]}에서 {math.hypot(e_lo[0] - K.hole(TAIL_LOW_H[0])[0], e_lo[1] - K.hole(TAIL_LOW_H[0])[1]):.1f} mm·{TAIL_LOW_H[1]}에서 {math.hypot(e_lo[0] - K.hole(TAIL_LOW_H[1])[0], e_lo[1] - K.hole(TAIL_LOW_H[1])[1]):.1f} mm, 가장 높을 때 {n_hi} 에서 {d_hi:.1f} mm 떨어진 곳"))
    # 20. 크랭크가 꼬치 둘레에서 기울지 않음
    tilt = crank_tilt()
    h_mid = (Z_L0 + Z_L1) / 2
    shift = h_mid * math.tan(tilt * DEG)
    rows.append(K.row("크랭크가 기울지 않음: 크랭크 판이 뒤판과 고리 사이에 끼고 꼬치가 판 속 4 mm 를 지나서, 입체로 기울여 보아도 지레 높이의 핀이 옆으로 틈보다 덜 움직임",
                      tilt <= 1.5 and shift < PIN_GAP,
                      f"꼬치·고리·뒤판에 걸리지 않고 기울일 수 있는 가장 큰 각 {tilt:.1f}도 (4방향, 앞뒤 0.6 mm 옮김 포함). 그때 지레 높이(뒤판 앞 {h_mid:.1f} mm)의 핀이 옆으로 {shift:.2f} mm 움직임(홈 틈 한쪽 {PIN_GAP:g} mm)"))
    # 21. 학생 글
    texts = [GUIDE["principle"], GUIDE["note"]] + GUIDE["steps"] + GUIDE["ask"] + GUIDE["simplify"]
    bad = [t_ for t_ in ("→", "↔", "×", "÷", "Ø", "³", "²", "N/", "°", "±", "%", "≥", "≤") if any(t_ in x for x in texts)]
    rows.append(K.row("학생 글에 화살표·곱셈·지름 기호·세제곱·퍼센트 같은 기호가 없음", not bad, "없음" if not bad else f"있음: {bad}"))
    return rows


# ═════════════════ 안내 글 ═════════════════
GUIDE = dict(
    principle="급속 귀환 크랭크는 갈 때는 천천히, 올 때는 빨리 돌아오는 장치예요. 크랭크(손잡이로 돌리는 팔)는 늘 같은 빠르기로 도는데, 크랭크 끝의 핀이 지레의 긴 홈 안을 미끄러지며 지레를 밀어요. "
              "지레는 받침점(지레가 흔들리는 중심이 되는 한 점)을 중심으로 흔들리는 막대예요. 이 받침점이 크랭크가 도는 원 바깥에 있어서 지레는 한 바퀴 돌지 못하고 앞뒤로 흔들려요. "
              "핀이 받침점에서 먼 쪽을 도는 동안(크랭크 약 244도)은 지레가 천천히 가고, 가까운 쪽을 도는 동안(약 116도)은 빨리 돌아와요. "
              "그래서 가는 시간이 오는 시간의 약 2.1배예요. 형삭기(쇠를 깎는 기계)는 이 장치로 날을 깎을 때는 천천히, 돌아올 때는 빨리 움직여 시간을 아껴요.",
    steps=[
        "꼬치를 잘라요. 15 mm 1개, 25 mm 1개, 30 mm 1개예요. 15 mm 꼬치를 I9 구멍에 뒤에서 꼭 끼워요. 뒤로 2 mm 나오게 해요.",
        "크랭크를 I9 꼬치에 끼워요. 핀과 머리가 앞으로 와요. 얇은 고리(2 mm)를 꼬치에 끼워 크랭크에 꼭 밀어 붙여요.",
        "지레를 손에 들고, 끝에 있는 큰 구멍을 크랭크 핀의 머리에 내려놓아요.",
        "지레를 큰 구멍에서 긴 홈 쪽으로 밀어 핀이 홈 안에 들어가게 해요. 지레 뒤로 튀어나온 둥근 통(받침축이 지나는 통)의 구멍이 N10 구멍 위에 오게 해요.",
        "25 mm 꼬치를 앞에서 둥근 통의 구멍에 넣어 N10 구멍에 꼭 끼워요. 뒤로 2 mm 나오게 하고, 꼬치 앞에 얇은 고리를 끼워 지레에 밀어 붙여요.",
        f"30 mm 꼬치(손잡이)를 핀 머리 위의 구멍에 {BITE:g} mm 가 들어가게 꼭 끼워요.",
        f"손잡이를 잡고 크랭크를 반시계 방향(시계 바늘이 도는 반대)으로 천천히 돌려요. 지레 꼬리 끝이 {TAIL_LOW_TXT}(가장 아래)에서 {TAIL_HIGH_H} 구멍 근처(가장 위)까지 천천히 올라가고 빨리 내려오는 것을 봐요. 뒤판의 구멍 줄을 자로 삼아 꼬리 끝이 어느 구멍 옆을 지나는지 눈으로 따라가 봐요.",
        "이번에는 시계 방향으로 돌려 봐요. 이제 꼬리 끝이 빨리 올라가고 천천히 내려와요. 방향을 바꾸는 곳에서 지레가 핀과 홈 사이 틈만큼 아주 조금 덜컥거릴 수 있어요.",
    ],
    ask=["손잡이를 반시계 방향으로 한 바퀴 돌리는 동안, 꼬리 끝이 올라가는 때와 내려오는 때 손잡이가 얼마나 돌았나요? 어느 쪽이 더 오래 걸리나요?",
         "시계 방향으로 돌리면 천천히 가는 쪽과 빨리 오는 쪽이 어떻게 바뀌나요? 지레 받침점을 크랭크에 더 가깝게 옮기면 시간 차이는 커질까요, 작아질까요?"],
    simplify=[
        "구멍 격자에 맞춰 크랭크 축을 I9, 지레 받침축을 N10 으로 옮겼어요(모델은 축 사이 55.4 mm, 크랭크 반지름 29 mm). "
        "축 사이 51 mm, 크랭크 반지름 27 mm 로 같은 비율(약 1.9배)을 지켜서 지레가 한쪽으로 32도씩 흔들리고, 가는 시간 대 오는 시간은 2.10 대 1(모델 2.08 대 1)이에요.",
        "핀은 크랭크와 한 몸인 굵은 핀(지름 8 mm)이에요. 홈은 핀보다 한쪽 0.3 mm 넓어요. 지레가 핀에서 앞으로 빠지지 않게 핀 끝에 홈보다 넓은 머리를 달았고, 그 머리에 꼬치 손잡이를 꽂아요(모델에는 손잡이가 없었어요).",
        "머리는 홈을 지나갈 수 없어서, 지레 홈의 끝에 머리가 지나가는 큰 구멍을 냈어요. 지레를 걸 때만 쓰고, 크랭크가 도는 동안 핀은 그 구멍 근처에도 가지 않아요.",
        "모델은 크랭크 팔 끝이 점점 가늘어지는 모양인데, 여기서는 폭이 같은 판이에요. 지레 꼬리 막대(길이 44 mm)는 모델처럼 받침점 너머로 이어지고, 모델에도 책 그림에도 미끄럼대(꼬리를 받쳐 미끄러지게 하는 판)는 없어서 달지 않았어요.",
        "지레는 받침축 둘레에 뒤로 튀어나온 둥근 통을 달아 뒤판 가까이에 앉혀서 기울지 않게 했어요. 크랭크 축 꼬치는 지레 뒤에서 끝나서 지레가 그 앞을 지나가요.",
    ],
    note="크랭크는 판 뒷면을 바닥에 놓아 핀이 위로 서게 뽑아요. 핀이 손 힘을 받으니 벽 4겹 이상, 채움 40퍼센트 이상으로 해요. "
         "지레는 앞면을 바닥에 놓고 둥근 통이 위로 서게 뽑아요. 꼬치 굵기가 가게마다 달라서 먼저 시험 조각으로 구멍을 골라요. "
         "다 끼운 뒤에는 지레를 앞으로 잡아당기지 마세요. 핀 머리를 큰 구멍으로 빼면 지레가 크랭크에서 떨어져요.",
)


# ═════════════════ 그림 ═════════════════
def crank2d(th):
    return affinity.translate(affinity.rotate(crank_plan(), th, origin=(0, 0)), CX, CY)


def lever2d(a):
    return affinity.translate(affinity.rotate(lever_cut_plan(), a - 180.0, origin=(0, 0)), PX, PY)


def tail_end(a):
    """꼬리 끝(받침축에서 TAIL_L)"""
    return pol(TAIL_L, a + 180.0, (PX, PY))


def _tail_path(f, color, dash="4 3"):
    th0, th1, up, dn, half = phases()
    a0, a1 = arm_deg(th0), arm_deg(th1)
    pts = []
    n = 24
    for i in range(n + 1):
        pts.append(pol(TAIL_L, a0 + 180.0 + (a1 - a0 if abs(a1 - a0) < 180 else a1 - a0 - 360 * np.sign(a1 - a0)) * i / n, (PX, PY)))
    f.polyline(pts, color, 1.0, dash)


def draw():
    C = K.D.C
    th = TH0
    a = arm_deg(th)
    px, py = pin_xy(th)
    th0, th1, up, dn, half = phases()
    # ───── 조립 그림 ─────
    f = K.Fig(800, 800)
    f.at(383, 790, 4.4)
    f.text(20, 28, f"{NO:03d} 조립 — 뒤판 정면도(구멍 이름 = 꽂는 자리)", "h", "start", px=True)
    f.board(cols=("D", "S"), rows=(3, 15))
    f.path(circ(R_C, (CX, CY), 96), "none", C["dim"], 0.8, 1.0, "3 3")
    f.path(crank2d(th), "#fde68a", C["part_s"], 1.2)
    f.path(crank2d(th), "url(#hp2)", "none", 0, 1.0)
    f.printed(lever2d(a), 0.9)
    f.path(circ(PIN_D / 2, (px, py), 32), "none", C["part_s"], 0.8, 1.0, "2 1.5")
    f.path(circ(HEAD_R, (px, py), 48), "#fde68a", C["part_s"], 1.1, 0.95)
    f.path(circ(HEAD_R, (px, py), 48), "url(#hp2)", "none", 0, 1.0)
    f.path(Point(px, py).buffer(K.SKEWER_D / 2, 24), "#c8a165", C["part_s"], 1.0)
    _tail_path(f, C["dim"])
    for t_ in (th0, th1):
        f.path(Point(*tail_end(arm_deg(t_))).buffer(3.0, 16), "#ffffff", C["dim"], 1.0)
    f.skewer_end(CX, CY, name=HC, dy=-12.5)
    f.skewer_end(PX, PY, name=HP, dy=-12.5)
    f.arc_arrow(CX, CY, 36.0, 200, 290)
    e0, e1 = tail_end(arm_deg(th0)), tail_end(arm_deg(th1))
    f.label(px, py + 6, px - 3, py + 24, "핀 머리 + 손잡이 꼬치", "end")
    f.label(CX + R_C / 2 * math.cos(th * DEG), CY + R_C / 2 * math.sin(th * DEG), CX - 36, CY + 6, "크랭크", "end")
    f.label(PX + 5, PY - 7, 12, 62, "홈 지레(받침축 둘레로 흔들림)", "start")
    f.label(*e1, e1[0] - 3, e1[1] + 14, "꼬리 끝(위): 천천히 올라가요", "end")
    f.label(*e0, e0[0] - 2, e0[1] - 16, "꼬리 끝(아래): 빨리 내려와요", "end")
    f.label(CX + R_C * math.cos(300 * DEG), CY + R_C * math.sin(300 * DEG), CX + 22, CY - 62, "핀이 도는 길(점선)", "start")
    K.notes(f, 690, [
        "● 파란 글자 = 꼬치를 꽂는 구멍 이름. 주황 빗금 = 출력 부품(노란 바탕 = 크랭크, 지레 뒤에 있어요). 갈색 동그라미 = 손잡이 꼬치 끝.",
        f"● 크랭크 축 {HC}(15 mm 꼬치), 지레 받침축 {HP}(25 mm 꼬치), 손잡이 {HAND_LEN} mm. 크랭크 반지름 {R_C:g} mm, 두 축 사이 {DIST:.0f} mm.",
        f"● 크랭크를 반시계로 돌리면 꼬리 끝은 {up:.0f}도 동안 천천히 올라가고 {dn:.0f}도 동안 빨리 내려와요(시간 비 {up / dn:.2f} 대 1). 시계로 돌리면 거꾸로예요.",
    ])
    a1 = f.save(f"{NO:03d}-assembly.svg", f"{NO:03d} 급속 귀환 크랭크(홈 지레) 조립 그림")

    # ───── 부품 그림 ─────
    g = K.Fig(900, 800)
    g.text(20, 28, f"{NO:03d} 부품 — 출력 2가지 + 꼬치 자르기 표", "h", "start", px=True)
    g.at(90, 170, 4.4)
    cp = crank_plan()
    g.printed(cp, 1.0)
    g.path(circ(PIN_D / 2, (R_C, 0.0), 32), "none", C["part_s"], 1.0, 1.0, "2 1.5")
    g.path(circ(HEAD_R, (R_C, 0.0), 48), "none", C["part_s"], 1.0, 1.0, "5 3")
    g.path(circ(K.FIT_D / 2, (R_C, 0.0), 24), "#ffffff", C["part_s"], 0.8)
    g.dimension(0, -13, R_C, -13, f"축에서 핀까지 {R_C:g}", (0, 13))
    g.label(R_C, 6.5, R_C + 8, 22, "핀(점선: 머리 지름 12)", "start")
    g.label(0, 6.5, -2, 22, "꼬치 구멍", "start")
    g.text(330, 190, "크랭크 — 1개", "t", "start", px=True)
    g.text(330, 212, "판 두께 4, 핀 지름 8, 머리 위에 손잡이 꼬치 구멍", "s", "start", px=True)
    # 지레
    g.at(560, 390, 4.4)
    g.printed(lever_cut_plan(), 1.0)
    g.dimension(-S_KEY, 16, 0, 16, f"받침축 구멍에서 큰 구멍 중심까지 {S_KEY:g}", (0, -6))
    g.dimension(0, -15, TAIL_L, -15, f"꼬리 막대 {TAIL_L:g}", (0, 13))
    g.label(0, 0, 10, 28, "받침축 구멍(뒤로 둥근 통)", "start")
    g.label(-45, -SLOT_W / 2, -40, -28, f"홈 폭 {SLOT_W:g}(핀이 미끄러져요)", "start")
    g.label(-S_KEY - 3, -KEY_R * 0.8, -S_KEY - 20, -30, f"큰 구멍 지름 {2 * KEY_R:g}(머리가 지나가요)", "start")
    g.text(40, 262, "홈 지레 — 1개", "t", "start", px=True)
    g.text(40, 284, "판 두께 4, 뒤로 난 둥근 통 높이 7.5, 폭 14", "s", "start", px=True)
    y0 = 560
    g.text(20, y0, "꼬치 자르기 표 (지름 5 mm 대나무 꼬치, 길이 mm)", "t", "start", px=True)
    rows = [f"{s['len']} mm {s['count']}개 — {s['use']}" + (f"  ({', '.join(s['at'])})" if s["at"] else "") for s in SKEWERS]
    K.notes(g, y0 + 22, rows)
    K.notes(g, y0 + 22 + 18 * len(rows) + 8, [
        f"멈춤 고리: 얇은 것(2 mm) {RINGS[2]}개 (공용 부품 000-ring2) — 크랭크 축 앞 1개, 받침축 앞 1개.",
        "사 올 것은 없어요. 자른 꼬치 끝은 사포로 다듬고, 뒤판 구멍에는 뒤에서 꼭 끼워요.",
        "출력 부품 개수: 크랭크 1, 홈 지레 1.",
        "크랭크는 판 뒷면을 바닥에 놓아 핀이 위로 서게, 지레는 앞면을 바닥에 놓아 둥근 통이 위로 서게 뽑아요.",
    ])
    a2 = g.save(f"{NO:03d}-parts.svg", f"{NO:03d} 급속 귀환 크랭크(홈 지레) 부품 그림")
    return [a1, a2, draw_steps()]


def draw_steps():
    th = TH0
    a = arm_deg(th)
    px, py = pin_xy(th)
    cr = crank2d(th)
    hd = circ(HEAD_R, (px, py), 48)
    lv = lever2d(a)
    base = [("뒤판", K.BOARD_T, "board")]
    stt = "꼬치 옆모습(왼쪽 뒤판, 오른쪽 앞)"
    steps = [
        dict(cap="15 mm 꼬치를 I9 구멍에 뒤에서 꼭 끼워요. 뒤로 2 mm 나오게 해요.", sk=[HC], stack=base, stack_title=stt),
        dict(cap="크랭크를 I9 꼬치에 끼우고, 얇은 고리를 끼워 꼭 밀어 붙여요. 핀과 머리가 앞으로 와요.",
             new=[cr, hd], sk_old=[HC], stack=base + [("크랭크", T_C, "new"), ("", 0.2, "gap"), ("고리2", 2, "ring")], stack_title=stt),
        dict(cap="지레의 큰 구멍을 핀 머리에 내려놓고 큰 구멍에서 긴 홈 쪽으로 밀어요. 핀이 홈 안에 들면 뒤로 튀어나온 둥근 통의 구멍이 N10 위에 와요.",
             new=[lv], old=[cr, hd], sk_old=[HC], arrows=[(PX + 40 * math.cos(a * DEG) - 12 * math.sin(a * DEG), PY + 40 * math.sin(a * DEG) + 12 * math.cos(a * DEG),
                      PX + 62 * math.cos(a * DEG) - 12 * math.sin(a * DEG), PY + 62 * math.sin(a * DEG) + 12 * math.cos(a * DEG))],
             stack=base + [("", 0.3, "gap"), ("뒤 통", Z_L0 - Z_LH, "new"), ("지레 판", Z_L1 - Z_L0, "new")], stack_title="N10 자리 옆모습"),
        dict(cap="25 mm 꼬치를 앞에서 둥근 통의 구멍에 넣어 N10 구멍에 꼭 끼워요. 앞에 얇은 고리를 끼워 지레에 밀어 붙여요.",
             old=[cr, hd, lv], sk=[HP], sk_old=[HC],
             stack=base + [("", 0.3, "gap"), ("지레", Z_L1 - Z_LH, "old"), ("", 0.3, "gap"), ("고리2", 2, "ring")], stack_title="N10 자리 옆모습"),
        dict(cap=f"30 mm 꼬치(손잡이)를 핀 머리 위 구멍에 {BITE:g} mm 가 들어가게 꼭 끼워요.",
             old=[cr, hd, lv], sk_old=[HC, HP], text=[(px, py + 9, "손잡이")]),
        dict(cap=f"손잡이를 잡고 크랭크를 반시계 방향으로 천천히 돌려요. 꼬리 끝이 {TAIL_LOW_TXT}에서 {TAIL_HIGH_H} 근처까지 천천히 올라가고 빨리 내려와요.",
             old=[cr, hd, lv], sk_old=[HC, HP], spin=[(CX, CY, 18, 20, 130)]),
        dict(cap="시계 방향으로도 돌려 봐요. 이번에는 꼬리 끝이 빨리 올라가고 천천히 내려와요.",
             old=[cr, hd, lv], sk_old=[HC, HP], spin=[(CX, CY, 18, 130, 20)]),
    ]
    return K.step_sheet(f"{NO:03d}-steps.svg", f"{NO:03d} 급속 귀환 크랭크(홈 지레) — 만드는 순서", steps,
                        cols=("D", "S"), rows=(3, 15), per_row=3, pw=290,
                        note=["주황 빗금 = 이번에 끼우는 부품, 회색 = 이미 끼운 부품, 갈색 점 = 이번에 꽂는 꼬치(파란 글자 = 구멍 이름)."])


def steps3d():
    S = {nm: m for nm, m in state(TH0)}
    st = {nm: m for nm, m in statics()}
    return dict(
        view=dict(az=-28, el=22, zoom=1.0),
        steps=[
            dict(text="꼬치를 잘라요(15 mm 1개, 25 mm 1개, 30 mm 1개). 15 mm 꼬치를 I9 구멍에 뒤에서 꼭 끼워요. 뒤로 2 mm 나오게 해요.",
                 add=[dict(kind="skewer", len=15, at=HC, solid=st["크랭크 축 꼬치"])]),
            dict(text="크랭크를 I9 꼬치에 끼워요. 핀과 머리가 앞으로 와요. 얇은 고리(2 mm)를 끼워 크랭크에 꼭 밀어 붙여요.",
                 add=[dict(kind="print", file="100-crank.stl", solid=S["크랭크"]), dict(kind="ring", t=2, solid=st["크랭크 축 고리"])]),
            dict(text="지레의 큰 구멍을 핀 머리에 내려놓고 큰 구멍에서 긴 홈 쪽으로 밀어 핀이 홈 안에 들어가게 해요. 지레 뒤로 튀어나온 둥근 통의 구멍이 N10 구멍 위에 오게 해요.",
                 add=[dict(kind="print", file="100-lever.stl", solid=S["지레"])]),
            dict(text="25 mm 꼬치를 앞에서 둥근 통의 구멍에 넣어 N10 구멍에 꼭 끼워요. 뒤로 2 mm 나오게 하고, 앞에 얇은 고리를 끼워 지레에 밀어 붙여요.",
                 add=[dict(kind="skewer", len=25, at=HP, solid=st["받침축 꼬치"]), dict(kind="ring", t=2, solid=st["받침축 고리"])]),
            dict(text=f"30 mm 꼬치(손잡이)를 핀 머리 위의 구멍에 {BITE:g} mm 가 들어가게 꼭 끼워요.",
                 add=[dict(kind="skewer", len=HAND_LEN, at="손잡이", solid=S["손잡이 꼬치"])]),
            dict(text=f"손잡이를 잡고 크랭크를 반시계 방향으로 천천히 돌려요. 지레 꼬리 끝이 {TAIL_LOW_TXT}에서 {TAIL_HIGH_H} 구멍 근처까지 천천히 올라가고 빨리 내려와요. 뒤판 구멍 줄을 기준으로 꼬리 끝을 따라가 봐요.", add=[]),
            dict(text="시계 방향으로도 돌려 봐요. 이번에는 꼬리 끝이 빨리 올라가고 천천히 내려와요.", add=[]),
        ])
