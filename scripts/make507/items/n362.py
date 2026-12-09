# 362 비스듬한 홈으로 왕복 이동 — 아래 원통을 비스듬한 평면으로 자른 자리에 홈이 한 바퀴 둘러 있다(펼치면 사인 물결).
# 위 축 끝 팔에 꽂은 핀이 원통 꼭대기의 홈에 끼어, 원통이 돌면 위 축과 그 드럼이 돌지 않고 옆으로만 오간다.
# 설계표: docs/mm507-sheets/362.md (핀 x = XC − A·cos θ, 위 축·드럼은 돌지 않음, 홈 벽은 핀과 늘 같은 거리)
# 원통은 세워서 뽑는다. 홈 천장이 생기지 않게 106 처럼 원통을 홈에서 둘로 나눴다(아래 조각 = 홈 한쪽 벽 + 심, 위 조각 = 다른 벽 + 뚜껑).
# 틀: 5×7 틀 두 개를 짧은 변이 아래로 가게 세워 40 mm 떨어지게 마주 놓는다(틀 좌표: 왼쪽 아래 구멍 (0,0), x 0~32, y 0~48).
# 원통 축 = 왼변 3번(0,16), 위 축 = 왼변 7번(왼쪽 위 모서리, 0,48).
import math
from functools import lru_cache

import manifold3d as mf

import common as CM
import holes as HO
import parts as P
from draw import *  # noqa: F401,F403

NO = 362
NAME = "비스듬한 홈으로 왕복 이동"

CYL_C = (0.0, 16.0)     # 원통 축(틀 좌표)
UP_C = (0.0, 48.0)      # 위 축
GAP = 40.0              # 두 틀 안쪽 면 사이
HB = 4.0                # 반 부시
R = 15.0                # 원통 반지름
RB = 11.0               # 홈 바닥 반지름
H = GAP - 2 * HB - 0.6  # 원통 길이 31.4
A = 10.0                # 홈 가운데 선이 ±10 (오감 20)
PIN_R = 2.4
HG = 2.65               # 홈 반폭(핀 + 틈 0.25, 106 과 같음)
H_CORE = 29.0           # 아래 조각 심 높이
BORE_CL = 0.2
KEY = (6.0, 0.0)
NTH = 1440
# 핀 팔(출력): 위 축에 십자 구멍으로 박히고, 아래로 레고 핀을 꽂는다
ARM_T = 10.0            # 팔 두께(축 방향)
ARM_W = 10.0            # 팔 폭
PIN_TIP = CYL_C[1] + RB + 0.5            # 핀 끝 높이(홈 바닥과 0.5)
ARM_BOT = PIN_TIP + 7.9                  # 팔 아랫면(핀이 7.9 나옴) 35.5
HUB_R = 5.5
DRUM_GAP = 2 * A + 0.5   # 핀이 맨 왼쪽일 때 드럼 안쪽 반 부시 ~ 앞 틀 바깥면(오른쪽으로 20 가도 닿지 않게)
FT = HO.THICK            # 레고 틀 두께 8
DRUM_W = 4.0 + 4.0 + 4.0  # 드럼 묶음: 반 부시 4 + 홈 바퀴(4185) 4 + 반 부시 4
PIN_TOP = ARM_BOT + 7.9  # 핀 위 끝(핀 팔 구멍 바닥) — 16 mm 핀이라 아래 끝은 PIN_TOP − 16
UP_LEN = DRUM_GAP + DRUM_W + GAP + 2 * FT + 0.5   # 위 축에 필요한 길이(핀이 맨 왼쪽일 때 뒤 틀 바깥면까지 + 0.5)

# ── 3D 조립 자리(단계 그림·겹침 검사): 세상 좌표 x 오른쪽, y 뒤(앞 = −y), z 위. 위 틀 좌표 (x, y) → 세상 (x, ·, z = y).
# 두 틀은 앞을 보고 세워(구멍 축 = y) 안쪽 면 사이 40: 앞 틀 y −28 ~ −20, 뒤 틀 20 ~ 28. 원통 축 = 왼변 3번 (x 0, z 16), 위 축 = 왼변 7번 (0, 48).
# 원통 제 좌표(z = 축, 0 = 앞 끝) → 세상: 제 x → z(꼭대기), 제 y → x, 제 z → y (돌림, 거울 아님)
FRONT = HO.Frame("frame5x7", at=(0.0, -GAP / 2 - FT / 2, 0.0), i="+x", j="+z")
BACK = HO.Frame("frame5x7", at=(0.0, GAP / 2 + FT / 2, 0.0), i="+x", j="+z")
Y_IN = GAP / 2                       # 틀 안쪽 면 ±20
Y_OUT = GAP / 2 + FT                 # 틀 바깥면 ±28
AX9_Y = (-Y_OUT, -Y_OUT + 9 * STUD)  # 원통 축 −28 ~ 44(뒤 틀 → 부시 → 12이 기어)


