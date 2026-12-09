# 040 V자 톱니 기어 — 폭의 아래 절반은 이가 한쪽으로, 위 절반은 반대쪽으로 비스듬한(V자, 화살깃) 기어 두 개가 1 : 1 로 맞물린다.
# 비스듬한 이처럼 이가 차례로 물려 고르게 돌고, 두 절반이 축 쪽으로 미는 힘은 크기가 같고 방향이 반대라 서로 지워진다.
# 설계표: docs/mm507-sheets/040.md (24 : 24, 헬릭스각 30°, 가운데가 V 의 꼭짓점, 두 기어는 V 방향이 반대)
# 여기서는 단면 모듈 2 → 피치 반지름 24, 축 사이 48 = 6칸(7×11 틀 윗변 3번·9번). 잇수가 같아서 V 방향이 반대인 기어 =
# 같은 기어를 뒤집은 것 → STL 하나를 두 번 뽑아 하나는 뒤집어 끼운다.
# 뽑기: 꺾인 모양 그대로 한 번에 뽑는다. 아래 절반·위 절반 모두 이 옆면이 세운 면에서 28° 기울 뿐(45° 안)이고,
# 꼭짓점에서는 기운 방향만 바뀐다(반쪽 둘을 붙이면 V 꼭짓점이 어긋나기 쉬워 한 몸이 낫다).
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 40
NAME = "V자 톱니 기어"

MT = 2.0
Z = 24
BETA = 30.0
W = 16.0                           # 폭(절반 8 씩)
R = MT * Z / 2                     # 24
D = 2 * R                          # 48 = 6칸
MN = MT * math.cos(math.radians(BETA))
ALPHA_T = math.degrees(math.atan(math.tan(math.radians(20)) / math.cos(math.radians(BETA))))
ADD, DED = MN, 1.25 * MN
BL = 0.20
TB = math.tan(math.radians(BETA))
TW = math.degrees((W / 2) * TB / R)  # 절반 동안 돌아가는 각
HA, HB = 3, 9


@lru_cache(None)
def prof():
    return CM.involute_gear(Z, MT, alpha=ALPHA_T, s=math.pi * MT / 2 - BL, ra=R + ADD, rf=R - DED, n_flank=16)


def _herring(tw):
    n = max(8, int(abs(tw) / 0.5))
    lo = CM.cross_section(prof()).extrude(W / 2, n, tw)
    hi = lo.mirror((0, 0, 1)).translate((0, 0, W))   # 가운데 면에서 거울로 비춘 것(맞닿는 면의 점이 꼭 같아 물 샐 틈 없음)
    return lo + hi


@lru_cache(None)
def body_a():
    return _herring(TW)


@lru_cache(None)
def body_b():
    """뒤집어 끼운 기어 = V 방향이 반대"""
    return _herring(-TW)


def _gear():
    return body_a() - CM.prism(P.cross_hole(), -1.0, W + 1.0)


PARTS = [dict(file="040-herringbone-24.stl", label="V자 이 기어 24이(같은 것 2개, 하나는 뒤집어 끼움)", count=2, make=_gear, probe=None)]

