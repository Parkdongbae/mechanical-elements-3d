# 010 곡면 원뿔 풀리 — 009 와 같은 짜임인데 두 원뿔의 옆선이 굽었다. 위 원뿔은 오목(나팔꼴), 아래 원뿔은 볼록(종꼴).
# 설계표: docs/mm507-sheets/010.md (판화대로 위 오목·아래 볼록, r(u) = r0 + (r1 − r0)·u^1.6 꼴)
# 왜 굽었나: 곧은 원뿔 둘(009)은 두 반지름의 합이 같아도, 벨트가 비스듬히 걸리는 양 끝에서 벨트가 더 길어진다
# (벨트 길이 ≈ 2·축 사이 + π·(r1 + r2) + (r1 − r2)²/축 사이). 여기서는 위 원뿔을 판화의 나팔꼴로 정하고,
# 아래 원뿔의 반지름을 벨트 자리마다 「벨트 길이가 똑같도록」 풀어서 정했다 → 아래가 저절로 종꼴(볼록)이 된다.
# 그래서 벨트를 어디로 옮겨도 늘 같은 팽팽함이고, 빠르기는 고르지 않게(앞쪽에서 빨리, 뒤쪽에서 천천히) 바뀐다.
# 틀·축·벨트 길잡이는 009 와 같다(7×11 틀 둘, 사이 64, 왼변 11번·5번, 길잡이 축 오른변 7번, 잠금 L 빔 → 오른변 9번, 발 11칸 빔 둘).
# 틀 구멍(holes.py, Studio 자료 39794): 세운 7×11 틀은 네 변 홀수 번만 틀 면에 수직(축 방향)으로 뚫려 있다. 전에는 왼변 6번·오른변 8번
# (옆 구멍)에 축을 꿰었으므로 009 와 같이 옮겼다. 축 사이가 40 → 48 이 되어 아래 종꼴 원뿔은 「벨트 길이가 늘 같게」 다시 풀었고,
# 길잡이 창도 가닥이 지나는 자리에 맞게 조금 넓혔다(둘 다 다시 뽑기).
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import holes as HOL
import parts as P
import solids as SO
from draw import *  # noqa: F401,F403

NO = 10
NAME = "곡면 원뿔 풀리"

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
FL_H, FL_R = 2.0, 1.5          # 넓은 끝 테(높이, 겉면보다 큰 만큼)
LIP = 1.5                      # 가는 끝 턱(45° 아랫면)
BAND_R = 0.8                   # 고무줄 굵기의 반(단면 지름 약 1.6)
BAND_LOOP = math.pi * 33.0     # 노랑 고무줄 Ø33 둘레
END_X = 8.0                    # 양 끝 8 mm 만 십자 구멍, 가운데는 헐거운 둥근 구멍(축을 밀어 넣기 쉽게)
BORE = 5.5


POW = 1.6                      # 위 원뿔 나팔꼴의 굽은 정도(설계표 u^1.6)


def s_of_z(z):
    return min(max((z - ZB0) / (ZB1 - ZB0), 0.0), 1.0)


def a_of_s(s):
    """벨트 자리 s(0 = 앞, 1 = 뒤)에서 위 원뿔의 벨트 가운데 반지름 — 나팔꼴(오목)"""
    return R_SMALL + BAND_R + (R_BIG - R_SMALL) * (1 - s) ** POW


def belt_len(r1, r2, c):
    """두 바퀴(반지름 r1, r2, 중심 사이 c)에 건 열린 벨트 길이"""
    b = math.asin((r1 - r2) / c)
    return 2 * math.sqrt(c * c - (r1 - r2) ** 2) + math.pi * (r1 + r2) + 2 * b * (r1 - r2)


L_KEEP = None


def l_keep():
    global L_KEEP
    if L_KEEP is None:
        L_KEEP = belt_len(R_BIG + BAND_R, R_SMALL + BAND_R, CC)
    return L_KEEP


@lru_cache(None)
def b_of_s(s):
    """벨트 길이가 늘 같도록 아래 원뿔의 벨트 가운데 반지름을 푼다(이분법)"""
    a = a_of_s(s)
    lo, hi = 1.0, 30.0
    for _ in range(80):
        mid = (lo + hi) / 2
        if belt_len(a, mid, CC) < l_keep():
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def r_top(z):
    """틀 사이 z 에서 위 원뿔 겉면 반지름(넓은 끝이 앞 틀 쪽)"""
    return a_of_s(s_of_z(z)) - BAND_R