def centre(th):
    """홈 가운데 선의 축 방향 자리(원통 왼쪽 끝에서): 비스듬한 평면 자리 = 사인 물결"""
    return H / 2 - A * np.cos(np.asarray(th))


TH = np.linspace(0, 2 * np.pi, NTH, endpoint=False)


@lru_cache(None)
def envelope(r):
    """반지름 r 에서 홈 아래 벽·위 벽(축 방향 자리). 핀 둘레(반지름 HG)를 홈 길을 따라 쓸어 낸 넓이의 끝(106 과 같은 셈)"""
    ac = centre(TH)
    dth = 2 * np.pi / NTH
    lo, hi = ac - HG, ac + HG
    K = int(math.ceil(HG / (r * dth)))
    for k in range(-K, K + 1):
        du = r * k * dth
        if abs(du) >= HG:
            continue
        s = math.sqrt(HG * HG - du * du)
        sh = np.roll(ac, -k)
        lo = np.minimum(lo, sh - s)
        hi = np.maximum(hi, sh + s)
    return lo, hi


RS = [RB - 0.5] + list(np.linspace(RB, R, 9))


def _hf_solid(rs, zb, zt):
    """둘레 NTH × 반지름 len(rs) 격자로 만든 고리(아래 zb, 위 zt) — 물 샐 틈 없는 겉면(106 과 같음)"""
    M = len(rs)
    c, s = np.cos(TH), np.sin(TH)
    V = []
    for zz in (zt, zb):
        for i in range(NTH):
            for j in range(M):
                V.append((rs[j] * c[i], rs[j] * s[i], zz[i, j]))
    V = np.asarray(V, dtype=np.float32)
    off = NTH * M
    Tt = lambda i, j: (i % NTH) * M + j  # noqa: E731
    F = []
    for i in range(NTH):
        for j in range(M - 1):
            a, b, cc, d = Tt(i, j), Tt(i, j + 1), Tt(i + 1, j + 1), Tt(i + 1, j)
            F += [(a, b, cc), (a, cc, d)]
            F += [(a + off, cc + off, b + off), (a + off, d + off, cc + off)]
        for j, sg in ((M - 1, 1), (0, -1)):
            b0, b1, t0, t1 = Tt(i, j) + off, Tt(i + 1, j) + off, Tt(i, j), Tt(i + 1, j)
            if sg > 0:
                F += [(b0, b1, t1), (b0, t1, t0)]
            else:
                F += [(b0, t1, b1), (b0, t0, t1)]
    return mf.Manifold(mf.Mesh(vert_properties=V, tri_verts=np.asarray(F, dtype=np.uint32)))


def _walls():
    lo = np.stack([envelope(max(r, RB))[0] for r in RS], axis=1)
    hi = np.stack([envelope(max(r, RB))[1] for r in RS], axis=1)
    return lo, hi


def _cyl(r, z0, z1, x=0.0, y=0.0, n=128):
    return mf.Manifold.cylinder(z1 - z0, r, r, n).translate((x, y, z0))


def _cross(z0, z1):
    return CM.prism(P.cross_hole(), z0, z1)


@lru_cache(None)
def drum_a():
    """아래 조각: 바닥 판 + 홈 아래 벽 + 가운데 심(홈 바닥) + 맞춤 돌기"""
    rs = [2.0, RB - 0.01] + list(np.linspace(RB, R, 9))
    lo = np.stack([envelope(max(r, RB))[0] for r in rs], axis=1)
    lo[:, 0] = lo[:, 1] = H_CORE
    body = _hf_solid(rs, np.zeros_like(lo), lo) + _cyl(1.5, H_CORE - 0.5, H_CORE + 1.6, *KEY, n=32)
    return body - _cross(-1, H + 1)


@lru_cache(None)
def drum_b_placed():
    """위 조각(조립 자리): 홈 위 벽 + 뚜껑"""
    rs = [2.0, RB + BORE_CL - 0.01] + list(np.linspace(RB + BORE_CL, R, 9))
    hi = np.stack([envelope(max(r, RB))[1] for r in rs], axis=1)
    hi[:, 0] = hi[:, 1] = H_CORE
    body = _hf_solid(rs, hi, np.full_like(hi, H))
    return body - _cross(-1, H + 1) - _cyl(1.75, H_CORE - 1, H + 1, *KEY, n=32)


def drum_b():
    return drum_b_placed().mirror((0, 0, 1)).translate((0, 0, H))


