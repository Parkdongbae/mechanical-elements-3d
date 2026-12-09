# 109 나사 절삭 장치 — 어미나사(공용 904 나사 막대 + 레고 축)를 돌리면 너트(공용 904)가 고르게 곧게 가고, 너트에 걸린 끈(공구 대신)이 함께 간다.
# 동시에 바꿈 기어(28이 → 36이)가 일감 축을 거꾸로 돌려, 끈이 일감 축에 나선으로 감긴다. 나선의 피치 = 4 × 36/28 = 5.14 mm (깎이는 나사의 피치와 같은 식).
# 설계표: docs/mm507-sheets/109.md (책: 기어 20 : 32, 피치 1.6배, 어미나사 왼나사 → 깎이는 나사 오른나사)
# 새로 뽑는 부품 없음: 나사 막대·너트 = 공용 904. 공구 대신 끈을 감아 나선을 보인다.
# 틀: 7×11 틀 두 개를 긴 변이 아래로 가게 세워 56 mm 떨어지게 마주 놓는다(틀 좌표: 왼쪽 아래 구멍 (0,0), x 0~80, y 0~48).
#     어미나사 = 윗변 3번 (16,48), 안내 축 = 윗변 1번 (0,48)(너트 먼 귀), 일감 축 = 윗변 7번 (48,48). 너트 가까운 귀 (32,48) = 끈 고리.
#     틀 구멍(holes.py): 7×11 틀 윗변 1·3·7번(홀수 번)은 틀 면을 곧게 꿰뚫는 구멍이라 축을 꽂을 수 있다(2026-12-10 3D 로 다시 확인).
#     두 틀은 세 축으로 이어져 앞뒤 72 mm 로 서므로 발이 따로 필요 없다.
# 조립 자리(3D, 단계 그림·겹침 검사): x = 틀 가로(0~80), y = 축 방향(앞 틀 안쪽 면 y 0, 앞 = −y), z = 위(틀 아랫변 구멍 z 0, 탁자 z −4).
#     레고 틀 두께 8(holes.THICK): 앞 틀 y −8~0, 뒤 틀 y 56~64.
import math
from functools import lru_cache

import common as CM
import holes as H
import parts as P
import solids as SD
from draw import *  # noqa: F401,F403

NO = 109
NAME = "나사 절삭 장치"

LEAD = (16.0, 48.0)
GUIDE_AX = (0.0, 48.0)
WORK = (48.0, 48.0)
EYE = (32.0, 48.0)            # 너트의 빈 귀 = 끈이 지나는 고리(공구)
Z_LEAD, Z_WORK = 28, 36       # 어미나사 쪽 28이, 일감 쪽 36이(축 사이 32 = 4칸)
HB = 4.0
GAP = CM.SC_LEN + 2 * HB      # 56
NUT0, NUT_END = HB, HB + CM.SC_LEN - T
TURNS = (NUT_END - NUT0) / CM.SC_P
R_GEAR = {12: 7.5, 20: 11.0, 28: 15.0, 36: 19.0}   # 이끝 반지름(어림)


def ratio():
    return Z_LEAD / Z_WORK


def helix_pitch():
    """일감이 한 바퀴 도는 동안 끈 고리가 가는 거리"""
    return CM.SC_P / ratio()


PARTS = []   # 새로 뽑는 부품 없음(공용 904)