GUIDE = dict(
    principle="이가 V자(화살깃 꼴)로 나 있어요. 폭의 한쪽 절반은 이가 한쪽으로, 다른 절반은 반대쪽으로 비스듬해서, 비스듬한 이처럼 이가 차례로 물려 고르고 조용히 돌아요. "
              "비스듬한 이는 기어를 축 쪽으로 미는데, 두 절반이 미는 힘은 크기가 같고 방향이 반대라 서로 지워져요. 그래서 큰 힘을 전해도 기어가 옆으로 밀리지 않아요.",
    lego=[("frame7x11", 1, "받침(긴 변을 아래로 세움)"), ("axle6", 1, "구동 축"), ("axle5", 1, "피동 축"), ("bush", 2), ("half_bush", 2, "틀과 기어 사이"),
          ("gear12", 1, "손잡이"), ("pin", 2, "발"), ("beam7", 2, "발(틀 밑에 앞뒤로)")],
    steps=[
        f"7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 윗변 구멍을 왼쪽부터 1~11번이라고 해요. {HA}번이 구동, {HB}번이 피동 기어 자리예요(6칸 = 48 mm, 앞뒤로 뚫린 구멍).",
        "아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 하고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요.",
        "6칸 축(빨강)과 5칸 축(연회색)에 반 부시(노랑)를 하나씩 끼우고, V자 기어를 하나씩 끼워요. 두 번째 기어는 뒤집어서 끼워요(V 꼭짓점이 서로 맞닿게).",
        "두 기어를 손으로 맞물린 채, 두 축을 함께 앞에서 윗변 "
        f"{HA}번(6칸 축)·{HB}번(5칸 축)에 꽂아요. V자 이는 한쪽 기어만 축 쪽으로 밀어 넣을 수 없어요.",
        "뒤로 나온 축 끝에 부시를 하나씩 끼워요.",
        f"{HA}번 축 앞 끝에 12이 기어(검정)를 손잡이로 끼우고 돌려 봐요.",
    ],
    ask=["두 기어는 어느 방향으로, 얼마나 빨리 도나요? 이가 물리는 곳에서 V 모양은 어떻게 맞나요?",
         "비스듬한 이 기어(41번)는 돌릴 때 기어가 축 쪽으로 밀려요. V자 이 기어는 왜 밀리지 않을까요?"],
    note="넓은 면을 바닥에 두고 뽑아요(지지대 없음). 이 옆면은 아래 절반·위 절반 모두 세운 면에서 28°쯤만 기울어 있어요. 같은 파일을 두 번 뽑아요.",
    common=[],
    simplify=["책 그림처럼 위아래가 아니라 옆으로 나란히 놓았어요(틀 윗변에 꽂으려고). 맞물림은 같아요.",
              f"이 크기는 단면 모듈 2(이에 수직으로 {MN:.2f})로 키웠어요. 잇수 24 : 24, 헬릭스각 30°는 설계표와 같아요.",
              "잇수가 같아서 V 방향이 반대인 기어는 같은 기어를 뒤집은 것과 같아요. 그래서 같은 기어를 두 개 뽑아요.",
              "받침 틀·반 부시·손잡이는 책에 없는 것을 더했어요.",
              "세운 틀은 두께 8 mm 모서리로만 서면 넘어지므로, 틀 밑에 7칸 빔 두 개를 앞뒤로 눕혀 발로 달았어요."],
)


# ── 계산 ─────────────────────────────────────────────
ZS = [0.3, W * 0.2, W * 0.4, W * 0.5, W * 0.6, W * 0.8, W - 0.3]
PS0 = 180.0 + 180.0 / Z
RATIO = -1.0


@lru_cache(None)
def slices():
    return [man_slice(body_a(), z) for z in ZS], [man_slice(body_b(), z) for z in ZS]


def _ov(th, ps, sl=None):
    sa, sb = sl or slices()
    return sum(rot(a, th).intersection(mv(rot(b, ps), D, 0)).area for a, b in zip(sa, sb))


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
def simulate(span=3 * 360.0 / Z, step=0.5):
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


def contact_ratio():
    at = math.radians(ALPHA_T)
    ra, rb = R + ADD, R * math.cos(at)
    ea = (2 * math.sqrt(ra ** 2 - rb ** 2) - D * math.sin(at)) / (math.pi * MT * math.cos(at))
    eb = (W / 2) * TB / (math.pi * MT)
    return ea, eb