def _teardrop_xz(cx, cz, r):
    s = r / math.sqrt(2)
    return unary_union([Point(cx, cz).buffer(r, 48), Polygon([(cx - s, cz + s), (cx, cz + r * math.sqrt(2)), (cx + s, cz + s), (cx, cz)])])


def arm_profile():
    """핀 팔 옆모습(틀 좌표 x·y): 위 축 허브 + 아래로 내린 덩이"""
    hub = Point(*UP_C).buffer(HUB_R, 64)
    body = box(UP_C[0] - ARM_W / 2, ARM_BOT, UP_C[0] + ARM_W / 2, UP_C[1])
    return unary_union([hub, body]).difference(P.cross_hole(*UP_C))


@lru_cache(None)
def arm():
    """뽑는 자세: 판(두께 ARM_T)을 눕혀 십자 구멍이 위아래. 핀 구멍(세로, 조립에서 아래로)은 눕힌 자세에서 가로라 물방울 꼴"""
    prof = affinity.translate(arm_profile(), -UP_C[0], -UP_C[1])   # 위 축이 원점
    body = CM.prism(prof, 0, ARM_T)
    hole2d = _teardrop_xz(0.0, ARM_T / 2, P.PIN_D / 2)           # (x, 뽑는 높이 z) 평면
    L = 7.9 + 0.3   # 아랫면 밖 0.3 부터 파서 구멍 깊이 7.9(핀 가운데 턱까지)
    hole = CM.cross_section(hole2d).extrude(L)                    # (x, z, 길이) → y 방향으로
    hole = hole.transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, 1, 0]], (0, ARM_BOT - UP_C[1] - 0.3, 0)))
    return body - hole


from shapely import affinity  # noqa: E402


def _drum_world(m, phi=0.0):
    """원통 제 좌표 → 세상(phi = 원통이 돈 각, 0 이면 제 각 0 이 꼭대기)"""
    m = m.rotate((0, 0, phi))
    return m.transform([[0, 1, 0, 0.0], [0, 0, 1, -H / 2], [1, 0, 0, CYL_C[1]]])


def drum_a_at(phi=0.0):
    return _drum_world(drum_a(), phi)


def drum_b_at(phi=0.0):
    return _drum_world(drum_b_placed(), phi)


def arm_at(phi=0.0):
    """핀 팔: 옆모습(x, 높이)을 세상 (x, z) 에, 두께(뽑는 높이)를 −y 쪽으로(돌림). 가운데가 핀 자리 y = pin_z(phi)"""
    zp = pin_z(phi)
    return arm().transform([[1, 0, 0, UP_C[0]], [0, 0, -1, zp + ARM_T / 2], [0, 1, 0, UP_C[1]]])


def up_axle_y(phi=0.0):
    """위 축(12칸)의 앞 끝·뒤 끝 y 와 드럼 안쪽 반 부시 뒷면 y"""
    d = pin_z(phi) + A
    zin = -Y_OUT - DRUM_GAP + d
    return zin - DRUM_W, zin - DRUM_W + 12 * STUD, zin


def inserts():
    """두 틀 구멍에 꽂는 축(구멍 축 = y): 앞·뒤 틀 같은 자리"""
    return [("원통 축", ("왼변", 3), "y"), ("위 축", ("왼변", 7), "y")]


def solids3d(phi=0.0):
    import solids as S
    cz, uz = CYL_C[1], UP_C[1]
    y0, y1, zin = up_axle_y(phi)
    zp = pin_z(phi)
    out = [("앞 틀", S.frame(FRONT)), ("뒤 틀", S.frame(BACK)),
           ("원통 축", S.axle((0, AX9_Y[0], cz), (0, AX9_Y[1], cz))),
           ("반 부시 앞", S.tube((0, -Y_IN, cz), (0, -Y_IN + HB, cz), 3.6)), ("반 부시 뒤", S.tube((0, Y_IN - HB, cz), (0, Y_IN, cz), 3.6)),
           ("원통 아래 조각", drum_a_at(phi)), ("원통 위 조각", drum_b_at(phi)),
           ("부시", S.tube((0, Y_OUT, cz), (0, Y_OUT + 8, cz), 3.6)), ("12이 기어", S.tube((0, Y_OUT + 8, cz), (0, Y_OUT + 16, cz), 4.75)),
           ("위 축", S.axle((0, y0, uz), (0, y1, uz))), ("핀 팔", arm_at(phi)),
           ("핀", S.axle((0, zp, PIN_TOP - 16.0), (0, zp, PIN_TOP))),
           ("드럼 반 부시 안", S.tube((0, zin - 4, uz), (0, zin, uz), 3.6)), ("홈 바퀴", S.tube((0, zin - 8, uz), (0, zin - 4, uz), 12.0)),
           ("드럼 반 부시 밖", S.tube((0, zin - 12, uz), (0, zin - 8, uz), 3.6))]
    return out


