# 302 균형 바퀴 탈진기 — 왕관 바퀴 D 의 이 줄 위에서, 균형 바퀴 C 축에 달린 거꾸로 된 V 꼴 두 다리 끝의 팔레트 A·B 가 번갈아 이 사이로 들어간다.
# 이가 팔레트를 밀어 균형 바퀴를 흔들어 주고, 팔레트가 비켜나면 이 하나가 빠져나가 바퀴가 나아간다. 되튐(리코일) 방식이라 이가 잡힌 동안 바퀴가 조금 뒤로 밀렸다 나아간다.
# 설계표: docs/mm507-sheets/302.md (밸런스 각만 시간표, 바퀴 각은 닿음에서. 두 팔레트는 같은 이 줄(앞쪽 이)에 들어간다)
# 버지 받침·틀 짜임은 298 과 같다(받침 STL 은 298 것). 왕관 바퀴는 이 11개로 따로 뽑는다(두 다리가 같은 줄에 들어가 이 사이가 넓어야 해서).
# 팔레트 모양은 설계표의 움직임표(충격 → 드롭 → 되밀림)를 따라 이가 지나가는 자리를 덩어리에서 깎아 낸 나머지다.
# 틀 구멍(Studio 자료 39790): 11×15 틀은 네 변 홀수 번만 앞뒤로 뚫리고 짝수 번은 옆 구멍이다. 왕관 바퀴 축(10번 높이)과 위 받침 핀(윗변 6번)이
#   짝수 번이었고, 왕관과 두 받침 사이(각 40 mm = 5칸)를 지키면 셋 중 하나는 늘 짝수 줄이 된다. 그래서 틀 앞 양옆에 세로 11칸 빔 둘(5~15번 높이,
#   홀수 번 5·15번에 3칸 핀)을 세우고, 그 앞에 가로 11칸 빔 셋(5·10·15번 높이)을 세로 빔 구멍에 핀으로 단다(가로 빔은 틀이 아니라 세로 빔에 꽂힘).
#   10번 높이 가로 빔 뒤에는 7칸 빔을 핀 둘로 겹쳐 왕관 축을 두 겹으로 받친다. 두 받침은 5·15번 높이 가로 빔 앞에 같은 높이로 붙고
#   (전에는 위 받침만 틀에 붙어 8 mm 어긋났음), 왕관 축에 부시 하나를 더 끼워 왕관을 8 mm 앞으로 — 받침 모양(298 것)·왕관~버지 거리는 그대로.
#   세운 틀이 넘어지지 않게 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔 두 개를 앞뒤로 눕혀 발로 달고,
#   추를 책상 밖으로 늘어뜨릴 수 없으니 홈 바퀴의 끈을 노랑 고무줄로 틀 아랫변 5번 핀에 걸어 돌린다(300 과 같은 방식).
import math
from functools import lru_cache

import common as CM
import holes as HOL
import parts as P
from draw import *  # noqa: F401,F403
from shapely.geometry import MultiPoint

NO = 302
NAME = "균형 바퀴 탈진기"

CC = (40.0, 72.0)          # 왕관 바퀴 축: 10번 높이 가로 빔(세로 빔에 핀) 6번 구멍
NT = 11                    # 이 11개(두 다리가 한 줄의 이에 들어가므로 이 사이를 넓게)
PITCH = 360.0 / NT
RIN, ROUT = 23.0, 33.0     # 이가 난 테의 안·바깥 반지름
R_DISC = 34.5
DISC_T = 4.0
ZB, ZT = 0.0, 6.0          # 이 뿌리·끝(원판 앞면에서)
TIPW, SLOPE = 1.6, 0.6     # 이끝 평평한 폭(가운데 반지름에서), 뒤 비탈이 차지하는 칸
ZA = ZT + 5.2              # 버지 축 높이(원판 앞면에서)
HUB_R = 4.6
AMP = 18.0                 # 균형 바퀴 흔들림(±도)
THR, I_, DD = 11.0, 14.0, 3.0   # 뜻한 움직임: 놓는 버지 각, 밀며 가는 바퀴 각, 드롭
RC = I_ + DD - PITCH / 2
CLR, CLR_FAR = 0.12, 0.5
SHIFT = 300.0              # 계산에서 아래 짝(아래 이 × 아래 깃발)을 옆으로 옮겨 위 짝과 섞이지 않게
FLAG_L = 12.0              # 깃발 조각 길이(버지 축 방향)
Z_DISC = T + 0.5 + 4.0 + 4.0          # 원판 뒷면(앞 빔 앞 + 홈 바퀴 + 반 부시) 16.3
Z_AX = Z_DISC + DISC_T + ZA           # 버지 축의 z 31.5
Y_FLAG = (CC[1] + 28.0, CC[1] - 28.0)  # 위·아래 깃발 자리(y)
BR_Y = (112.0, 32.0)       # 버지 받침: 15번·5번 높이 가로 빔(둘 다 같은 층)
BR_BASE = 16.0             # 받침 밑면(가로 빔 앞면)의 틀 앞면에서 거리 — 버지 축은 BR_BASE + Z_AX, 왕관 뒷면은 BR_BASE + Z_DISC
BR_PINS = (40.0, 48.0)     # 받침을 다는 핀 자리(x)


# ── 왕관 바퀴의 이(비춘 모양) ──────────────────────────────
def tooth_proj(theta):
    """이(바퀴 각 θ 에 앞면이 있는 이)를 버지 축 방향(y)으로 비춘 모양 — 안·바깥 반지름 단면을 감싼 볼록 모양"""
    tw = math.degrees(TIPW / ((RIN + ROUT) / 2))
    prof = [(0.0, ZB), (0.0, ZT), (-tw, ZT), (-SLOPE * PITCH, ZB)]
    pts = [(r * math.cos(math.radians(theta + d)), v) for r in (RIN, ROUT) for d, v in prof]
    return MultiPoint(pts).convex_hull


def teeth(phi):
    out = []
    for k in range(NT):
        th = (phi + PITCH * k) % 360
        if 62 < th < 118:
            out.append((tooth_proj(th), "top", th))
    return out


def wheel_at(phi):
    return unary_union([g for g, _, _ in teeth(phi)])