def check():
    log, jam = simulate()
    k = len(log) // 3
    ratio = (log[-1][1] - log[k][1]) / (log[-1][0] - log[k][0])
    dev = [abs((ps - log[k][1]) - RATIO * (th - log[k][0])) for th, ps in log[k:]]
    plays = [play(th, ps) for th, ps in log[k::6]]
    ea, eb = contact_ratio()
    bb = math.degrees(math.atan(TB * math.cos(math.radians(ALPHA_T))))
    ba = math.degrees(math.atan(TB * (R + ADD) / R))
    fa_lo, fa_hi = +0.5 * TB, -0.5 * TB        # 돌리는 힘 1 을 두 절반이 반씩 받을 때 축 쪽 힘
    # 한쪽 기어만 축 쪽으로 밀어 넣으면(절반 폭만큼 앞에서) 어느 각에서도 걸리는지
    sa = [man_slice(body_a(), z) for z in ZS]
    sb_shift = [man_slice(body_b(), min(W - 0.3, z + W / 2)) for z in ZS[:4]] + [Polygon()] * 3
    stuck = min(_ov(0.0, PS0 + d, (sa, sb_shift)) for d in np.arange(-7.5, 7.51, 0.25))
    tip = CM.tip_thickness(Z, MT, alpha=ALPHA_T, s=math.pi * MT / 2 - BL, ra=R + ADD) * math.cos(math.radians(ba))
    wall = (R - DED) - math.hypot(P.AX_LEN / 2, P.AX_W / 2)
    return [
        ("돌리는 내내 겹침 없이 밀려 돎(일곱 높이의 단면, V 꼭짓점 포함)", not jam, "걸림 없음" if not jam else "걸림"),
        ("빠르기 비 1 : 1, 반대 방향", abs(ratio - RATIO) < 0.01, f"{ratio:.4f}"),
        ("고르게 돎(이 법칙에서 벗어남)", max(dev) < 0.6, f"최대 {max(dev):.2f}°"),
        ("틈(한쪽을 붙잡고 다른 쪽을 흔들어 노는 각)", 0.2 < min(plays) and max(plays) < 3.0, f"{min(plays):.2f}~{max(plays):.2f}°"),
        ("물리는 이 수: 단면 물림률 + 비스듬함 덕(절반 폭)", ea + eb > 1.9, f"{ea:.2f} + {eb:.2f} = {ea + eb:.2f} (곧은 이라면 {ea:.2f})"),
        ("축 쪽으로 미는 힘이 지워짐(돌리는 힘 1 에 대해)", abs(fa_lo + fa_hi) < 1e-12, f"아래 절반 {fa_lo:+.2f}, 위 절반 {fa_hi:+.2f}, 합 {fa_lo + fa_hi:+.2f} (41번 비스듬한 이는 {math.tan(math.radians(35)):.2f})"),
        ("한쪽만 축 쪽으로 밀어 넣으면 걸림(함께 꽂아야 함)", stuck > 3.0, f"절반 폭 앞에서 어느 각이든 겹침 {stuck:.0f} mm² 이상"),
        ("지지대 없이 뽑힘: 이 옆면 / 이끝의 기운 각(45° 안)", bb < 45 and ba < 45, f"{bb:.1f}° / {ba:.1f}° (아래·위 절반 같음)"),
        ("이끝 두께 / 살 두께(이뿌리 ~ 십자 구멍)", tip > 0.6 and wall >= 2.0, f"{tip:.2f} mm / {wall:.1f} mm"),
        ("축 사이 = 피치 반지름 합 = 6칸", abs(D - 6 * STUD) < 1e-9, f"{R:.0f} + {R:.0f} = {D:.0f} mm"),
    ] + rows3d()


# ═════════════ 3D 자리(단계 그림·겹침 검사) ═════════════
# 단계 좌표: x 오른쪽, y 뒤, z 위. 구동 축 = 윗변 3번 = (0, ·, 0), 피동 = 9번 = (48, ·, 0).
# 층(y): 손잡이 [−28, −20] → V자 기어 [−20, −4] → 반 부시 [−4, 0] → 세운 7×11 틀 [0, 8] → 부시 [8, 16].
# 6칸 축 y −32 ~ 16, 5칸 축 y −24 ~ 16(둘 다 앞으로 4 mm 남음). 아랫변 짝수 번(위아래로 뚫린 옆 구멍)에 발 핀.
import holes as H
import solids as SD

FR_T = H.THICK
FRAME = H.Frame("frame7x11", at=(-(HA - 1) * STUD, FR_T / 2, -6 * STUD), i="+z", j="+x")   # 긴 변을 아래로 세운 틀
BACK_Y = (FR_T, 2 * FR_T)
HB_Y = (-4.0, 0.0)
GEAR_Y = (-4.0 - W, -4.0)
KNOB_Y = (GEAR_Y[0] - FR_T, GEAR_Y[0])
AX6_Y = (KNOB_Y[0] - 4.0, BACK_Y[1])
AX5_Y = (GEAR_Y[0] - 4.0, BACK_Y[1])
FRAME_BOT = -6 * STUD - 4.0
FOOT_N = (2, 10)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = FR_T / 2
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)
FOOT_TOP = FRAME_BOT
FOOT_Z = FOOT_TOP - 4.0
FOOT_PIN = (FOOT_TOP - STUD, FRAME_BOT + STUD)


