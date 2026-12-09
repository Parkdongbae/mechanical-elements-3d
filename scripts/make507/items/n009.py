# 009 원뿔 풀리 변속 — 두 축에 같은 원뿔 풀리를 서로 거꾸로 꿰고 고무줄 벨트를 건다. 벨트를 원뿔 길이 방향으로 옮기면
# 위 원뿔에서 벨트가 닿는 반지름과 아래 원뿔의 반지름이 서로 반대로 바뀌어, 아래 축 빠르기가 끊김 없이 바뀐다.
# 설계표: docs/mm507-sheets/009.md (Ru(x) = 0.36 − 0.311·x, Rl(x) = 0.36 + 0.311·x — 두 반지름의 합이 늘 같다)
# 7×11 틀 두 개를 세워 마주 놓고(사이 64 mm), 왼변 11번(위 원뿔)·5번(아래 원뿔) 구멍에 축을 꿴다(축 사이 48).
# 벨트는 상자의 노랑 고무줄. 벨트가 원뿔 비탈을 타고 미끄러지지 않게, 오른변 7번 구멍의 길잡이 축에 꿴 「벨트 길잡이」
# (출력)의 창에 벨트 앞 가닥을 지나게 한다. 길잡이를 밀면 벨트가 따라 옮겨 간다.
# 틀 구멍(holes.py, Studio 자료 39794): 세운 7×11 틀은 네 변 홀수 번만 틀 면에 수직(축 방향)으로 뚫려 있다. 전에는 왼변 6번·오른변 8번
# (옆 구멍)에 축을 꿰었으므로 아래 원뿔을 왼변 5번(축 사이 40 → 48), 길잡이 축을 오른변 7번으로 옮겼다. 길잡이 축 잠금은 2칸 빔 대신
# L 빔 2×4(긴 팔 끝 십자 구멍 → 두 칸 위 둥근 구멍이 오른변 9번 핀)로 한다(이웃한 홀수 구멍은 16 mm 떨어져 있어서).
# 길잡이는 창을 조금 넓혀(가닥이 지나는 자리가 바뀜) 다시 뽑는다. 두 틀은 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀으로 단
# 11칸 빔 둘(발)로 잇는다 — 틀이 서 있고 두 틀 사이가 벌어지지 않는다.
# 원뿔은 넓은 쪽을 바닥에 세워 뽑는다(비탈 17°). 길잡이는 축 방향을 위로 세워 뽑는다(창 지붕은 45° 박공).
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import holes as HOL
import parts as P
import solids as SO
from draw import *  # noqa: F401,F403

NO = 9
NAME = "원뿔 풀리 변속"

# ── 배치(틀 정면에서 본 7×11 틀 좌표: 가로 x, 세로 y, 왼쪽 아래 구멍 (−24, 0)) ──
TOP = (-24.0, 80.0)        # 위 원뿔(돌리는 쪽) = 왼변 11번
BOT = (-24.0, 32.0)        # 아래 원뿔(따라 도는 쪽) = 왼변 5번
CC = TOP[1] - BOT[1]       # 축 사이 48
GUIDE_AX = (24.0, 48.0)    # 길잡이 축 = 오른변 7번
LOCK_PIN = (24.0, 64.0)    # 길잡이 축이 돌지 않게 L 빔을 잡는 핀 = 오른변 9번
GAP = 64.0                 # 두 틀 안쪽 면 사이(축 방향 z, 앞 틀 안쪽 면이 z=0)
HB = 4.0                   # 반 부시 두께
LT = HOL.THICK             # 레고 틀·빔 두께 8
# 세운 틀 두 개: 이 파일의 좌표(앞 틀을 앞에서 본 가로 x·세로 y, 축 방향 z)로 정함 — 구멍 축 = z(앞뒤), 아랫변 옆 구멍 = y(위아래)
FRAMES = {"앞": HOL.Frame("frame7x11", at=(-24.0, 0.0, -LT / 2)), "뒤": HOL.Frame("frame7x11", at=(-24.0, 0.0, GAP + LT / 2))}
LB_CORNER = (GUIDE_AX[0], GUIDE_AX[1] + 3 * STUD)   # L 빔 2×4: 긴 팔 끝(십자) = 길잡이 축, 셋째 구멍 = 잠금 핀, 넷째 = 모서리
LB_TIP = (LB_CORNER[0] - STUD, LB_CORNER[1])          # 짧은 팔 끝(틀 안쪽으로)
FOOT_X = (-2 * STUD, 2 * STUD)                        # 발 핀: 아랫변 2번·6번(위아래로 뚫린 옆 구멍)
FOOT_Z = (-LT / 2 - STUD, GAP + LT / 2)               # 11칸 빔(발) 끝 구멍 z: 앞 틀 가운데 면이 2번 구멍, 뒤 틀 가운데 면이 11번 구멍
RIM_Y = -STUD / 2                                     # 틀 아랫변 바깥 모서리 y −4
DESK = RIM_Y - LT                                     # 발 빔 밑면 = 책상 −12
AX12_Z = (-LT - 2 * STUD, GAP + LT)                   # 12칸 축: 앞 틀 바깥 부시·손잡이(2칸) ~ 뒤 틀 바깥면
AX11_Z = (-LT, GAP + 2 * LT)                          # 11칸 축(길잡이): 앞 틀 바깥면 ~ 뒤 틀 바깥 L 빔
FRONT_BUSH = (-LT - STUD, -LT)                        # 앞 틀 바깥 부시
FRONT_TIP = (-LT - 2 * STUD, -LT - STUD)              # 그 앞 20이 기어(위) / 2칸 빔(아래)

