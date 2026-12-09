# 044 계단식 톱니 기어 — 얇은 곧은 이 기어 네 장을 1/4 피치씩 돌려 겹친 꼴의 기어 두 개(16이 : 24이)가 맞물린다.
# 층마다 이가 물리기 시작하는 때가 1/4 피치씩 어긋나서, 어느 때나 어느 층에선가 이가 물려 있다(큰 힘을 고르게 전함).
# 설계표: docs/mm507-sheets/044.md (20 : 30, 4층, 층 어긋남 A 는 피치각/4, B 는 반대 부호로 −(ZA/ZB)·그만큼)
# 여기서는 모듈 2, 16 : 24(같은 2 : 3), 축 사이 40 = 5칸.
# 틀 구멍(holes.py, Studio 자료 39794): 세운 7×11 틀에서 앞뒤로 뚫린 구멍은 네 변의 홀수 번뿐이다. 두 축은 5칸(홀수 칸) 떨어져 있어
#   한 변에서 둘 다 홀수 번일 수 없다(전에는 윗변 8번 = 옆 구멍). 그래서 11칸 빔을 틀 앞에 가로로 대어 왼변·오른변 5번에 핀으로 달고,
#   두 축은 빔 3번·8번에 꽂는다(축 뒤 끝과 뒤 부시는 틀 빈칸 안). 세운 틀이 넘어지지 않게 아랫변 2번·10번 옆 구멍(위아래로 뚫림)에
#   핀을 아래로 꽂아 7칸 빔 두 개를 앞뒤로 눕혀 발로 단다.
# 좌표: 그림·계산(2D)은 16이 축이 원점(x 오른쪽, y 위). 입체(단계 그림·겹침 검사)는 틀 좌표 x 오른쪽, y 뒤(앞 = −y), z 위,
#   틀 왼쪽 아래 구멍 (0, ·, 0). 층(y): 틀 [0, 8] → 11칸 빔 [−8, 0] → 기어 고리 [−9, −8] → 기어 [−31, −9] → 12이 기어 손잡이 [−38.8, −31]
# 레고 십자 축으로는 얇은 기어를 이 일부(5.6°)만큼 어긋나게 꽂을 수 없어(십자는 90° 마다) 한 몸으로 뽑는다.
# 층과 층 사이는 2 mm 높이 동안 조금씩 돌려(이끝에서 45° 보다 덜 기울게) 이어서, 층이 바뀌는 곳에도 지지대가 필요 없다.
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
import solids as S
from draw import *  # noqa: F401,F403

NO = 44
NAME = "계단식 톱니 기어"

M = 2.0
ZA, ZB = 16, 24
RA, RB = M * ZA / 2, M * ZB / 2      # 16, 24
D = RA + RB                          # 40 = 5칸
NS = 4                               # 층 수
HS, HT = 4.0, 2.0                    # 곧은 층 높이, 층 사이 이음 높이
W = NS * HS + (NS - 1) * HT          # 22
SA = 360.0 / ZA / NS                 # A 층 어긋남 5.625°
SB = -SA * ZA / ZB                   # B 층 어긋남 −3.75°
BL = 0.20
HUB_H, HUB_R = 1.0, 6.0
HA, HB = 3, 8                        # 11칸 빔 구멍 번호(16이 · 24이)
FT = H.THICK                         # 레고 틀·빔 두께 8
FRAME = H.Frame("frame7x11", at=(0.0, FT / 2, 0.0), i="+z", j="+x")   # 긴 변이 아래로 가게 세운 7×11 틀(y 0~8, 구멍 축 y)
HROW = 5                             # 빔을 다는 왼변·오른변 구멍(아래부터)
ZG = (HROW - 1) * STUD               # 빔·기어 축 높이 32
XA, XB = (HA - 1) * STUD, (HB - 1) * STUD      # 16, 56
Y_HUB = (-FT - HUB_H, -FT)           # 기어 고리(빔 쪽)
Y_GEAR = (Y_HUB[0] - W, Y_HUB[0])    # 기어 몸통 [−31, −9]
Y_G12 = (Y_GEAR[0] - T, Y_GEAR[0])   # 12이 기어 손잡이
Y_BUSH = (0.0, FT)                   # 뒤 부시(틀 빈칸 안, 빔 뒷면에 닿음)
AX_A = (FT, FT - 6 * STUD)           # 6칸 축(16이): 뒤 부시 → 빔 → 16이 → 12이 기어
AX_B = (FT, FT - 5 * STUD)           # 5칸 축(24이): 뒤 부시 → 빔 → 24이
FOOT_X = (STUD, 9 * STUD)            # 발 핀: 아랫변 2번·10번(위아래로 뚫린 옆 구멍)
FOOT_Y = (FT / 2 - 5 * STUD, FT / 2 + STUD)    # 발 7칸 빔 끝 구멍 y(틀 가운데 면 핀이 뒤에서 둘째 구멍, 앞으로 길게)
FOOT_Z = -FT                         # 발 빔 가운데 높이 −8 (틀 아랫면 −4, 책상 −12)
DESK = FOOT_Z - FT / 2


