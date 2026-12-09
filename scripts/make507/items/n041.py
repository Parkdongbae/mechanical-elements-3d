# 041 비스듬한 톱니 기어 — 이가 축에 비스듬히(35°) 난 기어 두 개(20이 : 28이)가 평행한 두 축에서 맞물린다.
# 비스듬한 이는 이 하나가 폭을 따라 차례로 들어오고 나가므로, 이 하나가 빠지기 전에 다음 이가 이미 물려 있다(곧은 이보다 조용하고 고르다).
# 설계표: docs/mm507-sheets/041.md (20 : 28, 헬릭스각 35°, 두 기어의 비스듬한 방향은 반대, 속도비 −0.714)
# 여기서는 단면 모듈 2(이 크기 크게) → 피치 반지름 20·28, 축 사이 48 = 6칸(7×11 틀 윗변 3번·9번 구멍).
# 이 모양: 단면(축에 수직인 면)에서 인벌류트(단면 압력각 αt), 그 단면을 높이에 따라 고르게 돌려 쌓은 꼴(비틀어 밀어 올림).
import math
from functools import lru_cache

import common as CM
import parts as P
from draw import *  # noqa: F401,F403

NO = 41
NAME = "비스듬한 톱니 기어"

MT = 2.0                          # 단면 모듈
ZA, ZB = 20, 28
BETA = 35.0                       # 헬릭스각(피치원에서 이 줄이 축과 이루는 각)
W = 12.0                          # 이 폭
HUB_H, HUB_R = 1.0, 6.0           # 틀 쪽 고리(와셔 구실)
RA, RB = MT * ZA / 2, MT * ZB / 2  # 20, 28
D = RA + RB                       # 48 = 6칸
MN = MT * math.cos(math.radians(BETA))      # 이에 수직인 모듈 1.64
ALPHA_T = math.degrees(math.atan(math.tan(math.radians(20)) / math.cos(math.radians(BETA))))
ADD, DED = MN, 1.25 * MN
BL = 0.20                         # 단면 이 두께에서 뺀 틈(기어마다)
TB = math.tan(math.radians(BETA))
TW_A = math.degrees(W * TB / RA)   # A 가 폭 W 동안 돌아가는 각(+)
TW_B = -math.degrees(W * TB / RB)  # B 는 반대 방향
HA, HB = 3, 9                     # 틀 윗변 구멍 번호(왼쪽부터 1~11)


def _prof(z, rp):
    return CM.involute_gear(z, MT, alpha=ALPHA_T, s=math.pi * MT / 2 - BL, ra=rp + ADD, rf=rp - DED, n_flank=16)


@lru_cache(None)
def prof_a():
    return _prof(ZA, RA)


@lru_cache(None)
def prof_b():
    return _prof(ZB, RB)


def _twisted(prof, tw):
    return CM.cross_section(prof).extrude(W, max(8, int(abs(tw) / 0.5)), tw)


@lru_cache(None)
def body_a():
    return _twisted(prof_a(), TW_A)


@lru_cache(None)
def body_b():
    return _twisted(prof_b(), TW_B)


def _gear(body):
    hub = Point(0, 0).buffer(HUB_R, 64).difference(P.cross_hole())
    return body - CM.prism(P.cross_hole(), -1.0, W + 1.0) + CM.prism(hub, W - 0.01, W + HUB_H)


PARTS = [
    dict(file="041-gear-20.stl", label="비스듬한 이 기어 20이(구동)", count=1, make=lambda: _gear(body_a()), probe=None),
    dict(file="041-gear-28.stl", label="비스듬한 이 기어 28이(피동)", count=1, make=lambda: _gear(body_b()), probe=None),
]

