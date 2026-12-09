# 294 원통 탈진기(원통 사시도 — 원통과 바퀴 전체) — 균형 바퀴 축 끝의 작은 원통이 가운데가 깎여 껍질만 남아 있다.
# 탈진 바퀴의 쐐기 이 끝이 먼저 껍질 바깥에 얹혀 기다리다가, 입구 입술이 비켜나면 쐐기 비탈이 입술을 밀며(충격) 원통 안으로 들어가 안쪽 벽에 얹힌다.
# 원통이 되돌아오면 출구 입술을 밀며(두 번째 충격) 빠져나가고, 다음 이가 다시 바깥에 얹힌다. 한 번 오갈 때 바퀴는 이 하나(36°)씩 간다.
# 295 는 같은 장치(같은 부품)의 원통 둘레를 크게 그린 그림이다 — items/n295.py 가 같은 치수를 쓴다(바꿀 때는 둘 다).
# 설계표: docs/mm507-sheets/294.md · 295.md (원통 각만 시간표, 바퀴 각은 쐐기와 껍질이 닿는 데서)
# 껍질 모양은 설계표의 움직임표(바깥 쉼 → 충격 1 → 안쪽 쉼 → 충격 2)를 따라 쐐기 이가 지나가는 자리를 원통 관에서 깎아 낸 나머지다.
# 좌표(mm): 11×15 틀을 세운 앞모습, 왼쪽 아래 구멍이 (0,0). z 는 틀 앞면이 0, 앞으로 +.
# 받침(2026-12-10 고침): 11×15 틀의 왼변·오른변 짝수 번(12번)은 옆으로 뚫린 구멍이라 가로 빔을 3칸 핀으로 꿸 수 없다.
#   그래서 15칸 빔 두 개를 틀 앞·뒤에 세로로 대고 아랫변 7번·윗변 7번(앞뒤로 뚫린 구멍)에 3칸 핀으로 꿰어, 두 축을 이 세로 빔의
#   7번·12번 구멍에 꽂는다(두 축 사이 40 mm 그대로, 장치 전체를 한 칸 오른쪽 x 48 로 옮김).
#   세운 틀이 두께 8 mm 모서리로만 서면 넘어지므로 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀을 아래로 꽂고 7칸 빔 둘을 앞뒤로 눕혀 발로 쓴다.
#   3D 검사(구멍 방향·겹침)는 틀 좌표(x 오른쪽, y 뒤, z 위, 틀 앞면 y 0)로 한다: 앞모습 (x, y, 앞 z) → (x, −z, y).
import math
from functools import lru_cache

import common as CM
import holes as HOL
import parts as P
import solids as SD
from draw import *  # noqa: F401,F403
from shapely.geometry import MultiPolygon

NO = 294
NAME = "원통 탈진기(원통 사시도)"

BEAM_X, BEAM_N = 48.0, 7   # 세로 15칸 빔: 아랫변·윗변 7번(x 48)
WC = (BEAM_X, 48.0)        # 탈진 바퀴 축: 세로 빔 7번 구멍
CC = (BEAM_X, 88.0)        # 원통(균형 바퀴) 축: 세로 빔 12번 구멍
NT, PITCH = 10, 36.0
RP = 42.0                  # 쐐기 끝 반지름(원통 축이 이 원 안쪽 2 mm)
RO, RI = 8.0, 5.0          # 원통 바깥·안 반지름(껍질 두께 3)
WL, WH = 8.0, 3.0          # 쐐기 길이(시위), 뒤꿈치 높이
R_RIM = RP - 14.0          # 바퀴 원판 반지름
AMP = 110.0                # 원통(균형 바퀴) 흔들림(±도)
CLR = 0.15
# 앞뒤 층(앞모습 z, 틀 앞면 0): 앞 세로 빔 0~8 → 작은 바퀴(폭 14) 8.2~22.2 → 원통 마개 22.5~27.5 → 껍질 27.5~35.0
#   바퀴 축: 앞 빔 → 부시 8~16 → 부시 16~24 → 반 부시 24~28 → 탈진 바퀴 28.2~34.2(북 ~39.2, 끝 테 ~41.2)
FR_T = HOL.THICK           # 레고 틀·빔 두께 8
Z_BAL = (8.2, 22.2)        # 작은 바퀴(균형 바퀴, 폭 14)
Z_WHEEL = (28.2, 34.2)     # 바퀴 이 층
Z_SHELL = (27.5, 35.0)     # 원통 껍질
CAP_T = 5.0                # 원통 뒤 마개(십자 구멍)
Z_CAP = (Z_SHELL[0] - CAP_T, Z_SHELL[0])
DRUM_R, DRUM_L, FL_R = 6.0, 5.0, 8.0
Z_WC_SPACE = [("bush", FR_T, 2 * FR_T), ("bush", 2 * FR_T, 3 * FR_T), ("half_bush", 3 * FR_T, 3 * FR_T + 4.0)]
Z_WC_BACK = ("bush", -3 * FR_T, -2 * FR_T)      # 바퀴 축 뒤 끝 막이(뒤 빔 뒤)
AX_WC = ("axle8", -3 * FR_T, -3 * FR_T + 64.0)   # 바퀴 축 8칸: 뒤 부시 ~ 북 속(앞 끝 z 40)
AX_CC = ("axle6", Z_CAP[1] - 48.0, Z_CAP[1])     # 원통 축 6칸: 앞 끝이 마개 앞면과 맞음(원통 속은 비어 있음)
# 발
FOOT_N = (2, 10)
STRING_Z = Z_WHEEL[1] + DRUM_L / 2               # 끈이 내려오는 앞뒤 자리(북 가운데)
# 설계표 움직임표(원통 각 ψ, 바퀴 각 φ) — 바퀴는 시계로(φ 가 줄어듦). 이 장치는 이 10개라 바퀴 각을 36/30 배
TAB = [(110.0, 0.8837), (9.13, 0.8837), (-26.37, -9.1710), (-26.37, -11.5486), (-110.0, -11.5486), (-24.37, -11.5486),
       (18.92, -21.1435), (18.92, -29.1163), (110.0, -29.1163)]