# ── 원뿔 ──
R_BIG, R_SMALL = 18.0, 6.0     # 벨트가 닿는 겉면 반지름(가장 굵은 자리·가장 가는 자리)
ZB0, ZB1 = 14.0, 50.0          # 벨트 자리 범위(틀 사이 z) — 길잡이가 원뿔 테에 닿지 않는 범위
Z0 = HB + 0.3                  # 원뿔 넓은 끝면 z(위 원뿔 기준)
HC = GAP - 2 * Z0              # 원뿔 길이 55.4
U0, U1 = ZB0 - Z0, ZB1 - Z0    # 원뿔 제 좌표(넓은 끝면에서)로 벨트 자리 3.7 ~ 51.7
KS = (R_BIG - R_SMALL) / (U1 - U0)   # 비탈 0.25
FL_H, FL_R = 2.0, 1.5          # 넓은 끝 테(높이, 겉면보다 큰 만큼)
LIP = 1.5                      # 가는 끝 턱(45° 아랫면)
BAND_R = 0.8                   # 고무줄 굵기의 반(단면 지름 약 1.6)
BAND_LOOP = math.pi * 33.0     # 노랑 고무줄 Ø33 둘레
END_X = 8.0                    # 양 끝 8 mm 만 십자 구멍, 가운데는 헐거운 둥근 구멍(축을 밀어 넣기 쉽게)
BORE = 5.5


def cone_r(u):
    """원뿔 제 좌표 u(넓은 끝면에서) → 겉면 반지름(벨트 자리 밖은 곧은 원기둥)"""
    return R_BIG - KS * (min(max(u, U0), U1) - U0)


def prof_r(prof, u):
    """단면에서 높이 u 의 가장 큰 반지름(테·턱 포함)"""
    seg = prof.intersection(box(0, u - 1e-6, 100, u + 1e-6))
    return seg.bounds[2] if not seg.is_empty else 0.0


def cone_profile():
    """반지름-높이 단면(x = 반지름, y = 높이). 넓은 끝이 바닥"""
    u_lip0 = HC - 2.0 - LIP          # 턱 아래 끝
    pts = [(0, 0), (cone_r(FL_H) + FL_R, 0), (cone_r(FL_H) + FL_R, FL_H - 0.5), (cone_r(FL_H), FL_H + FL_R - 0.5)]
    pts += [(cone_r(U0), U0), (cone_r(U1), U1)]
    pts += [(cone_r(u_lip0), u_lip0), (cone_r(u_lip0) + LIP, u_lip0 + LIP), (cone_r(u_lip0) + LIP, HC), (0, HC)]
    return Polygon(pts)


@lru_cache(None)
def cone_solid():
    body = CM.cross_section(cone_profile()).revolve(160)
    hole = CM.prism(P.cross_hole(), -1, END_X) + CM.prism(P.cross_hole(), HC - END_X, HC + 1)
    hole = hole + CM.prism(Point(0, 0).buffer(BORE / 2, 48), END_X - 0.01, HC - END_X + 0.01)
    return body - hole


def r_top(z):
    """틀 사이 z 에서 위 원뿔(넓은 끝이 앞 틀 쪽) 겉면 반지름"""
    return cone_r(z - Z0)


def r_bot(z):
    """아래 원뿔은 거꾸로(넓은 끝이 뒤 틀 쪽)"""
    return cone_r(GAP - Z0 - z)


# ── 벨트 길잡이 ──
FK_H = 10.0                    # 길잡이 높이(축 방향)
WIN_Z0, WIN_Z1 = 2.0, 5.5      # 창 아래·위(길잡이 바닥에서), 그 위는 45° 박공
WIN_Z1 = 5.3                   # 창 위(넓힌 창의 박공 꼭대기가 길잡이 윗면에서 1.85 mm 아래)
WIN_X0, WIN_X1 = -15.0, -9.3   # 창 가로 범위(틀 좌표 x) — 축 사이 48 에서 가닥이 지나는 x −13.3 ~ −11.0 에 맞춤
TIP_X = -17.0
ARM_Y = (49.5, 54.5)           # 팔 두께(틀 좌표 y) — 길잡이 축 위 1.5 ~ 6.5
HUB = (19.0, 29.0, 43.5, 52.5)  # 허브 x0, x1, y0, y1
BAND_Z_IN_FORK = (WIN_Z0 + WIN_Z1) / 2


def fork_profile():
    hub = box(HUB[0], HUB[2], HUB[1], HUB[3])
    arm = box(TIP_X, ARM_Y[0], HUB[0] + 1, ARM_Y[1])
    return unary_union([hub, arm]).difference(P.cross_hole(*GUIDE_AX))


def window_xz():
    w = WIN_X1 - WIN_X0
    return Polygon([(WIN_X0, WIN_Z0), (WIN_X1, WIN_Z0), (WIN_X1, WIN_Z1), (WIN_X0 + w / 2, WIN_Z1 + w / 2), (WIN_X0, WIN_Z1)])


@lru_cache(None)
def fork_solid():
    """틀 좌표 (x, y) 를 바닥면에, 축 방향 z 를 높이로 세운 모양(뽑는 자세)"""
    body = CM.prism(fork_profile(), 0, FK_H)
    win = CM.cross_section(window_xz()).extrude(20).translate((0, 0, -10))   # (x, z, y) 로 만든 뒤
    win = win.transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, 1, 0]], (0, sum(ARM_Y) / 2, 0)))
    return (body - win).translate((-GUIDE_AX[0], -GUIDE_AX[1], 0))


PARTS = [
    dict(file="009-cone.stl", label="원뿔 풀리(같은 것 2개, 하나는 거꾸로 꿰기)", count=2, make=cone_solid, probe=None),
    dict(file="009-belt-fork.stl", label="벨트 길잡이", count=1, make=fork_solid, probe=None),
]