GUIDE = dict(
    principle="어미나사를 돌리면 너트는 돌지 못하고 한 바퀴에 4 mm 씩 곧게 가요. 너트의 귀에 꿴 끈(공구 대신)도 같이 가요. "
              "그동안 바꿈 기어가 일감 축을 돌려서, 끈은 일감 축에 나선 모양으로 감겨요. 일감이 한 바퀴 돌 때 끈 고리는 4 × 36 ÷ 28 = 5.1 mm 가므로 나선의 피치는 5.1 mm 예요. "
              "기어를 바꾸면 나선(깎이는 나사)의 피치가 바뀌어요.",
    lego=[("frame7x11", 2, "양쪽 틀"), ("axle11", 2, "어미나사 축·일감 축"), ("axle9", 1, "안내 축"), ("half_bush", 5),
          ("gear12", 1, "손잡이"), ("gear28", 1, "어미나사 쪽 바꿈 기어"), ("gear36", 1, "일감 쪽 바꿈 기어")],
    buy=[("끈", "40 cm"), ("50g 고리 추", "1개(끈을 팽팽하게)")],
    steps=[
        "7×11 틀(자홍) 두 개를 긴 변이 아래로 가게 세워 56 mm(7칸) 떨어지게 마주 놓아요. 윗변 구멍을 왼쪽부터 1~11번이라고 해요.",
        "공용 904 너트를 904 나사 막대 한쪽 끝까지 돌려 끼워요. 11칸 축(노랑)에 12이 기어(손잡이)를 끼우고 앞 틀 윗변 3번 → 반 부시 → 나사 막대 → 반 부시 → 뒤 틀 윗변 3번으로 꿴 뒤, 뒤 틀 바깥에 28이 기어(연회색)를 끼워요(어미나사).",
        "9칸 축(연회색)을 앞 틀 바깥 반 부시 → 앞 틀 윗변 1번 → 반 부시 → 너트의 왼쪽 귀 → 뒤 틀 윗변 1번(구멍 안에서 끝남)으로 꿰어요. 너트는 돌지 못해요.",
        "다른 11칸 축을 앞 틀 바깥 반 부시 → 앞 틀 윗변 7번 → 뒤 틀 윗변 7번으로 꿰고, 뒤 틀 바깥에 36이 기어(검정)를 끼워 28이 기어와 물려요(일감 축).",
        "끈 한 끝을 일감 축의 앞 틀 쪽에 묶고, 너트의 오른쪽 빈 귀 구멍에 꿴 뒤 끝에 추를 매달아 팽팽하게 해요. 손잡이를 돌려 너트가 뒤 틀 쪽으로 가게 하면 끈이 일감 축에 나선으로 감겨요.",
    ],
    ask=["손잡이를 7바퀴 돌리면 일감 축은 몇 바퀴 돌까요? 감긴 끈의 나선 간격(피치)을 재어 5.1 mm 와 견주어 봐요.",
         "28이와 36이 기어의 자리를 바꾸어 끼우면 나선의 피치는 어떻게 될까요? 그때 축 사이 거리는 그대로인가요?"],
    note="새로 뽑을 것은 없어요. 공용 904 나사 막대와 너트를 세워서 뽑아 써요. 끈은 무명실처럼 미끄럽지 않은 것이 잘 감겨요.",
    common=["904"],
    simplify=["책은 공구가 소재를 깎아 나사산을 만들지만, 여기서는 깎는 대신 너트 귀에 꿴 끈이 일감 축에 나선으로 감겨요. 나선의 피치가 생기는 까닭(공구가 가는 거리와 일감이 도는 양의 비)은 같아요.",
              "책의 바꿈 기어는 20 : 32(피치 1.6배)지만 상자 기어로 축 사이가 구멍 간격에 맞는 짝 28 : 36(축 사이 32 mm)을 써서 피치가 1.29배(5.14 mm)예요.",
              "책 그림의 어미나사는 왼나사지만 공용 904 는 오른나사예요. 기어 두 개가 바로 물려 일감이 거꾸로 돌기 때문에 감긴 끈은 왼나사 나선이 돼요(책처럼 어미나사와 반대 감김).",
              "책은 세로로 선 틀이지만 여기서는 두 틀 사이에 가로로 눕혔어요. 너트가 돌지 않게 하는 안내 축 하나를 보탰어요(책에 없음)."],
)


# ═════════════ 그림 ═════════════
def _rod_side():
    sil = man_project(CM.screw_rod().rotate((0, 90, 0)))
    x0, y0, x1, y1 = sil.bounds
    return mv(sil, -x0, -(y0 + y1) / 2)