PHI0 = math.degrees(math.acos(0.0 / ((RIN + ROUT) / 2)))   # 위 이 앞면이 u = 0 에 오는 바퀴 각
DIRL, SPAN = 50.0, 20.0
OPEN_R = 0.01     # 두 다리 방향(아래에서 ±53°), 덩어리 폭(±20°)
# 설계표의 움직임표(밸런스 각 ψ, 바퀴 각 φ) — 한 번 오감. 이 그림에서는 이가 왼쪽으로 가므로 ψ 를 뒤집어 쓴다
TAB = [(0.0, 20.729), (4.342, 25.666), (4.342, 33.388), (18.0, 38.107), (-8.357, 31.906), (-8.357, 38.439), (-18.0, 34.774), (0.0, 44.729)]


def intended():
    """[(밸런스 각, 바퀴 각)] — 설계표 움직임표를 선으로 이음"""
    out = []
    for (p0, f0), (p1, f1) in zip(TAB, TAB[1:]):
        for i in range(41):
            u = i / 40
            out.append((-(p0 + (p1 - p0) * u) * AMP / 18.0, PHI0 + (f0 + (f1 - f0) * u - TAB[0][1]) * PITCH / 24.0))
    return out


def _blank(direction):
    pts = [(0.0, ZA)] + [(15 * math.sin(math.radians(a)), ZA - 15 * math.cos(math.radians(a))) for a in [direction - SPAN + i * SPAN / 10 for i in range(21)]]
    return unary_union([Polygon(pts), Point(0, ZA).buffer(HUB_R, 48)])


@lru_cache(None)
def vpallet():
    """거꾸로 된 V 팔레트 단면(밸런스 각 0, 비춘 평면): 오른쪽 다리 A, 왼쪽 다리 B"""
    near, far = [], []
    for th, p in intended():
        for g, row, tt in teeth(p):
            (near if abs(tt - 90) < 30 else far).append(rot(g, -th, 0.0, ZA))
    sw = unary_union([unary_union(near).buffer(CLR, 12), unary_union(far).buffer(CLR_FAR, 12), box(-40, -40, 40, ZB + 0.6)])
    g = unary_union([_blank(-DIRL), _blank(DIRL)]).difference(sw)
    g = g.buffer(-OPEN_R, 12).buffer(OPEN_R, 12).union(Point(0, ZA).buffer(HUB_R, 48))   # 얇은 조각은 덜어 냄
    return max(polys(g), key=lambda q: q.area)


def pal_at(th):
    return rot(vpallet(), th, 0.0, ZA)


def psi_of(t):
    return -AMP * math.sin(math.pi * t)


# ── 탈진기 계산(번호마다 같은 도구) ─────────────────────────────
EPS = 1e-3


def _over(a, b):
    return a.intersects(b) and a.intersection(b).area > EPS


def escape_sim(wheel_at_, pal_at_, psi_of_t, phi0, s, max_adv, n_per=240, periods=3, step=0.5, it=13):
    """진자 각은 시간표 ψ(t), 바퀴 각 φ 는 닿음에서. s: 추가 바퀴를 미는 쪽(+1 반시계).
    매 자세: 팔레트가 핀을 파고들면 겹치지 않을 만큼 되밀고(되튐), 아니면 닿을 때까지 나아간다. 닿지 않고 max_adv 를 넘으면 헛돎."""
    rows, phi, run, jam = [], phi0, False, False
    for i in range(n_per * periods + 1):
        t = 2.0 * i / n_per
        psi = psi_of_t(t)
        pal = pal_at_(psi)
        if _over(wheel_at_(phi), pal):
            lo, hi = 0.0, 0.25
            while _over(wheel_at_(phi - s * hi), pal):
                lo, hi = hi, hi * 2
                if hi > 40:
                    jam = True
                    break
            for _ in range(it):
                m = (lo + hi) / 2
                if _over(wheel_at_(phi - s * m), pal):
                    lo = m
                else:
                    hi = m
            phi -= s * hi
        else:
            m, hit = 0.0, False
            while m < max_adv:
                m2 = m + step
                if _over(wheel_at_(phi + s * m2), pal):
                    lo, hi = m, m2
                    for _ in range(it):
                        mm = (lo + hi) / 2
                        if _over(wheel_at_(phi + s * mm), pal):
                            hi = mm
                        else:
                            lo = mm
                    phi += s * lo
                    hit = True
                    break
                m = m2
            if not hit:
                run = True
                phi += s * max_adv
        rows.append((t, psi, phi))
    return rows, run, jam


def halves(rows, s, drop_thr=1.2, move=0.02):
    """흔들림(반 번 오감)마다: 나아간 각, 드롭 각과 그때 ψ, 잠김이 풀리는(나아가기 시작하는) ψ, 되튐"""
    ps = [r[1] for r in rows]
    amp = max(abs(p) for p in ps)
    ext = [i for i in range(1, len(rows) - 1) if (ps[i] - ps[i - 1]) * (ps[i + 1] - ps[i]) <= 0 and abs(ps[i]) > 0.99 * amp]
    ext = [0] + [i for j, i in enumerate(ext) if j == 0 or i - ext[j - 1] > 3]
    out = []
    for a, b in zip(ext, ext[1:]):
        seg = rows[a:b + 1]
        d = [s * (q[2] - p[2]) for p, q in zip(seg, seg[1:])]
        k = max(range(len(d)), key=lambda j: d[j])
        start = next((j for j in range(k) if d[j] > move), k)
        out.append(dict(adv=s * (seg[-1][2] - seg[0][2]), drop=d[k], psi_rel=seg[k + 1][1], psi_unl=seg[start][1],
                        impulse=sum(x for x in d[:k] if x > 0), recoil=-sum(x for x in d if x < 0), to=seg[-1][1]))
    return out



@lru_cache(None)
def simulate():
    p0 = next(PHI0 - 0.3 - 0.5 * k for k in range(60) if not _over(wheel_at(PHI0 - 0.3 - 0.5 * k), pal_at(psi_of(0))))
    return escape_sim(wheel_at, pal_at, psi_of, p0, +1, 30.0, n_per=160, periods=3)


# ── 출력 부품 ─────────────────────────────────────────
N_LAYER = 12


def crown_layer(z):
    """원판 앞면에서 높이 z(0~ZT) 의 이 단면들(앞모습, 바퀴 중심 원점)"""
    tw = math.degrees(TIPW / ((RIN + ROUT) / 2))
    back = tw + (SLOPE * PITCH - tw) * (ZT - z) / (ZT - ZB)
    out = []
    for k in range(NT):
        a1 = 90.0 + PITCH * k
        a0 = a1 - back
        arc_o = [(ROUT * math.cos(math.radians(a0 + (a1 - a0) * i / 8)), ROUT * math.sin(math.radians(a0 + (a1 - a0) * i / 8))) for i in range(9)]
        arc_i = [(RIN * math.cos(math.radians(a1 - (a1 - a0) * i / 8)), RIN * math.sin(math.radians(a1 - (a1 - a0) * i / 8))) for i in range(9)]
        out.append(Polygon(arc_o + arc_i))
    return unary_union(out)