GUIDE = dict(
    principle="두 기어의 이가 축에 35° 비스듬히 나 있어요. 이 하나가 폭 한쪽 끝부터 들어와 다른 쪽 끝으로 차례로 빠져나가서, "
              "이 하나가 다 빠지기 전에 다음 이가 벌써 물려 있어요. 그래서 곧은 이보다 덜 덜컹거리고 조용히 돌아요. "
              "두 기어의 이는 서로 반대쪽으로 비스듬해야 맞물려요.",
    lego=[("frame7x11", 1, "받침(긴 변을 아래로 세움)"), ("axle5", 1, "20이 축"), ("axle4", 1, "28이 축"), ("bush", 2), ("gear12", 1, "손잡이"),
          ("pin", 2, "발"), ("beam7", 2, "발(틀 밑에 앞뒤로)")],
    steps=[
        f"7×11 틀(자홍)을 긴 변이 아래로 가게 세워요. 윗변 구멍을 왼쪽부터 1~11번이라고 해요. {HA}번이 20이 기어, {HB}번이 28이 기어 자리예요(6칸 = 48 mm, 앞뒤로 뚫린 구멍).",
        "아랫변 2번·10번(위아래로 뚫린 옆 구멍)에 핀(검정)을 아래에서 꽂아 반이 밑으로 나오게 하고, 7칸 빔(하늘색) 두 개를 앞뒤로 눕혀 앞에서 여섯째 구멍을 두 핀에 끼워 발로 써요.",
        f"5칸 축(연회색)을 뒤에서 부시 → 윗변 {HA}번, 4칸 축(검정)을 뒤에서 부시 → 윗변 {HB}번에 꽂아요.",
        f"28이 기어를 고리(작은 턱)가 틀 쪽을 보게 {HB}번 축에 끼워요.",
        f"20이 기어를 고리가 틀 쪽을 보게 {HA}번 축에 끼우면서 살살 돌려 28이 기어에 물려요(비스듬한 이라 돌리며 밀어 넣어요).",
        "20이 기어 앞에 12이 기어(검정)를 손잡이로 끼우고 돌려 봐요.",
    ],
    ask=["20이 기어를 한 바퀴 돌리면 28이 기어는 몇 바퀴 돌까요? 도는 방향은 어떤가요?",
         "비스듬한 이는 축 쪽으로도 밀어요. 손잡이를 돌릴 때 기어가 앞이나 뒤로 밀리는 느낌이 있나요? 곧은 이 기어와 소리를 견주어 봐요."],
    note="두 기어 모두 넓은 면을 바닥에 두고 고리가 위로 오게 뽑아요. 이의 비스듬한 면은 세운 면에서 33°쯤 기울어(45°보다 작아) 지지대가 필요 없어요.",
    common=[],
    simplify=["책 그림처럼 위아래가 아니라 옆으로 나란히 놓았어요(틀 윗변에 꽂으려고). 맞물림은 같아요.",
              f"이 크기는 단면 모듈 2(이에 수직으로 재면 {MN:.2f})로 키웠어요. 잇수 20 : 28, 헬릭스각 35°는 설계표와 같아요.",
              "기어 뒤에 작은 고리(높이 1 mm)를 붙여 틀과 비비는 넓이를 줄였어요. 받침 틀과 손잡이는 책에 없는 것을 더했어요.",
              "세운 틀은 두께 8 mm 모서리로만 서면 넘어지므로, 틀 밑에 7칸 빔 두 개를 앞뒤로 눕혀 발로 달았어요."],
)


# ── 계산 ─────────────────────────────────────────────
ZS = [0.3, W * 0.25, W * 0.5, W * 0.75, W - 0.3]


@lru_cache(None)
def slices():
    return [man_slice(body_a(), z) for z in ZS], [man_slice(body_b(), z) for z in ZS]


def _ov(th, ps):
    sa, sb = slices()
    return sum(rot(a, th).intersection(mv(rot(b, ps), D, 0)).area for a, b in zip(sa, sb))


PS0 = 180.0 + 180.0 / ZB         # θ = 0 에서 B 의 이 사이가 A 쪽(180°)을 봄
RATIO = -ZA / ZB


def _push(th, ps, step=0.25, lim=8.0):
    """A 가 θ 일 때 B 가 겹치면 시계(−)로 겹치지 않을 만큼만 민다"""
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
def simulate(span=3 * 360.0 / ZA, step=0.5):
    """A 를 반시계로 돌리고 B 는 밀리는 대로. B 는 처음에 틈만큼 늦게 둔다"""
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
    """A 를 붙잡고 B 를 양쪽으로 돌려 볼 때 노는 각(도)"""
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
    ra1, ra2 = RA + ADD, RB + ADD
    rb1, rb2 = RA * math.cos(at), RB * math.cos(at)
    ea = (math.sqrt(ra1 ** 2 - rb1 ** 2) + math.sqrt(ra2 ** 2 - rb2 ** 2) - D * math.sin(at)) / (math.pi * MT * math.cos(at))
    eb = W * TB / (math.pi * MT)
    return ea, eb