def polar(c, r, a):
    return (c[0] + r * math.cos(math.radians(a)), c[1] + r * math.sin(math.radians(a)))


@lru_cache(None)
def tooth0():
    """쐐기 이 하나(바퀴 중심 원점): 끝 P 는 0° 방향 반지름 RP, 뒤꿈치는 반시계 쪽(바퀴가 시계로 도니 P 가 앞장섬), 뒤꿈치에서 살이 원판으로"""
    dth = math.degrees(WL / RP)
    wedge = Polygon([polar((0, 0), RP, 0.0), polar((0, 0), RP + WH, dth), polar((0, 0), RP - 0.6, dth)]).buffer(0.3, 8).buffer(-0.3, 8)
    stalk = Polygon([polar((0, 0), R_RIM - 1, dth - 3.0), polar((0, 0), RP + WH - 0.3, dth - 1.6), polar((0, 0), RP + WH - 0.3, dth + 1.2), polar((0, 0), R_RIM - 1, dth + 3.0)])
    return unary_union([wedge, stalk])


def wheel_at(phi, window=True):
    out = []
    for k in range(NT):
        a = phi + 90 + PITCH * k
        if not window or 40 < (a % 360) < 140:
            out.append(mv(rot(tooth0(), a), *WC))
    return MultiPolygon(out) if out else Polygon()


@lru_cache(None)
def phi_rest():
    """이 끝 P 가 원통 바깥(왼쪽, 거리 RO + 틈)에 얹히는 바퀴 각"""
    for i in range(8000):
        a = 60 + i * 0.01
        p = polar(WC, RP, a)
        if p[0] < CC[0] and abs(math.dist(p, CC) - (RO + CLR)) < 0.02:
            return a - 90
    raise ValueError


def intended():
    out, S = [], PITCH / 30.0
    for (p0, f0), (p1, f1) in zip(TAB, TAB[1:]):
        n = 40 if abs(p1 - p0) > 1 else 20
        for i in range(n + 1):
            u = i / n
            out.append(((p0 + (p1 - p0) * u) * AMP / 110.0, phi_rest() + S * (f0 + (f1 - f0) * u - TAB[0][1])))
    return out


@lru_cache(None)
def shell():
    """원통 껍질 단면(원통 각 0, 앞모습)"""
    sw = unary_union([rot(g, -th, *CC) for th, ph in intended() for g in polys(wheel_at(ph))]).buffer(CLR, 12)
    tube = Point(*CC).buffer(RO, 96).difference(Point(*CC).buffer(RI, 96))
    g = max(polys(tube.difference(sw)), key=lambda q: q.area)
    return max(polys(g.buffer(-0.4, 16).buffer(0.4, 16)), key=lambda q: q.area)   # 입술 끝을 둥글게(칼날처럼 얇은 끝을 없앰)


def pal_at(th):
    return rot(shell(), th, *CC)


def psi_of(t):
    return AMP * math.cos(math.pi * t)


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
    return escape_sim(wheel_at, pal_at, psi_of, phi_rest() + 0.5, -1, 40.0, n_per=240, periods=3)


# ── 출력 부품 ─────────────────────────────────────────
@lru_cache(None)
def wheel_plan():
    teeth = [rot(tooth0(), 90 + PITCH * k) for k in range(NT)]
    return unary_union([Point(0, 0).buffer(R_RIM, 180)] + teeth).difference(P.cross_hole())


def _wheel_make():
    import manifold3d as mf
    t = Z_WHEEL[1] - Z_WHEEL[0]
    drum = mf.Manifold.cylinder(DRUM_L + 0.01, DRUM_R, DRUM_R, 96).translate((0, 0, t - 0.01))
    fl = mf.Manifold.cylinder(2.0, DRUM_R, FL_R, 96).translate((0, 0, t + DRUM_L))
    return CM.prism(wheel_plan(), 0, t) + drum + fl - CM.prism(P.cross_hole(), -1, t + DRUM_L + 3)