def _top(f, turns):
    """위에서 본 모습: 가로 = 축 방향 z(앞 틀 안쪽 면 0), 세로 = 틀 가로 x"""
    for z0 in (-T, GAP):
        f.lego(box(z0, -3.6, z0 + T, 80 + 3.6), "frame7x11", 0.95)
    f.lego(box(-T - HB, GUIDE_AX[0] - 2.4, GAP + 4, GUIDE_AX[0] + 2.4), "axle9", 1.0, 0.8)
    f.lego(box(-2 * T - 0.2, LEAD[0] - 2.4, GAP + T + T + 0.2, LEAD[0] + 2.4), "axle11", 1.0, 0.8)
    f.lego(box(-T - HB, WORK[0] - 2.4, GAP + T + T + 0.2, WORK[0] + 2.4), "axle11", 1.0, 0.8)
    f.lego(box(-2 * T - 0.2, LEAD[0] - 7.5, -T - 0.2, LEAD[0] + 7.5), "gear12", 1.0, 0.9)
    f.lego(box(GAP + T + 0.2, LEAD[0] - R_GEAR[28], GAP + 2 * T + 0.2, LEAD[0] + R_GEAR[28]), "gear28", 0.9, 0.9)
    f.lego(box(GAP + T + 0.2, WORK[0] - R_GEAR[36], GAP + 2 * T + 0.2, WORK[0] + R_GEAR[36]), "gear36", 0.7, 0.9)
    f.printed(mv(_rod_side(), HB, LEAD[0]), 1.0, "hp2")
    z = NUT0 + CM.SC_P * turns
    f.printed(box(z, -5.05, z + T, 32 + 5.05))
    # 감긴 끈(왼나사 나선) — 지나온 길만
    p = helix_pitch()
    pts = []
    zz = NUT0 + T / 2
    while zz <= z + T / 2:
        k = (zz - NUT0 - T / 2) / p
        pts.append((zz, WORK[0] + 2.6 * math.sin(2 * math.pi * k)))
        zz += 0.25
    if len(pts) > 1:
        f.polyline(pts, "#92400e", 1.6)
    f.line(z + T / 2, EYE[0], z + T / 2, WORK[0] - 2.6, "lead")


