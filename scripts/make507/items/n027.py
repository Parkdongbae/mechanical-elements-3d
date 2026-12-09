# 027 다중 기어 — 롤러 3개 달린 작은 삼각 판(구동)이 큰 바퀴 살 6개의 홈(지름 3줄) 속을 굴러, 큰 바퀴를 같은 방향·절반 빠르기로 고르게 돌린다.
# 설계표: docs/mm507-sheets/027.md 의 「검증 후 수정」(카르단 직선 운동): 작은 판의 축은 큰 바퀴 중심에서 롤러 원 반지름 a 만큼 떨어져 있고,
# 그러면 롤러 원이 큰 바퀴 중심을 지나 롤러 k 는 늘 큰 바퀴 각 θ/2 + k·60° 의 지름(홈) 위에 있다 → 큰 바퀴 = θ/2(같은 방향, 일정).
# 여기서는 a = 16(2칸). 롤러 = 상자의 마찰 없는 핀(작은 판 구멍에서 돌며 홈 벽을 따라 구름).
# 받침: 7×11 틀(뒤, 긴 변을 아래로 세움) 윗변 5번 = 큰 바퀴 축, 앞 L 빔 3×5(틀 아랫변 5번·7번에 8칸 축 두 개 + 부시로 띄움)의
# 긴 팔 끝 구멍 = 작은 판 축(큰 바퀴 축 바로 아래 2칸).
# 큰 바퀴 축은 뒤에서만 들어와 바퀴 뒤층에서 끝난다(롤러가 큰 바퀴 한가운데를 지나가므로). 작은 판 축은 앞 L 빔이 받친다.
# 틀 구멍(holes.py, Studio 자료 39794): 7×11 틀은 네 변 홀수 번만 틀 면에 수직(세운 틀에서 앞뒤)으로 뚫려 있다.
# 전에는 윗변 6번(옆 구멍)에 큰 바퀴 축을 꽂았으므로 바퀴를 윗변 5번으로 한 칸 옮겼다. 그러면 틀 가운데가 아니어서 앞 11칸 빔을
# 양옆(왼변·오른변 5번)에 대칭으로 띄울 수 없고, 옆 띄움 축은 큰 바퀴에 닿는다. 그래서 L 빔 하나를 아랫변 5번·7번 띄움 축에 걸었다.
# 세운 틀이 8 mm 모서리로만 서면 앞으로 넘어지므로, 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔 둘을 앞뒤로 눕혀 발로 단다.
import math
from functools import lru_cache

import common as CM
import holes as HOL
import parts as P
import solids as SO
from draw import *  # noqa: F401,F403

NO = 27
NAME = "다중 기어"

A = 2 * STUD                 # 16: 두 축 사이 = 롤러 원 반지름
PIN_R = 2.4                  # 레고 핀(롤러) 반지름
SW = 5.5                     # 홈 폭(롤러 4.8 + 0.7)
SPOKE = 2.2                  # 홈 양옆 살 두께
R_SLOT = 2 * A + SW / 2      # 홈 끝(반원) 바깥 34.75
RIM = 2.5
R = R_SLOT + RIM             # 큰 바퀴 반지름 37.25
T_BACK, T_SLOT = 9.0, 7.8    # 뒤층(막힌 십자 구멍), 홈 층
HOLE_TOP = 8.0               # 십자 구멍 깊이(뒤층 바닥에서) — 위 1 mm 는 막힘
R_PLATE_TIP = A + P.PIN_D / 2 + 2.1   # 작은 판 끝 반지름
T_PLATE = 7.8