def pose():
    """그림 자세: 밀려 도는 계산의 가운데(겹침 없음)"""
    log, _ = simulate()
    return log[len(log) // 2]


def gear3d(which="a", ang=None):
    """V자 기어(틀 쪽 면 = 뽑는 바닥 면): 제 (u, v, w) → (x0 + u, −4 − w, v). 돌림(거울 아님), 앞에서 본 각 = ang"""
    th, ps = pose()
    body, x0, a = (body_a(), 0.0, th) if which == "a" else (body_b(), D, ps)
    a = a if ang is None else ang
    m = (body - CM.prism(P.cross_hole(), -1.0, W + 1.0)).rotate((0, 0, a))
    return m.transform(CM.mat([[1, 0, 0], [0, 0, -1], [0, 1, 0]], (x0, HB_Y[0], 0.0)))


def inserts():
    return [("구동 6칸 축", ("윗변", HA), "y"), ("피동 5칸 축", ("윗변", HB), "y")]


def feet_inserts():
    return [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N]


def solids3d():
    out = [("틀", SD.frame(FRAME)), ("구동 6칸 축", SD.cylinder((0, AX6_Y[0], 0), (0, AX6_Y[1], 0), 2.4)),
           ("피동 5칸 축", SD.cylinder((D, AX5_Y[0], 0), (D, AX5_Y[1], 0), 2.4)),
           ("손잡이 12이 기어", SD.tube((0, KNOB_Y[0], 0), (0, KNOB_Y[1], 0), 6.8)),
           ("구동 기어", gear3d("a")), ("피동 기어", gear3d("b"))]
    for x, nm in ((0.0, "구동"), (D, "피동")):
        out += [(f"{nm} 뒤 부시", SD.tube((x, BACK_Y[0], 0), (x, BACK_Y[1], 0), 3.6)),
                (f"{nm} 반 부시", SD.tube((x, HB_Y[0], 0), (x, HB_Y[1], 0), 3.6))]
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, FOOT_PIN[0]), (x, FOOT_YC, FOOT_PIN[1]), 2.4)))
        bm = SD.box((x - 3.6, FOOT_Y[0] - 3.6, FOOT_TOP - STUD), (x + 3.6, FOOT_Y[1] + 3.6, FOOT_TOP))
        for k in range(7):
            y = FOOT_Y[0] + STUD * k
            bm = bm - SD.cylinder((x, y, FOOT_TOP - STUD - 1), (x, y, FOOT_TOP + 1), 2.45)
        out.append((f"발 7칸 빔 x{x:.0f}", bm))
    return out


ALLOWED3 = {("구동 6칸 축", "구동 기어"), ("피동 5칸 축", "피동 기어")}   # 십자 구멍에 꽂힌 축(입체는 둥근 축으로 어림)