def print_angles():
    """세운 면에서 기운 각: 이 옆면(기초원 헬릭스각) / 이끝(바깥 원) 헬릭스각"""
    bb = math.degrees(math.atan(TB * math.cos(math.radians(ALPHA_T))))
    ba = max(math.degrees(math.atan(TB * (r + ADD) / r)) for r in (RA, RB))
    return bb, ba


def check():
    log, jam = simulate()
    th0, ps0 = log[0]
    th1, ps1 = log[-1]
    k = len(log) // 3
    ratio = (log[-1][1] - log[k][1]) / (log[-1][0] - log[k][0])
    dev = [abs((ps - log[k][1]) - RATIO * (th - log[k][0])) for th, ps in log[k:]]
    plays = [play(th, ps) for th, ps in log[k::6]]
    ea, eb = contact_ratio()
    bb, ba = print_angles()
    # 거꾸로(같은 쪽으로 비스듬히) 만들었다면 겹치는지: 이 검사가 헛된 것이 아님을 본다
    wrong_b = _twisted(prof_b(), -TW_B)
    sa = [man_slice(body_a(), z) for z in ZS]
    sw = [man_slice(wrong_b, z) for z in ZS]
    wrong = min(sum(a.intersection(mv(rot(b, PS0 + d), D, 0)).area for a, b in zip(sa, sw)) for d in np.arange(-9, 9.01, 0.5))
    tip = CM.tip_thickness(ZA, MT, alpha=ALPHA_T, s=math.pi * MT / 2 - BL, ra=RA + ADD) * math.cos(math.radians(ba))
    wall = (RA - DED) - math.hypot(P.AX_LEN / 2, P.AX_W / 2)
    return [
        ("돌리는 내내 겹침 없이 밀려 돎(다섯 높이의 단면)", not jam, "걸림 없음" if not jam else "걸림"),
        ("빠르기 비 28이/20이 = −20/28 = −0.714", abs(ratio - RATIO) < 0.01, f"{ratio:.4f} (반대 방향)"),
        ("고르게 돎(이 법칙에서 벗어남)", max(dev) < 0.6, f"최대 {max(dev):.2f}°"),
        ("틈(20이를 붙잡고 28이를 흔들어 노는 각)", 0.2 < min(plays) and max(plays) < 3.0, f"{min(plays):.2f}~{max(plays):.2f}°"),
        ("물리는 이 수: 단면 물림률 + 비스듬함 덕 물림률", ea + eb > 2.0,
         f"{ea:.2f} + {eb:.2f} = {ea + eb:.2f} (곧은 이라면 {ea:.2f} — 이 하나가 빠지기 전에 다음 이가 늘 물림)"),
        ("축 쪽으로 미는 힘(돌리는 힘에 대한 비)", True, f"tan 35° = {TB:.2f} — 한쪽으로만 밀어서 고리(와셔)가 받쳐요(040 V자 이는 이 힘이 지워짐)"),
        ("두 기어의 비스듬한 방향이 반대일 때만 맞물림", wrong > 5.0, f"같은 방향이면 어느 각에서도 겹침 {wrong:.0f} mm² 이상"),
        ("지지대 없이 뽑힘: 이 옆면 / 이끝의 기운 각(45° 안)", bb < 45 and ba < 45, f"{bb:.1f}° / {ba:.1f}°"),
        ("이끝 두께 / 살 두께(이뿌리 ~ 십자 구멍)", tip > 0.6 and wall >= 2.0, f"{tip:.2f} mm / {wall:.1f} mm"),
        ("축 사이 = 피치 반지름 합 = 6칸", abs(D - 6 * STUD) < 1e-9, f"{RA:.0f} + {RB:.0f} = {D:.0f} mm"),
    ] + rows3d()


# ═════════════ 3D 자리(단계 그림·겹침 검사) ═════════════
# 단계 좌표: x 오른쪽, y 뒤, z 위. 20이 축 = 윗변 3번 = (0, ·, 0), 28이 축 = 9번 = (48, ·, 0).
# 층(y): 손잡이 [−21, −13] → 기어 이 [−13, −1]·고리 [−1, 0] → 세운 7×11 틀 [0, 8] → 부시 [8, 16].
# 5칸 축 y −24 ~ 16, 4칸 축 y −16 ~ 16. 기어는 고리(뽑을 때 위)가 틀 쪽이라 앞에서 보면 뽑는 자세를 뒤집은 모습이다
# (두 기어가 함께 뒤집혀 맞물림은 같다). 아랫변 짝수 번(위아래로 뚫린 옆 구멍)에 발 핀.
import holes as H
import solids as SD