# 자리(틀 왼쪽 아래 구멍이 (0,0), 윗변 y = 48, 앞에서 본 가로 x·세로 y, 앞쪽 z)
FRAME = HOL.Frame("frame7x11", at=(0.0, 0.0, HOL.THICK / 2), i="+y", j="+x")   # 세운 7×11 틀(긴 변이 x 0~80, 뒷면 z 0 ~ 앞면 z 8), 구멍 축 z
LT = HOL.THICK                       # 레고 틀·빔 두께 8
W_XY = (4 * STUD, 6 * STUD)          # 큰 바퀴: 윗변 5번 (32, 48)
D_XY = (4 * STUD, 4 * STUD)          # 작은 판: L 빔 긴 팔 끝 구멍 (32, 32)
STAND = [(4 * STUD, 0.0), (6 * STUD, 0.0)]   # 띄움 축: 틀 아랫변 5번·7번 = L 빔 모서리 구멍·짧은 팔 끝 구멍
LB = dict(end=D_XY, corner=STAND[0], tip=STAND[1])   # L 빔 3×5: 긴 팔(5구멍) 끝 → 모서리 → 짧은 팔 끝
FOOT_X = (1 * STUD, 9 * STUD)        # 발 핀: 아랫변 2번·10번(위아래로 뚫린 옆 구멍)
FOOT_Z = (FRAME.at[2] - STUD, FRAME.at[2] + 5 * STUD)   # 7칸 빔(발) 끝 구멍 z: 틀 가운데 면의 핀이 앞에서 6번째 구멍, 앞으로 5칸
RIM_Y = -STUD / 2                    # 틀 아랫변 바깥 모서리 y −4
FOOT_Y = RIM_Y - LT / 2              # 발 빔 가운데 높이 −8 (책상 −12)
DESK = RIM_Y - LT
BUSH_R = 3.6

# 앞뒤 자리(틀 뒷면 z = 0)
Z_WHEEL = T + 0.6                    # 큰 바퀴 뒷면 8.4
Z_PLATE = Z_WHEEL + T_BACK + T_SLOT + 0.8     # 작은 판 뒷면 26.0
Z_BEAM = LT + 3 * STUD + STUD / 2    # 앞 L 빔 뒷면 36 (틀 앞면 8 + 부시 3 + 반 부시 1)
# 축 위 차례(z 구간)
AX3_Z = (-STUD, -STUD + 3 * STUD)    # 큰 바퀴 축 3칸: 뒤 부시 −8~0, 틀, 바퀴 뒤층 속에서 끝(16)
AX8_Z = (-STUD, -STUD + 8 * STUD)    # 띄움 축 8칸: −8 ~ 56
ST_STACK = [("bush", -STUD, 0.0), ("bush", LT, LT + STUD), ("bush", LT + STUD, LT + 2 * STUD), ("bush", LT + 2 * STUD, LT + 3 * STUD),
            ("half_bush", LT + 3 * STUD, Z_BEAM), ("bush", Z_BEAM + LT, Z_BEAM + LT + STUD)]
AX5_Z = (Z_PLATE, Z_PLATE + 5 * STUD)   # 작은 판 축 5칸: 작은 판 뒷면 ~ 66
D_BUSH = (Z_BEAM + LT, Z_BEAM + LT + STUD)
D_G12 = (D_BUSH[1], D_BUSH[1] + STUD)


def _pol(r, a):
    return (r * math.cos(math.radians(a)), r * math.sin(math.radians(a)))


# ── 큰 바퀴 ──────────────────────────────────────────
@lru_cache(None)
def slots():
    """지름 3줄(홈 6개), 끝은 반원"""
    return unary_union([LineString([_pol(2 * A, 60 * j), _pol(2 * A, 60 * j + 180)]).buffer(SW / 2, 32) for j in range(3)])


@lru_cache(None)
def wedges():
    """살 사이 쐐기 구멍 6개(판화처럼)"""
    out = []
    band = unary_union([LineString([_pol(R, 60 * j), _pol(R, 60 * j + 180)]).buffer(SW / 2 + SPOKE, 32) for j in range(3)])
    ann = Point(0, 0).buffer(R - RIM, 180).difference(Point(0, 0).buffer(13.0, 90))
    for j in range(6):
        sec = Polygon([(0, 0), _pol(60, 60 * j), _pol(60, 60 * j + 30), _pol(60, 60 * j + 60)])
        out.append(ann.intersection(sec).difference(band).buffer(-0.8).buffer(0.8))
    return unary_union(out)


def back_plan():
    return Point(0, 0).buffer(R, 180).difference(wedges())


def slot_plan():
    return back_plan().difference(slots())


def _wheel():
    return CM.layers([(back_plan().difference(P.cross_hole()), 0, HOLE_TOP), (back_plan(), HOLE_TOP - 0.01, T_BACK),
                      (slot_plan(), T_BACK - 0.01, T_BACK + T_SLOT)])