ALLOW = {("원통 축", "원통 아래 조각"), ("원통 축", "원통 위 조각"), ("위 축", "핀 팔")}   # 십자 구멍


def overlaps():
    import solids as S
    bad, worst, n = [], 0.0, 0
    for phi in (0.0, 90.0, 180.0):
        sol = solids3d(phi)
        for i in range(len(sol)):
            for j in range(i + 1, len(sol)):
                a, b = sol[i][0], sol[j][0]
                if (a, b) in ALLOW or (b, a) in ALLOW:
                    continue
                v, hit = S.overlap(sol[i][1], sol[j][1])
                n += 1
                worst = max(worst, v)
                if hit:
                    bad.append(f"{a}↔{b}(원통 {phi:.0f}°) {v:.2f} mm³")
    return bad, worst, n

PARTS = [
    dict(file="362-cyl-a.stl", label="홈 원통 아래 조각(심 달림)", count=1, make=drum_a, probe=None),
    dict(file="362-cyl-b.stl", label="홈 원통 위 조각(뚜껑)", count=1, make=drum_b, probe=None),
    dict(file="362-pin-arm.stl", label="핀 팔(위 축에 박힘)", count=1, make=arm, probe=[(0, 0)]),
]

GUIDE = dict(
    principle="아래 원통의 홈은 원통을 비스듬한 평면으로 자른 자리를 한 바퀴 두르고 있어요. 원통이 돌면 꼭대기에 오는 홈 자리가 좌우로 오가요. "
              "위 축 끝의 핀이 그 홈에 끼어 있어서, 위 축과 드럼은 돌지 못하고 옆으로만 밀렸다 당겨졌다 해요. 원통 한 바퀴에 한 번 20 mm 를 오가요.",
    lego=[("frame5x7", 2, "양쪽 받침"), ("axle9", 1, "원통 축"), ("axle12", 1, "위 축"), ("half_bush", 4), ("bush", 1),
          ("pin", 1, "따라가는 핀"), ("gear12", 1, "손잡이"), ("disc6", 1, "드럼")],
    steps=[
        "원통 두 조각을 9칸 축(연회색)에 끼워 맞대요. 아래 조각의 작은 돌기가 위 조각의 작은 구멍에 들어가는 방향이 하나뿐이에요. 두 조각 사이 틈이 비스듬한 홈이에요.",
        "5×7 틀(검정) 두 개를 짧은 변이 아래로 가게 세워 40 mm(5칸) 떨어지게 마주 놓아요. 왼변 구멍을 아래부터 1~7번이라고 해요.",
        "원통 축을 앞 틀 왼변 3번 → 반 부시(노랑) → 원통 → 반 부시 → 뒤 틀 왼변 3번으로 꿰고, 뒤 틀 바깥에 부시(연회색)와 12이 기어(검정) 손잡이를 끼워요.",
        "핀 팔의 아래 구멍에 핀(검정)을 반만 꽂아요. 12칸 축(빨강)에 반 부시 → 홈 바퀴(드럼) → 반 부시를 끝에서 1.5칸쯤 끼우고, 앞 틀 왼변 7번(위 모서리) → 핀 팔 → 뒤 틀 왼변 7번으로 꿰면서 핀을 원통 꼭대기 홈에 넣어요. 드럼과 앞 틀 사이를 20 mm 넘게 띄워요.",
        "손잡이를 고르게 돌리며 위 축과 드럼이 돌지 않고 옆으로만 오가는지 봐요.",
    ],
    ask=["원통을 한 바퀴 돌리면 위 축은 몇 번 오갈까요? 가장 빨리 움직이는 때는 핀이 홈의 어디에 있을 때일까요?",
         "위 축이 돌지 않는 까닭은 무엇일까요? 핀을 빼면 어떻게 될까요?"],
    note="원통 두 조각은 106 처럼 세워서 뽑아요: 아래 조각은 바닥 판이 아래, 위 조각은 뚜껑이 아래. 핀 팔은 넓은 면을 바닥에 눕혀 뽑아요(핀 구멍이 물방울 꼴이라 지지대가 필요 없어요).",
    simplify=["책의 기둥 셋 대신 5×7 틀 두 개가 위 축과 원통 축을 받쳐요. 원통과 위 축은 같은 두 틀 사이에 있어요.",
              "책의 큰 드럼 대신 레고 홈 바퀴(Ø24)를 위 축 끝(앞 틀 바깥)에 끼워 드럼으로 써요. 위 축과 함께 옆으로만 오가요.",
              "책의 핀은 위 축을 꿰뚫지만, 여기서는 위 축에 박힌 핀 팔의 아래 구멍에 레고 핀을 꽂아요.",
              "홈 천장이 생기면 지지대 없이 뽑을 수 없어서, 원통을 홈에서 두 조각으로 나눠 뽑아 맞대요."],
)