def cylinder_plan():
    return mv(shell(), -CC[0], -CC[1])


def _cylinder_make():
    """뒤 마개(십자 구멍, 프린터 바닥) 위로 껍질이 솟는다"""
    cap = Point(0, 0).buffer(RO, 96).difference(P.cross_hole())
    return CM.layers([(cap, 0, CAP_T), (cylinder_plan(), CAP_T - 0.01, CAP_T + Z_SHELL[1] - Z_SHELL[0])])


PARTS = [
    dict(file="294-escape-wheel.stl", label="쐐기 이 탈진 바퀴(이 10개 + 끈 감는 북)", count=1, make=_wheel_make, probe=None),
    dict(file="294-cylinder.stl", label="원통(껍질 + 뒤 마개)", count=1, make=_cylinder_make, probe=None),
]

GUIDE = dict(
    principle="균형 바퀴 축 끝의 작은 원통은 가운데가 깎여 껍질만 조금 남아 있어요. 탈진 바퀴의 쐐기 이 끝이 껍질 바깥에 얹혀 기다리다가, 원통이 돌아 입구가 열리면 "
              "쐐기 비탈이 껍질 끝(입술)을 밀면서(충격) 원통 안으로 들어가 안쪽 벽에 얹혀요. 원통이 되돌아오면 반대쪽 입술을 밀며 빠져나가고, 다음 이가 다시 바깥에 얹혀요. "
              "균형 바퀴가 한 번 오갈 때 바퀴는 이 하나(36°)만큼 가요.",
    lego=[("frame11x15", 1, "세움"), ("beam15", 2, "세로 받침 앞·뒤"), ("pin3", 2, "세로 받침 앞·틀·뒤 꿰기"),
          ("axle8", 1, "바퀴 축"), ("axle6", 1, "원통 축"), ("bush", 3, "띄우개 2, 막이 1"), ("half_bush", 1, "띄우개"),
          ("wheel_small", 1, "균형 바퀴"), ("pin", 2, "발"), ("beam7", 2, "발(틀 밑에 앞뒤로)")],
    buy=[("끈", "40 cm"), ("고리 추 50 g", "1개")],
    steps=[
        "11×15 틀(하늘색)을 세워요(긴 변이 세로). 아랫변·윗변 구멍은 왼쪽부터 1~11번이고 홀수 번만 앞뒤로 뚫려 있어요. 아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래로 꽂고 7칸 빔(하늘색) 둘을 앞뒤로 눕혀 발로 끼워요.",
        "아랫변 7번·윗변 7번에 3칸 핀(파랑)을 꽂고, 15칸 빔(검정) 둘을 틀 뒤와 앞에 세로로 대어 1번·15번 구멍을 핀에 끼워요. 세로 빔 구멍은 아래부터 1~15번이에요.",
        "6칸 축(빨강)을 뒤에서 세로 빔들의 12번 구멍으로 꽂고, 앞에 작은 바퀴(균형 바퀴) → 원통(마개가 축 쪽, 껍질이 앞)을 끼워요. 축 끝이 마개 앞면에서 멈춰 원통 속은 비어 있어야 해요.",
        "8칸 축(검정)에 부시를 끼워 뒤에서 세로 빔들의 7번 구멍으로 꽂고, 앞에 부시 2개 → 반 부시(노랑) → 탈진 바퀴(북이 앞)를 끼워요. 쐐기 이가 원통 껍질과 같은 높이에 와요.",
        "북에 끈을 묶어 앞에서 볼 때 반시계로 감고(끈이 북 오른쪽으로 내려오게) 50 g 추를 걸어요. 앞 발 끝을 책상 모서리에 맞춰 끈이 책상 밖으로 늘어지게 하고 발 뒤쪽을 책으로 눌러 둔 뒤, 균형 바퀴를 손으로 좌우로 크게(반 바퀴 가까이) 흔들어요.",
    ],
    ask=["쐐기 이 끝이 원통 바깥에 얹혀 있을 때와 안쪽에 얹혀 있을 때, 원통을 돌려도 바퀴가 움직이지 않는 까닭은 무엇일까요?",
         "균형 바퀴를 조금만(±30°) 흔들면 바퀴가 갈까요? 입구와 출구 입술이 쐐기 앞을 지나가야 하는 까닭을 생각해 봐요."],
    note="탈진 바퀴는 이 난 판을 프린터 바닥에 대고 뽑아요(북이 위로, 끝 테는 45° 비탈). 원통은 뒤 마개를 바닥에 대고 세워서 뽑아요(껍질이 위로 솟음, 지지대 없음). "
         "쐐기 비탈과 껍질 입술이 서로 미끄러지는 곳이라 가장자리 다듬기(엘리펀트 풋)를 줄이고 사포로 매끈하게 해 주세요.",
    common=[],
    simplify=["실제 원통은 바퀴에 비해 아주 작아요(지름 1~2 mm). 여기서는 껍질 두께(가운데 2.9 mm)를 지키려고 원통 지름을 16 mm 로 키우고, 이를 10개(실물 15개)로 줄였어요.",
              "책의 원통은 쐐기 높이(반 껍질)와 살 높이(통로)가 달리 깎여 있어요. 여기서는 바퀴를 한 층으로 뽑고, 쐐기와 살이 지나가는 자리를 함께 깎아 껍질이 한 가지 모양(약 95°)만 남아요. 쉼과 충격의 차례는 책과 같아요.",
              "원통 위에 붙은 밸런스 대신 상자의 작은 바퀴(Ø56)를 원통 축에 끼우고 손으로 흔들어요(머리카락 태엽 없음).",
              "태엽통 대신 끈과 50 g 추가 바퀴를 돌려요.",
              "11×15 틀의 옆 변은 짝수 번 구멍이 옆으로 뚫려 있어 가로 빔을 꿸 수 없어요. 그래서 15칸 빔을 세로로 대어 두 축을 받치고, 틀 밑에 7칸 빔 두 개를 발로 달았어요. "
              "추가 앞에 매달려 앞으로 넘어지려 하니 발 뒤쪽을 책으로 눌러 주세요."],
)