def _prof(z, rp):
    return CM.involute_gear(z, M, s=math.pi * M / 2 - BL, n_flank=16)


@lru_cache(None)
def prof_a():
    return _prof(ZA, RA)


@lru_cache(None)
def prof_b():
    return _prof(ZB, RB)


def zk(k):
    """k 층 곧은 부분의 아래 높이"""
    return k * (HS + HT)


def phase(z, step):
    """높이 z 에서 단면이 돌아간 각"""
    for k in range(NS):
        if z <= zk(k) + HS:
            return k * step if z >= zk(k) else (k - 1) * step + step * (z - zk(k) + HT) / HT
    return (NS - 1) * step


LAY = 0.2   # 층 사이 이음은 0.2 mm 켜마다 조금씩 돌린 판을 쌓는다(프린터도 이렇게 쌓는다)


def _stepped(prof, step):
    lst = []
    nt = int(round(HT / LAY))
    for k in range(NS):
        lst.append((rot(prof, k * step), zk(k) - (0.01 if k else 0.0), zk(k) + HS))
        if k < NS - 1:
            for j in range(nt):
                z0 = zk(k) + HS + LAY * j
                lst.append((rot(prof, k * step + step * (j + 0.5) / nt), z0 - 0.01, z0 + LAY))
    return CM.layers(lst).simplify(0.002)


@lru_cache(None)
def body_a():
    return _stepped(prof_a(), SA)


@lru_cache(None)
def body_b():
    return _stepped(prof_b(), SB)


def _gear(body):
    hub = Point(0, 0).buffer(HUB_R, 64).difference(P.cross_hole())
    return body - CM.prism(P.cross_hole(), -1.0, W + 1.0) + CM.prism(hub, W - 0.01, W + HUB_H)


PARTS = [
    dict(file="044-stepped-16.stl", label="계단 이 기어 16이(구동, 4층)", count=1, make=lambda: _gear(body_a()), probe=None),
    dict(file="044-stepped-24.stl", label="계단 이 기어 24이(피동, 4층)", count=1, make=lambda: _gear(body_b()), probe=None),
]