# ── 작은 삼각 판 ─────────────────────────────────────
@lru_cache(None)
def plate_body():
    tips = [Point(*_pol(A, 90 + 120 * k)).buffer(R_PLATE_TIP - A, 64) for k in range(3)]
    hub = Point(0, 0).buffer(7.0, 64)
    arms = [LineString([(0, 0), _pol(A, 90 + 120 * k)]).buffer(5.0, 32) for k in range(3)]
    return unary_union(tips + arms + [hub])


def plate_plan():
    holes = [P.round_hole(*_pol(A, 90 + 120 * k)) for k in range(3)]
    return plate_body().difference(unary_union(holes + [P.cross_hole()]))


PARTS = [
    dict(file="027-slot-wheel.stl", label="큰 바퀴(살 6개에 홈, 뒤층에 막힌 십자 구멍)", count=1, make=_wheel, probe=[(0, 0), (1.8, 0), (0, 1.8), (-1.8, 0), (0, -1.8)]),
    dict(file="027-roller-plate.stl", label="작은 삼각 판(롤러 핀 구멍 3개)", count=1, make=lambda: CM.prism(plate_plan(), 0, T_PLATE), probe=None),
]

GUIDE = dict(
    principle="작은 삼각 판의 세 끝에 롤러(핀)가 있고, 롤러는 큰 바퀴 살의 홈 속에 들어가 있어요. 작은 판의 축이 큰 바퀴 중심에서 롤러 원 반지름만큼 떨어져 있어서, "
              "롤러가 지나는 원이 큰 바퀴 한가운데를 지나요. 그러면 롤러는 늘 큰 바퀴의 지름(홈)을 따라 곧게 오가고, 큰 바퀴는 같은 방향으로 꼭 절반 빠르기로 고르게 돌아요. "
              "톱니 대신 구르는 롤러가 홈 벽을 밀어서 미끄럼이 적어요.",
    lego=[("frame7x11", 1, "뒤판(긴 변을 아래로 세움)"), ("pin", 2, "발"), ("beam7", 2, "발(틀 밑에 앞뒤로)"), ("lbeam_azure", 1, "앞 받침(작은 판 축)"),
          ("axle8", 2, "띄움 축"), ("axle3", 1, "큰 바퀴 축"), ("axle5", 1, "작은 판 축"),
          ("pin_free", 3, "롤러"), ("bush", 12), ("half_bush", 2), ("gear12", 1, "손잡이")],
    steps=[
        "작은 삼각 판의 둥근 구멍 3개에 마찰 없는 핀(연회색)을 뒤로 나오게 꽂아요. 이 핀이 롤러예요(구멍 속에서 돌아요).",
        "7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 아랫변·윗변 구멍은 왼쪽부터 1~11번이고, 홀수 번만 앞뒤로 뚫린 구멍이에요. "
        "아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 끼워 발로 써요(앞쪽으로 길게).",
        "3칸 축(노랑)을 뒤에서 부시 → 윗변 5번 → 큰 바퀴(홈이 앞) 순으로 꽂아요. 축 끝이 바퀴 뒤층 속에서 멈춰요.",
        "띄움 축 2개: 8칸 축(검정)을 뒤에서 부시 → 틀 아랫변 5번(7번) → 부시 3개 + 반 부시 1개 순으로 꽂아요.",
        "5칸 축(연회색)에 작은 판을 끼우고, 롤러 3개를 큰 바퀴의 홈 3개에 넣어요. 그 앞에 L 빔(하늘색)을 모서리 구멍이 아랫변 5번 띄움 축에, 짧은 팔 끝 구멍이 7번 띄움 축에, "
        "긴 팔 끝 구멍이 5칸 축에 끼게 덮어요. 띄움 축 앞 끝에 부시, 5칸 축 앞에 부시와 12이 기어 손잡이를 끼우고 돌려 봐요(작은 판 축은 큰 바퀴 축보다 2칸 아래).",
    ],
    ask=["손잡이(작은 판)를 한 바퀴 돌리면 큰 바퀴는 얼마나, 어느 방향으로 돌까요? 큰 바퀴의 빨리 도는 때와 느린 때가 있나요?",
         "롤러 하나만 따라가 봐요. 큰 바퀴 위에서 롤러는 어떤 길을 지나가나요? 한가운데를 지날 때 그 롤러는 큰 바퀴를 밀고 있을까요?"],
    note="큰 바퀴는 뒤층(막힌 십자 구멍 쪽)을 바닥에 두고 뽑아요(위가 홈 층). 십자 구멍 위 1 mm 가 막혀 있어 축이 앞으로 나오지 않아요. 작은 판은 그대로 눕혀 뽑아요. 지지대는 필요 없어요.",
    common=[],
    simplify=["설계표의 「검증 후 수정」대로, 바깥에서 무는 제네바가 아니라 롤러 셋이 늘 홈 셋에 들어가 있는 2 : 1 구동으로 만들었어요(판화의 배치).",
              "롤러는 너트 달린 핀 대신 상자의 마찰 없는 핀이에요. 판 구멍 속에서 돌아 홈 벽을 따라 굴러요.",
              "작은 판 축은 큰 바퀴 앞을 지나야 해서(뒤쪽은 도는 큰 바퀴가 막음) 앞에 L 빔을 띄워 받쳤어요. 틀 구멍이 홀수 번만 앞뒤로 뚫려 있어 큰 바퀴를 틀 가운데(6번)가 아닌 5번에 달고, "
              "L 빔은 아랫변 5번·7번 띄움 축에 걸었어요. 책에는 받침이 그려져 있지 않아요.",
              "세운 틀이 넘어지지 않게 틀 밑에 7칸 빔 두 개를 발로 달았어요.",
              "손잡이(12이 기어)는 책에 없는 것을 더했어요."],
)