FR_T = H.THICK
FRAME = H.Frame("frame7x11", at=(-(HA - 1) * STUD, FR_T / 2, -6 * STUD), i="+z", j="+x")   # 긴 변을 아래로 세운 틀
BACK_Y = (FR_T, 2 * FR_T)
GEAR_Y = (-(W + HUB_H), 0.0)                      # 이 바닥 면 ~ 고리 끝(틀 앞면)
KNOB_Y = (GEAR_Y[0] - FR_T, GEAR_Y[0])
AX5_Y = (BACK_Y[1] - 5 * STUD, BACK_Y[1])
AX4_Y = (BACK_Y[1] - 4 * STUD, BACK_Y[1])
FRAME_BOT = -6 * STUD - 4.0
FOOT_N = (2, 10)
FOOT_X = tuple(float(FRAME.hole("아랫변", n)[0]) for n in FOOT_N)
FOOT_YC = FR_T / 2
FOOT_Y = (FOOT_YC - 5 * STUD, FOOT_YC + STUD)
FOOT_TOP = FRAME_BOT
FOOT_Z = FOOT_TOP - 4.0
FOOT_PIN = (FOOT_TOP - STUD, FRAME_BOT + STUD)


def pose():
    log, _ = simulate()
    return log[len(log) // 2]


def gear3d(which="a"):
    """뽑는 자세 (u, v, w) → (x0 + u, w + GEAR_Y[0], −v): 돌림(거울 아님). 앞에서 보면 뽑는 자세를 위아래로 뒤집은 모습"""
    th, ps = pose()
    body, x0, a = (body_a(), 0.0, th) if which == "a" else (body_b(), D, ps)
    return _gear(body).rotate((0, 0, a)).transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, -1, 0]], (x0, GEAR_Y[0], 0.0)))


def inserts():
    return [("20이 5칸 축", ("윗변", HA), "y"), ("28이 4칸 축", ("윗변", HB), "y")]


def feet_inserts():
    return [(f"발 핀 {n}번", ("아랫변", n), "z") for n in FOOT_N]


def solids3d():
    out = [("틀", SD.frame(FRAME)), ("20이 5칸 축", SD.cylinder((0, AX5_Y[0], 0), (0, AX5_Y[1], 0), 2.4)),
           ("28이 4칸 축", SD.cylinder((D, AX4_Y[0], 0), (D, AX4_Y[1], 0), 2.4)),
           ("손잡이 12이 기어", SD.tube((0, KNOB_Y[0], 0), (0, KNOB_Y[1], 0), 6.8)),
           ("20이 기어", gear3d("a")), ("28이 기어", gear3d("b"))]
    for x, nm in ((0.0, "20이"), (D, "28이")):
        out.append((f"{nm} 뒤 부시", SD.tube((x, BACK_Y[0], 0), (x, BACK_Y[1], 0), 3.6)))
    for x in FOOT_X:
        out.append((f"발 핀 x{x:.0f}", SD.cylinder((x, FOOT_YC, FOOT_PIN[0]), (x, FOOT_YC, FOOT_PIN[1]), 2.4)))
        bm = SD.box((x - 3.6, FOOT_Y[0] - 3.6, FOOT_TOP - STUD), (x + 3.6, FOOT_Y[1] + 3.6, FOOT_TOP))
        for k in range(7):
            y = FOOT_Y[0] + STUD * k
            bm = bm - SD.cylinder((x, y, FOOT_TOP - STUD - 1), (x, y, FOOT_TOP + 1), 2.45)
        out.append((f"발 7칸 빔 x{x:.0f}", bm))
    return out