# ── 3D 자리(틀 좌표: x 오른쪽, y 뒤, z 위, 틀 앞면 y 0) — 구멍 방향·겹침 검사와 단계 그림(steps/m294.py)이 함께 쓴다 ──
FRAME = HOL.Frame("frame11x15", at=(0.0, FR_T / 2, 0.0), i="+x", j="+z")   # 세운 11×15 틀(긴 변이 세로, 구멍 축 y)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = FR_T / 2                                  # 발 핀 자리 y 4(틀 두께 가운데)
FOOT_Y = (FOOT_YC - 3 * STUD, FOOT_YC + 3 * STUD)  # 7칸 빔 끝 구멍(가운데 구멍이 핀): 앞으로 세 칸, 뒤로 세 칸
FOOT_TOP = -FR_T / 2                                # 발 빔 윗면 = 틀 아랫면
FOOT_Z = FOOT_TOP - FR_T / 2                        # 발 빔 가운데
FOOT_PIN = (FOOT_TOP - FR_T, FOOT_TOP + FR_T)       # 발 핀(2칸): 발 빔 8 + 틀 아랫변 8
FLOOR = FOOT_TOP - FR_T                             # 바닥(발 빔 아랫면)
BEAM_FRONT, BEAM_BACK = (-FR_T, 0.0), (FR_T, 2 * FR_T)   # 세로 15칸 빔 y 범위(앞·뒤)
BEAM_Z = (0.0, 14 * STUD)                           # 세로 빔 1번·15번 구멍 높이(아랫변·윗변)


def W(x, y, z=0.0):
    """앞모습 (x, y, 앞으로 z) → 틀 좌표 (x, y 뒤, z 위)"""
    return (float(x), float(-z), float(y))


def _to_world(m, c, z0):
    """제 좌표(앞모습 평면 X·Y, 두께 Z 가 앞으로)로 만든 출력 부품을 앞모습 자리 c, 앞으로 z0 에서 시작하게"""
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (c[0], -z0, c[1])))


def wheel_world(phi):
    return _to_world(_wheel_make().rotate((0, 0, phi)), WC, Z_WHEEL[0])


def cylinder_world(th):
    return _to_world(_cylinder_make().rotate((0, 0, th)), CC, Z_CAP[0])