# ── 계산 ─────────────────────────────────────────────
def rollers_world(theta):
    """작은 판 각 θ(반시계, 롤러 0 이 θ = 0 에서 위 = 큰 바퀴 중심)일 때 롤러 중심(큰 바퀴 중심 기준)"""
    dx, dy = D_XY[0] - W_XY[0], D_XY[1] - W_XY[1]
    return [(dx + A * math.cos(math.radians(theta + 90 + 120 * k)), dy + A * math.sin(math.radians(theta + 90 + 120 * k))) for k in range(3)]


def _inside(phi, theta, tol=0.0):
    """큰 바퀴 각 φ 에서 롤러 셋(반지름 PIN_R)이 모두 홈 안에 있는지, 가장 가까운 거리"""
    sl = rot(slots(), phi)
    out = sl.exterior if hasattr(sl, "exterior") else None
    dmin = 9e9
    ok = True
    for x, y in rollers_world(theta):
        c = Point(x, y)
        if not sl.buffer(1e-9).contains(c.buffer(PIN_R, 32)):
            ok = False
        dmin = min(dmin, sl.boundary.distance(c) - PIN_R)
    return ok, dmin


def play_window(theta, phi0):
    """θ 에서 큰 바퀴가 놀 수 있는 각 범위(φ0 둘레)"""
    res = []
    for s in (1, -1):
        lo, hi = 0.0, 6.0
        for _ in range(18):
            m = (lo + hi) / 2
            if _inside(phi0 + s * m, theta)[0]:
                lo = m
            else:
                hi = m
        res.append(lo)
    return res


@lru_cache(None)
def sweep(n=144):
    """작은 판 두 바퀴: [(θ, 홈 안 여부, 홈 벽까지 최소, 롤러의 큰 바퀴 중심 거리)]"""
    out = []
    for i in range(n + 1):
        th = 720.0 * i / n
        ok, d = _inside(th / 2, th)
        rr = max(math.hypot(x, y) for x, y in rollers_world(th))
        out.append((th, ok, d, rr))
    return tuple(out)


# ── 레고·출력 부품 입체(겹침 검사·단계 그림용, 틀 좌표: x 가로, y 세로, z 앞) ──
def wheel_at(theta=0.0):
    return _wheel().rotate((0, 0, theta / 2)).translate((W_XY[0], W_XY[1], Z_WHEEL))


def plate_at(theta=0.0):
    dx, dy = D_XY
    return CM.prism(plate_plan(), 0, T_PLATE).rotate((0, 0, theta)).translate((dx, dy, Z_PLATE))