ALLOWED3 = {("20이 5칸 축", "20이 기어"), ("28이 4칸 축", "28이 기어")}   # 십자 구멍에 꽂힌 축(입체는 둥근 축으로 어림)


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
    st5 = 2 * FR_T + (W + HUB_H) + FR_T
    return [
        FRAME.check_row(inserts(), "틀 면에 수직으로 꽂는 축은 앞뒤로 뚫린 구멍(홀수 번)에만"),
        FRAME.check_row(feet_inserts(), "발 핀은 아랫변의 위아래로 뚫린 옆 구멍(짝수 번)에"),
        ("축 길이: 5칸 = 부시 8 + 틀 8 + 기어 13 + 손잡이 8 (+3), 4칸 = 손잡이 없이 (+3)",
         st5 <= 5 * STUD and st5 - FR_T <= 4 * STUD and AX5_Y[0] <= KNOB_Y[0] and AX4_Y[0] <= GEAR_Y[0],
         f"5칸 축 y {AX5_Y[0]:.0f} ~ {AX5_Y[1]:.0f}(꿴 것 {st5:.0f}), 4칸 축 y {AX4_Y[0]:.0f} ~ {AX4_Y[1]:.0f}(꿴 것 {st5 - FR_T:.0f})"),
        ("틀·축·기어·발끼리 겹치지 않음(입체, 두 기어 맞물린 자세)", not bad,
         ("; ".join(bad[:6])) if bad else f"짝 {n}번 재어 겹친 부피 최대 {worst:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼)"),
        ("발: 7칸 빔 둘이 앞뒤로 받쳐 서 있음", f0 <= KNOB_Y[0] + 4.0 and f1 >= FR_T + 4.0 and FOOT_X[1] - FOOT_X[0] >= 4 * STUD,
         f"발 y {f0:.1f} ~ {f1:.1f}(틀 0 ~ 8, 가장 앞 손잡이 {KNOB_Y[0]:.0f}), 두 발 사이 {FOOT_X[1] - FOOT_X[0]:.0f} mm, 발 핀 2칸"),
        ("기어가 틀 아랫변·발에 닿지 않음", -(RB + ADD) > FRAME_BOT + 2, f"28이 가장 낮은 곳 z {-(RB + ADD):.1f}, 틀 아래 끝 {FRAME_BOT:.0f}"),
    ]


# ── 그림 ─────────────────────────────────────────────
def side_lines(f, x0, y0, rp, ra, z, tw, w=W, flip=False, color=None):
    """옆에서 본 기어(축이 가로): 테두리 + 보이는 쪽 이 줄"""
    sgn = -1 if flip else 1
    f.printed(box(min(x0, x0 + sgn * w), y0 - ra, max(x0, x0 + sgn * w), y0 + ra), 0.9)
    for k in range(z):
        pts = []
        for i in range(41):
            u = i / 40
            ph = 2 * math.pi * k / z + math.radians(tw) * u
            if math.cos(ph) > 0.05:
                pts.append((x0 + sgn * w * u, y0 + rp * math.sin(ph)))
            else:
                if len(pts) > 1:
                    f.polyline(pts, color or LC_STROKE, 1.0)
                pts = []
        if len(pts) > 1:
            f.polyline(pts, color or LC_STROKE, 1.0)


LC_STROKE = "#7c2d12"


def _front(f, th, ps, title):
    fr, bot, left, right, top = frame(11, 7, -(HA - 1) * STUD, -6 * STUD)
    f.lego(fr, "frame7x11", 0.45, 0.9, dash="4 2")
    for x in FOOT_X:            # 발(앞에서 본 7칸 빔 끝모습, 틀 밑)
        f.lego(box(x - 3.6, FOOT_TOP - STUD, x + 3.6, FOOT_TOP), "beam7", 0.35, 0.9, dash="4 2")
    f.printed(rot(prof_a().difference(P.cross_hole()), th), 0.95)
    f.printed(mv(rot(prof_b().difference(P.cross_hole()), ps), D, 0), 0.95, "hp2")
    f.axle(0, 0, th, key="axle5")
    f.axle(D, 0, ps, key="axle4")
    hole_numbers(f, top, dy=6.0)
    f.arc_arrow(0, 0, RA + 6, 200, 250)
    f.arc_arrow(D, 0, RB + 6, -20, -70)
    X, _ = f.xy(D / 2, 0)
    f.text(X, f.oy + f.s * 58, title, "t", px=True)