GUIDE = dict(
    principle="얇은 곧은 이 기어 네 장을 이 간격의 1/4 씩 돌려 한 몸으로 붙인 것과 같아요. 층마다 이가 물리기 시작하는 때가 조금씩 어긋나 있어서, "
              "한 층의 이가 빠져나갈 때 다른 층의 이는 한가운데서 꽉 물려 있어요. 그래서 큰 힘을 덜컹거림 없이 고르게 전해요. "
              "층마다 이는 곧아서 비스듬한 이처럼 축 쪽으로 미는 힘이 없어요.",
    lego=[("frame7x11", 1, "받침(긴 변을 아래로 세움)"), ("beam11", 1, "축 받침(틀 앞에 가로로)"), ("beam7", 2, "발"), ("pin", 4, "빔 2 · 발 2"),
          ("axle6", 1, "16이 축"), ("axle5", 1, "24이 축"), ("bush", 2), ("gear12", 1, "손잡이")],
    steps=[
        "7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 아랫변 구멍은 왼쪽부터 1~11번, 왼변·오른변 구멍은 아래부터 1~7번이에요. "
        "아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂고 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 끼워 발로 써요(앞쪽으로 더 길게).",
        f"왼변·오른변 {HROW}번(앞뒤로 뚫린 구멍)에 핀을 꽂고, 11칸 빔(자홍)을 틀 앞에 가로로 대어 1번·11번 구멍을 끼워요. 빔 구멍은 왼쪽부터 1~11번이에요. "
        f"빔 {HA}번이 16이, {HB}번이 24이 기어 자리예요(5칸 = 40 mm).",
        "두 기어에 축을 먼저 꽂아요: 16이 기어에 6칸 축(빨강), 24이 기어에 5칸 축(연회색). 고리(작은 턱)가 축의 뒤쪽 끝을 봐요.",
        f"두 기어를 손으로 맞물린 채 두 축을 함께 앞에서 빔 {HA}번·{HB}번에 꽂아요(계단 이는 한쪽만 축 쪽으로 밀어 넣으면 층끼리 걸려요). 뒤로 나온 축 끝(틀 빈칸 안)에 부시를 하나씩 끼워요.",
        f"빔 {HA}번 축 앞 끝에 12이 기어(검정)를 손잡이로 끼우고 돌려 봐요.",
    ],
    ask=["16이 기어를 한 바퀴 돌리면 24이 기어는 몇 바퀴 돌까요?",
         "천천히 돌리며 네 층의 이를 하나씩 봐요. 어느 층의 이가 먼저 물리고, 다음은 어느 층인가요? 층이 하나뿐이라면 어떤 느낌일까요?"],
    note="넓은 면을 바닥에, 고리를 위로 두고 뽑아요. 층과 층 사이는 2 mm 동안 조금씩 돌아가 이어져서(이끝 기울기 45° 안) 지지대가 필요 없어요.",
    common=[],
    simplify=["책 그림처럼 위아래가 아니라 옆으로 나란히 놓았어요(틀 윗변에 꽂으려고). 맞물림은 같아요.",
              "잇수는 20 : 30 대신 16 : 24(같은 2 : 3)로 하고 이를 모듈 2 로 키웠어요(축 사이 40 mm = 5칸).",
              f"층과 층 사이에 높이 {HT:.0f} mm 의 이음(조금씩 돌아감)을 두었어요. 책은 층이 칼로 자른 듯 바로 바뀌지만, 그러면 위층 이가 허공에 떠서 지지대 없이 뽑을 수 없어요.",
              "책의 폭(지름과 비슷)보다 좁게(22 mm) 했어요. 받침 틀·손잡이는 책에 없는 것을 더했어요.",
              "두 축이 5칸 떨어져 있어 틀 한 변의 앞뒤 구멍(홀수 번)에 함께 꽂을 수 없어서, 틀 앞에 11칸 빔을 덧대 그 빔에 꽂았어요. 틀이 서 있게 7칸 빔 두 개로 발을 달았어요."],
)


# ── 계산 ─────────────────────────────────────────────
Z_FLAT = [zk(k) + HS / 2 for k in range(NS)]
Z_TR = [zk(k) + HS + HT / 2 for k in range(NS - 1)]
ZS = Z_FLAT + Z_TR
PS0 = 180.0 + 180.0 / ZB
RATIO = -ZA / ZB


@lru_cache(None)
def slices():
    return [man_slice(body_a(), z) for z in ZS], [man_slice(body_b(), z) for z in ZS]


def _ov(th, ps, idx=None):
    sa, sb = slices()
    ii = range(len(ZS)) if idx is None else idx
    return sum(rot(sa[i], th).intersection(mv(rot(sb[i], ps), D, 0)).area for i in ii)


def _push(th, ps, step=0.25, lim=8.0):
    if _ov(th, ps) < 1e-6:
        return ps
    m = 0.0
    while m < lim:
        m += step
        if _ov(th, ps - m) < 1e-6:
            lo, hi = m - step, m
            for _ in range(12):
                mm = (lo + hi) / 2
                if _ov(th, ps - mm) < 1e-6:
                    hi = mm
                else:
                    lo = mm
            return ps - hi
    return None