# ═════════════ 계산 ═════════════
def pin_z(phi_deg):
    """원통이 phi 돌았을 때 핀(위 축) 축 방향 자리(가운데가 0). 핀은 원통 꼭대기 — phi = 0 일 때 원통 각 0 이 꼭대기"""
    th = math.radians(-phi_deg)
    return float(centre(th)) - H / 2


def _pin_margins(phi_deg, r):
    lo, hi = envelope(r)
    th0 = (math.radians(-phi_deg)) % (2 * math.pi)
    a0 = float(centre(th0))
    up, dn = 9e9, 9e9
    for t in np.linspace(0, 2 * math.pi, 72, endpoint=False):
        du, da = PIN_R * math.cos(t), PIN_R * math.sin(t)
        th = (th0 + du / r) % (2 * math.pi)
        zl = np.interp(th, TH, lo, period=2 * math.pi)
        zh = np.interp(th, TH, hi, period=2 * math.pi)
        up = min(up, zh - (a0 + da))
        dn = min(dn, (a0 + da) - zl)
    return up, dn


# ═════════════ 그림 ═════════════
def _front_scene(f, phi, title):
    """앞에서 본 모습: 가로 = 축 방향 z(두 틀 사이 가운데 0), 세로 = 틀 y"""
    zp = pin_z(phi)
    for sx in (-1, 1):
        x0 = sx * GAP / 2
        f.lego(box(min(x0, x0 + sx * T), -3.6, max(x0, x0 + sx * T), 51.6), "frame5x7", 0.95)
    f.lego(box(-GAP / 2 - T, CYL_C[1] - 2.4, GAP / 2 + T + 8 + T, CYL_C[1] + 2.4), "axle9", 1.0, 0.9)
    for x0 in (-GAP / 2, GAP / 2 - HB):
        f.lego(box(x0, CYL_C[1] - 3.0, x0 + HB, CYL_C[1] + 3.0), "half_bush", 1.0, 0.8)
    f.lego(box(GAP / 2 + T, CYL_C[1] - 3.6, GAP / 2 + T + 8, CYL_C[1] + 3.6), "bush", 1.0, 0.8)
    f.lego(box(GAP / 2 + T + 8, CYL_C[1] - 7.5, GAP / 2 + 2 * T + 8, CYL_C[1] + 7.5), "gear12", 1.0, 0.9)
    # 원통(앞쪽 반의 홈 선)
    cy = CYL_C[1]
    f.printed(box(-H / 2, cy - R, H / 2, cy + R), 0.9)
    lo, hi = envelope(R)
    for arr in (lo, hi):
        seg = []
        for i in range(0, NTH, 4):
            ang = TH[i] + math.radians(phi)   # 0 이면 꼭대기
            if math.sin(ang) < 0:             # 앞쪽 반만(보는 사람 쪽)
                seg.append((arr[i] - H / 2, cy + R * math.cos(ang)))
            elif seg:
                f.polyline(seg, LC.PRINT_STROKE, 1.3)
                seg = []
        if seg:
            f.polyline(seg, LC.PRINT_STROKE, 1.3)
    # 위 축·핀 팔·드럼: 핀이 맨 왼쪽(−10)일 때 드럼 안쪽 반 부시가 앞 틀에서 20.5 떨어지게
    d = zp + A
    zin = -GAP / 2 - T - DRUM_GAP + d
    f.lego(box(zin - 15 + 0.0, UP_C[1] - 2.4, GAP / 2 + T + 1 + d, UP_C[1] + 2.4), "axle12", 1.0, 0.9)
    f.printed(box(zp - ARM_T / 2, ARM_BOT, zp + ARM_T / 2, UP_C[1] + HUB_R), 1.0, "hp2")
    f.lego(box(zp - 2.4, PIN_TIP, zp + 2.4, ARM_BOT + 7.9), "pin", 0.85, 0.9)
    f.lego(box(zin - 4, UP_C[1] - 3.0, zin, UP_C[1] + 3.0), "half_bush", 1.0, 0.8)
    f.lego(box(zin - 11, UP_C[1] - 12, zin - 4, UP_C[1] + 12), "disc6", 1.0, 0.9)
    f.lego(box(zin - 15, UP_C[1] - 3.0, zin - 11, UP_C[1] + 3.0), "half_bush", 1.0, 0.8)
    X, _ = f.xy(0, 0)
    f.text(X, f.oy + f.s * 14, title, "s", px=True)