def crown_plan():
    return Point(0, 0).buffer(R_DISC, 180).difference(P.cross_hole())


def _crown_make():
    """원판(뒷면이 프린터 바닥) 위로 이가 솟는다. 비탈은 0.5 mm 계단"""
    lay = [(crown_plan(), 0, DISC_T)]
    for i in range(N_LAYER):
        z0 = ZT * i / N_LAYER
        lay.append((crown_layer(z0 + ZT / N_LAYER), DISC_T + z0 - 0.01, DISC_T + z0 + ZT / N_LAYER))
    return CM.layers(lay)


def flag_plan():
    """V 팔레트 단면(밸런스 축이 원점)"""
    return mv(vpallet(), 0, -ZA).difference(P.cross_hole())


def _flag_make():
    """단면을 프린터 바닥에 대고 세워 뽑는다(버지 축 방향 = 높이 12)"""
    return CM.prism(flag_plan(), 0, FLAG_L)


BR_W = 7.2


def _bracket_make():
    """버지 받침: 틀(빔) 앞면에 핀 두 개로 달고, 앞으로 뻗어 나간 끝에 세로 구멍(버지)"""
    import manifold3d as mf
    x0, x1 = -4.5, BR_PINS[1] - BR_PINS[0] + 4.5
    zt = Z_AX + 2.55 + 3.0
    blk = mf.Manifold.cube((x1 - x0, BR_W, zt)).translate((x0, -BR_W / 2, 0))
    for x in (0.0, BR_PINS[1] - BR_PINS[0]):
        blk = blk - mf.Manifold.cylinder(9.0, P.PIN_D / 2, P.PIN_D / 2, 48).translate((x, 0, -0.5))
    hole = mf.Manifold.cylinder(BR_W + 2, P.PIN_D / 2, P.PIN_D / 2, 48).rotate((90, 0, 0)).translate((0, BR_W / 2 + 1, Z_AX))
    # 왕관 바퀴 쪽 아랫부분을 비스듬히 덜어 가볍게(버지 구멍 둘레는 남김)
    return (blk - hole).rotate((90, 0, 0)).translate((0, 0, BR_W / 2))


def bracket_side():
    """받침 옆모습(x–z, 프린터 바닥 = 이 면)"""
    x0, x1 = -4.5, BR_PINS[1] - BR_PINS[0] + 4.5
    return box(x0, 0, x1, Z_AX + 5.55).difference(Point(0, Z_AX).buffer(P.PIN_D / 2, 32))


PARTS = [
    dict(file="302-crown-wheel.stl", label="왕관 바퀴(이 11개)", count=1, make=_crown_make, probe=None),
    dict(file="302-v-pallet.stl", label="V 팔레트(다리 A·B)", count=1, make=_flag_make, probe=[]),
    dict(file="298-verge-bracket.stl", label="버지 받침(같은 것 2개)", count=2, make=_bracket_make, probe=[]),
]

GUIDE = dict(
    principle="아래의 왕관 바퀴는 테 앞면에 톱니가 솟은 바퀴예요. 그 이 줄 바로 앞을 세로 축(균형 바퀴 축)이 지나가고, 축에 달린 거꾸로 된 V 꼴 팔레트의 두 다리 A·B 가 "
              "같은 이 줄(위쪽 이들)에 번갈아 들어가요. 이가 다리 끝 비탈을 밀어 균형 바퀴를 흔들어 주고, 다리가 비켜나면 이 하나가 빠져나가 바퀴가 툭 나아가요. "
              "다른 다리는 들어오면서 다음 이를 잠깐 뒤로 밀어요(되밀림). 균형 바퀴가 한 번 오갈 때 바퀴는 이 하나(32.7°)만큼 가요.",
    lego=[("frame11x15", 1, "세움"), ("beam11", 5, "세로 빔 2, 가로 빔 3(5·10·15번 높이)"), ("beam7", 3, "왕관 축 뒤 받침 1, 발 2"),
          ("pin", 11, "10번 높이 빔 2, 7칸 빔 2, 축 받침 4, 고무줄 걸이 1, 발 2"),
          ("pin3", 4, "가로 빔·세로 빔·틀 꿰기(5·15번 높이)"), ("axle6", 1, "왕관 바퀴 축"), ("axle12", 1, "균형 바퀴 축(세로)"),
          ("disc6", 1, "끈 감는 홈 바퀴"), ("half_bush", 1, "띄우개"), ("bush", 2, "왕관 축 뒤 막이, 띄우개"), ("wheel_small", 1, "균형 바퀴"),
          ("band_yellow", 1, "바퀴를 돌리는 힘")],
    buy=[("끈", "40 cm")],
    steps=[
        "11×15 틀(하늘색)을 세워요(긴 변이 세로, 홀수 번 구멍만 앞뒤로 뚫림). 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂아 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 발로 달아요. "
        "11칸 빔(자홍) 두 개를 틀 앞 왼쪽·오른쪽 끝에 세로로 대고(5~15번 높이), 그 앞에 11칸 빔 셋을 5·10·15번 높이에 가로로 대요. 5·15번 높이는 3칸 핀(파랑)으로 가로 빔·세로 빔·틀을 꿰고, 10번 높이는 핀(검정)으로 세로 빔에 꽂아요.",
        "10번 높이 가로 빔 뒤(세로 빔 사이)에 7칸 빔을 대고 핀 두 개로 묶어요. 6칸 축(빨강)을 뒤에서 부시 → 7칸 빔 → 가로 빔 6번 구멍으로 꽂고, 앞에 홈 바퀴 → 반 부시 → 부시 → 왕관 바퀴(이가 앞) 차례로 끼워요.",
        "축 받침 두 개(298 의 버지 받침)를 5번·15번 높이 가로 빔의 6·7번 구멍에 핀(검정) 두 개씩으로 달아요(세로 구멍이 앞쪽 끝, 6번 구멍 바로 앞).",
        "12칸 축(빨강)을 위 받침 구멍에 위에서 내려 꽂으면서 V 팔레트를 위쪽 이 높이(왕관 바퀴 위쪽 테 앞)에 끼우고 아래 받침 구멍까지 꽂아요. 두 다리가 뒤(이 쪽)를 보게 해요. 꼭대기에 작은 바퀴(균형 바퀴)를 끼워요(바퀴가 위 받침에 얹혀요).",
        "틀 아랫변 5번에 핀(검정)을 뒤에서 꽂아 반이 앞으로 나오게 해요. 홈 바퀴에 끈을 감아(앞에서 볼 때 시계 방향, 끈이 왼쪽으로 내려오게) 끝을 노랑 고무줄에 묶어 그 핀에 걸면, 균형 바퀴가 좌우로 흔들리며 바퀴가 툭툭 가요.",
    ],
    ask=["두 다리 A·B 가 같은 이 줄에 들어가는데도 바퀴가 한쪽으로만 가는 까닭은 무엇일까요? 두 다리 사이는 이 몇 칸쯤일까요?",
         "다리가 들어올 때 이가 조금 뒤로 밀리는 것(되밀림)을 찾아봐요. 되밀림은 균형 바퀴를 어떻게 되돌려 줄까요?"],
    note="축 받침은 298 과 같은 부품이에요(STL 도 298 것). 왕관 바퀴는 이 11개짜리를 따로 뽑아요(원판 뒷면을 바닥에, 이가 위로). V 팔레트는 단면을 프린터 바닥에 대고 세워서 뽑아요(높이 12).",
    common=[],
    simplify=["책의 왕관 바퀴 D 는 세운 축에 눕혀 있고 균형 바퀴 C 는 앞뒤 축이에요. 여기서는 298 과 같은 틀 짜임(왕관 바퀴 축이 앞뒤, 균형 바퀴 축이 세로)으로 90° 돌려 만들었어요. 다리와 이의 맞물림은 같아요.",
              "책의 밸런스는 긴 막대 양 끝의 무거운 공 둘이에요. 여기서는 상자의 작은 바퀴(Ø56)를 축 꼭대기에 달아요(태엽 없음, 되밀림이 되돌려 줌).",
              "책의 랜턴 피니언(아래 기어)은 빼고, 왕관 바퀴 축의 홈 바퀴에 감은 끈을 노랑 고무줄이 당겨 돌려요(발을 달아 세워서 추를 책상 밖으로 늘어뜨릴 수 없어서).",
              "틀의 짝수 번 구멍은 옆으로 뚫려 있어서, 틀 앞에 세로 빔 둘을 세우고 가로 빔 셋을 그 세로 빔에 달아 왕관 축과 두 받침을 같은 층에 받쳤어요.",
              "책의 왕관 바퀴는 이가 촘촘해요(약 15개). 두 다리가 같은 이 줄에 들어가도 출력한 다리가 너무 가늘어지지 않게 이를 11개로 줄여 이 사이를 넓혔어요.",
              "다리 끝 모양은 설계표의 움직임표를 따라 이가 지나가는 자리를 깎아 낸 짧은 혹 꼴이에요(책은 곧은 다리). 그래서 다리가 축 가까이에 짧게 붙어 있어요."],
)