@lru_cache(None)
def simulate(span=2 * 360.0 / ZA, step=0.25):
    ps = PS0 + 1.0
    out = []
    th = 0.0
    while th <= span + 1e-9:
        ps = _push(th, ps)
        if ps is None:
            return tuple(out), True
        out.append((th, ps))
        th += step
    return tuple(out), False


def play(th, ps):
    res = []
    for s in (1, -1):
        lo, hi = 0.0, 4.0
        for _ in range(16):
            m = (lo + hi) / 2
            if _ov(th, ps + s * m) > 1e-6:
                hi = m
            else:
                lo = m
        res.append(lo)
    return sum(res)


def pairs(th, ps, i, tol=0.08):
    """i 번째 단면에서 닿아 있는(tol 안) 이 쌍 수"""
    sa, sb = slices()
    a = rot(sa[i], th)
    b = mv(rot(sb[i], ps), D, 0)
    return len(polys(a.intersection(b.buffer(tol, 8))))


@lru_cache(None)
def contact_table():
    """A 의 이 한 칸 동안: 층마다 물린 이 쌍 수, 네 층 합"""
    log, _ = simulate()
    th0 = log[0][0] + 360.0 / ZA
    rows = [(th, ps) for th, ps in log if th0 <= th < th0 + 360.0 / ZA]
    tab = [tuple(pairs(th, ps, k) for k in range(NS)) for th, ps in rows]
    return rows, tab


def contact_ratio():
    at = math.radians(20.0)
    ra1, ra2 = RA + M, RB + M
    rb1, rb2 = RA * math.cos(at), RB * math.cos(at)
    return (math.sqrt(ra1 ** 2 - rb1 ** 2) + math.sqrt(ra2 ** 2 - rb2 ** 2) - D * math.sin(at)) / (math.pi * M * math.cos(at))