def pose():
    """단계 그림 자세: 계산한 움직임의 가운데쯤(원통 각, 바퀴 각)"""
    rows = simulate()[0]
    t, th, phi = rows[len(rows) // 2]
    return th, phi


def inserts():
    """틀 구멍에 꽂는 것 전부(이름, 자리, 꽂는 방향)"""
    out = [("세로 빔 3칸 핀(아래)", ("아랫변", BEAM_N), "y"), ("세로 빔 3칸 핀(위)", ("윗변", BEAM_N), "y")]
    out += [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N]
    return out


def _beam_solid(x, ys, z0, n):
    """세로로 선 n 칸 빔(구멍 축 y): 1번 구멍 높이 z0"""
    b = SD.box((x - 3.6, ys[0], z0 - 3.6), (x + 3.6, ys[1], z0 + (n - 1) * STUD + 3.6))
    for k in range(n):
        b = b - SD.cylinder((x, ys[0] - 1, z0 + k * STUD), (x, ys[1] + 1, z0 + k * STUD), 2.45)
    return b


def _foot_solid(x):
    b = SD.box((x - 3.6, FOOT_Y[0] - 3.6, FOOT_Z - FR_T / 2), (x + 3.6, FOOT_Y[1] + 3.6, FOOT_TOP))
    for k in range(7):
        y = FOOT_Y[0] + STUD * k
        b = b - SD.cylinder((x, y, FOOT_Z - 5), (x, y, FOOT_Z + 5), 2.45)
    return b


def _on_axle(key, c, z0, z1, r):
    return (key, SD.tube(W(*c, z0), W(*c, z1), r))


def solids3d():
    """[(이름, 입체, 꿴 축 이름 또는 None)] — 겹침 검사용"""
    th, phi = pose()
    s = [("틀", SD.frame(FRAME), None)]
    s += [("앞 세로 빔", _beam_solid(BEAM_X, BEAM_FRONT, 0.0, 15), None), ("뒤 세로 빔", _beam_solid(BEAM_X, BEAM_BACK, 0.0, 15), None)]
    s += [(f"3칸 핀 z{z:.0f}", SD.cylinder((BEAM_X, BEAM_FRONT[0], z), (BEAM_X, BEAM_BACK[1], z), 2.4), None) for z in BEAM_Z]
    for x in FOOT_X:
        s += [(f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, FOOT_PIN[0]), (x, FOOT_YC, FOOT_PIN[1]), 2.4), None),
              (f"발 빔 x{x:.0f}", _foot_solid(x), None)]
    s += [("바퀴 축", SD.axle(W(*WC, AX_WC[1]), W(*WC, AX_WC[2])), "ax_wc"), ("원통 축", SD.axle(W(*CC, AX_CC[1]), W(*CC, AX_CC[2])), "ax_cc")]
    for k, z0, z1 in Z_WC_SPACE + [Z_WC_BACK]:
        s.append((f"{k} z{z0:.0f}", SD.tube(W(*WC, z0), W(*WC, z1), 3.6), "ax_wc"))
    s.append(("작은 바퀴", SD.tube(W(*CC, Z_BAL[0]), W(*CC, Z_BAL[1]), 28.0), "ax_cc"))
    s.append(("탈진 바퀴", wheel_world(phi), "ax_wc"))
    s.append(("원통", cylinder_world(th), "ax_cc"))
    return s


def check3d():
    sol = solids3d()
    bad, worst = [], 0.0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, b = sol[i], sol[j]
            if {a[0], b[0]} == {"탈진 바퀴", "원통"}:
                continue        # 쐐기 이 × 껍질은 위 2D 움직임 계산에서 봄
            if a[2] and a[2] == b[2] and ({a[0], b[0]} & {"바퀴 축", "원통 축"}):
                continue        # 축 ↔ 그 축에 꿴 부품(십자 구멍)
            v, hit = SD.overlap(a[1], b[1])
            worst = max(worst, v)
            if hit:
                bad.append(f"{a[0]}↔{b[0]} {v:.2f}")
    # 축 길이: 뒤 빔 ~ 꿴 부품을 다 지나는지
    wc_ok = AX_WC[1] <= Z_WC_BACK[1] + 0.01 and Z_WC_BACK[2] <= -2 * FR_T + 0.01 and AX_WC[2] >= Z_WHEEL[1] + 2 and AX_WC[2] <= Z_WHEEL[1] + DRUM_L + 2.0
    cc_ok = AX_CC[1] <= -2 * FR_T and abs(AX_CC[2] - Z_CAP[1]) < 0.01 and AX_CC[1] < Z_BAL[0]
    f0, f1 = -(FOOT_Y[0] - 3.6), -(FOOT_Y[1] + 3.6)   # 앞모습 z 로: 발 앞 끝, 뒤 끝
    return [
        FRAME.check_row(inserts(), "틀 면에 수직으로 꽂는 3칸 핀은 앞뒤로 뚫린 구멍에, 발 핀은 위아래로 뚫린 옆 구멍에"),
        ("겹침 0(입체): 틀·세로 빔·핀·발·축·부시·작은 바퀴·출력 부품", not bad,
         "; ".join(bad) if bad else f"입체 {len(sol)}개 짝마다 겹친 부피 최대 {worst:.3f} mm³"),
        ("바퀴 축 8칸: 뒤 부시 ~ 탈진 바퀴 북 속 / 원통 축 6칸: 뒤 빔 뒤 ~ 마개 앞면", wc_ok and cc_ok,
         f"바퀴 축 z {AX_WC[1]:.0f}~{AX_WC[2]:.0f}(바퀴 {Z_WHEEL[0]}~, 끝 테 앞면 {Z_WHEEL[1] + DRUM_L + 2:.1f}) / 원통 축 z {AX_CC[1]:.1f}~{AX_CC[2]:.1f}(마개 {Z_CAP[0]}~{Z_CAP[1]})"),
        ("세로 빔 3칸 핀 = 뒤 빔 + 틀 + 앞 빔, 발 핀 2칸 = 발 빔 + 틀 아랫변", BEAM_BACK[1] - BEAM_FRONT[0] == 3 * STUD and FOOT_PIN[1] - FOOT_PIN[0] == 2 * STUD,
         f"{BEAM_BACK[1] - BEAM_FRONT[0]:.0f} mm / {FOOT_PIN[1] - FOOT_PIN[0]:.0f} mm"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있고, 끈은 발 앞 끝보다 앞으로 내려옴", f0 >= Z_WC_SPACE[0][1] + 10 and STRING_Z >= f0 + 8 and FOOT_X[1] - FOOT_X[0] >= 6 * STUD,
         f"발 앞모습 z {f1:.1f} ~ {f0:.1f}, 끈 z {STRING_Z:.1f}, 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm"),
        ("작은 바퀴(균형 바퀴)가 바닥에 닿지 않음", CC[1] - 28.0 > FLOOR + 1, f"바퀴 아래 끝 높이 {CC[1] - 28.0:.0f}, 바닥 {FLOOR:.0f}"),
    ]