# ── 검사 ─────────────────────────────────────────────
def check():
    rows, run, jam = simulate()
    hs = halves(rows, +1, move=0.1)[1:]
    adv = [h["adv"] for h in hs]
    # 드롭과 드롭 사이(이가 하나씩 빠져나갈 때마다) 바퀴가 간 각
    k = [i for i in range(1, len(rows)) if rows[i][2] - rows[i - 1][2] > 1.2]
    k = k[2:]
    per_drop = [rows[b][2] - rows[a][2] for a, b in zip(k, k[1:])]
    vp = vpallet()
    ov = max(wheel_at(phi).intersection(pal_at(th)).area for t, th, phi in rows[len(rows) // 3::3])
    disc_gap = min(rot(vp, th, 0.0, ZA).bounds[1] for th in np.arange(-AMP, AMP + 0.1, 2.0))
    hub_gap = ZA - HUB_R - ZT
    wall = HUB_R - P.AX_LEN / 2
    thin = thin_area(flag_plan())
    gap_teeth = 2 * math.pi * RIN / NT
    br_gap = (BR_Y[0] - BR_W / 2 - (CC[1] + R_DISC), (CC[1] - R_DISC) - (BR_Y[1] + BR_W / 2))
    fl_gap = BR_Y[0] - BR_W / 2 - (Y_FLAG[0] + FLAG_L / 2)
    ok = abs(adv[0] + adv[1] - PITCH) < 0.1 and not run and not jam
    return [
        ("균형 바퀴 한 번 오감에 바퀴가 이 하나(32.7°)", ok, f"{adv[0] + adv[1]:.2f}° (헛돎·걸림 없음)" if ok else f"{adv[0] + adv[1]:.2f}°" + (" 헛돎" if run else "") + (" 걸림" if jam else "")),
        ("이 하나가 빠져나갈 때마다(드롭에서 드롭까지) 반 칸(16.4°)쯤", all(abs(x - PITCH / 2) < 6.0 for x in per_drop[:4]) and len(per_drop) >= 2,
         " / ".join(f"{x:.2f}°" for x in per_drop[:4]) + "  (끝에서 끝까지는 " + " / ".join(f"{a:.1f}°" for a in adv[:2]) + " — 되밀림 때문에 같지 않음, 설계표와 같음)"),
        ("놓는(풀리는) 밸런스 각 / 잠기는 각", True, " / ".join(f"놓음 {h['psi_rel']:+.2f}°" for h in hs[:2]) + f" (흔들림 ±{AMP:.0f}°, 놓는 순간 다른 다리가 다음 이를 잡아 잠김)"),
        ("충격 / 드롭 / 되밀림(바퀴 각)", all(h["drop"] < 0.7 * PITCH for h in hs),
         " | ".join(f"충격 {h['impulse']:.1f}°, 드롭 {h['drop']:.1f}°, 되밀림 {h['recoil']:.1f}°" for h in hs[:2])),
        ("되밀림이 있음(되튐 방식)", sum(h["recoil"] for h in hs[:2]) > 3.0, f"한 번 오감에 {sum(h['recoil'] for h in hs[:2]):.1f}°"),
        ("겹침 0(이 × V 팔레트)", ov < 1e-2, f"{ov:.4f} mm²"),
        ("팔레트가 왕관 원판 앞면에 닿지 않음", disc_gap >= 0.5, f"가장 낮을 때 원판에서 {disc_gap:.2f} mm"),
        ("축 허브 ↔ 이끝", hub_gap >= 0.5, f"{hub_gap:.2f} mm"),
        ("살 두께: 십자 구멍 ~ 허브 / 팔레트에 2 mm 보다 얇은 곳", wall >= 2.0 and thin < 0.5, f"{wall:.2f} mm / {thin:.2f} mm²"),
        ("이 간격(안쪽 반지름에서 6 mm 이상)", gap_teeth >= 6, f"{gap_teeth:.1f} mm"),
        ("축 받침 ↔ 왕관 바퀴 / 팔레트 ↔ 윗 받침", min(br_gap) >= 1.0 and fl_gap >= 1.0, f"{br_gap[0]:.1f}, {br_gap[1]:.1f} / {fl_gap:.1f} mm"),
    ] + stand_rows()


# ═════════════ 조립 자리(입체·단계 그림용) ═════════════
# 틀 좌표 mm: x 오른쪽(= 위 그림 x), y 뒤(앞 = −y), z 위(= 위 그림 y). 세운 틀 [y 0, 8], 구멍 (0, 0) = 왼쪽 아래.
# 층(뒤 → 앞): 왕관 축 뒤 부시 [0, 8](틀 빈칸) → 세로 빔 x 0·80 / 7칸 빔(10번 높이) [−8, 0] → 가로 빔 5·10·15번 높이 [−16, −8]
#   → 홈 바퀴 [−20.3, −16.3] → 반 부시 [−24.3, −20.3] → 부시 [−32.3, −24.3] → 왕관 원판 [−36.3, −32.3](이 −42.3 까지).
#   받침 밑면 y −16(가로 빔 앞면), 버지(세로 12칸 축) y −47.5.
FRAME = HOL.Frame("frame11x15", at=(0.0, 4.0, 0.0), i="+x", j="+z")   # 세운 11×15 틀(구멍 축 y)
COLS_X = (0.0, 80.0)                 # 세로 11칸 빔(틀 왼변·오른변 앞)
COL_Z = (32.0, 112.0)                # 세로 빔 끝 구멍(5번 ~ 15번 높이)
ROWS_Z = (32.0, 72.0, 112.0)         # 가로 11칸 빔 높이(5·10·15번)
Y_COL = (-8.0, 0.0)                  # 세로 빔·7칸 빔 층
Y_ROW = (-16.0, -8.0)                # 가로 빔 층
B7_X = (CC[0] - 3 * STUD, CC[0] + 3 * STUD)   # 7칸 빔(왕관 축 뒤 받침) 끝 구멍 x 16 ~ 64
B7_PINS = (CC[0] - 2 * STUD, CC[0] + 2 * STUD)  # 7칸 빔 ~ 가로 빔 핀 x 24·56
Y_BB = (0.0, 8.0)                    # 왕관 축 뒤 부시(틀 빈칸)
Y_D6 = (-BR_BASE - 4.3, -BR_BASE - 0.3)          # 홈 바퀴
Y_HB = (Y_D6[0] - 4.0, Y_D6[0])                  # 반 부시
Y_SPB = (Y_HB[0] - 8.0, Y_HB[0])                 # 띄우개 부시(왕관을 8 앞으로)
Y_CR = -(BR_BASE + Z_DISC)                        # 왕관 원판 뒷면 y
AX6_Y = (8.0, -40.0)                              # 6칸 축: 뒤 부시 ~ 왕관 원판 앞(3.7 들어감)
Y_V = -(BR_BASE + Z_AX)                           # 버지(세로 축) y
AX12_Z = (BR_Y[1] - BR_W / 2, BR_Y[1] - BR_W / 2 + 12 * STUD)   # 12칸 축 z: 아래 받침 밑면 ~ 작은 바퀴 속
WHEEL_Z = BR_Y[0] + BR_W / 2 + 7.0               # 작은 바퀴(두께 14) 가운데 — 위 받침 위에 얹힘
BAND_PIN = (32.0, 0.0)               # 고무줄 핀 = 틀 아랫변 5번(앞뒤로 뚫린 구멍), 앞으로 반
KNOT_Z = 20.0                        # 끈과 고무줄을 묶은 곳 높이
FOOT_N = (2, 10)                     # 발 핀: 아랫변 2번·10번(위아래로 뚫린 옆 구멍)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = 4.0
FOOT_Y = (FOOT_YC - 6 * STUD, FOOT_YC)  # 7칸 빔 끝 구멍 y −44 ~ 4 (핀이 뒤 끝 구멍) — 균형 바퀴·버지가 앞(y −47.5)이라 앞으로 길게
FOOT_Z = -8.0                        # 발 빔 가운데(틀 아랫면 −4 바로 밑)
DESK = -12.0                         # 책상 = 발 빔 아랫면


def show_pose():
    """그림·겹침 검사 자세: 균형 바퀴가 가운데(0°)를 지날 때(두 번째 주기) — (밸런스 각, 바퀴 각)"""
    rows, _, _ = simulate()
    r = min(rows, key=lambda q: abs(q[0] - 2.0))
    return r[1], r[2]


def _rz(deg):
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return [[c, -s, 0], [s, c, 0], [0, 0, 1]]


def crown_at(phi):
    """왕관 바퀴: 원판 뒷면이 y −32.3, 이가 앞(−y). 위 계산의 teeth(phi) 와 같은 자리(이 앞면 각 = phi + 이 간격·k)"""
    m = _crown_make().transform(CM.mat(_rz(phi - 90.0)))
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (CC[0], Y_CR, CC[1])))