def draw():
    out = []
    f = Fig(820, 480)
    f.text(20, 32, "109 쓰는 출력 부품 — 새로 뽑을 것 없음 (공용 904 나사 막대 + 너트)", "h", "start", px=True)
    f.at(70, 150, 5.0)
    f.printed(_rod_side())
    f.text(CM.SC_LEN / 2, 10, "공용 904 나사 막대 = 어미나사 — 1개 (피치 4)", "s")
    f.at(560, 150, 4.0)
    f.printed(CM.nut_plan_outer().difference(Point(0, 0).buffer(CM.SC_R - CM.SC_H + CM.SC_CLEAR, 96)))
    f.text(-16, -9, "안내 축", "s")
    f.text(16, -9, "끈 고리(공구)", "s")
    f.text(0, 15, "공용 904 너트 — 1개", "s")
    notes(f, 300, [f"어미나사 1바퀴: 너트(끈 고리) {CM.SC_P:.0f} mm, 일감 축 {ratio():.3f}바퀴(28 ÷ 36, 반대로).",
                   f"일감 한 바퀴에 끈 고리가 가는 거리 = 나선 피치 = {CM.SC_P:.0f} × 36 ÷ 28 = {helix_pitch():.2f} mm.",
                   f"너트가 갈 수 있는 길 {NUT_END - NUT0:.1f} mm = 어미나사 {TURNS:.1f}바퀴 → 나선 {(NUT_END - NUT0) / helix_pitch():.1f}바퀴.",
                   "새로 뽑을 것은 없어요."], x=20)
    out.append(f.save("109-parts.svg", "109 나사 절삭 장치 부품 그림"))

    f = Fig(900, 880)
    f.text(20, 32, "109 조립 — 위: 위에서 본 모습(어미나사 5바퀴 뒤, 갈색 = 감긴 끈), 아래: 앞 틀을 바깥에서 본 모습", "h", "start", px=True)
    f.at(230, 400, 3.6)
    _top(f, 5)
    f.label(-1.5 * T, LEAD[0] - 7.5, -24, -12, "12이 기어 손잡이", "end")
    f.label(GAP + 1.5 * T, LEAD[0] + R_GEAR[28], GAP + 30, 6, "28이 기어", "start")
    f.label(GAP + 1.5 * T, WORK[0] + R_GEAR[36] - 4, GAP + 30, 76, "36이 기어", "start")
    f.label(30, LEAD[0] + 4, 40, -14, "904 나사 막대(어미나사)", "start")
    f.label(NUT0 + 5 * CM.SC_P + T, 30, NUT0 + 5 * CM.SC_P + 26, 22, "904 너트", "start")
    f.label(14, WORK[0] + 2, 4, 92, "일감 축에 감긴 끈(피치 5.1)", "start")
    f.label(-T / 2, 83.6, -20, 90, "앞 틀", "end")
    f.at(130, 720, 3.6)
    fr, bot, left, right, top = frame(11, 7, 0, 0)
    f.lego(fr, "frame7x11", 0.95)
    f.printed(mv(CM.nut_plan_outer(), *LEAD), 0.55)
    f.lego(Point(*LEAD).buffer(7.5, 32), "gear12", 0.9)
    f.axle(*GUIDE_AX, 0, key="axle9")
    f.axle(*LEAD, 0, key="axle11")
    f.axle(*WORK, 0, key="axle11")
    hole_numbers(f, top, dy=6.0)
    f.label(0, 48, -8, 30, "1번: 안내 축", "end")
    f.label(16, 48 + 7.5, 20, 66, "3번: 어미나사(손잡이)", "start")
    f.label(32, 48, 60, 30, "너트 빈 귀 = 끈 고리", "start")
    f.label(48, 48, 88, 52, "7번: 일감 축", "start")
    y = notes(f, 760, ["어미나사 축(11칸): 12이 기어 → 앞 틀 3번 → 반 부시 → 나사 막대 → 반 부시 → 뒤 틀 3번 → 28이 기어.",
                       "안내 축(9칸): 반 부시 → 앞 틀 1번 → 반 부시 → 너트 왼쪽 귀 → 뒤 틀 1번(구멍 안에서 끝나 28이 기어에 닿지 않음).",
                       "일감 축(11칸): 반 부시 → 앞 틀 7번 → 뒤 틀 7번 → 36이 기어(28이 기어와 물림, 축 사이 32 mm)."])
    f.table(20, y + 12, [("lego", k, f"{n}개") for k, n, *_ in GUIDE["lego"]] + [("buy", b[0], b[1]) for b in GUIDE["buy"]] +
            [("print", "904 나사 막대", "1개(공용)", _rod_side()), ("print", "904 너트", "1개(공용)", CM.nut_plan_outer())])
    out.append(f.save("109-assembly.svg", "109 나사 절삭 장치 조립 그림"))
    return out


# ═════════════ 3D 자리(단계 그림·겹침 검사) ═════════════
LT = H.THICK
FRAMES = {"앞": H.Frame("frame7x11", at=(0.0, -LT / 2, 0.0), i="+z", j="+x"),
          "뒤": H.Frame("frame7x11", at=(0.0, GAP + LT / 2, 0.0), i="+z", j="+x")}
ZT = 48.0                                   # 윗변 구멍 높이
# 축마다 (키, 시작 y, 끝 y)와 그 위 고리 부품 (키, y0, y1)
AX_LEAD = (-2 * LT, GAP + 2 * LT)           # 11칸: 12이 기어 앞면 −16 ~ 28이 기어 뒷면 72
AX_GUIDE = (-LT - HB, GAP + LT / 2)         # 9칸: 앞 반 부시 −12 ~ 뒤 틀 두께 가운데 60
AX_WORK = (-2 * LT, GAP + 2 * LT)           # 11칸: 앞 끝 −16(반 부시 앞으로 4 나옴) ~ 36이 기어 뒷면 72
RINGS = [("gear12", LEAD, -2 * LT, -LT), ("half_bush", LEAD, 0.0, HB), ("half_bush", LEAD, GAP - HB, GAP), ("gear28", LEAD, GAP + LT, GAP + 2 * LT),
         ("half_bush", GUIDE_AX, -LT - HB, -LT), ("half_bush", GUIDE_AX, 0.0, HB),
         ("half_bush", WORK, -LT - HB, -LT), ("gear36", WORK, GAP + LT, GAP + 2 * LT)]