def draw():
    out = []
    f = Fig(860, 560)
    f.text(20, 32, f"041 비스듬한 톱니 기어 — 20이·28이 1개씩 뽑기(단면 모듈 2, 헬릭스각 {BETA:.0f}°, 폭 {W:.0f})", "h", "start", px=True)
    f.at(150, 190, 3.6)
    f.printed(prof_a().difference(P.cross_hole()))
    cross_mark(f, 0, 0)
    f.text(0, -RA - 9, f"20이: 피치 반지름 {RA:.0f}, 이끝 {RA + ADD:.1f}", "s")
    f.at(420, 190, 3.6)
    f.printed(prof_b().difference(P.cross_hole()), 1.0, "hp2")
    cross_mark(f, 0, 0)
    f.text(0, -RB - 9, f"28이: 피치 반지름 {RB:.0f}, 이끝 {RB + ADD:.1f}", "s")
    # 옆모습
    f.at(650, 190, 3.6)
    side_lines(f, -W - 4, 0, RA, RA + ADD, ZA, TW_A)
    side_lines(f, 4, 0, RB, RB + ADD, ZB, TW_B)
    f.text(-W / 2 - 4, RB + ADD + 5, "20이", "s")
    f.text(W / 2 + 4, RB + ADD + 5, "28이", "s")
    f.dimension(4, -RB - ADD - 4, 4 + W, -RB - ADD - 4, f"폭 {W:.0f}", (0, 15))
    f.text(0, -RB - ADD - 16, "옆에서 본 이 줄: 서로 반대로 비스듬", "s")
    notes(f, 420, [
        f"단면(축에 수직)의 이는 인벌류트(모듈 {MT:.0f}, 압력각 {ALPHA_T:.1f}°). 높이를 따라 고르게 돌려 쌓아 이 줄이 피치원에서 {BETA:.0f}° 비스듬해요.",
        f"20이는 폭 {W:.0f} 동안 {TW_A:.1f}° 돌아가고, 28이는 반대로 {abs(TW_B):.1f}° 돌아가요(20 × {TW_A:.1f} = 28 × {abs(TW_B):.1f}).",
        "뽑기: 넓은 면(이 쪽)을 바닥에, 고리(높이 1)를 위로. 끼울 때는 고리가 틀 쪽을 봐요. 지지대 없음.",
    ])
    out.append(f.save("041-parts.svg", "041 비스듬한 톱니 기어 부품 그림"))

    log, _ = simulate()
    f = Fig(860, 760)
    f.text(20, 32, f"041 조립 — 7×11 틀 윗변 {HA}번·{HB}번 구멍(축 사이 48 mm = 6칸)", "h", "start", px=True)
    f.at(250, 200, 3.0)
    th, ps = log[len(log) // 2]
    _front(f, th, ps, "앞에서 본 모습")
    f.label(0, 0, -30, 34, f"20이 기어: 윗변 {HA}번", "middle")
    f.label(D, 0, D + 26, 38, f"28이 기어: 윗변 {HB}번", "middle")
    # 위에서 본 층(뒤 → 앞이 아래 → 위)
    f.at(600, 290, 2.4)
    f.lego(box(-30, -3.9, 82, 3.9), "frame7x11", 0.5, 0.9)
    f.text(84, -1.5, "틀", "s", "start")
    for x, key, n in ((0, "axle5", 5), (D, "axle4", 4)):
        f.lego(box(x - 2.4, -3.9 - 8, x + 2.4, -3.9 - 8 + n * 8), key, 1.0, 0.8)
        f.lego(box(x - 3.6, -3.9 - 8, x + 3.6, -3.9), "bush", 1.0, 0.8)
    f.printed(box(-RA - ADD, 4.9, RA + ADD, 4.9 + W), 0.9)
    f.printed(box(D - RB - ADD, 4.9, D + RB + ADD, 4.9 + W), 0.9, "hp2")
    f.lego(box(-6.5, 4.9 + W, 6.5, 4.9 + W + 7.6), "gear12", 1.0, 0.8)
    f.text(D / 2, 32, "위에서 본 층(아래가 뒤)", "s")
    f.text(-RA - ADD - 2, 10, "20이", "s", "end")
    f.text(D + RB + ADD + 2, 10, "28이", "s", "start")
    f.text(-8, 26, "손잡이", "s", "end")
    f.text(D + 6, -14, "부시", "s", "start")
    y = notes(f, 430, [
        f"1) 틀을 긴 변이 아래로 세워요.  2) 윗변 {HA}번에 5칸 축, {HB}번에 4칸 축을 뒤에서 꽂고 뒤 끝에 부시.",
        f"3) {HB}번 축에 28이 기어(고리가 틀 쪽).  4) {HA}번 축에 20이 기어를 살살 돌리며 밀어 넣어 물려요.  5) 20이 앞에 12이 기어 손잡이.",
        "손잡이를 반시계로 돌리면 28이 기어는 시계로 0.71배 빠르기로 돌아요.",
    ])
    f.table(20, y + 14, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] +
            [("print", "20이 기어", "1개", prof_a()), ("print", "28이 기어", "1개", prof_b())])
    out.append(f.save("041-assembly.svg", "041 비스듬한 톱니 기어 조립 그림"))
    return out