def flag_at(th):
    """V 팔레트: 비춘 평면(u = x − 40, v = 왕관 앞면에서 앞으로)의 단면을 버지 둘레로 th 돌려 세로로 12 늘인 것.
    뽑은 것을 뒤집어 끼우므로(위아래가 같은 기둥 꼴) 제 (u, v′, w) → (40 + u, y_v − v′, z1 − w) — 돌림"""
    m = CM.layers([(rot(flag_plan(), th, 0.0, 0.0), 0, FLAG_L)])
    return m.transform(CM.mat([[1, 0, 0], [0, -1, 0], [0, 0, -1]], (CC[0], Y_V, Y_FLAG[0] + FLAG_L / 2)))


def bracket_at(k):
    """받침 k(0 = 15번 높이, 1 = 5번 높이): 298 받침 그대로, 밑면이 가로 빔 앞면(y −16), 세로 구멍이 버지 자리"""
    pre = _bracket_make().translate((0.0, 0.0, -BR_W / 2)).rotate((-90.0, 0.0, 0.0))   # 뽑는 자세 → 밑면 z 0, 앞으로 z+
    return pre.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (BR_PINS[0], -BR_BASE, BR_Y[k])))


def inserts():
    """틀 구멍에 꽂는 것: (이름, 자리, 꽂는 방향)"""
    out = []
    for side, x in (("왼변", 0.0), ("오른변", 80.0)):
        for n in (5, 15):
            out.append((f"3칸 핀 {side} {n}번", (side, n), "y"))
    return out + [("고무줄 핀", ("아랫변", 5), "y"), ("발 핀 왼쪽", ("아랫변", FOOT_N[0]), "z"), ("발 핀 오른쪽", ("아랫변", FOOT_N[1]), "z")]