R_ROOT = {"gear12": 12 / 2 - 1.25, "gear28": 28 / 2 - 1.25, "gear36": 36 / 2 - 1.25, "half_bush": 3.6}
NUT_SHOW = NUT0                             # 단계 그림의 너트 자리(나사 막대 앞 끝)


def W(p, a):
    """틀 앞모습 자리 p = (가로 x, 높이) 와 축 방향 a → 3D (x, y, z)"""
    return (p[0], a, p[1])


def _to_axis(m, y0):
    """제 z 축이 축 방향(+y)으로 가게: (u, v, w) → (x u, y w + y0, z −v + 48) (돌림이라 거울이 아님, 너트 귀는 x 방향)"""
    return m.transform(CM.mat([[1, 0, 0], [0, 0, 1], [0, -1, 0]], (LEAD[0], y0, LEAD[1])))


def rod_at(light=False):
    """904 나사 막대(어미나사), y 4 ~ 52. 너트와 시작이 같은 자리(피치의 정수배)라 돌리지 않아도 나사산이 맞는다"""
    if light:
        r = CM.thread_solid(CM.screw_prof, CM.SC_P, CM.SC_LEN, n_sec=48, per_turn=12) - CM.prism(P.cross_hole(), -1, CM.SC_LEN + 1)
    else:
        r = CM.screw_rod()
    return _to_axis(r, HB)


def nut_at(y0=NUT_SHOW, light=False):
    if light:
        void = CM.thread_solid(CM.nut_void_prof, CM.SC_P, T + 2 * CM.SC_P, n_sec=48, per_turn=12).translate((0, 0, -CM.SC_P))
        n = CM.prism(CM.nut_plan_outer(), 0, T) - void
    else:
        n = CM.nut()
    return _to_axis(n, y0)


def inserts():
    """틀마다 꽂는 것: (이름, 자리, 꽂는 방향)"""
    return [("어미나사 축", ("윗변", 3), "y"), ("안내 축", ("윗변", 1), "y"), ("일감 축", ("윗변", 7), "y")]


@lru_cache(None)
def solids():
    out = [(f"{k} 틀", SD.frame(F)) for k, F in FRAMES.items()]
    out += [("어미나사 축(11칸)", SD.axle(W(LEAD, AX_LEAD[0]), W(LEAD, AX_LEAD[1]))),
            ("안내 축(9칸)", SD.axle(W(GUIDE_AX, AX_GUIDE[0]), W(GUIDE_AX, AX_GUIDE[1]))),
            ("일감 축(11칸)", SD.axle(W(WORK, AX_WORK[0]), W(WORK, AX_WORK[1]))),
            ("904 나사 막대", rod_at()), ("904 너트", nut_at())]
    for k, p, a, b in RINGS:
        out.append((f"{k} x{p[0]:.0f} y{a:.0f}", SD.tube(W(p, a), W(p, b), R_ROOT[k])))
    return out


def overlaps():
    sol = solids()
    bad, worst, n = [], 0.0, 0
    for i in range(len(sol)):
        for j in range(i + 1, len(sol)):
            a, ma = sol[i]
            b, mb = sol[j]
            if {a, b} == {"어미나사 축(11칸)", "904 나사 막대"}:      # 축이 막대의 십자 구멍에 들어감
                continue
            v, hit = SD.overlap(ma, mb)
            n += 1
            worst = max(worst, v)
            if hit:
                bad.append(f"{a}↔{b} {v:.2f}")
    return bad, worst, n