def check():
    log, jam = simulate()
    k = len(log) // 3
    ratio = (log[-1][1] - log[k][1]) / (log[-1][0] - log[k][0])
    dev = [abs((ps - log[k][1]) - RATIO * (th - log[k][0])) for th, ps in log[k:]]
    plays = [play(th, ps) for th, ps in log[k::12]]
    rows, tab = contact_table()
    one = [t[0] for t in tab]
    tot = [sum(t) for t in tab]
    # 층마다 물린 쌍 수가 바뀌는 바퀴 각(첫 번째)
    chg = []
    for c in range(NS):
        col = [t[c] for t in tab]
        ch = [rows[i][0] for i in range(1, len(col)) if col[i] != col[i - 1]]
        chg.append(ch)
    first_down = []
    for c in range(NS):
        col = [t[c] for t in tab]
        first_down.append(next((rows[i][0] for i in range(1, len(col)) if col[i] < col[i - 1]), None))
    gaps = sorted(((x - first_down[0]) % (360.0 / ZA)) for x in first_down if x is not None)
    ea = contact_ratio()
    tip_a = math.degrees(math.atan((RA + M) * math.radians(SA) / HT))
    tip_b = math.degrees(math.atan((RB + M) * math.radians(abs(SB)) / HT))
    wall = (RA - 1.25 * M) - math.hypot(P.AX_LEN / 2, P.AX_W / 2)
    tip = CM.tip_thickness(ZA, M, s=math.pi * M / 2 - BL)
    bad_ov, worst, nov = overlaps()
    margin, com = standing()
    low = ZG - (RB + M) - (-FT / 2)
    return [
        FRAME.check_row(inserts()),     # 앞뒤로 꽂는 핀은 앞뒤로 뚫린 구멍에만, 발 핀은 위아래로 뚫린 옆 구멍에(holes.py)
        ("틀·빔·핀·축·부시·기어끼리 겹치지 않음(두 축은 틀 빈칸을 지남)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("서 있음: 무게 중심이 두 발 빔 안", margin > 5.0, f"무게 중심 (x {com[0]:.1f}, 앞뒤 {com[1]:.1f}) ~ 발 넓이 가장자리 {margin:.1f} mm"),
        ("6칸 축 48 = 뒤 부시 8 + 빔 8 + 16이(고리 포함) 23 + 12이 기어 7.8 / 5칸 축 40 = 부시 + 빔 + 24이",
         AX_A[0] - AX_A[1] >= Y_BUSH[1] - Y_G12[0] and AX_B[0] - AX_B[1] >= Y_BUSH[1] - Y_GEAR[0],
         f"6칸: {Y_BUSH[1] - Y_G12[0]:.1f} ≤ 48, 5칸: {Y_BUSH[1] - Y_GEAR[0]:.1f} ≤ 40"),
        ("24이 기어 아래 끝 ~ 틀 아랫면", low > 3.0, f"{low:.1f} mm"),
        ("돌리는 내내 겹침 없이 밀려 돎(네 층 + 층 사이 이음 세 곳의 단면)", not jam, "걸림 없음" if not jam else "걸림"),
        ("빠르기 비 24이/16이 = −16/24 = −0.667", abs(ratio - RATIO) < 0.01, f"{ratio:.4f} (반대 방향)"),
        ("고르게 돎(이 법칙에서 벗어남)", max(dev) < 0.6, f"최대 {max(dev):.2f}°"),
        ("틈(16이를 붙잡고 24이를 흔들어 노는 각)", 0.2 < min(plays) and max(plays) < 3.0, f"{min(plays):.2f}~{max(plays):.2f}°"),
        ("층 하나만 볼 때 물린 이 쌍 / 네 층 합", min(tot) >= NS + 1, f"한 층 {min(one)}~{max(one)}쌍(물림률 {ea:.2f}) / 네 층 합 {min(tot)}~{max(tot)}쌍"),
        ("층마다 이가 빠지는 때가 1/4 칸씩 어긋남(16이 각)", len(gaps) == NS and all(abs(g - i * SA) < 1.0 for i, g in enumerate(gaps)),
         " · ".join(f"{g:.2f}°" for g in gaps) + f" (1/4 칸 = {SA:.3f}°)"),
        ("축 쪽으로 미는 힘", True, "없음 — 층마다 이가 곧아서(비스듬한 이와 다름)"),
        ("지지대 없이 뽑힘: 층 사이 이음에서 이끝이 기운 각(45° 안)", tip_a < 45 and tip_b < 45, f"16이 {tip_a:.1f}° / 24이 {tip_b:.1f}°"),
        ("이끝 두께 / 살 두께(이뿌리 ~ 십자 구멍)", tip > 0.6 and wall >= 2.0, f"{tip:.2f} mm / {wall:.1f} mm"),
        ("축 사이 = 피치 반지름 합 = 5칸", abs(D - 5 * STUD) < 1e-9, f"{RA:.0f} + {RB:.0f} = {D:.0f} mm"),
    ]


# ═════════════ 입체(틀 좌표) — 틀 구멍 방향·겹침·서 있음 검사, 단계 그림 ═════════════
M_FRONT = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]      # 뽑는 자세 (u, v, w) → 틀 좌표 (u, w, −v): 고리(위)가 뒤(빔 쪽)를 봄


@lru_cache(None)
def pose():
    """그림·겹침 검사 자세(물린 채 돌린 한 자리): (16이 각, 24이 각)"""
    log, _ = simulate()
    return log[len(log) // 2]


def gear_a_at(th=None):
    th = pose()[0] if th is None else th
    return _gear(body_a()).rotate((0, 0, th)).transform(CM.mat(M_FRONT, (XA, Y_GEAR[0], ZG)))


def gear_b_at(ps=None):
    ps = pose()[1] if ps is None else ps
    return _gear(body_b()).rotate((0, 0, ps)).translate((D, 0, 0)).transform(CM.mat(M_FRONT, (XA, Y_GEAR[0], ZG)))


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("11칸 빔 1번 핀", ("왼변", HROW), "y"), ("11칸 빔 11번 핀", ("오른변", HROW), "y"),
            ("발 핀 왼쪽", ("아랫변", 2), "z"), ("발 핀 오른쪽", ("아랫변", 10), "z")]