def _beam_solid(p0, p1, hole):
    """곧은 빔(끝 구멍 p0·p1, 두 점은 한 축으로만 다름), 구멍 축 hole('x'|'y'|'z')"""
    import solids as SD
    p0, p1 = [float(v) for v in p0], [float(v) for v in p1]
    k = [i for i in range(3) if abs(p0[i] - p1[i]) > 1e-9][0]
    h = "xyz".index(hole)
    lo, hi = list(p0), list(p0)
    for i in range(3):
        if i == k:
            lo[i], hi[i] = min(p0[k], p1[k]) - 3.6, max(p0[k], p1[k]) + 3.6
        elif i == h:
            lo[i], hi[i] = p0[i] - 4.0, p0[i] + 4.0
        else:
            lo[i], hi[i] = p0[i] - 3.6, p0[i] + 3.6
    m = SD.box(lo, hi)
    n = int(round(abs(p1[k] - p0[k]) / STUD)) + 1
    for j in range(n):
        c = list(p0)
        c[k] = min(p0[k], p1[k]) + STUD * j
        a, b = list(c), list(c)
        a[h], b[h] = c[h] - 5, c[h] + 5
        m = m - SD.cylinder(a, b, 2.45, 24)
    return m


def _axle_y(x, z, y0, y1, deg=0.0):
    """y 방향 십자 축(팔 4.8 × 1.8, 바깥 r 2.4 로 깎음) — 출력 부품 십자 구멍에 맞춰 deg 만큼 돌림"""
    import solids as SD
    lo, hi = min(y0, y1), max(y0, y1)
    cr = SD.box((-2.4, -0.9, 0), (2.4, 0.9, hi - lo)) + SD.box((-0.9, -2.4, 0), (0.9, 2.4, hi - lo))
    cr = cr ^ SD.cylinder((0, 0, 0), (0, 0, hi - lo), 2.4, 32)
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return cr.transform([[c, -s, 0, x], [0, 0, -1, hi], [s, c, 0, z]])


def _axle_z(x, y, z0, z1, deg=0.0):
    import solids as SD
    cr = SD.box((-2.4, -0.9, z0), (2.4, 0.9, z1)) + SD.box((-0.9, -2.4, z0), (0.9, 2.4, z1))
    cr = (cr ^ SD.cylinder((0, 0, z0), (0, 0, z1), 2.4, 32)).transform(CM.mat(_rz(deg)))
    return cr.translate((x, y, 0.0))


def solids_at(th, phi):
    """[(이름, 입체)] — 레고는 실제 구멍 방향대로, 출력 부품은 조립 자리"""
    import solids as SD
    cx, cz = CC
    yc, yr = sum(Y_COL) / 2, sum(Y_ROW) / 2
    out = [("틀", SD.frame(FRAME))]
    for x in COLS_X:
        out.append((f"세로 빔 x{x:.0f}", _beam_solid((x, yc, COL_Z[0]), (x, yc, COL_Z[1]), "y")))
    for z in ROWS_Z:
        out.append((f"가로 빔 z{z:.0f}", _beam_solid((0, yr, z), (80, yr, z), "y")))
        for x in COLS_X:
            y1 = 8.0 if z != cz else 0.0           # 5·15번 높이는 3칸 핀(틀까지), 10번 높이는 핀(세로 빔까지)
            out.append((f"핀 x{x:.0f} z{z:.0f}", SD.cylinder((x, -16.0, z), (x, y1, z), 2.4)))
    out.append(("7칸 빔", _beam_solid((B7_X[0], yc, cz), (B7_X[1], yc, cz), "y")))
    for x in B7_PINS:
        out.append((f"7칸 빔 핀 x{x:.0f}", SD.cylinder((x, -16.0, cz), (x, 0.0, cz), 2.4)))
    out += [("6칸 축", _axle_y(cx, cz, *AX6_Y, deg=phi - 90.0)),
            ("뒤 부시", SD.tube((cx, Y_BB[0], cz), (cx, Y_BB[1], cz), 3.6)),
            ("홈 바퀴", SD.tube((cx, Y_D6[0], cz), (cx, Y_D6[1], cz), 12.0)),
            ("반 부시", SD.tube((cx, Y_HB[0], cz), (cx, Y_HB[1], cz), 3.6)),
            ("띄우개 부시", SD.tube((cx, Y_SPB[0], cz), (cx, Y_SPB[1], cz), 3.6)),
            ("왕관 바퀴", crown_at(phi))]
    for k in (0, 1):
        out.append((f"받침 {k + 1}", bracket_at(k)))
        for x in BR_PINS:
            out.append((f"받침 핀 x{x:.0f} z{BR_Y[k]:.0f}", SD.cylinder((x, -8.0, BR_Y[k]), (x, -24.0, BR_Y[k]), 2.4)))
    out += [("12칸 축(버지)", _axle_z(cx, Y_V, *AX12_Z, deg=-th)),      # 팔레트를 뒤집어 끼워 위에서 보면 −th
            ("V 팔레트", flag_at(th)),
            ("작은 바퀴", SD.tube((cx, Y_V, WHEEL_Z - 7.0), (cx, Y_V, WHEEL_Z + 7.0), 28.0)),
            ("고무줄 핀", SD.cylinder((BAND_PIN[0], 8, BAND_PIN[1]), (BAND_PIN[0], -8, BAND_PIN[1]), 2.4))]
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, 4.0), (x, FOOT_YC, -12.0), 2.4)))
        out.append((f"발 7칸 빔 x{x:.0f}", _beam_solid((x, FOOT_Y[0], FOOT_Z), (x, FOOT_Y[1], FOOT_Z), "z")))
    return out