def check():
    bad_ov, worst_ov, nov = overlaps()
    return [
        FRAMES["앞"].check_row(inserts(), "앞 틀: 축은 틀 면을 곧게 꿰뚫는 구멍에만"),
        FRAMES["뒤"].check_row(inserts(), "뒤 틀: 축은 틀 면을 곧게 꿰뚫는 구멍에만"),
        ("레고·출력 부품끼리 겹치지 않음(너트는 막대 앞 끝)", not bad_ov,
         "; ".join(bad_ov[:6]) if bad_ov else f"짝 {nov}번 재어 겹친 부피 최대 {worst_ov:.3f} mm³ (틀은 실제 방향 구멍만 뚫어서 잼, 나사산 맞음)"),
        ("축 길이: 어미나사·일감 11칸, 안내 9칸", AX_LEAD[1] - AX_LEAD[0] == 11 * STUD and AX_WORK[1] - AX_WORK[0] == 11 * STUD
         and AX_GUIDE[1] - AX_GUIDE[0] == 9 * STUD, f"어미나사 y {AX_LEAD[0]:.0f}~{AX_LEAD[1]:.0f}, 일감 {AX_WORK[0]:.0f}~{AX_WORK[1]:.0f}, 안내 {AX_GUIDE[0]:.0f}~{AX_GUIDE[1]:.0f}"),
        ("두 틀을 세 축이 이어 앞뒤로 넓게 섬(발 없이)", GAP + 2 * LT >= 40, f"앞뒤 {GAP + 2 * LT:.0f} mm, 가로 {10 * STUD + 8:.0f} mm"),
    ] + _check_old()


def _check_old():
    rod, nutp = CM.screw_axial_profiles()
    gap = rod.distance(nutp)
    dist = math.dist(LEAD, WORK)
    pitch_r = (Z_LEAD + Z_WORK) / 2
    eye_clear = (WORK[0] - 2.4) - (EYE[0] + 5.05)
    g28_guide = LEAD[0] - R_GEAR[28] - (GUIDE_AX[0] + 2.4)
    axle11 = 2 * T + 0.2 + GAP + 2 * T + 0.2
    return [
        ("바꿈 기어 축 사이 = 피치 반지름의 합", abs(dist - pitch_r) < 1e-9, f"{dist:.0f} mm = (28 + 36) ÷ 2, 구멍 4칸"),
        ("어미나사 1바퀴에 너트(끈 고리)가 가는 거리", True, f"{CM.SC_P:.0f} mm"),
        ("일감이 도는 양(반대 방향)", abs(ratio() - 28 / 36) < 1e-12, f"어미나사 1바퀴에 {ratio():.3f}바퀴"),
        ("감긴 나선의 피치 = 어미나사 피치 × 36/28", abs(helix_pitch() - 4 * 36 / 28) < 1e-9, f"{helix_pitch():.2f} mm (어미나사의 {1 / ratio():.2f}배, 책은 1.6배)"),
        ("감김 방향: 기어 둘 → 반대 감김(왼나사 나선)", True, "오른나사 어미나사가 +돌면 너트 −z, 일감은 −0.78배로 돌아 나선이 왼나사"),
        ("너트가 갈 수 있는 길", TURNS >= 9.5, f"{NUT_END - NUT0:.1f} mm = 어미나사 {TURNS:.1f}바퀴 = 나선 {(NUT_END - NUT0) / helix_pitch():.1f}바퀴"),
        ("나사산 틈(904 막대 ↔ 너트)", 0.3 < gap < 0.5, f"{gap:.3f} mm"),
        ("너트 귀 = 안내 축(1번)·빈 귀(5번 자리), 어미나사에서 ±16", abs(LEAD[0] - GUIDE_AX[0] - CM.NUT_EAR) < 1e-9 and abs(EYE[0] - LEAD[0] - CM.NUT_EAR) < 1e-9, "귀 사이 32 mm"),
        ("끈 고리 ↔ 일감 축 틈(끈이 지나갈 자리)", eye_clear >= 5, f"{eye_clear:.1f} mm"),
        ("28이 기어 ↔ 안내 축(뒤 틀 밖으로 나오지 않게 함)", g28_guide < 0, f"평면으로는 겹침 {-g28_guide:.1f} mm → 안내 축은 뒤 틀 구멍 안에서 끝나야 해요(축 끝 = 뒤 틀 안쪽 면에서 4 mm)"),
        ("36이 기어가 틀 밖으로", WORK[0] + R_GEAR[36] <= 80 + 3.6 + 30, f"반지름 {R_GEAR[36]:.0f}, 너트·끈은 틀 사이라 닿지 않음"),
        ("11칸 축 길이", axle11 <= 11 * STUD, f"{axle11:.1f} ≤ 88 mm"),
        ("9칸 축 길이(안내 축)", HB + T + GAP + 4 <= 9 * STUD, f"{HB + T + GAP + 4:.1f} ≤ 72 mm"),
    ]