GUIDE = dict(
    principle="위아래 원뿔은 같은 모양인데 서로 거꾸로 꿰여 있어요. 벨트를 오른쪽으로 옮기면 위 원뿔에서는 가는 곳, 아래 원뿔에서는 굵은 곳에 걸려서 "
              "아래 축이 느려지고, 왼쪽으로 옮기면 빨라져요. 벨트 자리를 조금씩 옮기는 만큼 빠르기도 조금씩(끊김 없이) 바뀌어요. "
              "두 반지름의 합이 늘 같아서 벨트 길이가 거의 같게 유지돼요.",
    lego=[("frame7x11", 2, "양쪽 받침(세움)"), ("axle12", 2, "원뿔 축"), ("axle11", 1, "길잡이 축"), ("half_bush", 4),
          ("bush", 2), ("gear20", 1, "손잡이"), ("beam2", 1, "빠르기 표시"), ("lbeam_yellow", 1, "길잡이 축 잠금"), ("pin", 5, "잠금 1 + 발 4"),
          ("beam11", 2, "발(두 틀을 이음)"), ("band_yellow", 1, "벨트")],
    steps=[
        "7×11 틀(자홍) 두 개를 짧은 변이 아래로 가게 세워 64 mm(8칸) 떨어지게 마주 놓아요. 틀 구멍은 홀수 번만 앞뒤로 뚫려 있어요. "
        "두 틀 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고, 11칸 빔(자홍) 두 개를 앞뒤로 눕혀 끼워 두 틀을 이어요(발). "
        "틀마다 왼변(아래에서 셈) 11번 = 위 원뿔 축, 5번 = 아래 원뿔 축, 오른변 7번 = 길잡이 축이에요.",
        "12칸 축(빨강)을 앞 틀 왼변 11번 → 반 부시 → 원뿔(넓은 끝이 앞) → 반 부시 → 뒤 틀 11번으로 꿰어요. 다른 12칸 축은 5번 구멍에, 원뿔을 거꾸로(넓은 끝이 뒤) 꿰어요.",
        "노랑 고무줄을 벨트 길잡이의 창에 먼저 꿰고, 두 원뿔에 걸어요. 고무줄 앞 가닥(오른쪽 가닥)이 창을 지나요.",
        "11칸 축(노랑)을 앞 틀 오른변 7번 → 길잡이 허브(십자 구멍, 팔이 왼쪽 위) → 뒤 틀 7번으로 꿰고, 뒤 틀 바깥에서 L 빔 2×4(노랑)의 긴 팔 끝 십자 구멍에 끼워요. "
             "긴 팔을 위로 세워 셋째 구멍을 핀(검정)으로 오른변 9번에 꽂아 길잡이 축이 돌지 않게 해요.",
        "위 축 앞 끝에 부시와 20이 기어(손잡이), 아래 축 앞 끝에 부시와 2칸 빔(빠르기 표시)을 끼워요. 손잡이를 돌리며 길잡이를 앞뒤로 밀어 아래 축 빠르기가 바뀌는지 봐요.",
    ],
    ask=["벨트를 위 원뿔의 굵은 쪽(앞)으로 옮기면 아래 축은 빨라질까요, 느려질까요? 손잡이 한 바퀴에 아래 축은 몇 바퀴 돌까요?",
         "기어를 바꿔 끼우는 변속과 무엇이 다를까요? 벨트를 아주 조금만 옮기면 빠르기는 어떻게 될까요?"],
    note="원뿔 2개는 넓은 끝을 바닥에 세워 뽑아요(비탈 17°, 가는 끝 턱 아래는 45° 라 지지대가 필요 없어요). 축을 밀어 넣기 쉽게 양 끝 8 mm 만 십자 구멍이에요. "
         "벨트 길잡이는 허브 구멍이 위아래로 서게(사진처럼 넓은 면이 바닥) 뽑아요. 창 지붕이 45° 박공이라 지지대가 필요 없어요.",
    common=[],
    simplify=["7×11 틀은 홀수 번 구멍만 앞뒤로 뚫려 있어서 아래 원뿔 축을 왼변 5번에 달았어요. 그래서 두 축 사이가 48 mm 예요. 길잡이 축은 오른변 7번, 잠금은 L 빔으로 9번에 걸어요.",
              "판화에는 벨트를 옮기는 장치가 없어요. 고무줄이 원뿔 비탈을 따라 미끄러지지 않게 벨트 길잡이(창이 난 팔)를 더했어요. 길잡이를 밀어 벨트 자리를 바꿔요.",
              "가죽 벨트 대신 상자의 노랑 고무줄을 써요. 고무줄은 늘어나므로, 곧은 원뿔에서 벨트 길이가 조금 달라지는 것(아래 검사 숫자)을 고무줄이 받아 줘요.",
              "원뿔 양 끝에 벨트가 빠지지 않게 낮은 테·턱을 붙였어요."],
)


# ═════════════ 조립 자리(겹침 검사·단계 그림용) ═════════════
# 이 파일의 좌표는 앞 틀을 앞에서 본 그림(가로 x 오른쪽, 세로 y 위)에 축 방향 z(앞 틀 → 뒤 틀)를 붙인 것이라 왼손 좌표다.
# 실제(오른손) 좌표로는 (x, y, z) → (x, z, y) 로 거울처럼 옮겨 읽는다(단계 그림 mNNN.py). 원뿔은 돌림 대칭이라 같지만,
# 길잡이는 실제로 「뽑을 때 윗면이 앞 틀 쪽」으로 끼워야 팔이 왼쪽 위로 간다 → 창(벨트 자리)은 길잡이 앞면에서 FK_H − BAND_Z_IN_FORK 안쪽.
BAND_SHOW = 32.0                 # 그림·겹침 검사의 벨트 자리 z