# ── 검사 ─────────────────────────────────────────────
def check():
    rows, run, jam = simulate()
    hs = halves(rows, -1, move=0.1)[1:]
    adv = [h["adv"] for h in hs]
    ov = max(wheel_at(phi, False).intersection(pal_at(th)).area for t, th, phi in rows[::4])
    sh = shell()
    deg = sh.area / (math.pi * (RO ** 2 - RI ** 2)) * 360
    ws = []
    for a in range(0, 360, 2):
        seg = sh.intersection(LineString([CC, polar(CC, RO + 3, a)]))
        if not seg.is_empty:
            ws.append(seg.length)
    thick = max(ws)
    thin_deg = 2 * sum(1 for w in ws if w < 2.0) / 2
    # 쉼(바퀴가 멈춘 동안 원통 각): 바깥 쉼은 출구 충격 끝 ~ 끝 ~ 입구 충격 시작
    rest = [abs(hs[i]["to"] - hs[i - 1]["psi_rel"]) + abs(hs[i]["to"] - hs[i]["psi_unl"]) for i in (1, 2)]
    cap_wall = RO - P.AX_LEN / 2
    tip_gap = 2 * math.pi * RP / NT - WL
    bal = (math.dist(WC, CC) - 2.56 - 28.0)
    ok = abs(adv[0] + adv[1] - PITCH) < 0.1 and not run and not jam
    return [
        ("균형 바퀴 한 번 오감에 바퀴가 이 하나(36°)", ok, f"{adv[0] + adv[1]:.2f}°" + (" 헛돎" if run else "") + (" 걸림" if jam else "")),
        ("한 번 흔들릴 때 반 칸(18°) 가까이(들어갈 때·나올 때 조금 다름)", all(abs(a - PITCH / 2) < 2.5 for a in adv[:4]), " / ".join(f"{a:.2f}°" for a in adv[:4])),
        ("충격 둘: 들어갈 때·나올 때(바퀴 각)", all(h["impulse"] > 5 for h in hs[:2]), " / ".join(f"{h['impulse']:.2f}°" for h in hs[:2])),
        ("풀림 원통 각(쉼이 끝나고 충격 시작) / 놓는 각", True, " / ".join(f"풀림 {h['psi_unl']:+.1f}°, 놓음 {h['psi_rel']:+.1f}°" for h in hs[:2])),
        ("잠김(쉼) 원통 각: 이 끝이 껍질 바깥·안쪽에 얹혀 바퀴가 멈춘 동안", min(rest) > 60, " / ".join(f"{r:.0f}°" for r in rest) + f" (흔들림 ±{AMP:.0f}°)"),
        ("드롭(입술을 지나 툭 가는 바퀴 각)", all(h["drop"] < 12 for h in hs), " / ".join(f"{h['drop']:.2f}°" for h in hs[:2])),
        ("쉬는 동안 되튐 거의 없음", max(h["recoil"] for h in hs) < 3.0, f"최대 {max(h['recoil'] for h in hs):.2f}°"),
        ("겹침 0(쐐기 이·살 × 원통 껍질)", ov < 1e-2, f"{ov:.4f} mm²"),
        ("남은 껍질 / 살 두께(가운데) / 2 mm 보다 얇은 곳은 두 입술 비탈뿐", 60 < deg < 200 and thick >= 2.5 and thin_deg <= 50,
         f"약 {deg:.0f}° / 가장 두꺼운 곳 {thick:.2f} mm / 입술 끝 비탈 합 {thin_deg:.0f}°(충격면이라 끝이 얇아짐)"),
        ("살 두께: 마개의 십자 구멍 둘레", cap_wall >= 2.0, f"{cap_wall:.2f} mm"),
        ("이 사이 빈칸(이 간격 6 mm 이상)", tip_gap >= 6, f"{tip_gap:.1f} mm(이 간격 {2 * math.pi * RP / NT:.1f})"),
        ("균형 바퀴(작은 바퀴 Ø56) ↔ 바퀴 축", bal >= 1.0, f"{bal:.1f} mm"),
        ("앞뒤: 마개 앞면 = 껍질 시작, 바퀴 층이 껍질 안", Z_SHELL[0] <= Z_WHEEL[0] - 0.5 and Z_SHELL[1] >= Z_WHEEL[1] + 0.5, f"껍질 {Z_SHELL[0]}~{Z_SHELL[1]}, 바퀴 {Z_WHEEL[0]}~{Z_WHEEL[1]}"),
        ("앞뒤: 작은 바퀴 ↔ 앞 세로 빔 / 원통 마개", Z_BAL[0] >= FR_T + 0.1 and Z_CAP[0] >= Z_BAL[1] + 0.2, f"작은 바퀴 {Z_BAL[0]}~{Z_BAL[1]}, 마개 {Z_CAP[0]}~"),
    ] + check3d()