PIN_Z = (Z_PLATE + T_PLATE - 2 * STUD, Z_PLATE + T_PLATE)   # 롤러 핀: 작은 판 앞면에서 뒤로 16


def rollers_xy(theta=0.0):
    return [(x + W_XY[0], y + W_XY[1]) for x, y in rollers_world(theta)]


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향) — 세운 틀이라 앞뒤 = z, 아랫변 옆 구멍(위아래) = y"""
    return [("큰 바퀴 축(3칸)", ("윗변", 5), "z"), ("띄움 축(8칸) 5번", ("아랫변", 5), "z"), ("띄움 축(8칸) 7번", ("아랫변", 7), "z"),
            ("발 핀 2번", ("아랫변", 2), "y"), ("발 핀 10번", ("아랫변", 10), "y")]


def _zc(xy, z0, z1, r, r_in=0.0):
    return SO.tube((*xy, z0), (*xy, z1), r, r_in) if r_in else SO.cylinder((*xy, z0), (*xy, z1), r)


def lbeam_solid():
    """L 빔 3×5(z Z_BEAM ~ +8): 긴 팔 (32, 32)→(32, 0), 짧은 팔 (32, 0)→(48, 0), 구멍 z 방향"""
    (ex, ey), (cx, cy), (tx, ty) = LB["end"], LB["corner"], LB["tip"]
    z0, z1 = Z_BEAM, Z_BEAM + LT
    m = SO.box((cx - 3.6, cy - 3.6, z0), (ex + 3.6, ey + 3.6, z1)) + SO.box((cx - 3.6, cy - 3.6, z0), (tx + 3.6, ty + 3.6, z1))
    for k in range(5):
        m = m - _zc((ex, ey - STUD * k), z0 - 1, z1 + 1, 2.45)
    for k in (1, 2):
        m = m - _zc((cx + STUD * k, cy), z0 - 1, z1 + 1, 2.45)
    return m


def foot_solid(x):
    z0, z1 = FOOT_Z
    m = SO.box((x - 3.6, DESK, z0 - 3.6), (x + 3.6, RIM_Y, z1 + 3.6))
    for k in range(7):
        z = z0 + STUD * k
        m = m - SO.cylinder((x, DESK - 1, z), (x, RIM_Y + 1, z), 2.45)
    return m


@lru_cache(None)
def solids():
    zf = FRAME.at[2]
    out = [("틀", SO.frame(FRAME)), ("L 빔", lbeam_solid())]
    out += [(f"발 핀 x{x:.0f}", SO.cylinder((x, RIM_Y - LT, zf), (x, RIM_Y + LT, zf), 2.4)) for x in FOOT_X]
    out += [(f"발 7칸 빔 x{x:.0f}", foot_solid(x)) for x in FOOT_X]
    out += [("큰 바퀴 축", _zc(W_XY, *AX3_Z, 2.4)), ("큰 바퀴 축 뒤 부시", _zc(W_XY, -STUD, 0.0, 3.6, 2.45))]
    for sx, sy in STAND:
        out.append((f"띄움 축 x{sx:.0f}", _zc((sx, sy), *AX8_Z, 2.4)))
        for k, z0, z1 in ST_STACK:
            out.append((f"띄움 축 x{sx:.0f} {k} z{z0:.0f}", _zc((sx, sy), z0, z1, 3.6 if k == "bush" else 3.0, 2.45)))
    out += [("작은 판 축", _zc(D_XY, *AX5_Z, 2.4)), ("작은 판 축 부시", _zc(D_XY, *D_BUSH, 3.6, 2.45)),
            ("12이 기어 손잡이", _zc(D_XY, *D_G12, 6.5, 2.45))]
    out += [(f"롤러 핀 {k + 1}", _zc(p, *PIN_Z, 2.4)) for k, p in enumerate(rollers_xy(0.0))]
    out += [("큰 바퀴", wheel_at(0.0)), ("작은 삼각 판", plate_at(0.0))]
    return out


ALLOWED = {("큰 바퀴 축", "큰 바퀴"), ("작은 판 축", "작은 삼각 판")}   # 축이 제 십자 구멍에 들어감


def overlaps():
    sol = solids()
    bad, worst, n = [], 0.0, 0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            (a, ma), (b, mb) = sol[i], sol[j]
            if (a, b) in ALLOWED or (b, a) in ALLOWED:
                continue
            v, hit = SO.overlap(ma, mb)
            n += 1
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, n


def check():
    sw = sweep()
    allin = all(r[1] for r in sw)
    dmin = min(r[2] for r in sw)
    rmax = max(r[3] for r in sw)
    # 큰 바퀴를 홈이 놓아 주는 만큼만 돌게 하면(노는 폭의 가운데를 따라감): 평균 빠르기 비
    plays = [play_window(th, th / 2) for th in np.arange(0, 360.0, 15.0)]
    pmax = max(a + b for a, b in plays)
    mid = [(th, th / 2 + (a - b) / 2) for th, (a, b) in zip(np.arange(0, 360.0, 15.0), plays)]
    dev = max(abs(m - th / 2) for th, m in mid)
    ratio = (mid[-1][1] - mid[0][1]) / (mid[-1][0] - mid[0][0])
    # 걸린 롤러 수(큰 바퀴 지름 위에 있고 중심에서 1 mm 넘게 떨어져 미는 것)
    pushing = []
    for th in np.arange(0, 360.0, 5.0):
        pushing.append(sum(1 for x, y in rollers_world(th) if math.hypot(x, y) > 1.0))
    stand_gap = min(math.hypot(x - W_XY[0], y - W_XY[1]) for x, y in STAND) - BUSH_R - R
    plate_gap = min(math.hypot(x - D_XY[0], y - D_XY[1]) for x, y in STAND) - BUSH_R - R_PLATE_TIP
    floor = T_BACK - HOLE_TOP
    pin_room = (Z_PLATE - (Z_WHEEL + T_BACK + T_SLOT)) + T_SLOT - T
    w_rim = R - R_SLOT
    w_plate = min_wall(plate_plan())
    bad_ov, worst_ov, nov = overlaps()
    low = min(W_XY[1] - R, D_XY[1] - R_PLATE_TIP)
    return [
        FRAME.check_row(inserts()),     # 틀 면에 수직으로 꽂는 축은 앞뒤 구멍에, 발 핀은 위아래로 뚫린 옆 구멍에(holes.py)
        ("레고·출력 부품끼리 겹치지 않음", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³(틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("L 빔 구멍 자리: 긴 팔 끝 = 작은 판 축, 모서리·짧은 팔 끝 = 띄움 축", D_XY[1] - STAND[0][1] == 4 * STUD and STAND[1][0] - STAND[0][0] == 2 * STUD,
         f"작은 판 축 {D_XY} → 모서리 {STAND[0]} (4칸) → 짧은 팔 끝 {STAND[1]} (2칸)"),
        ("발: 7칸 빔 둘이 틀 앞뒤로 받침(앞으로 더 길게), 큰 바퀴·작은 판 ~ 책상", FOOT_Z[1] + 3.6 >= D_G12[0] - 10 and low > DESK + 10,
         f"발 z {FOOT_Z[0] - 3.6:.1f} ~ {FOOT_Z[1] + 3.6:.1f}(손잡이 z {D_G12[0]:.0f}~{D_G12[1]:.0f}), 가장 낮은 도는 부품 y {low:.1f} / 책상 {DESK:.0f}"),
        ("축 길이: 8칸 띄움 축 / 5칸 작은 판 축", AX8_Z[1] >= ST_STACK[-1][2] and AX5_Z[1] >= D_G12[1],
         f"띄움 축 끝 {AX8_Z[1]:.0f} ≥ 앞 부시 {ST_STACK[-1][2]:.0f}, 작은 판 축 끝 {AX5_Z[1]:.0f} ≥ 손잡이 {D_G12[1]:.0f}"),
        ("작은 판 두 바퀴 내내 롤러 셋이 모두 홈 안(큰 바퀴 = θ/2)", allin, f"144 자세, 홈 벽까지 가장 가까운 {dmin:.2f} mm"),
        ("빠르기 비: 작은 판 1 바퀴에 큰 바퀴 1/2 바퀴, 같은 방향", abs(ratio - 0.5) < 0.005, f"{ratio:+.4f} (홈이 놓아 주는 각 범위의 가운데를 따라감) → 한 바퀴에 {360 * ratio:.1f}°"),
        ("고르게 돎(홈이 허락하는 노는 폭의 가운데가 θ/2 에서 벗어남)", dev < 0.3, f"최대 {dev:.2f}°, 큰 바퀴가 노는 폭 최대 {pmax:.2f}°"),
        ("롤러가 가는 길: 큰 바퀴 중심 ~ 홈 끝", rmax <= 2 * A + 1e-6 and R_SLOT - rmax - PIN_R >= 0.3, f"중심에서 0 ~ {rmax:.1f} mm(홈 끝 반원까지 {R_SLOT - rmax - PIN_R:.2f} mm 남음)"),
        ("늘 롤러 둘 이상이 밈(한가운데를 지나는 롤러 하나는 쉼)", min(pushing) >= 2, f"미는 롤러 {min(pushing)}~{max(pushing)}개"),
        ("띄움 축 부시 ~ 큰 바퀴 / 작은 판", stand_gap >= 1.0 and plate_gap >= 1.0, f"{stand_gap:.1f} / {plate_gap:.1f} mm"),
        ("큰 바퀴 축이 앞으로 안 나옴(십자 구멍 위 막힌 두께)", floor >= 0.8, f"{floor:.1f} mm, 3칸 축 끝은 바퀴 뒷면에서 {3 * STUD - STUD - T - 0.6:.1f} mm(구멍 깊이 {HOLE_TOP:.0f})"),
        ("롤러(핀) 끝 ~ 홈 바닥", pin_room >= 0.5, f"{pin_room:.1f} mm"),
        ("앞뒤 쌓기: 작은 판 앞면 ~ 앞 L 빔", Z_BEAM - (Z_PLATE + T_PLATE) >= 0.5, f"{Z_BEAM - (Z_PLATE + T_PLATE):.1f} mm (띄움 부시 3 + 반 부시 1 = 28 mm)"),
        ("살 두께: 홈 끝 ~ 테 / 홈 옆 살 / 작은 판", w_rim >= 2.0 and SPOKE >= 2.0 and w_plate >= 2.0, f"{w_rim:.1f} / {SPOKE:.1f} / {w_plate:.1f} mm"),
    ]


# ── 그림 ─────────────────────────────────────────────
def _scene(f, th, title):
    wx, wy = W_XY
    fr, bot, left, right, top = frame(11, 7, -wx, -wy)
    f.lego(fr, "frame7x11", 0.35, 0.9, dash="4 2")
    f.printed(rot(slot_plan(), th / 2), 0.95)
    f.path(rot(slots(), th / 2), "#ffffff", LC_STROKE, 0.8)
    dx, dy = D_XY[0] - wx, D_XY[1] - wy
    f.printed(mv(rot(plate_plan(), th), dx, dy), 0.55, "hp2", dash="3 2")
    for x, y in rollers_world(th):
        f.pin(x, y, "pin_free")
    lb = LineString([LB["end"], LB["corner"], LB["tip"]]).buffer(3.6, 16, join_style=2)
    f.lego(mv(lb, -wx, -wy), "lbeam_azure", 0.3, 0.9, dash="4 2")
    for x in FOOT_X:
        f.lego(box(x - wx - 3.6, DESK - wy, x - wx + 3.6, RIM_Y - wy), "beam7", 0.6, 0.9)
    for sx, sy in STAND:
        f.lego(Point(sx - wx, sy - wy).buffer(BUSH_R, 32), "bush", 0.9, 0.8)
        f.axle(sx - wx, sy - wy, 0, key="axle8")
    f.axle(dx, dy, th, key="axle5")
    hole_numbers(f, top, dy=5.6)
    hole_numbers(f, bot, dy=-5.6)
    f.arc_arrow(0, 0, R + 4, 60, 100)
    f.arc_arrow(dx, dy, 22, 200, 240)
    # 큰 바퀴 표시(홈 0 쪽 살 위)
    mx, my = _pol(R - 1.2, th / 2 + 30)
    f.path(Point(mx, my).buffer(1.4, 16), C["red"], C["red"], 0.6)
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * (wy + 12), title, "t", px=True)


def draw():
    out = []
    f = Fig(860, 540)
    f.text(20, 32, f"027 다중 기어 — 큰 바퀴(홈 6개) 1개, 작은 삼각 판 1개 뽑기", "h", "start", px=True)
    f.at(220, 230, 4.0)
    f.printed(slot_plan())
    f.path(slots(), "#ffffff", LC_STROKE, 0.8)
    f.path(P.cross_hole(), "none", C["red"], 1.0, dash="2 2")
    f.dimension(-R, -R - 5, R, -R - 5, f"지름 {2 * R:.1f}", (0, 15))
    f.label(*_pol(2 * A - 4, 0), R + 6, 24, f"홈 폭 {SW}(롤러 4.8)", "start", cls="s")
    f.label(*_pol(25, 30), R + 6, 34, "쐐기 구멍", "start", cls="s")
    f.text(0, R + 6, "앞(홈 층)에서 본 모습 — 십자 구멍(점선)은 뒤층에만", "s")
    f.at(620, 230, 4.0)
    f.printed(plate_plan(), 1.0, "hp2")
    cross_mark(f, 0, 0)
    for k in range(3):
        round_mark(f, *_pol(A, 90 + 120 * k))
    f.label(*_pol(A, 90), 18, 26, "롤러 핀 구멍(반지름 16)", "start", cls="s")
    f.text(0, -26, f"작은 삼각 판(두께 {T_PLATE})", "s")
    notes(f, 455, [
        f"큰 바퀴: 뒤층 {T_BACK:.0f} mm(십자 구멍 깊이 {HOLE_TOP:.0f}, 위 1 mm 막힘) + 홈 층 {T_SLOT} mm. 홈 3줄은 한가운데에서 만나요(롤러가 지나감).",
        f"롤러 원 반지름 = 두 축 사이 = {A:.0f} mm(2칸) → 롤러는 큰 바퀴 중심에서 0 ~ {2 * A:.0f} mm 사이를 홈 따라 오가요.",
        "뽑기: 큰 바퀴는 뒤층(넓은 바닥)을 아래로, 작은 판은 그대로. 지지대 없음.",
    ])
    out.append(f.save("027-parts.svg", "027 다중 기어 부품 그림"))

    f = Fig(860, 800)
    f.text(20, 32, "027 조립 — 앞에서 본 모습(뒤 틀·앞 빔은 점선, 작은 판은 비쳐 보이게)", "h", "start", px=True)
    f.at(275, 200, 2.7)
    _scene(f, 0.0, "θ = 0°: 롤러 하나가 큰 바퀴 한가운데")
    f.label(0, 0, -34, 54, "큰 바퀴 축: 틀 윗변 5번", "middle")
    f.label(D_XY[0] - W_XY[0], D_XY[1] - W_XY[1], -62, -38, "작은 판 축: L 빔 긴 팔 끝", "middle")
    f.at(650, 200, 2.7)
    _scene(f, 80.0, "작은 판 80° → 큰 바퀴 40°(같은 방향)")
    f.label(STAND[1][0] - W_XY[0], STAND[1][1] - W_XY[1], 42, -64, "띄움 축: 아랫변 5번·7번", "middle")
    y = notes(f, 405, [
        "층(뒤 → 앞): 7×11 틀(발: 7칸 빔 둘) → 큰 바퀴(뒤층·홈 층) → 작은 삼각 판(롤러 핀이 뒤로 나와 홈 속) → L 빔 → 부시·손잡이.",
        "띄움 축(아랫변 5번·7번): 8칸 축 — 뒤 부시, 틀, 부시 3개 + 반 부시 1개(28 mm), L 빔, 앞 부시.  큰 바퀴 축: 3칸 축(뒤 부시, 틀 윗변 5번, 바퀴 뒤층에서 끝남).",
        "작은 판 축: 5칸 축(작은 판, L 빔 긴 팔 끝, 부시, 12이 기어 손잡이). 손잡이를 반시계로 돌리면 큰 바퀴도 반시계로 절반 빠르기.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "큰 바퀴", "1개", back_plan()), ("print", "작은 삼각 판", "1개", plate_body())])
    out.append(f.save("027-assembly.svg", "027 다중 기어 조립 그림"))
    return out


LC_STROKE = "#7c2d12"