def r_bot(z):
    """아래 원뿔 겉면 반지름(넓은 끝이 뒤 틀 쪽) — 벨트 길이를 맞춰 푼 값"""
    return b_of_s(round(s_of_z(z), 6)) - BAND_R


def cone_r(u, kind):
    """원뿔 제 좌표 u(넓은 끝면에서) → 겉면 반지름"""
    z = Z0 + u if kind == "top" else GAP - Z0 - u
    return r_top(z) if kind == "top" else r_bot(z)


def prof_r(prof, u):
    """단면에서 높이 u 의 가장 큰 반지름(테·턱 포함)"""
    seg = prof.intersection(box(0, u - 1e-6, 100, u + 1e-6))
    return seg.bounds[2] if not seg.is_empty else 0.0


@lru_cache(None)
def cone_profile(kind):
    """반지름-높이 단면(x = 반지름, y = 높이). 넓은 끝이 바닥"""
    u_lip0 = HC - 2.0 - LIP
    c = lambda u: cone_r(u, kind)  # noqa: E731
    pts = [(0, 0), (c(FL_H) + FL_R, 0), (c(FL_H) + FL_R, FL_H - 0.5), (c(FL_H), FL_H + FL_R - 0.5)]
    pts += [(c(u), u) for u in np.linspace(U0, U1, 61)]
    pts += [(c(u_lip0), u_lip0), (c(u_lip0) + LIP, u_lip0 + LIP), (c(u_lip0) + LIP, HC), (0, HC)]
    return Polygon(pts)


@lru_cache(None)
def cone_solid(kind):
    body = CM.cross_section(cone_profile(kind)).revolve(160)
    hole = CM.prism(P.cross_hole(), -1, END_X) + CM.prism(P.cross_hole(), HC - END_X, HC + 1)
    hole = hole + CM.prism(Point(0, 0).buffer(BORE / 2, 48), END_X - 0.01, HC - END_X + 0.01)
    return body - hole


# ── 벨트 길잡이 ──
FK_H = 10.0                    # 길잡이 높이(축 방향)
WIN_Z0, WIN_Z1 = 2.0, 5.0      # 창 아래·위(길잡이 바닥에서), 그 위는 45° 박공(넓힌 창의 꼭대기가 윗면에서 2 mm 아래)
WIN_X0, WIN_X1 = -14.9, -8.9   # 창 가로 범위(틀 좌표 x) — 축 사이 48 에서 가닥이 지나는 x −13.3 ~ −10.6 에 맞춤
TIP_X = -16.9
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
    dict(file="010-cone-top.stl", label="위 원뿔 풀리(나팔꼴·오목)", count=1, make=lambda: cone_solid("top"), probe=None),
    dict(file="010-cone-bottom.stl", label="아래 원뿔 풀리(종꼴·볼록)", count=1, make=lambda: cone_solid("bot"), probe=None),
    dict(file="010-belt-fork.stl", label="벨트 길잡이(009 와 비슷, 창 자리만 다름)", count=1, make=fork_solid, probe=None),
]