def _beam_x(n, x0, z, y0):
    """x 방향 빔(구멍 축 y): 왼쪽 끝 구멍 (x0, z), y0~y0+8"""
    m = S.box((x0 - 3.6, y0, z - 3.6), (x0 + (n - 1) * STUD + 3.6, y0 + FT, z + 3.6))
    for k in range(n):
        m = m - S.cylinder((x0 + k * STUD, y0 - 1, z), (x0 + k * STUD, y0 + FT + 1, z), 2.45)
    return m


def _foot(x):
    m = S.box((x - 3.6, FOOT_Y[0] - 3.6, DESK), (x + 3.6, FOOT_Y[1] + 3.6, DESK + FT))
    for k in range(7):
        y = FOOT_Y[0] + k * STUD
        m = m - S.cylinder((x, y, DESK - 1), (x, y, DESK + FT + 1), 2.45)
    return m


@lru_cache(None)
def solids():
    out = [("틀", S.frame(FRAME)), ("11칸 빔", _beam_x(11, 0.0, ZG, -FT))]
    out += [(f"빔 핀 x{x:.0f}", S.cylinder((x, -T, ZG), (x, T, ZG), 2.4)) for x in (0.0, 10 * STUD)]
    out += [(f"발 핀 x{x:.0f}", S.cylinder((x, FT / 2, -FT / 2 - T), (x, FT / 2, -FT / 2 + T), 2.4)) for x in FOOT_X]
    out += [(f"발 7칸 빔 x{x:.0f}", _foot(x)) for x in FOOT_X]
    out += [("6칸 축", S.axle((XA, AX_A[0], ZG), (XA, AX_A[1], ZG))), ("5칸 축", S.axle((XB, AX_B[0], ZG), (XB, AX_B[1], ZG)))]
    out += [(f"부시 x{x:.0f}", S.tube((x, Y_BUSH[0], ZG), (x, Y_BUSH[1], ZG), 3.6)) for x in (XA, XB)]
    out += [("12이 기어", S.tube((XA, Y_G12[0], ZG), (XA, Y_G12[1], ZG), 7.0))]
    out += [("16이 계단 기어", gear_a_at()), ("24이 계단 기어", gear_b_at())]
    return out


ALLOWED = {("6칸 축", "16이 계단 기어"), ("5칸 축", "24이 계단 기어")}   # 십자 구멍(축 어림 원기둥이 구멍 모서리에 걸림)


def overlaps():
    sol = solids()
    bad, worst, n = [], 0.0, 0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, ma = sol[i]
            b, mb = sol[j]
            if (a, b) in ALLOWED or (b, a) in ALLOWED:
                continue
            v, hit = S.overlap(ma, mb)
            n += 1
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f} mm³")
    return bad, worst, n


def standing():
    """무게 중심(모든 입체를 같은 밀도로)이 두 발 빔이 책상에 닿는 넓이 안에 있는지 — (여유 mm, 무게 중심)"""
    import trimesh
    tot, acc = 0.0, np.zeros(3)
    for _, m in solids():
        mm = m.to_mesh()
        t = trimesh.Trimesh(np.asarray(mm.vert_properties)[:, :3], np.asarray(mm.tri_verts), process=False)
        v = abs(t.volume)
        tot += v
        acc += v * np.asarray(t.center_mass)
    c = acc / tot
    feet = unary_union([box(x - 3.6, FOOT_Y[0] - 3.6, x + 3.6, FOOT_Y[1] + 3.6) for x in FOOT_X]).convex_hull
    p = Point(c[0], c[1])
    return feet.exterior.distance(p) * (1 if feet.contains(p) else -1), c


# ── 그림 ─────────────────────────────────────────────
LC_STROKE = "#7c2d12"