# ── 그림 ─────────────────────────────────────────────
def zoom(f, px, py, th, phi, title, s=7.0):
    x0, x1, y0, y1 = CC[0] - 13, CC[0] + 13, CC[1] - 11, CC[1] + 9
    f.at(px - x0 * s, py + y1 * s, s)
    f.raw(f'<rect x="{px:.0f}" y="{py:.0f}" width="{(x1 - x0) * s:.0f}" height="{(y1 - y0) * s:.0f}" fill="#f8fafc" stroke="#cbd5e1"/>')
    win = box(x0, y0, x1, y1)
    f.path(Point(*CC).buffer(RO, 96).difference(Point(*CC).buffer(RI, 96)), "none", "#cbd5e1", 0.8, dash="3 3")
    f.printed(wheel_at(phi, False).intersection(win), 0.9, "hp2", 1.0)
    f.printed(pal_at(th).intersection(win), 1.0, "hp", 1.3)
    f.text(px + (x1 - x0) * s / 2, py + (y1 - y0) * s + 15, title, "s", px=True)


def front_scene(f, th, phi):
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    f.lego(fr, "frame11x15", 0.9)
    g, pts = beam(15, BEAM_X, 0, 90)
    f.lego(g, "beam15", 0.95)
    for y in (0, 112):
        f.lego(Point(BEAM_X, y).buffer(2.4, 24), "pin3", 1.0, 0.9)
    for x in FOOT_X:
        f.lego(box(x - 3.6, -12, x + 3.6, -4), "beam7", 0.9)
    f.lego(Point(*CC).buffer(28, 96).difference(Point(*CC).buffer(14, 64)), "wheel_small", 0.4, 0.9)
    f.printed(rot(mv(wheel_plan(), *WC), phi, *WC), 0.85)
    f.path(Point(*WC).buffer(DRUM_R, 64), "none", C["part_s"], 0.8, dash="3 2")
    f.axle(*WC, phi, key="axle8")
    f.printed(Point(*CC).buffer(RO, 64), 0.35, "hp2", 0.8, dash="3 2")
    f.printed(pal_at(th), 1.0, "hp", 1.3)


def parts_fig(no):
    f = Fig(880, 560)
    f.text(20, 32, f"{no} 원통 탈진기 — 쐐기 이 탈진 바퀴 1개, 원통 1개 뽑기", "h", "start", px=True)
    f.at(220, 270, 2.6)
    f.printed(wheel_plan())
    f.path(Point(0, 0).buffer(DRUM_R, 64), "none", C["part_s"], 0.9, dash="3 2")
    cross_mark(f, 0, 0)
    a = 90 + PITCH
    f.label(*polar((0, 0), RP + 1, a + 4), -60, 70, f"쐐기 이 × {NT}(끝 반지름 {RP:.0f}, 쐐기 길이 {WL:.0f})", "start")
    f.text(0, -RP - 12, f"앞에서 본 바퀴(두께 {Z_WHEEL[1] - Z_WHEEL[0]:.0f}, 앞에 끈 감는 북)", "s")
    # 원통: 앞모습 + 비스듬히 본 모습
    f.at(600, 170, 8.0)
    f.printed(Point(0, 0).buffer(RO, 96), 0.25, "hp2", 0.6, dash="3 2")
    f.printed(cylinder_plan())
    f.label(*cylinder_plan().representative_point().coords[0], 10, 10, "껍질(가운데 두께 2.9, 남은 부분)", "start")
    f.text(0, -RO - 4, "앞에서 본 원통(점선: 뒤 마개)", "s")
    f.at(600, 395, 5.0)
    hgt = CAP_T + Z_SHELL[1] - Z_SHELL[0]
    sh = cylinder_plan()
    ob = lambda g, z: affinity.affine_transform(g, [1, 0.0, 0, 0.45, 0, z])
    f.printed(ob(Point(0, 0).buffer(RO, 96), 0), 0.5, "hp2", 0.8)
    for zz in np.linspace(CAP_T, hgt, 8):
        f.printed(ob(sh, zz), 0.25, "hp", 0.4)
    f.printed(ob(sh, hgt), 1.0, "hp", 1.2)
    f.text(0, -RO - 5, f"비스듬히 본 원통(아래 마개 {CAP_T:.0f} + 껍질 {Z_SHELL[1] - Z_SHELL[0]:.1f})", "s")
    notes(f, 515, ["껍질 모양은 계산으로 깎았어요: 「바깥 쉼 → 충격 1 → 안쪽 쉼 → 충격 2」 동안 쐐기 이와 살이 지나가는 자리를 원통 관에서 덜어 낸 나머지예요.",
                   "원통은 마개를 프린터 바닥에 대고 세워 뽑아요. 축은 마개에만 들어가고 원통 속은 비어 있어요(쐐기 이가 들어갈 자리)."])
    return f.save(f"{no}-parts.svg", f"{no} 원통 탈진기 부품 그림")