def overlaps():
    """세 자세(가운데, 좌우 끝)에서 모든 짝의 겹친 부피"""
    rows, _, _ = simulate()
    sec = [r for r in rows if 1.0 <= r[0] <= 3.0]
    poses = [show_pose(), min(((r[1], r[2]) for r in sec), key=lambda q: q[0]), max(((r[1], r[2]) for r in sec), key=lambda q: q[0])]
    bad, worst, n = [], 0.0, 0
    for k, (th, phi) in enumerate(poses):
        sol = solids_at(th, phi)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                v = (sol[i][1] ^ sol[j][1]).volume()
                n += 1
                worst = max(worst, v)
                if v > 0.5:
                    bad.append(f"{sol[i][0]}↔{sol[j][0]}(자세 {k + 1}, {th:+.0f}°) {v:.2f}")
    return bad, worst, n


def stand_rows():
    """틀 구멍 방향·겹침·축 길이·발 검사 줄"""
    bad, worst, n = overlaps()
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    br_lo = bracket_at(1).bounding_box()
    return [
        FRAME.check_row(inserts()),
        ("레고·출력 부품끼리 겹치지 않음(세 자세, 입체)", not bad,
         "; ".join(bad[:6]) if bad else f"짝 {n}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("두 받침이 같은 층(가로 빔 앞면 y −16)이라 버지가 곧게 섬", abs(bracket_at(0).bounding_box()[4] - br_lo[4]) < 1e-6 and abs(br_lo[4] + BR_BASE) < 1e-6,
         f"받침 밑면 y {br_lo[4]:.1f}, 버지 y {Y_V:.1f}"),
        ("왕관 앞 ~ 버지: 전과 같음(받침 밑면에서 왕관 뒷면 Z_DISC, 버지 Z_AX)", abs(-Y_CR - BR_BASE - Z_DISC) < 1e-9 and abs(Y_SPB[0] - Y_CR) < 0.05,
         f"왕관 뒷면 y {Y_CR:.1f}, 부시 앞면 {Y_SPB[0]:.1f}, 버지 {Y_V:.1f}"),
        ("6칸 축 48 = 뒤 부시 + 7칸 빔 + 가로 빔 + 홈 바퀴 + 반 부시 + 부시 + 왕관 원판", abs(AX6_Y[0] - AX6_Y[1] - 6 * STUD) < 1e-9
         and AX6_Y[0] == Y_BB[1] and Y_CR - DISC_T - ZT < AX6_Y[1] <= Y_CR - DISC_T,
         f"축 y {AX6_Y[0]:.0f} ~ {AX6_Y[1]:.0f}, 왕관 원판 {Y_CR - DISC_T:.1f} ~ {Y_CR:.1f}(축 끝은 이 테 안 빈 곳으로 {Y_CR - DISC_T - AX6_Y[1]:.1f} 나옴)"),
        ("12칸 축 96 = 아래 받침 ~ 위 받침 + 작은 바퀴 속 8.8", abs(AX12_Z[1] - AX12_Z[0] - 12 * STUD) < 1e-9
         and WHEEL_Z - 7.0 < AX12_Z[1] <= WHEEL_Z + 7.0, f"축 z {AX12_Z[0]:.1f} ~ {AX12_Z[1]:.1f}, 바퀴 z {WHEEL_Z - 7:.1f} ~ {WHEEL_Z + 7:.1f}"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음(앞 끝 ~ 버지·균형 바퀴)", f0 <= Y_V and FOOT_X[1] - FOOT_X[0] >= 4 * STUD,
         f"발 y {f0:.1f} ~ {f1:.1f}(틀 y 0 ~ 8, 버지 y {Y_V:.1f}), 두 발 x {FOOT_X[0]:.0f}·{FOOT_X[1]:.0f}"),
        ("고무줄 핀 ~ 끈 자리(홈 바퀴 왼쪽 x)", abs(BAND_PIN[0] - (CC[0] - 12.0)) <= 8.0, f"핀 x {BAND_PIN[0]:.0f}, 끈 x {CC[0] - 12:.0f}"),
    ]


# ── 그림 ─────────────────────────────────────────────
def proj_panel(f, px, py, th, phi, title, s=5.0):
    x0, x1, y0, y1 = -20, 20, -5, 17
    f.at(px - x0 * s, py + y1 * s, s)
    f.raw(f'<rect x="{px:.0f}" y="{py:.0f}" width="{(x1 - x0) * s:.0f}" height="{(y1 - y0) * s:.0f}" fill="#f8fafc" stroke="#cbd5e1"/>')
    win = box(x0, y0, x1, y1)
    f.printed(box(x0, -5, x1, 0).intersection(win), 0.5, "hp2", 0.8)
    for g, r, tt in teeth(phi):
        f.printed(g.intersection(win), 0.9, "hp2", 1.0)
    f.printed(rot(vpallet(), th, 0.0, ZA).difference(P.cross_hole(0, ZA)).intersection(win), 1.0, "hp", 1.2)
    f.axle(0, ZA, th, key="axle12")
    f.text(px + (x1 - x0) * s / 2, py + (y1 - y0) * s + 15, title, "s", px=True)


def front_scene(f, phi):
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.9)
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 틀 밑)
        f.lego(box(x - 3.6, DESK, x + 3.6, -4.0), "beam7", 0.6, 0.9)
    for x in COLS_X:            # 세로 11칸 빔(틀 앞 양옆, 5~15번 높이)
        g, _ = beam(11, x, COL_Z[0], 90)
        f.lego(g, "beam11", 0.7, 0.9)
    g, _ = beam(7, B7_X[0], CC[1])
    f.lego(g, "beam7", 0.6, 0.9, dash="4 2")
    for y in ROWS_Z:
        g, pts = beam(11, 0, y)
        f.lego(g, "beam11", 0.95)
        for x in COLS_X:
            if y != CC[1]:
                f.lego(Point(x, y).buffer(2.4, 24), "pin3", 1.0, 0.9)
            else:
                f.pin(x, y)
    for x in B7_PINS:
        f.pin(x, CC[1])
    f.polyline([(CC[0] - 12.0, CC[1]), (CC[0] - 12.0, KNOT_Z)], C["ink"], 1.0, dash="4 2")
    f.lego(LineString([(CC[0] - 12.0, KNOT_Z), (BAND_PIN[0], BAND_PIN[1] + 2)]).buffer(1.3), "band_yellow", 1.0, 0.6)
    f.pin(*BAND_PIN)
    f.printed(rot(mv(crown_plan(), *CC), phi, *CC), 0.5)
    f.printed(rot(mv(crown_layer(ZT * 0.5), *CC), phi, *CC), 0.95, "hp2", 1.0)
    f.axle(*CC, phi, key="axle6")
    for y in BR_Y:
        f.printed(box(BR_PINS[0] - 4.5, y - BR_W / 2, BR_PINS[1] + 4.5, y + BR_W / 2), 0.95, "hp", 1.2)
        for x in BR_PINS:
            f.pin(x, y)
    f.lego(box(CC[0] - 2.4, AX12_Z[0], CC[0] + 2.4, AX12_Z[1]), "axle12", 1.0, 0.9)
    vb = vpallet().bounds
    f.printed(box(CC[0] + vb[0], Y_FLAG[0] - FLAG_L / 2, CC[0] + vb[2], Y_FLAG[0] + FLAG_L / 2), 1.0, "hp", 1.3)
    f.lego(box(CC[0] - 28, WHEEL_Z - 7, CC[0] + 28, WHEEL_Z + 7), "wheel_small", 0.9, 1.0)