def side_steps(f, x0, y0, rp, ra, z, step):
    """옆에서 본 기어(축이 가로): 층마다 보이는 쪽 이 줄"""
    f.printed(box(x0, y0 - ra, x0 + W, y0 + ra), 0.9)
    for k in range(z):
        pts = []
        for i in range(89):
            zz = W * i / 88
            ph = 2 * math.pi * k / z + math.radians(phase(zz, step))
            if math.cos(ph) > 0.05:
                pts.append((x0 + zz, y0 + rp * math.sin(ph)))
            else:
                if len(pts) > 1:
                    f.polyline(pts, LC_STROKE, 1.0)
                pts = []
        if len(pts) > 1:
            f.polyline(pts, LC_STROKE, 1.0)
    for kk in range(1, NS):
        for zz in (zk(kk) - HT, zk(kk)):
            f.line(x0 + zz, y0 - ra, x0 + zz, y0 + ra, "lead")


def draw():
    out = []
    f = Fig(860, 540)
    f.text(20, 32, f"044 계단식 톱니 기어 — 16이·24이 1개씩 뽑기(모듈 2, 4층, 폭 {W:.0f})", "h", "start", px=True)
    f.at(130, 200, 3.4)
    for k in range(NS - 1, 0, -1):
        f.path(rot(prof_a(), k * SA), "#fff7ed", LC_STROKE, 0.7)
    f.printed(prof_a().difference(P.cross_hole()))
    cross_mark(f, 0, 0)
    f.text(0, -RA - M - 9, "16이: 맨 아래 층(빗금)과 뒤 세 층(테두리)", "s")
    f.at(370, 200, 3.4)
    for k in range(NS - 1, 0, -1):
        f.path(rot(prof_b(), k * SB), "#fff7ed", LC_STROKE, 0.7)
    f.printed(prof_b().difference(P.cross_hole()), 1.0, "hp2")
    cross_mark(f, 0, 0)
    f.text(0, -RB - M - 9, "24이: 층마다 반대로 3.75° 씩 어긋남", "s")
    f.at(610, 200, 3.4)
    side_steps(f, -W - 4, 0, RA, RA + M, ZA, SA)
    side_steps(f, 4, 0, RB, RB + M, ZB, SB)
    f.text(-W / 2 - 4, RB + M + 5, "16이", "s")
    f.text(W / 2 + 4, RB + M + 5, "24이", "s")
    f.dimension(4, -RB - M - 4, 4 + W, -RB - M - 4, f"폭 {W:.0f}", (0, 15))
    f.text(0, -RB - M - 16, f"옆모습: 곧은 층 {HS:.0f} mm × 4, 이음 {HT:.0f} mm × 3", "s")
    notes(f, 430, [
        f"층마다 곧은 이(인벌류트, 모듈 {M:.0f}, 압력각 20°). 16이는 위로 갈수록 {SA:.3f}°(= 22.5° 의 1/4), 24이는 반대로 {abs(SB):.2f}° 씩 돌아가요.",
        f"층 사이 이음 {HT:.0f} mm 동안 이가 조금씩 돌아가 위층을 받쳐요(이끝이 세운 면에서 41°쯤 기움).",
        "뽑기: 넓은 면을 바닥, 고리(높이 1)를 위로. 끼울 때는 고리가 틀 쪽을 봐요. 지지대 없음.",
    ])
    out.append(f.save("044-parts.svg", "044 계단식 톱니 기어 부품 그림"))

    log, _ = simulate()
    th, ps = log[len(log) // 2]
    f = Fig(860, 760)
    f.text(20, 32, f"044 조립 — 7×11 틀 앞에 11칸 빔(왼변·오른변 {HROW}번 핀), 빔 {HA}번·{HB}번 구멍(축 사이 40 mm = 5칸)", "h", "start", px=True)
    f.at(250, 215, 3.0)
    fr, bot, left, right, top = frame(11, 7, -XA, -ZG)
    f.lego(fr, "frame7x11", 0.45, 0.9, dash="4 2")
    for x in FOOT_X:
        f.lego(box(x - XA - 3.6, DESK - ZG, x - XA + 3.6, DESK - ZG + FT), "beam7", 0.5, 0.9, dash="4 2")
    bm, bpts = beam(11, -XA, 0)
    f.lego(bm, "beam11", 0.55, 0.9)
    for x in (-XA, -XA + 10 * STUD):
        f.pin(x, 0)
    f.printed(rot(prof_a().difference(P.cross_hole()), th), 0.95)
    f.printed(mv(rot(prof_b().difference(P.cross_hole()), ps), D, 0), 0.95, "hp2")
    f.axle(0, 0, th, key="axle6")
    f.axle(D, 0, ps, key="axle5")
    hole_numbers(f, left, dx=-6.5, dy=-1.2)
    f.arc_arrow(0, 0, RA + 6, 200, 250)
    f.arc_arrow(D, 0, RB + 6, -20, -70)
    f.label(0, 0, -30, 34, f"16이: 빔 {HA}번", "middle")
    f.label(D, 0, D + 24, 34, f"24이: 빔 {HB}번", "middle")
    X, _ = f.xy(D / 2, 0)
    f.text(X, f.oy + f.s * 52, "앞에서 본 모습(맨 앞 층, 점선 = 틀·발)", "t", px=True)
    # 위에서 본 층: 세로 = 앞(위)·뒤(아래). 틀 [−8, 0] → 빔 [0, 8] → 고리 → 기어 → 손잡이
    f.at(600, 300, 2.3)
    f.lego(box(-XA - 4, -FT, -XA + 84, 0), "frame7x11", 0.5, 0.9)
    f.lego(box(-XA - 3.6, 0, -XA + 83.6, FT), "beam11", 0.6, 0.9)
    f.text(-XA + 86, -5, "틀", "s", "start")
    f.text(-XA + 86, 3, "11칸 빔", "s", "start")
    for x, key, n in ((0, "axle6", 6), (D, "axle5", 5)):
        f.lego(box(x - 2.4, -FT, x + 2.4, -FT + n * 8), key, 1.0, 0.8)
        f.lego(box(x - 3.6, -FT, x + 3.6, 0), "bush", 1.0, 0.8)
    g0 = -Y_HUB[1]
    f.printed(box(-RA - M, g0 + HUB_H, RA + M, g0 + HUB_H + W), 0.85)
    f.printed(box(D - RB - M, g0 + HUB_H, D + RB + M, g0 + HUB_H + W), 0.85, "hp2")
    for kk in range(1, NS):
        for x0, x1 in ((-RA - M, RA + M), (D - RB - M, D + RB + M)):
            f.line(x0, g0 + HUB_H + W - zk(kk) + HT / 2, x1, g0 + HUB_H + W - zk(kk) + HT / 2, "lead")
    f.lego(box(-6.5, -Y_G12[1], 6.5, -Y_G12[0]), "gear12", 1.0, 0.8)
    f.text(D / 2, 56, "위에서 본 층(아래가 뒤)", "s")
    f.text(-8, 44, "손잡이", "s", "end")
    f.text(D + 6, -14, "부시(틀 빈칸 안)", "s", "start")
    f.text(D + RB + M + 2, 20, "4층", "s", "start")
    y = notes(f, 430, [
        f"1) 틀을 긴 변이 아래로 세우고 아랫변 2·10번에 핀을 아래로 꽂아 7칸 빔 둘을 발로.  2) 왼변·오른변 {HROW}번 핀으로 11칸 빔을 틀 앞에 가로로.",
        "3) 16이 기어에 6칸 축, 24이 기어에 5칸 축을 꽂아요(고리가 축 뒤쪽). 두 기어를 맞물린 채 두 축을 함께 앞에서 빔에 꽂아요.",
        f"4) 뒤로 나온 축 끝(틀 빈칸 안)에 부시.  5) 빔 {HA}번 축 앞에 12이 기어 손잡이.",
        "손잡이를 반시계로 돌리면 24이 기어는 시계로 0.67배 빠르기로 돌아요.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "16이 계단 기어", "1개", prof_a()), ("print", "24이 계단 기어", "1개", prof_b())])
    out.append(f.save("044-assembly.svg", "044 계단식 톱니 기어 조립 그림"))
    return out