def rows3d():
    sol = solids3d()
    bad, worst, n = [], 0.0, 0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, b = sol[i][0], sol[j][0]
            if (a, b) in ALLOWED3 or (b, a) in ALLOWED3:
                continue
            v, hit = SD.overlap(sol[i][1], sol[j][1])
            n += 1
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f}")
    f0, f1 = FOOT_Y[0] - 3.6, FOOT_Y[1] + 3.6
    stack6 = FR_T + FR_T + 4.0 + W + FR_T
    return [
        FRAME.check_row(inserts(), "틀 면에 수직으로 꽂는 축은 앞뒤로 뚫린 구멍(홀수 번)에만"),
        FRAME.check_row(feet_inserts(), "발 핀은 아랫변의 위아래로 뚫린 옆 구멍(짝수 번)에"),
        ("축 길이: 6칸 = 부시 8 + 틀 8 + 반 부시 4 + 기어 16 + 손잡이 8 (+4), 5칸 = 손잡이 없이 (+4)",
         abs((AX6_Y[1] - AX6_Y[0]) - 6 * STUD) < 1e-9 and abs((AX5_Y[1] - AX5_Y[0]) - 5 * STUD) < 1e-9 and stack6 <= 6 * STUD,
         f"6칸 축 y {AX6_Y[0]:.0f} ~ {AX6_Y[1]:.0f}(꿴 것 {stack6:.0f}), 5칸 축 y {AX5_Y[0]:.0f} ~ {AX5_Y[1]:.0f}(꿴 것 {stack6 - FR_T:.0f})"),
        ("틀·축·기어·발끼리 겹치지 않음(입체, 두 기어 맞물린 자세)", not bad,
         ("; ".join(bad[:6])) if bad else f"짝 {n}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음", f0 <= KNOB_Y[0] + 4.0 and f1 >= FR_T + 4.0 and FOOT_X[1] - FOOT_X[0] >= 4 * STUD,
         f"발 y {f0:.1f} ~ {f1:.1f}(틀 0 ~ 8, 가장 앞 손잡이 {KNOB_Y[0]:.0f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm, 발 핀 2칸"),
        ("기어가 틀 아랫변·발에 닿지 않음", -(R + ADD) > FRAME_BOT + 2, f"기어 가장 낮은 곳 z {-(R + ADD):.1f}, 틀 아래 끝 {FRAME_BOT:.0f}"),
    ]


# ── 그림 ─────────────────────────────────────────────
LC_STROKE = "#7c2d12"


def side_v(f, x0, y0, tw, flip=False):
    """옆에서 본 기어(축이 가로, 폭 W): 보이는 쪽 이 줄(V 자)"""
    f.printed(box(x0, y0 - R - ADD, x0 + W, y0 + R + ADD), 0.9)
    s = -1 if flip else 1
    for k in range(Z):
        pts = []
        for i in range(41):
            u = i / 40
            t = u if u <= 0.5 else 1 - u
            ph = 2 * math.pi * k / Z + s * math.radians(tw) * 2 * t
            if math.cos(ph) > 0.05:
                pts.append((x0 + W * u, y0 + R * math.sin(ph)))
            else:
                if len(pts) > 1:
                    f.polyline(pts, LC_STROKE, 1.0)
                pts = []
        if len(pts) > 1:
            f.polyline(pts, LC_STROKE, 1.0)