def fork_span(zb):
    """벨트 자리 zb 일 때 길잡이가 차지하는 z 구간(앞면, 뒷면)"""
    return zb - (FK_H - BAND_Z_IN_FORK), zb + BAND_Z_IN_FORK


def fork_at(zb=BAND_SHOW):
    """이 파일 좌표의 길잡이(실제 자세를 거울로 옮긴 것): 프로필 × z 구간, 창 박공 꼭대기가 앞(−z) 쪽"""
    z0, z1 = fork_span(zb)
    body = CM.prism(fork_profile(), z0, z1)
    win = Polygon([(x, z1 - zl) for x, zl in window_xz().exterior.coords])
    win = CM.cross_section(win).extrude(20).translate((0, 0, -10))   # (x, z, y) 로 만든 뒤
    win = win.transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, 1, 0]], (0, sum(ARM_Y) / 2, 0)))
    return body - win


def cone_at(top):
    """조립 자리의 원뿔: 위 = 넓은 끝이 앞(z Z0), 아래 = 거꾸로(넓은 끝이 뒤 z GAP − Z0)"""
    m = cone_solid()
    if top:
        return m.translate((TOP[0], TOP[1], Z0))
    return m.rotate((180, 0, 0)).translate((BOT[0], BOT[1], GAP - Z0))


def _zc(xy, z0, z1, r, r_in=0.0):
    return SO.tube((*xy, z0), (*xy, z1), r, r_in) if r_in else SO.cylinder((*xy, z0), (*xy, z1), r)


def _holes(m, pts, z0, z1):
    for x, y in pts:
        m = m - _zc((x, y), z0 - 1, z1 + 1, 2.45)
    return m


def foot_solid(x):
    """발 11칸 빔(눕힘, 구멍 위아래) — 앞 틀 아래 2번 구멍, 뒤 틀 아래 11번 구멍에 핀"""
    m = SO.box((x - 3.6, DESK, FOOT_Z[0] - 3.6), (x + 3.6, RIM_Y, FOOT_Z[1] + 3.6))
    for k in range(11):
        z = FOOT_Z[0] + STUD * k
        m = m - SO.cylinder((x, DESK - 1, z), (x, RIM_Y + 1, z), 2.45)
    return m


def lbeam_solid():
    """L 빔 2×4(뒤 틀 바깥): 긴 팔 길잡이 축 → 위로 3칸(모서리), 짧은 팔 모서리 → 왼쪽 1칸"""
    z0, z1 = GAP + LT, GAP + 2 * LT
    (gx, gy), (cx, cy), (tx, ty) = GUIDE_AX, LB_CORNER, LB_TIP
    m = SO.box((gx - 3.6, gy - 3.6, z0), (cx + 3.6, cy + 3.6, z1)) + SO.box((tx - 3.6, ty - 3.6, z0), (cx + 3.6, cy + 3.6, z1))
    return _holes(m, [(gx, gy + STUD * k) for k in range(4)] + [(tx, ty)], z0, z1)


def beam2_solid():
    """빠르기 표시 2칸 빔(아래 축 앞 끝, 둥근 구멍이 위)"""
    z0, z1 = FRONT_TIP
    m = SO.box((BOT[0] - 3.6, BOT[1] - 3.6, z0), (BOT[0] + 3.6, BOT[1] + STUD + 3.6, z1))
    return _holes(m, [BOT, (BOT[0], BOT[1] + STUD)], z0, z1)