GUIDE = dict(
    principle="위 원뿔은 옆선이 안으로 휜 나팔꼴, 아래 원뿔은 밖으로 부푼 종꼴이에요. 벨트를 옮기면 009 처럼 아래 축 빠르기가 끊김 없이 바뀌어요. "
              "곧은 원뿔(009)은 벨트가 비스듬히 걸리는 양 끝에서 벨트가 조금 길어지는데, 이 두 곡선은 어느 자리에서나 벨트 길이가 똑같게 맞춘 모양이에요. "
              "그래서 늘어나지 않는 가죽 벨트도 어디서나 같은 팽팽함으로 걸려요. 나팔꼴 때문에 빠르기는 앞쪽에서 빨리, 뒤쪽에서 천천히 바뀌어요.",
    lego=[("frame7x11", 2, "양쪽 받침(세움)"), ("axle12", 2, "원뿔 축"), ("axle11", 1, "길잡이 축"), ("half_bush", 4),
          ("bush", 2), ("gear20", 1, "손잡이"), ("beam2", 1, "빠르기 표시"), ("lbeam_yellow", 1, "길잡이 축 잠금"), ("pin", 5, "잠금 1 + 발 4"),
          ("beam11", 2, "발(두 틀을 이음)"), ("band_yellow", 1, "벨트")],
    steps=[
        "7×11 틀(자홍) 두 개를 짧은 변이 아래로 가게 세워 64 mm(8칸) 떨어지게 마주 놓아요. 틀 구멍은 홀수 번만 앞뒤로 뚫려 있어요. "
        "두 틀 아랫변 2번·6번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂고, 11칸 빔(자홍) 두 개를 앞뒤로 눕혀 끼워 두 틀을 이어요(발). "
        "틀마다 왼변(아래에서 셈) 11번 = 위 원뿔 축, 5번 = 아래 원뿔 축, 오른변 7번 = 길잡이 축이에요.",
        "12칸 축(빨강)을 앞 틀 왼변 11번 → 반 부시 → 나팔꼴 원뿔(넓은 끝이 앞) → 반 부시 → 뒤 틀 11번으로 꿰어요. 다른 12칸 축은 5번 구멍에, 종꼴 원뿔을 넓은 끝이 뒤로 가게 꿰어요.",
        "노랑 고무줄을 벨트 길잡이의 창에 먼저 꿰고, 두 원뿔에 걸어요. 고무줄 앞 가닥(오른쪽 가닥)이 창을 지나요.",
        "11칸 축(노랑)을 앞 틀 오른변 7번 → 길잡이 허브(십자 구멍, 팔이 왼쪽 위) → 뒤 틀 7번으로 꿰고, 뒤 틀 바깥에서 L 빔 2×4(노랑)의 긴 팔 끝 십자 구멍에 끼워요. "
             "긴 팔을 위로 세워 셋째 구멍을 핀(검정)으로 오른변 9번에 꽂아요.",
        "위 축 앞 끝에 부시와 20이 기어(손잡이), 아래 축 앞 끝에 부시와 2칸 빔(빠르기 표시)을 끼워요. 손잡이를 돌리며 길잡이를 옮겨, 고무줄이 어느 자리에서나 같은 만큼 팽팽한지 손끝으로 눌러 봐요.",
    ],
    ask=["벨트를 맨 앞에서 가운데까지 옮길 때와 가운데에서 맨 뒤까지 옮길 때, 아래 축 빠르기는 어느 쪽에서 더 많이 바뀔까요?",
         "009 의 곧은 원뿔과 견주어, 벨트를 양 끝으로 옮길 때 고무줄 팽팽함이 어떻게 다를까요? 아래 원뿔도 위처럼 나팔꼴이면 어떻게 될까요?"],
    note="원뿔 2개 모두 넓은 끝을 바닥에 세워 뽑아요(가장 가파른 비탈도 45° 안, 가는 끝 턱 아래는 45°). 두 원뿔은 모양이 달라요: 나팔꼴(오목)이 위, 종꼴(볼록)이 아래. "
         "축을 밀어 넣기 쉽게 양 끝 8 mm 만 십자 구멍이에요. 벨트 길잡이는 009 와 비슷하지만 창 자리가 조금 달라서 따로 뽑아요.",
    common=[],
    simplify=["7×11 틀은 홀수 번 구멍만 앞뒤로 뚫려 있어서 아래 원뿔 축을 왼변 5번에 달았어요. 그래서 두 축 사이가 48 mm 예요. 길잡이 축은 오른변 7번, 잠금은 L 빔으로 9번에 걸어요.",
              "판화의 곡선 모양을 눈대중으로 따르지 않고, 위 원뿔은 설계표의 나팔꼴(u^1.6)로 정하고 아래 원뿔은 「벨트 길이가 어디서나 같게」 계산으로 풀었어요. 그래서 아래 종꼴은 위 나팔꼴을 뒤집은 모양과 조금 달라요.",
              "판화에는 벨트를 옮기는 장치가 없어요. 고무줄이 비탈을 따라 미끄러지지 않게 벨트 길잡이(창이 난 팔)를 더했어요.",
              "가죽 벨트 대신 상자의 노랑 고무줄을 써요. 고무줄은 늘어나서 길이 차이를 받아 주므로, 곡면의 좋은 점은 손끝으로 누르는 팽팽함 차이로 봐요.",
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
    m = cone_solid("top" if top else "bot")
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
    cpt, cpb = cone_profile("top"), cone_profile("bot")
    out = []
    for z in positions(13):
        f0 = fork_span(z)[0]           # 실제 자세(윗면이 앞): 창이 길잡이 앞면에서 FK_H − BAND_Z_IN_FORK
        zs = np.linspace(f0, f0 + FK_H, 41)
        rt = max(prof_r(cpt, zz - Z0) for zz in zs)
        rb = max(prof_r(cpb, GAP - Z0 - zz) for zz in zs)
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
    pts = list(cone_profile("bot" if flip else "top").exterior.coords)
    up = [((GAP - Z0 - u) if flip else (Z0 + u), r) for r, u in pts]
    dn = [(zz, -r) for zz, r in up[::-1]]
    f.printed(Polygon([(x0 + zz, y + r) for zz, r in up + dn]).buffer(0), 0.95)


BAND_CSS = f' style="stroke:{LC.color_of("band_yellow")[1]};stroke-width:3"'


def _side_scene(f, z):
    fr, bot, left, right, top = frame(7, 11, -24, 0)
    f.lego(fr, "frame7x11", 0.95)
    for c, r in ((TOP, r_top(z)), (BOT, r_bot(z))):
        f.printed(Point(*c).buffer(max(r_top(ZB0), r_bot(ZB1)) + FL_R, 96), 0.2)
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


def compare_rows(n=9):
    """벨트 자리마다: 곧은 원뿔(009 와 같은 반지름 합)·위아래 모두 나팔꼴·이 번호(아래를 풀어 정함)의 벨트 길이"""
    rows = []
    for s_ in np.linspace(0, 1, n):
        a = a_of_s(s_)
        st_a = R_BIG + BAND_R - (R_BIG - R_SMALL) * s_
        st_b = R_SMALL + BAND_R + (R_BIG - R_SMALL) * s_
        both = a_of_s(1 - s_)                          # 아래도 나팔꼴을 뒤집어 꿴 경우
        rows.append((s_, belt_len(st_a, st_b, CC), belt_len(a, both, CC), belt_len(a, b_of_s(round(s_, 6)), CC), a, b_of_s(round(s_, 6))))
    return rows


def draw():
    out = []
    # ── 부품 그림 ──
    f = Fig(900, 640)
    f.text(20, 32, "010 곡면 원뿔 풀리 2개(나팔꼴·종꼴) + 벨트 길잡이 1개(009 와 비슷)", "h", "start", px=True)
    for k, (kind, ox, title) in enumerate((("top", 170, "위 원뿔: 나팔꼴(오목)"), ("bot", 430, "아래 원뿔: 종꼴(볼록)"))):
        f.at(ox, 340, 4.2)
        prof = cone_profile(kind)
        sec = unary_union([prof, affinity.scale(prof, -1, 1, origin=(0, 0))])
        cut = unary_union([box(-P.AX_LEN / 2, -1, P.AX_LEN / 2, END_X), box(-BORE / 2, END_X, BORE / 2, HC - END_X),
                           box(-P.AX_LEN / 2, HC - END_X, P.AX_LEN / 2, HC + 1)])
        f.printed(sec.difference(cut))
        # 곧은 원뿔(009) 겉선을 점선으로
        f.polyline([(R_BIG, U0), (R_SMALL, U1)], C["blue"], 1.0, dash="4 3")
        f.polyline([(-R_BIG, U0), (-R_SMALL, U1)], C["blue"], 1.0, dash="4 3")
        f.text(0, -10, title, "t")
        f.text(0, -15, "넓은 끝이 바닥(뽑는 자세)", "s")
        um = (U0 + U1) / 2
        if kind == "top":
            f.label(cone_r(um, kind), um, R_BIG + 3, um + 14, f"가운데 지름 {2 * cone_r(um, kind):.1f}", "start")
        else:
            f.label(-cone_r(um, kind), um, -R_BIG - 4, um - 16, f"가운데 지름 {2 * cone_r(um, kind):.1f}", "end")
    f.at(170, 340, 4.2)
    f.label(R_SMALL + 0.2, U1 - 6, R_BIG + 3, HC + 6, "파란 점선: 곧은 원뿔(009)", "start")
    f.dimension(-R_BIG - 4, 0, -R_BIG - 4, HC, f"{HC:.1f}", (-16, 4))
    rows = compare_rows()
    x0 = 610
    f.text(x0, 90, "벨트 자리마다 벨트 길이(mm)", "t", "start", px=True)
    for j, h in enumerate(("자리", "곧은(009)", "둘 다 나팔", "이 번호")):
        f.text(x0 + 30 + 75 * j, 108, h, "s", "end" if j == 0 else "middle", px=True)
    for i, (s_, l1, l2, l3, a, b) in enumerate(rows):
        for j, v in enumerate((f"{s_:.2f}", f"{l1:.1f}", f"{l2:.1f}", f"{l3:.1f}")):
            f.text(x0 + 30 + 75 * j, 126 + 17 * i, v, "s", "end" if j == 0 else "middle", px=True)
    yy = 126 + 17 * len(rows) + 10
    sp = [r[1] for r in rows], [r[2] for r in rows], [r[3] for r in rows]
    for j, s_ in enumerate((f"곧은 원뿔: {max(sp[0]) - min(sp[0]):.1f} mm 달라짐", f"둘 다 나팔꼴: {max(sp[1]) - min(sp[1]):.1f} mm 달라짐",
                            f"이 번호: {max(sp[2]) - min(sp[2]):.2f} mm(늘 같음)")):
        f.text(x0, yy + 17 * j, s_, "s", "start", px=True, color=C["red"] if j == 2 else None)
    yy += 17 * 3 + 16
    f.text(x0, yy, "빠르기(아래 축, 위 = 1)", "t", "start", px=True)
    for i, (z, a, b, rt, L) in enumerate(band_rows()):
        f.text(x0, yy + 18 + 17 * i, f"z {z:4.0f}: {a:4.1f} / {b:4.1f} → {rt:4.2f} 배", "s", "start", px=True)
    notes(f, 580, ["자리 0 = 맨 앞(z 14), 1 = 맨 뒤(z 50). 반지름은 고무줄 가운데까지.",
                   "아래 원뿔은 「벨트 길이가 늘 같게」 계산으로 풀어서, 위 나팔꼴을 뒤집은 것보다 더 부풀어요."], x=40)
    out.append(f.save("010-parts.svg", "010 곡면 원뿔 풀리 부품 그림"))

    # ── 조립 그림 ──
    f = Fig(900, 860)
    f.text(20, 32, "010 조립 — 왼쪽: 틀 정면(구멍 번호), 오른쪽: 옆에서 본 모습(벨트 두 자리)", "h", "start", px=True)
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
    y = notes(f, 640, ["축 차례(위·아래 같음): 앞 틀 바깥 부시 → 앞 틀 → 반 부시 → 원뿔 → 반 부시 → 뒤 틀. 위 = 나팔꼴(넓은 끝이 앞), 아래 = 종꼴(넓은 끝이 뒤).",
                       "길잡이를 앞뒤로 밀면 벨트 앞 가닥이 따라가요. 손잡이를 천천히 돌리면서 옮겨야 고무줄이 잘 따라와요."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "위 원뿔(나팔꼴)", "1개", Point(0, 0).buffer(R_BIG, 64)), ("print", "아래 원뿔(종꼴)", "1개", Point(0, 0).buffer(R_BIG, 64)),
             ("print", "벨트 길잡이", "1개", mv(fork_profile(), -GUIDE_AX[0], -GUIDE_AX[1]))])
    out.append(f.save("010-assembly.svg", "010 곡면 원뿔 풀리 조립 그림"))
    return out


def check():
    rows = band_rows()
    rts = [r[3] for r in rows]
    cmp_ = compare_rows(21)
    st = [r[1] for r in cmp_]
    both = [r[2] for r in cmp_]
    mine = [r[3] for r in cmp_]
    gaps = [CC - r_top(z) - r_bot(z) for z in np.linspace(ZB0, ZB1, 50)]
    fc = fork_clear()
    xs = [strand_x_at(sum(ARM_Y) / 2, r_top(z), r_bot(z)) for z in positions(25)]
    oht, ohb = overhang_deg(cone_profile("top")), overhang_deg(cone_profile("bot"))
    small = min(cone_r(HC - 2.0 - LIP, "top"), cone_r(HC - 2.0 - LIP, "bot"))
    fz0 = fork_span(ZB0)[0]
    fz1 = fork_span(ZB1)[1]
    low = BOT[1] - prof_r(cone_profile("bot"), 0.0)
    um = (U0 + U1) / 2
    chord = (R_BIG + R_SMALL) / 2
    dev_t, dev_b = cone_r(um, "top") - chord, cone_r(um, "bot") - chord
    # 빠르기가 고르지 않게 바뀜: 앞 절반·뒤 절반에서 바뀐 양
    r0, rm, r1 = rts[0], rts[len(rts) // 2], rts[-1]
    tbl = ", ".join(f"z{z:.0f}:{rt:.2f}" for z, a, b, rt, L in rows)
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
        ("곡면이라 빠르기가 고르지 않게 바뀜(앞 절반에서 많이)", (r0 - rm) > 2 * (rm - r1), f"앞 절반 {r0:.2f}→{rm:.2f}, 뒤 절반 {rm:.2f}→{r1:.2f}"),
        ("벨트 길이: 이 번호(위 나팔꼴, 아래는 길이 맞춰 풂)", max(mine) - min(mine) < 0.05, f"{min(mine):.2f} ~ {max(mine):.2f} mm, 차이 {max(mine) - min(mine):.3f} mm"),
        ("견주기: 곧은 원뿔 둘(009)이면", max(st) - min(st) > 2.0, f"{min(st):.1f} ~ {max(st):.1f} mm, 차이 {max(st) - min(st):.2f} mm"),
        ("견주기: 위아래 모두 나팔꼴이면", max(both) - min(both) > 10.0, f"{min(both):.1f} ~ {max(both):.1f} mm, 차이 {max(both) - min(both):.1f} mm → 벨트가 가운데서 크게 느슨"),
        ("모양: 위는 오목(곧은 선보다 안쪽), 아래는 볼록(바깥쪽)", dev_t < -1.0 and dev_b > 1.0, f"가운데에서 곧은 선(반지름 {chord:.0f})보다 위 {dev_t:+.2f}, 아래 {dev_b:+.2f} mm"),
        ("아래 종꼴은 나팔꼴을 뒤집은 것보다 더 부풂(벨트 길이를 맞추느라)", dev_b > -dev_t, f"{dev_b:.2f} > {-dev_t:.2f} mm"),
        ("노랑 고무줄(Ø33, 둘레 104) 늘어남", 1.2 < min(mine) / BAND_LOOP < 2.0, f"{min(mine) / BAND_LOOP:.2f} 배(어느 자리나 같음)"),
        ("두 원뿔 겉면 사이 틈(모든 자리)", min(gaps) >= 5.0, f"{min(gaps):.1f} mm"),
        ("벨트 앞 가닥이 길잡이 창 안을 지남(가로)", min(xs) - WIN_X0 >= 0.8 + BAND_R and WIN_X1 - max(xs) >= 0.8 + BAND_R,
         f"가닥 x {min(xs):.2f} ~ {max(xs):.2f}, 창 {WIN_X0} ~ {WIN_X1}"),
        ("길잡이가 원뿔에 닿지 않음(벨트 자리 13곳)", min(d for _, d in fc) >= 0.8, f"가장 가까운 거리 {min(d for _, d in fc):.2f} mm"),
        ("길잡이가 두 틀 사이에서 움직임", fz0 >= 0.4 and GAP - fz1 >= 0.4, f"길잡이 z {fz0:.1f} ~ {fz1:.1f}(틀 사이 0 ~ {GAP:.0f})"),
        ("지지대 없이 뽑힘: 가장 큰 처짐 각(위 / 아래)", max(oht, ohb) <= 45.01, f"{oht:.1f}° / {ohb:.1f}°"),
        ("살 두께: 원뿔 가는 끝 ~ 십자 구멍", small - math.hypot(P.AX_LEN / 2, P.AX_W / 2) >= 2.0, f"{small - math.hypot(P.AX_LEN / 2, P.AX_W / 2):.2f} mm"),
        ("아래 원뿔이 책상에 닿지 않음", low >= DESK + 2, f"가장 낮은 곳 y {low:.1f} (책상 {DESK:.0f}, 발 11칸 빔 밑면)"),
        ("원뿔이 두 틀 사이에 들어감(반 부시 포함)", abs(GAP - 2 * HB - HC - 0.6) < 1e-6, f"원뿔 {HC:.1f} + 반 부시 {2 * HB:.0f} + 틈 0.6 = {GAP:.0f}"),
    ]