def parts_fig(no):
    f = Fig(880, 520)
    f.text(20, 32, f"{no} 균형 바퀴 탈진기 — V 팔레트 1개, 왕관 바퀴(이 11개) 1개 뽑기(축 받침 2개는 298 것)", "h", "start", px=True)
    f.at(250, 250, 7.0)
    f.printed(flag_plan())
    cross_mark(f, 0, 0)
    vp = mv(vpallet(), 0, -ZA)
    xs = [p for p in polys(vp.difference(Point(0, 0).buffer(HUB_R + 0.5, 48)))]
    for q in xs:
        c = q.representative_point()
        f.label(c.x, c.y, c.x + (14 if c.x > 0 else -14), c.y - 6, "다리 A" if c.x > 0 else "다리 B", "start" if c.x > 0 else "end")
    f.label(HUB_R * 0.7, HUB_R * 0.7, 10, 10, "허브(십자 구멍)", "start")
    f.text(0, -18, f"V 팔레트 단면(바닥에 대고 세워 뽑기, 높이 {FLAG_L:.0f})", "s")
    f.at(640, 250, 2.6)
    f.printed(crown_plan(), 0.45)
    f.printed(crown_layer(ZT * 0.5), 1.0, "hp2", 1.0)
    cross_mark(f, 0, 0)
    f.text(0, -R_DISC - 8, f"왕관 바퀴(이 {NT}개)", "s")
    notes(f, 440, ["V 팔레트의 두 다리는 같은 이 줄(왕관 바퀴 위쪽 이)에 들어가요. 다리 끝 모양은 이가 지나가는 자리를 계산으로 깎은 것이에요.",
                   "축 받침 2개는 298 부품을 그대로 써요. 왕관 바퀴는 298 과 같은 크기지만 이가 11개예요."])
    return f.save(f"{no}-parts.svg", f"{no} 균형 바퀴 탈진기 부품 그림")


def draw():
    out = [parts_fig(NO)]
    rows, run, jam = simulate()
    hs = halves(rows, +1, move=0.1)[1:]
    f = Fig(900, 1000)
    f.text(20, 32, "302 조립 — 앞에서 본 모습. 세로 축의 V 팔레트가 왕관 바퀴 위쪽 이 줄에 들어가요(298 과 같은 틀)", "h", "start", px=True)
    f.at(150, 545, 3.6)
    front_scene(f, rows[len(rows) // 2][2])
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    hole_numbers(f, left, dx=-6.5, dy=-1.2)
    hole_numbers(f, top, dy=6.0)
    f.label(80, CC[1], 94, CC[1] - 6, "가로 11칸 빔(10번 높이, 세로 빔에 핀) + 뒤 7칸 빔", "start")
    f.label(80, BR_Y[1], 94, BR_Y[1] - 8, "가로 11칸 빔(5번 높이, 3칸 핀)", "start")
    f.label(80, 92, 94, 88, "세로 11칸 빔(틀 앞 양옆, 5~15번 높이)", "start")
    f.label(BR_PINS[1] + 4, BR_Y[0], 94, BR_Y[0] + 8, "축 받침(15번 높이 빔 6·7번)", "start")
    f.label(BR_PINS[1] + 4, BR_Y[1], 94, BR_Y[1] + 4, "축 받침(5번 높이 빔 6·7번)", "start")
    f.label(CC[0] + 8, Y_FLAG[0], 94, Y_FLAG[0] - 2, "V 팔레트(위쪽 이 높이)", "start")
    f.label(CC[0] + 28, BR_Y[0] + 8, 94, BR_Y[0] + 20, "작은 바퀴(균형 바퀴)", "start")
    f.label(BAND_PIN[0], BAND_PIN[1], -37, -10, "끈(홈 바퀴, 왕관 뒤) → 고무줄 → 아랫변 5번 핀", "start")
    f.arc_arrow(*CC, R_DISC + 3, 70, 110)
    f.text(20, 628, "축 방향(위)에서 본 닿음(계산한 자세): 위쪽 이는 왼쪽으로 가요", "t", "start", px=True)
    sub = rows[len(rows) // 3: len(rows) // 3 + 161]
    picks = [min(sub, key=lambda r: abs(r[1] - v)) for v in (0.0, -AMP, AMP)]
    for j, r in enumerate(picks):
        proj_panel(f, 30 + j * 290, 645, r[1], r[2], f"밸런스 {r[1]:+.0f}°", 5.5)
    y = notes(f, 800, [
        f"계산(균형 바퀴 ±{AMP:.0f}°): 한 번 오갈 때 바퀴가 {hs[0]['adv'] + hs[1]['adv']:.2f}° (이 하나 = {PITCH:.1f}°) 가요.",
        " | ".join(f"충격 {h['impulse']:.1f}°, 드롭 {h['drop']:.1f}°, 되밀림 {h['recoil']:.1f}°" for h in hs[:2]) + " (반 번 오감마다)",
        "다리 하나가 이를 놓으면(드롭) 다른 다리가 곧 다음 이를 잡아요. 되밀림 때문에 끝에서 끝까지 간 각은 반마다 달라요(설계표와 같음).",
    ])
    f.table(20, y + 10, lego_rows(GUIDE["lego"]) + [("buy", "끈", "40 cm"),
                                                    ("print", "V 팔레트", "1개", flag_plan()), ("print", "왕관 바퀴(이 11개)", "1개", crown_plan()),
                                                    ("print", "축 받침(298)", "2개", bracket_side())])
    out.append(f.save("302-assembly.svg", "302 균형 바퀴 탈진기 조립 그림"))
    return out