def _side_scene(f):
    fr, bot, left, right, top = frame(5, 7, 0, 0)
    f.printed(Point(*CYL_C).buffer(R, 128), 0.55)
    f.path(Point(*CYL_C).buffer(RB, 96), "none", LC.PRINT_STROKE, 0.9, dash="3 2")
    f.printed(arm_profile(), 1.0, "hp2")
    f.lego(box(-2.4, PIN_TIP, 2.4, ARM_BOT + 7.9), "pin", 0.85, 0.9)
    f.lego(fr, "frame5x7", 0.95)
    f.lego(Point(*UP_C).buffer(12, 64), "disc6", 0.35, 0.8, dash="3 2")
    hole_numbers(f, left, dx=-7.5, dy=-1.0)
    hole_numbers(f, top, dy=6.0)
    f.axle(*CYL_C, 0, key="axle9")
    f.axle(*UP_C, 0, key="axle12")


def draw():
    out = []
    f = Fig(840, 620)
    f.text(20, 32, "362 비스듬한 홈 원통 두 조각 + 핀 팔 — 1개씩 뽑기", "h", "start", px=True)
    f.at(110, 210, 3.5)
    circ = 2 * math.pi * R
    lo, hi = envelope(R)
    u = TH * R
    f.printed(box(0, 0, circ, H), 0.35)
    grv = Polygon(list(zip(u, lo)) + list(zip(u[::-1], hi[::-1])))
    f.path(grv, "#ffffff", LC.PRINT_STROKE, 1.0)
    f.polyline(list(zip(u, centre(TH))), C["red"], 0.9, dash="4 3")
    f.text(circ / 2, -13, f"겉면을 펼친 그림(가로 = 둘레 {circ:.0f} mm, 세로 = 원통 길이 {H:.1f}): 비스듬한 평면 자리 = 사인 물결", "s")
    for a_, s_ in ((0, "0°"), (0.5, "180°"), (1, "360°")):
        f.text(circ * a_, -6, s_, "s")
    f.dimension(circ + 4, H / 2 - A, circ + 4, H / 2 + A, f"오감 {2 * A:.0f}", (26, 4))
    f.at(200, 450, 3.4)
    secA = unary_union([box(-R, 0, -RB, float(lo[NTH // 2])), box(-RB, 0, RB, H_CORE), box(RB, 0, R, float(lo[0]))])
    secB = unary_union([box(-R, float(hi[NTH // 2]), -RB - BORE_CL, H), box(RB + BORE_CL, float(hi[0]), R, H), box(-R, H_CORE, R, H)])
    cut = box(-P.AX_W / 2, -1, P.AX_W / 2, H + 1)
    f.printed(secA.difference(cut))
    f.printed(secB.difference(cut), 0.45, "hp2", 1.6)
    f.text(0, H + 5, "축을 지나게 자른 모습(세운 자세)", "s")
    f.label(R - 1, float(lo[0]) / 2, R + 8, 2, "아래 조각(심 달림)", "start")
    f.label(R - 1, H - 1, R + 8, H + 3, "위 조각(뚜껑)", "start")
    f.label(R - 1, float(lo[0]) + HG, R + 8, 16, "홈(두 조각 사이 틈)", "start")
    f.dimension(-R - 3, 0, -R - 3, H, f"{H:.1f}", (-16, 4))
    f.dimension(-R, -3, R, -3, f"지름 {2 * R:.0f}", (0, 14))
    f.at(620, 330, 4.0)
    pr = affinity.translate(arm_profile(), -UP_C[0], -UP_C[1])
    f.printed(pr)
    f.path(box(-2.55, ARM_BOT - UP_C[1], 2.55, ARM_BOT - UP_C[1] + 7.9), "#ffffff", LC.PRINT_STROKE, 0.9, dash="3 2")
    f.label(0, 0, 14, 6, "십자 구멍(위 축)", "start")
    f.label(2.0, ARM_BOT - UP_C[1] + 3, 14, -8, "핀 구멍 Ø5.1(아래로)", "start")
    f.text(0, ARM_BOT - UP_C[1] - 7, f"핀 팔(옆모습, 두께 {ARM_T:.0f})", "s")
    notes(f, 548, ["홈 가운데 선(빨간 점선)은 원통을 비스듬한 평면으로 자른 자리라 펼치면 사인 물결 → 오감 20 mm, 가운데에서 가장 빠르고 양 끝에서 멈칫.",
                   "홈 폭 5.3(핀 Ø4.8 + 틈). 아래 조각의 심 겉면이 홈 바닥(지름 22)이에요. 위 조각은 심에 끼우고 작은 돌기·구멍으로 방향을 맞춰요.",
                   "뽑기: 아래 조각은 바닥 판이 아래, 위 조각은 뚜껑이 아래(세워서). 핀 팔은 넓은 면을 눕혀서."], x=20)
    out.append(f.save("362-parts.svg", "362 비스듬한 홈 원통 부품 그림"))

    f = Fig(880, 680)
    f.text(20, 32, "362 조립 — 왼쪽: 앞에서 본 모습(원통 반 바퀴 차이 두 자세), 오른쪽: 옆에서 본 모습(틀 정면)", "h", "start", px=True)
    f.at(250, 300, 2.9)
    _front_scene(f, 0, "핀이 홈 맨 왼쪽: 위 축이 가장 왼쪽")
    f.label(-GAP / 2 - T - 22, UP_C[1] + 12, -GAP / 2 - T - 30, 70, "드럼(홈 바퀴)", "start")
    f.label(-ARM_T / 2 - 10, 44, -40, 80, "핀 팔 + 핀", "start")
    f.label(-H / 2, 20, -50, 4, "원통(두 조각)", "end")
    f.at(620, 300, 2.9)
    _front_scene(f, 180, "반 바퀴 뒤: 오른쪽으로 20 mm")
    f.line(pin_z(0), 60, pin_z(180), 60, "arr", False, True)
    f.text(20, 385, "옆에서 본 모습(앞 틀 바깥에서) — 왼변 3번 = 원통 축, 왼변 7번 = 위 축", "t", "start", px=True)
    f.at(150, 650, 3.4)
    _side_scene(f)
    f.label(0, 48, 40, 60, "위 축 = 왼변 7번(드럼은 앞 틀 바깥)", "start")
    f.label(0, ARM_BOT - 2, 40, 40, "핀(원통 꼭대기 홈 속)", "start")
    f.label(R * 0.7, 16 - R * 0.7, 40, 6, "원통 축 = 왼변 3번", "start")
    y = notes(f, 690, ["위 축 차례(앞 틀 바깥부터): 반 부시 → 홈 바퀴(드럼) → 반 부시 → (20 mm 넘게 띄움) → 앞 틀 → 핀 팔 → 뒤 틀.",
                       "위 축이 옆으로 어디에 있을지는 홈 속 핀이 정해요(부시로 막지 않아요).",
                       "원통 축 차례: 앞 틀 → 반 부시 → 원통 → 반 부시 → 뒤 틀 → 부시 → 12이 기어 손잡이."], x=20)
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "원통 아래 조각", "1개", Point(0, 0).buffer(R, 64)), ("print", "원통 위 조각", "1개", Point(0, 0).buffer(R, 64).difference(Point(0, 0).buffer(RB, 64))),
             ("print", "핀 팔", "1개", arm_profile())])
    out.append(f.save("362-assembly.svg", "362 비스듬한 홈 원통 조립 그림"))
    return out


def check():
    zs = [pin_z(p) for p in range(0, 361, 2)]
    ups, dns = [], []
    for p in range(0, 360, 3):
        for r in (RB + 0.6, (RB + R) / 2, R):
            u_, d_ = _pin_margins(p, r)
            ups.append(u_)
            dns.append(d_)
    lo, hi = _walls()
    ov = (drum_a() ^ drum_b_placed()).volume()
    tanmax = A / RB
    sine_err = max(abs(pin_z(p) - (-A * math.cos(math.radians(p)))) for p in range(0, 360, 5))
    v_mid = (pin_z(91) - pin_z(89)) / 2
    prof = arm_profile()
    arm_gap = ARM_BOT - (CYL_C[1] + R)
    xmax = max(abs(z) for z in zs)
    # 핀 구멍 둘레 살(팔 두께 방향, 폭 방향)
    wall_pin = min(ARM_T, ARM_W) / 2 - P.PIN_D / 2
    wall_hub = (UP_C[1] - P.AX_LEN / 2) - (ARM_BOT + 7.9)
    ax_front, ax_back = [], []
    for p in range(0, 360, 10):
        y0, y1, zin = up_axle_y(p)
        ax_front.append(-Y_OUT - zin)
        ax_back.append(y1 - Y_OUT)
    bad_ov, worst, nov = overlaps()
    return [
        ("한 바퀴에 한 번 왕복, 오감", abs((max(zs) - min(zs)) - 2 * A) < 1e-6, f"{max(zs) - min(zs):.1f} mm (설계표 0.256 = 기구 폭의 비율대로 20 mm)"),
        ("움직임이 사인(비스듬한 평면 홈): 핀 = −A·cos 각", sine_err < 1e-9, f"오차 {sine_err:.1e} mm, 90° 에서 1° 마다 {v_mid:.3f} mm(가장 빠름), 0°·180° 에서 멈칫"),
        ("핀이 늘 홈 안(3° 마다, 반지름 3곳)", min(min(ups), min(dns)) > 0.1, f"벽까지 가장 가까운 거리 {min(min(ups), min(dns)):.2f} mm"),
        ("축 방향 헐거움", max(u + d for u, d in zip(ups, dns)) < 0.8, f"{min(u + d for u, d in zip(ups, dns)):.2f}~{max(u + d for u, d in zip(ups, dns)):.2f} mm"),
        ("홈 비탈(가장 가파른 곳, 홈 바닥)", math.degrees(math.atan(tanmax)) < 45, f"{math.degrees(math.atan(tanmax)):.1f}° (겉면 {math.degrees(math.atan(A / R)):.1f}°)"),
        ("두 조각이 겹치지 않음", ov < 1e-3, f"겹친 부피 {ov:.4f} mm³"),
        ("살 두께: 원통 양 끝 판", lo.min() >= 2.0 and H - hi.max() >= 2.0, f"아래 {lo.min():.2f} / 위 {H - hi.max():.2f} mm"),
        ("살 두께: 위 조각 뚜껑", H - H_CORE >= 2.0, f"{H - H_CORE:.1f} mm"),
        ("심이 홈보다 높음", H_CORE > hi.max(), f"심 {H_CORE} > 홈 위 끝 {hi.max():.2f}"),
        ("살 두께: 심의 십자 구멍 둘레", RB - 2.75 >= 2.0, f"{RB - 2.75:.2f} mm"),
        ("핀 끝 ~ 홈 바닥(핀 16 mm 가 구멍 7.9 에 끝까지 들어감)", 0.2 <= PIN_TOP - 16 - (CYL_C[1] + RB) <= 0.6, f"{PIN_TOP - 16 - (CYL_C[1] + RB):.1f} mm"),
        ("핀 팔 아랫면 ~ 원통 꼭대기", arm_gap >= 2.0, f"{arm_gap:.1f} mm"),
        ("살 두께: 핀 팔(핀 구멍 둘레, 핀 구멍 ~ 십자 구멍)", min(wall_pin, wall_hub) >= 2.0, f"{wall_pin:.2f} / {wall_hub:.2f} mm"),
        ("핀 팔이 두 틀 사이에 머묾", GAP / 2 - (xmax + ARM_T / 2) >= 2.0, f"남는 틈 {GAP / 2 - (xmax + ARM_T / 2):.1f} mm"),
        ("원통이 책상에 닿지 않음", CYL_C[1] - R > -3.6 + 1.0, f"원통 아래 끝 y {CYL_C[1] - R:.1f}"),
        ("원통이 두 틀 사이에 들어감", GAP - 2 * HB - H >= 0.4, f"남는 틈 {GAP - 2 * HB - H:.1f} mm"),
        ("위 축(12칸)이 오가는 내내 두 틀을 꿰고, 드럼이 앞 틀에 닿지 않음", UP_LEN <= 12 * STUD and min(ax_front) >= 0.5 and min(ax_back) >= 0,
         f"필요한 길이 {UP_LEN:.1f} ≤ 96 mm, 드럼 ~ 앞 틀 최소 {min(ax_front):.1f} mm, 축 뒤 끝이 뒤 틀 바깥으로 최소 {min(ax_back):.1f} mm 나옴"),
        FRONT.check_row(inserts(), "앞 틀: 축은 앞뒤로 뚫린 구멍(왼변 3·7번)에만"),
        BACK.check_row(inserts(), "뒤 틀: 축은 앞뒤로 뚫린 구멍(왼변 3·7번)에만"),
        ("틀·축·원통·핀 팔·핀·드럼·기어끼리 겹치지 않음(원통 0°·90°·180°)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼, 축 ↔ 십자 구멍은 뺌)"),
        ("세움: 두 틀이 두 축(9칸·12칸)으로 이어져 앞뒤 {:.0f} mm 로 섬(발 없이)".format(2 * Y_OUT), 2 * Y_OUT >= 40,
         f"바닥 닿는 곳: 두 틀 아랫변(앞뒤 {2 * Y_OUT:.0f} × 좌우 40 mm), 축 둘이 나란해 두 틀이 따로 기울지 않음"),
        ("원통 축(9칸): 앞 틀 바깥면 ~ 12이 기어 뒷면", abs((AX9_Y[1] - AX9_Y[0]) - 9 * STUD) < 1e-9 and AX9_Y[1] >= Y_OUT + 16 - 0.5,
         f"축 y {AX9_Y[0]:.0f} ~ {AX9_Y[1]:.0f}, 기어 뒷면 {Y_OUT + 16:.0f}"),
    ]