def inserts(side):
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향) — 축은 앞뒤(z), 발 핀은 아랫변 옆 구멍에 위아래(y)"""
    out = [("위 원뿔 축(12칸)", ("왼변", 11), "z"), ("아래 원뿔 축(12칸)", ("왼변", 5), "z"), ("길잡이 축(11칸)", ("오른변", 7), "z"),
           ("발 핀", ("아랫변", 2), "y"), ("발 핀", ("아랫변", 6), "y")]
    return out + ([("잠금 핀(L 빔)", ("오른변", 9), "z")] if side == "뒤" else [])


@lru_cache(None)
def solids():
    out = [(f"{k} 틀", SO.frame(F)) for k, F in FRAMES.items()]
    for x in FOOT_X:
        out.append((f"발 11칸 빔 x{x:.0f}", foot_solid(x)))
        out += [(f"발 핀 {k} x{x:.0f}", SO.cylinder((x, RIM_Y - LT, F.at[2]), (x, RIM_Y + LT, F.at[2]), 2.4)) for k, F in FRAMES.items()]
    for nm, c in (("위", TOP), ("아래", BOT)):
        out += [(f"{nm} 12칸 축", _zc(c, *AX12_Z, 2.4)), (f"{nm} 앞 반 부시", _zc(c, 0.0, HB, 3.0, 2.45)),
                (f"{nm} 뒤 반 부시", _zc(c, GAP - HB, GAP, 3.0, 2.45)), (f"{nm} 앞 부시", _zc(c, *FRONT_BUSH, 3.6, 2.45)),
                (f"{nm} 원뿔", cone_at(nm == "위"))]
    out += [("20이 기어 손잡이", _zc(TOP, *FRONT_TIP, 10.8, 2.45)), ("2칸 빔(빠르기 표시)", beam2_solid()),
            ("11칸 축(길잡이)", _zc(GUIDE_AX, *AX11_Z, 2.4)), ("벨트 길잡이", fork_at()), ("L 빔(잠금)", lbeam_solid()),
            ("잠금 핀", _zc(LOCK_PIN, GAP, GAP + 2 * LT, 2.4))]
    return out


ALLOWED = {("위 12칸 축", "위 원뿔"), ("아래 12칸 축", "아래 원뿔"), ("11칸 축(길잡이)", "벨트 길잡이")}   # 축이 제 십자 구멍에 들어감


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


# ═════════════ 계산 ═════════════
def belt_len(r1, r2, c):
    """두 바퀴(반지름 r1, r2, 중심 사이 c)에 건 열린 벨트 길이"""
    b = math.asin((r1 - r2) / c)
    return 2 * math.sqrt(c * c - (r1 - r2) ** 2) + math.pi * (r1 + r2) + 2 * b * (r1 - r2)


def strand_x_at(y, r1, r2):
    """오른쪽(앞) 가닥이 높이 y 에서 지나는 x(벨트 가운데 선, 반지름 r + 굵기 반)"""
    r1, r2 = r1 + BAND_R, r2 + BAND_R
    b = math.asin((r1 - r2) / CC)                       # 가닥이 세로에서 기운 각
    p1 = (TOP[0] + r1 * math.cos(b), TOP[1] + r1 * math.sin(b))
    p2 = (BOT[0] + r2 * math.cos(b), BOT[1] + r2 * math.sin(b))
    t = (y - p2[1]) / (p1[1] - p2[1])
    return p2[0] + t * (p1[0] - p2[0])


def positions(n=7):
    return list(np.linspace(ZB0, ZB1, n))


def band_rows():
    rows = []
    for z in positions():
        a, b = r_top(z) + BAND_R, r_bot(z) + BAND_R
        rows.append((z, a, b, a / b, belt_len(a, b, CC)))
    return rows


def fork_clear():
    """벨트 자리마다 길잡이 모양과 두 원뿔(그 높이에서 가장 굵은 원) 사이 가장 가까운 거리"""
    prof = fork_profile()
    cp = cone_profile()
    out = []
    for z in positions(13):
        f0 = fork_span(z)[0]           # 실제 자세(윗면이 앞): 창이 길잡이 앞면에서 FK_H − BAND_Z_IN_FORK
        zs = np.linspace(f0, f0 + FK_H, 41)
        rt = max(prof_r(cp, zz - Z0) for zz in zs)
        rb = max(prof_r(cp, GAP - Z0 - zz) for zz in zs)
        d = min(prof.distance(Point(*TOP).buffer(rt, 128)), prof.distance(Point(*BOT).buffer(rb, 128)))
        out.append((z, d))
    return out


def overhang_deg(prof):
    """단면(반지름, 높이) 겉선에서 위로 갈수록 반지름이 커지는 곳의 가장 큰 기울기(세운 면에서 잰 각)"""
    worst = 0.0
    pts = list(prof.exterior.coords)
    for (r0, z0), (r1, z1) in zip(pts, pts[1:]):
        if r0 < 0.01 and r1 < 0.01:
            continue
        dz = z1 - z0
        if abs(dz) < 1e-9:
            if min(r0, r1) > 0.01 and z0 > 0.01:
                # 아래를 보는 가로 면인지: 그 면 바로 아래가 비어 있으면 처짐
                mid = ((r0 + r1) / 2, z0 - 0.05)
                if not prof.contains(Point(mid)):
                    worst = max(worst, 90.0)
            continue
        if z1 < z0:
            (r0, z0), (r1, z1) = (r1, z1), (r0, z0)
        dr = r1 - r0
        mid = ((r0 + r1) / 2 + 0.05, (z0 + z1) / 2)
        outward_up = dr > 0 and not prof.contains(Point(mid))
        if outward_up:
            worst = max(worst, math.degrees(math.atan2(dr, z1 - z0)))
    return worst


# ═════════════ 그림 ═════════════
def _cone_side(f, x0, flip, y=0.0):
    """옆에서 본(축이 가로) 원뿔 겉모습: 틀 사이 z 를 가로로"""
    pts = list(cone_profile().exterior.coords)
    up = [((GAP - Z0 - u) if flip else (Z0 + u), r) for r, u in pts]
    dn = [(zz, -r) for zz, r in up[::-1]]
    f.printed(Polygon([(x0 + zz, y + r) for zz, r in up + dn]).buffer(0), 0.95)


BAND_CSS = f' style="stroke:{LC.color_of("band_yellow")[1]};stroke-width:3"'


def _side_scene(f, z):
    fr, bot, left, right, top = frame(7, 11, -24, 0)
    f.lego(fr, "frame7x11", 0.95)
    for c, r in ((TOP, r_top(z)), (BOT, r_bot(z))):
        f.printed(Point(*c).buffer(R_BIG + FL_R, 96), 0.2)
        f.printed(Point(*c).buffer(r, 96), 0.9)
    a, b = r_top(z) + BAND_R, r_bot(z) + BAND_R
    bb = math.asin((a - b) / CC)
    for s in (1, -1):
        p1 = (TOP[0] + s * a * math.cos(bb), TOP[1] + a * math.sin(bb))
        p2 = (BOT[0] + s * b * math.cos(bb), BOT[1] + b * math.sin(bb))
        f.line(*p1, *p2, "dim", extra=BAND_CSS)
    f.printed(fork_profile(), 1.0, "hp2")
    f.path(box(WIN_X0, ARM_Y[0], WIN_X1, ARM_Y[1]), "#ffffff", LC.PRINT_STROKE, 0.8, dash="2 2")
    f.lego(LineString([GUIDE_AX, LB_CORNER, LB_TIP]).buffer(3.6, 16, join_style=2), "lbeam_yellow", 0.35, 0.8, dash="3 2")
    f.axle(*TOP, 0, key="axle12")
    f.axle(*BOT, 20, key="axle12")
    f.axle(*GUIDE_AX, 0, key="axle11")
    f.pin(*LOCK_PIN)
    hole_numbers(f, left, dx=-7.5, dy=-1.0)
    hole_numbers(f, right, dx=7.5, dy=-1.0)


def _front_scene(f, zb, title):
    """옆(틀 옆)에서 본 모습: 가로 = 축 방향 z(왼쪽이 앞 틀), 세로 = 높이. 원점 = 두 틀 가운데, 높이 60"""
    yo = -60.0
    for x0 in (-GAP / 2 - T, GAP / 2):
        f.lego(box(x0, -3.6 + yo, x0 + T, 83.6 + yo), "frame7x11", 0.6, 0.8)
    f.lego(box(FOOT_Z[0] - 3.6 - GAP / 2, DESK + yo, FOOT_Z[1] + 3.6 - GAP / 2, RIM_Y + yo), "beam11", 0.6, 0.8)
    for c, flip in ((TOP, False), (BOT, True)):
        _cone_side(f, -GAP / 2, flip, y=c[1] + yo)
        f.lego(box(-GAP / 2 - T - 9, c[1] + yo - 2.4, GAP / 2 + T + 9, c[1] + yo + 2.4), "axle12", 0.9, 0.8)
    f.lego(box(-GAP / 2 - T - 9, GUIDE_AX[1] + yo - 2.4, GAP / 2 + T + 8, GUIDE_AX[1] + yo + 2.4), "axle11", 0.5, 0.6, dash="3 2")
    xb = zb - GAP / 2
    f.line(xb, TOP[1] + yo + r_top(zb), xb, BOT[1] + yo - r_bot(zb), "dim", extra=BAND_CSS)
    f.printed(box(xb - BAND_Z_IN_FORK, ARM_Y[0] + yo, xb - BAND_Z_IN_FORK + FK_H, ARM_Y[1] + yo), 1.0, "hp2")
    f.lego(box(-GAP / 2 - T - 17, TOP[1] + yo - 17, -GAP / 2 - T - 9, TOP[1] + yo + 17), "gear20", 1.0, 0.8)
    f.lego(box(-GAP / 2 - T - 17, BOT[1] + yo - 3.6, -GAP / 2 - T - 9, BOT[1] + yo + 11.6), "beam2", 1.0, 0.8)
    f.text(0, TOP[1] + yo + 24, f"{title} — 아래 축 {(r_top(zb) + BAND_R) / (r_bot(zb) + BAND_R):.2f} 배", "t")


def draw():
    out = []
    # ── 부품 그림 ──
    f = Fig(900, 600)
    f.text(20, 32, "009 원뿔 풀리 2개(같은 모양) + 벨트 길잡이 1개", "h", "start", px=True)
    f.at(300, 330, 4.2)
    prof = cone_profile()
    sec = unary_union([prof, affinity.scale(prof, -1, 1, origin=(0, 0))])
    cut = unary_union([box(-P.AX_LEN / 2, -1, P.AX_LEN / 2, END_X), box(-BORE / 2, END_X, BORE / 2, HC - END_X),
                       box(-P.AX_LEN / 2, HC - END_X, P.AX_LEN / 2, HC + 1)])
    f.printed(sec.difference(cut))
    f.text(0, -10, "축을 지나게 자른 모습(뽑는 자세: 넓은 끝이 바닥)", "s")
    f.line(-R_BIG, U0, -R_BIG - 8, U0, "lead")
    f.line(-R_SMALL, U1, -R_BIG - 8, U1, "lead")
    f.dimension(-R_BIG - 6, U0, -R_BIG - 6, U1, f"벨트 자리 {U1 - U0:.0f}", (-36, 4))
    f.label(R_BIG, U0, R_BIG + 8, U0 + 2, f"벨트 자리 지름 {2 * R_BIG:.0f}", "start")
    f.label(R_SMALL, U1, R_BIG + 8, U1 - 2, f"벨트 자리 지름 {2 * R_SMALL:.0f}", "start")
    f.dimension(R_BIG + 30, 0, R_BIG + 30, HC, f"높이 {HC:.1f}", (30, 4))
    f.label(cone_r((U0 + U1) / 2), (U0 + U1) / 2, R_BIG + 8, (U0 + U1) / 2, f"비탈 {math.degrees(math.atan(KS)):.0f}°", "start")
    f.label(cone_r(HC) + LIP, HC - 1.0, R_BIG + 8, HC + 4, "턱(아랫면 45°)", "start")
    f.label(cone_r(0) + FL_R, 0.8, R_BIG + 8, -5, "테(벨트 빠짐 막음)", "start")
    f.label(-1.0, HC - 3, -R_BIG - 8, HC + 6, "십자 구멍(양 끝 8 mm)", "end")
    f.label(-1.6, END_X + 4, -R_BIG - 8, END_X - 2, "가운데는 둥근 구멍 Ø5.5", "end")
    # 길잡이
    f.at(700, 190, 4.0)
    g = mv(fork_profile(), -GUIDE_AX[0], -GUIDE_AX[1])
    f.printed(g)
    f.path(box(WIN_X0 - GUIDE_AX[0], ARM_Y[0] - GUIDE_AX[1], WIN_X1 - GUIDE_AX[0], ARM_Y[1] - GUIDE_AX[1]), "#ffffff", LC.PRINT_STROKE, 1.0)
    cross_mark(f, 0, 0)
    f.text(-20, -14, "벨트 길잡이: 위에서 본 모습(뽑는 자세)", "s")
    f.label(0.8, -0.8, 6, -9, "십자 구멍(길잡이 축)", "start")
    f.label((WIN_X0 + WIN_X1) / 2 - GUIDE_AX[0], 4, -36, 12, "창: 벨트가 지나요", "start")
    f.at(700, 330, 4.0)
    xz = Polygon([(TIP_X, 0), (HUB[1], 0), (HUB[1], FK_H), (TIP_X, FK_H)]).difference(window_xz())
    f.printed(mv(xz, -GUIDE_AX[0], 0), 1.0, "hp2")
    f.text(-20, -6, "옆에서 본 모습(높이 10, 창 지붕 45°)", "s")
    f.dimension(HUB[1] - GUIDE_AX[0] + 3, 0, HUB[1] - GUIDE_AX[0] + 3, FK_H, "10", (12, 4))
    rows = band_rows()
    f.text(500, 410, "벨트 자리마다(앞 틀 안쪽 면에서 z mm):", "t", "start", px=True)
    f.text(500, 430, "위 반지름 / 아래 반지름 → 아래 축 빠르기(위 = 1), 벨트 길이", "s", "start", px=True)
    for i, (z, a, b, rt, L) in enumerate(rows):
        f.text(500, 450 + 17 * i, f"z {z:4.0f}:  {a:4.1f} / {b:4.1f} → {rt:4.2f} 배,  {L:6.1f} mm", "s", "start", px=True)
    notes(f, 470, ["반지름은 고무줄 가운데까지(겉면 + 0.8).", "곧은 원뿔: 양 끝에서 벨트가 3.6 mm 길어요.",
                   "고무줄이 늘어나 받아 줘요(010 과 견주기)."], x=40)
    out.append(f.save("009-parts.svg", "009 원뿔 풀리 변속 부품 그림"))

    # ── 조립 그림 ──
    f = Fig(900, 860)
    f.text(20, 32, "009 조립 — 왼쪽: 틀 정면(구멍 번호), 오른쪽: 옆에서 본 모습(벨트 두 자리)", "h", "start", px=True)
    f.at(200, 480, 3.4)
    _side_scene(f, 32.0)
    f.label(TOP[0] + 2, TOP[1] + 2, 34, 102, "왼변 11번: 위 원뿔(손잡이)", "start")
    f.label(BOT[0] + 2, BOT[1] - 2, 34, 20, "왼변 5번: 아래 원뿔", "start")
    f.label(*GUIDE_AX, 34, 40, "오른변 7번: 길잡이 축", "start")
    f.label(*LOCK_PIN, 34, 72, "9번: 잠금 핀(L 빔)", "start")
    f.label((WIN_X0 + WIN_X1) / 2, ARM_Y[1], 0, 92, "벨트 앞 가닥 → 길잡이 창", "start")
    f.text(0, -16, "틀 정면(앞 틀을 앞에서 본 모습)", "s")
    for k, (zb, title) in enumerate(((ZB0, "벨트가 앞쪽"), (ZB1, "벨트가 뒤쪽"))):
        f.at(690, 190 + 280 * k, 2.4)
        _front_scene(f, zb, title)
    f.at(690, 190, 2.4)
    f.text(-GAP / 2 - T - 19, 18, "손잡이", "s", "end")
    f.text(-GAP / 2 - T - 19, -22, "빠르기 표시", "s", "end")
    f.text(-GAP / 2 - T / 2, 27, "앞 틀", "s")
    f.text(GAP / 2 + T / 2, 27, "뒤 틀", "s")
    y = notes(f, 640, ["축 차례(위·아래 같음): 앞 틀 바깥 부시 → 앞 틀 → 반 부시 → 원뿔 → 반 부시 → 뒤 틀. 위는 넓은 끝이 앞, 아래는 넓은 끝이 뒤.",
                       "길잡이를 앞뒤로 밀면 벨트 앞 가닥이 따라가요. 손잡이를 천천히 돌리면서 옮겨야 고무줄이 잘 따라와요."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "원뿔 풀리", "2개", Point(0, 0).buffer(R_BIG, 64)), ("print", "벨트 길잡이", "1개", mv(fork_profile(), -GUIDE_AX[0], -GUIDE_AX[1]))])
    out.append(f.save("009-assembly.svg", "009 원뿔 풀리 변속 조립 그림"))
    return out


def check():
    rows = band_rows()
    rts = [r[3] for r in rows]
    Ls = [r[4] for r in rows]
    gaps = [CC - r_top(z) - r_bot(z) for z in np.linspace(Z0, GAP - Z0, 50)]
    fc = fork_clear()
    xs = [strand_x_at(sum(ARM_Y) / 2, r_top(z), r_bot(z)) for z in positions(25)]
    prof = cone_profile()
    oh = overhang_deg(prof)
    small = cone_r(HC - 2.0 - LIP)
    fz0 = fork_span(ZB0)[0]
    fz1 = fork_span(ZB1)[1]
    hub = fork_profile().intersection(box(HUB[0] - 1, HUB[2] - 1, HUB[1] + 1, HUB[3] + 1))
    win_wall = min(WIN_X0 - TIP_X, WIN_Z0, (ARM_Y[1] - ARM_Y[0]))
    low = BOT[1] - (r_bot(GAP - Z0 - FL_H) + FL_R)
    ax_len = GAP + 2 * LT
    tbl = ", ".join(f"z{z:.0f}:{rt:.2f}" for z, a, b, rt, L in rows)
    ltbl = ", ".join(f"{L:.1f}" for *_, L in rows)
    bad_ov, worst_ov, nov = overlaps()
    rows_new = [
        FRAMES["앞"].check_row(inserts("앞"), label="앞 틀: 축은 앞뒤로 뚫린 구멍에만, 발 핀은 위아래로 뚫린 옆 구멍에만(holes.py)"),
        FRAMES["뒤"].check_row(inserts("뒤"), label="뒤 틀: 축·잠금 핀은 앞뒤로 뚫린 구멍에만, 발 핀은 위아래로 뚫린 옆 구멍에만(holes.py)"),
        ("레고·출력 부품끼리 겹치지 않음(벨트 자리 z {:.0f})".format(BAND_SHOW), not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³(틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("발: 11칸 빔 둘이 두 틀 아래를 이음(앞 틀 = 2번 구멍, 뒤 틀 = 11번 구멍)", abs((FRAMES["뒤"].at[2] - FRAMES["앞"].at[2]) - 9 * STUD) < 1e-9
         and abs(FOOT_Z[0] + STUD - FRAMES["앞"].at[2]) < 1e-9, f"두 틀 가운데 면 사이 {FRAMES['뒤'].at[2] - FRAMES['앞'].at[2]:.0f} mm = 9칸, 발 z {FOOT_Z[0] - 3.6:.1f} ~ {FOOT_Z[1] + 3.6:.1f}"),
        ("L 빔 잠금: 긴 팔 끝(십자) = 길잡이 축, 셋째 구멍 = 오른변 9번 핀", LOCK_PIN[1] - GUIDE_AX[1] == 2 * STUD and LOCK_PIN[0] == GUIDE_AX[0],
         f"길잡이 축 {GUIDE_AX} → 핀 {LOCK_PIN} (2칸)"),
    ]
    return rows_new + [
        ("빠르기 비(아래/위) — 벨트 자리마다", min(rts) < 0.4 and max(rts) > 2.5, f"{min(rts):.2f}(가장 느림) ~ {max(rts):.2f}(가장 빠름) 배 · {tbl}"),
        ("두 반지름 합이 늘 같음(곧은 원뿔 둘을 거꾸로)", max(r_top(z) + r_bot(z) for z in positions()) - min(r_top(z) + r_bot(z) for z in positions()) < 1e-9,
         f"합 {r_top(ZB0) + r_bot(ZB0):.1f} mm"),
        ("벨트 길이: 자리마다 달라지는 정도(곧은 원뿔)", max(Ls) - min(Ls) < 6.0,
         f"{min(Ls):.1f}(가운데) ~ {max(Ls):.1f}(양 끝) mm, 차이 {max(Ls) - min(Ls):.2f} mm({(max(Ls) - min(Ls)) / min(Ls) * 100:.1f}%) · {ltbl}"),
        ("곧은 원뿔은 가운데에서 벨트가 가장 짧음 → 고무줄은 가운데로 가려 함(길잡이가 잡아 줌)", Ls[len(Ls) // 2] == min(Ls), f"가운데 {Ls[len(Ls) // 2]:.1f} mm"),
        ("노랑 고무줄(Ø33, 둘레 104) 늘어남", 1.2 < min(Ls) / BAND_LOOP and max(Ls) / BAND_LOOP < 2.0, f"{min(Ls) / BAND_LOOP:.2f} ~ {max(Ls) / BAND_LOOP:.2f} 배"),
        ("두 원뿔 겉면 사이 틈(모든 자리)", min(gaps) >= 5.0, f"{min(gaps):.1f} mm"),
        ("벨트 앞 가닥이 길잡이 창 안을 지남(가로)", min(xs) - WIN_X0 >= 0.8 + BAND_R and WIN_X1 - max(xs) >= 0.8 + BAND_R,
         f"가닥 x {min(xs):.2f} ~ {max(xs):.2f}, 창 {WIN_X0} ~ {WIN_X1}"),
        ("길잡이가 원뿔에 닿지 않음(벨트 자리 13곳)", min(d for _, d in fc) >= 0.8, f"가장 가까운 거리 {min(d for _, d in fc):.2f} mm"),
        ("길잡이가 두 틀 사이에서 움직임", fz0 >= 0.4 and GAP - fz1 >= 0.4, f"길잡이 z {fz0:.1f} ~ {fz1:.1f}(틀 사이 0 ~ {GAP:.0f})"),
        ("창 크기: 고무줄 굵기 1.6 에 축 방향 틈", WIN_Z1 - WIN_Z0 - 2 * BAND_R >= 1.0, f"창 높이 {WIN_Z1 - WIN_Z0:.1f} → 틈 {WIN_Z1 - WIN_Z0 - 2 * BAND_R:.1f} mm"),
        ("지지대 없이 뽑힘: 원뿔 겉면 가장 큰 처짐 각", oh <= 45.01, f"{oh:.1f}° (비탈 {math.degrees(math.atan(KS)):.0f}°, 턱 45°)"),
        ("살 두께: 원뿔 가는 끝 ~ 십자 구멍", small - math.hypot(P.AX_LEN / 2, P.AX_W / 2) >= 2.0, f"{small - math.hypot(P.AX_LEN / 2, P.AX_W / 2):.2f} mm"),
        ("살 두께: 길잡이 허브 구멍 둘레 / 창 둘레", min_wall(hub) >= 2.0 and win_wall >= 2.0, f"{min_wall(hub):.2f} / {win_wall:.1f} mm"),
        ("아래 원뿔이 책상에 닿지 않음", low >= DESK + 2, f"가장 낮은 곳 y {low:.1f} (책상 {DESK:.0f}, 발 11칸 빔 밑면)"),
        ("원뿔이 두 틀 사이에 들어감(반 부시 포함)", abs(GAP - 2 * HB - HC - 0.6) < 1e-6, f"원뿔 {HC:.1f} + 반 부시 {2 * HB:.0f} + 틈 0.6 = {GAP:.0f}"),
        ("축 길이: 12칸(96)·11칸(88) > 틀 바깥끼리", 96 - ax_len >= 2 * STUD - 0.01 and 88 - ax_len >= LT - 0.01,
         f"틀 바깥끼리 {ax_len:.0f} mm → 12칸은 {96 - ax_len:.0f}(앞 부시 + 손잡이·빠르기 표시), 11칸은 {88 - ax_len:.0f}(뒤 L 빔) 남음"),
    ]