def draw():
    out = [parts_fig(NO)]
    rows, run, jam = simulate()
    hs = halves(rows, -1, move=0.1)[1:]
    f = Fig(900, 1000)
    f.text(20, 32, "294 조립 — 앞에서 본 모습(균형 바퀴는 원통 뒤, 비쳐 보이게). 세로 15칸 빔의 12번 구멍에 원통 축, 7번 구멍에 바퀴 축", "h", "start", px=True)
    f.at(150, 560, 3.5)
    i0 = len(rows) // 2
    front_scene(f, rows[i0][1], rows[i0][2])
    fr, bot, left, right, top = frame(11, 15, 0, 0)
    hole_numbers(f, bot, dy=-7.0)
    hole_numbers(f, top, dy=6.0)
    f.label(BEAM_X, 4, 96, -2, "15칸 빔 앞·뒤(세로, 아랫변·윗변 7번에 3칸 핀)", "start")
    f.label(FOOT_X[1], -8, 96, -14, "발: 7칸 빔 둘(아랫변 2번·10번 핀, 앞뒤로 눕힘)", "start")
    f.label(CC[0] + RO, CC[1], 96, CC[1] + 20, "원통(6칸 축 끝, 껍질이 바퀴 이 높이)", "start")
    f.label(CC[0] + 20, CC[1] + 20, 96, CC[1] + 34, "작은 바퀴(균형 바퀴, 원통 뒤)", "start")
    f.label(WC[0] + DRUM_R, WC[1], 96, 14, "끈 → 50 g 추(북 오른쪽으로 내려옴)", "start")
    f.line(WC[0] + DRUM_R, WC[1] - 2, WC[0] + DRUM_R, -12, "arr", False, True)
    f.arc_arrow(*WC, RP + 6, 60, 20)
    f.text(20, 620, "원통 둘레 확대(계산한 자세): 쐐기 이(빗금 반대)와 원통 껍질", "t", "start", px=True)
    sub = rows[len(rows) // 3: len(rows) // 3 + 241]
    def at(v, rising):
        cand = [r for p, r in zip(sub, sub[1:]) if (r[1] > p[1]) == rising]
        return min(cand, key=lambda r: abs(r[1] - v))
    st = [(at(AMP - 1, False), "① 바깥 쉼"), (at(hs[0]["psi_unl"] - 6 if hs[0]["to"] < 0 else hs[1]["psi_unl"] - 6, False), "② 입구 입술을 밀며 들어감"),
          (at(-AMP + 1, False), "③ 안쪽 쉼"), (at(hs[0]["psi_unl"] + 6 if hs[0]["to"] > 0 else hs[1]["psi_unl"] + 6, True), "④ 출구 입술을 밀며 나옴")]
    for j, (r, ttl) in enumerate(st):
        zoom(f, 25 + j * 215, 635, r[1], r[2], f"{ttl} (원통 {r[1]:+.0f}°)", 7.0)
    y = notes(f, 820, [
        f"계산(원통 ±{AMP:.0f}°): 한 번 흔들릴 때 바퀴가 " + " / ".join(f"{h['adv']:.2f}°" for h in hs[:2]) + f" 가요(한 번 오감에 {hs[0]['adv'] + hs[1]['adv']:.1f}° = 이 하나).",
        "충격 " + " / ".join(f"{h['impulse']:.1f}°" for h in hs[:2]) + ", 드롭 " + " / ".join(f"{h['drop']:.1f}°" for h in hs[:2]) + ". 쉬는 동안 바퀴는 껍질 바깥·안쪽에 얹혀 멈춰 있어요.",
        "층(뒤 → 앞): 뒤 세로 빔 → 틀 → 앞 세로 빔 → 작은 바퀴(원통 축) / 부시 2개 + 반 부시(바퀴 축) → 원통 마개 → 껍질·바퀴 이(같은 높이) → 바퀴 북.",
    ])
    f.table(20, y + 10, lego_rows(GUIDE["lego"]) + [("buy", "끈", "40 cm"), ("buy", "고리 추 50 g", "1개"),
                                                    ("print", "쐐기 이 탈진 바퀴", "1개", wheel_plan()), ("print", "원통", "1개", Point(0, 0).buffer(RO, 48))])
    out.append(f.save(f"{NO}-assembly.svg", f"{NO} 원통 탈진기 조립 그림"))
    return out