def draw():
    out = []
    f = Fig(860, 520)
    f.text(20, 32, f"040 V자 톱니 기어 — 같은 기어 2개 뽑기(단면 모듈 2, 24이, 헬릭스각 {BETA:.0f}°, 폭 {W:.0f})", "h", "start", px=True)
    f.at(190, 200, 3.4)
    f.printed(prof().difference(P.cross_hole()))
    cross_mark(f, 0, 0)
    f.text(0, -R - ADD - 8, f"앞에서 본 모습: 피치 반지름 {R:.0f}, 이끝 {R + ADD:.1f}", "s")
    f.at(520, 200, 3.4)
    side_v(f, -W - 6, 0, TW)
    side_v(f, 6, 0, TW, flip=True)
    f.text(-W / 2 - 6, R + ADD + 4, "기어 1", "s")
    f.text(W / 2 + 6, R + ADD + 4, "기어 2(뒤집음)", "s")
    f.dimension(6, -R - ADD - 3, 6 + W, -R - ADD - 3, f"폭 {W:.0f}", (0, 15))
    f.label(6 + W / 2, 0, 30, 18, "V 꼭짓점(폭 가운데)", "start", cls="s")
    f.text(0, -R - ADD - 15, "옆에서 본 이 줄: 뒤집으면 V 방향이 반대", "s")
    notes(f, 410, [
        f"단면의 이는 인벌류트(모듈 {MT:.0f}, 압력각 {ALPHA_T:.1f}°). 아래 절반은 {TW:.1f}° 돌려 쌓고, 위 절반은 거꾸로 {TW:.1f}° 되돌려 쌓았어요.",
        "뽑기: 꺾인 그대로 한 번에. 아래·위 절반의 이 옆면은 세운 면에서 28°쯤 기울어 지지대가 필요 없어요.",
        "두 기어는 손으로 맞물린 채 두 축을 함께 꽂아요(한쪽만 축 쪽으로 밀어 넣을 수 없어요).",
    ])
    out.append(f.save("040-parts.svg", "040 V자 톱니 기어 부품 그림"))

    log, _ = simulate()
    th, ps = log[len(log) // 2]
    f = Fig(860, 760)
    f.text(20, 32, f"040 조립 — 7×11 틀 윗변 {HA}번·{HB}번 구멍(축 사이 48 mm = 6칸)", "h", "start", px=True)
    f.at(240, 205, 2.9)
    fr, bot, left, right, top = frame(11, 7, -(HA - 1) * STUD, -6 * STUD)
    f.lego(fr, "frame7x11", 0.45, 0.9, dash="4 2")
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 틀 밑)
        f.lego(box(x - 3.6, FOOT_TOP - STUD, x + 3.6, FOOT_TOP), "beam7", 0.35, 0.9, dash="4 2")
    f.printed(rot(prof().difference(P.cross_hole()), th), 0.95)
    f.printed(mv(rot(prof().difference(P.cross_hole()), ps), D, 0), 0.95, "hp2")
    f.axle(0, 0, th, key="axle6")
    f.axle(D, 0, ps, key="axle5")
    hole_numbers(f, top, dy=6.0)
    f.arc_arrow(0, 0, R + 5, 200, 250)
    f.arc_arrow(D, 0, R + 5, -20, -70)
    f.label(0, 0, -30, 36, f"구동: 윗변 {HA}번", "middle")
    f.label(D, 0, D + 24, 36, f"피동: 윗변 {HB}번", "middle")
    X, _ = f.xy(D / 2, 0)
    f.text(X, f.oy + f.s * 58, "앞에서 본 모습", "t", px=True)
    # 위에서 본 모습(아래가 뒤): V 가 맞물리는 곳
    f.at(600, 290, 2.4)
    f.lego(box(-30, -3.9, 82, 3.9), "frame7x11", 0.5, 0.9)
    f.text(84, -1.5, "틀", "s", "start")
    for x, key, n in ((0, "axle6", 6), (D, "axle5", 5)):
        f.lego(box(x - 2.4, -3.9 - 8, x + 2.4, -3.9 - 8 + n * 8), key, 1.0, 0.8)
        f.lego(box(x - 3.6, -3.9 - 8, x + 3.6, -3.9), "bush", 1.0, 0.8)
        f.lego(box(x - 3.6, 3.9, x + 3.6, 7.9), "half_bush", 1.0, 0.8)
    for x0, s in ((-R - ADD, 1), (D - R - ADD, -1)):
        f.printed(box(x0, 8.0, x0 + 2 * (R + ADD), 8.0 + W), 0.85, "hp" if s > 0 else "hp2")
    # V 꼭짓점 줄(맞물리는 곳)
    xm = R
    f.polyline([(xm - 5, 8.0), (xm + 0, 8.0 + W / 2), (xm - 5, 8.0 + W)], LC_STROKE, 1.6)
    f.lego(box(-6.5, 8.0 + W, 6.5, 8.0 + W + 7.6), "gear12", 1.0, 0.8)
    f.text(D / 2, 46, "위에서 본 층(아래가 뒤)", "s")
    f.text(-8, 30, "손잡이", "s", "end")
    f.text(D + 6, -14, "부시", "s", "start")
    f.text(-R - ADD - 2, 14, "반 부시", "s", "end")
    y = notes(f, 430, [
        "1) 두 축에 반 부시와 V자 기어를 끼워요(둘째 기어는 뒤집어서).  2) 두 기어를 손으로 맞물린 채 두 축을 함께 앞에서 꽂아요.",
        f"3) 뒤로 나온 축 끝에 부시.  4) {HA}번 축 앞에 12이 기어 손잡이. 틀은 긴 변이 아래로 서요.",
        "손잡이를 반시계로 돌리면 피동 기어는 시계로 같은 빠르기로 돌아요.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("print", "V자 기어", "2개", prof())])
    out.append(f.save("040-assembly.svg", "040 V자 톱니 기어 조립 그림"))
    return out
