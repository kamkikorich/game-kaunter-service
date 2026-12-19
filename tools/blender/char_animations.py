"""Procedural FK animation clips for MPFB game_engine rigs.

Clips are authored in armature space (characters face -Y, Z up) and converted into bone-local
basis rotations. They are intentionally compact, loopable and engine-agnostic:
Idle, Walk, SitIdle, SitType, Talk, Serve. All clips are baked as LINEAR-sampled keyframes.
"""
from __future__ import annotations
import math
import bpy
from mathutils import Quaternion, Vector

FPS = 24
TAU = 2 * math.pi

CLIPS = [
    ("Idle", 4.0, 0.5),
    ("Walk", 1.0, 0.085),
    ("SitIdle", 4.0, 0.5),
    ("SitType", 2.4, 0.17),
    ("Talk", 2.5, 0.25),
    ("Serve", 2.5, 0.25),
]


def _q(axis, angle):
    return Quaternion(Vector(axis).normalized(), angle)


def _local(rig, bone, qg):
    b = rig.data.bones[bone]
    B = b.matrix_local.to_3x3()
    return (B.inverted() @ qg.to_matrix() @ B).to_quaternion()


def _set(rig, bone, qg):
    pb = rig.pose.bones.get(bone)
    if pb is None:
        return
    pb.rotation_mode = "QUATERNION"
    pb.rotation_quaternion = _local(rig, bone, qg)


def _set_local(rig, bone, q):
    pb = rig.pose.bones.get(bone)
    if pb is None:
        return
    pb.rotation_mode = "QUATERNION"
    pb.rotation_quaternion = q


def reset(rig):
    for pb in rig.pose.bones:
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)
        pb.scale = (1, 1, 1)


def fingers_relaxed(rig, grip=1.0, sway=0.0, side_offsets=None):
    side_offsets = side_offsets or {}
    for side in ("l", "r"):
        for finger, amts in (("index", (0.35, 0.48, 0.32)), ("middle", (0.38, 0.52, 0.34)),
                             ("ring", (0.42, 0.55, 0.36)), ("pinky", (0.46, 0.58, 0.38))):
            for seg, amt in zip(("01", "02", "03"), amts):
                bn = f"{finger}_{seg}_{side}"
                sgn = 1 if side == "l" else -1
                extra = side_offsets.get(side, 0.0) * (1.0 if finger in ("index", "middle") else 0.4)
                a = amt * grip + extra + sway * 0.4
                _set_local(rig, bn, Quaternion((1, 0, 0), a) @ Quaternion((0, 0, 1), -0.06 * sgn))
        for seg, amt in zip(("01", "02", "03"), (0.05, 0.25, 0.25)):
            bn = f"thumb_{seg}_{side}"
            _set_local(rig, bn, Quaternion((1, 0, 0), amt * grip) @ Quaternion((0, 0, 1), -0.2 if side == "l" else 0.2))


def torso(rig, lean=0.0, twist=0.0, side=0.0, breath=0.0):
    # spread the bend across three spine bones for a softer arc
    for i, bn in enumerate(("spine_01", "spine_02", "spine_03")):
        w = 0.25 if i == 0 else (0.35 if i == 1 else 0.40)
        q = (_q((0, 1, 0), side * w) @ _q((1, 0, 0), lean * w + breath * (0.4 if i >= 1 else 0.1)) @ _q((0, 0, 1), twist * w))
        _set(rig, bn, q)


def head(rig, nod=0.0, yaw=0.0, roll=0.0):
    _set(rig, "head", _q((0, 1, 0), roll) @ _q((1, 0, 0), nod) @ _q((0, 0, 1), yaw))
    _set(rig, "neck_01", _q((0, 1, 0), roll * 0.35) @ _q((1, 0, 0), nod * 0.45) @ _q((0, 0, 1), yaw * 0.35))


def stand(rig, arms=0.55, elbow_in=0.30, legs_in=0.06, arm_swing=0.0, lean=0.0, twist=0.0,
          head_nod=0.02, head_yaw=0.0, head_roll=0.0, grip=1.0, shoulder=0.0):
    _set(rig, "upperarm_l", _q((1, 0, 0), arm_swing) @ _q((0, 1, 0), arms + shoulder) @ _q((1, 0, 0), -0.08))
    _set(rig, "upperarm_r", _q((1, 0, 0), -arm_swing) @ _q((0, 1, 0), -(arms + shoulder)) @ _q((1, 0, 0), -0.08))
    _set(rig, "lowerarm_l", _q((0, 1, 0), elbow_in) @ _q((1, 0, 0), -0.04))
    _set(rig, "lowerarm_r", _q((0, 1, 0), -elbow_in) @ _q((1, 0, 0), -0.04))
    _set(rig, "thigh_l", _q((0, 1, 0), legs_in))
    _set(rig, "thigh_r", _q((0, 1, 0), -legs_in))
    torso(rig, lean=lean, twist=twist)
    head(rig, nod=head_nod, yaw=head_yaw, roll=head_roll)
    fingers_relaxed(rig, grip=grip)


def seated_base(rig, drop=0.425, lean=-0.06, arms_y=0.78, arm_reach=-0.30,
                elbow_y=0.50, elbow_x=-0.35, head_nod=0.07, hand_x=-0.12):
    """Seated pose with hands resting on the thighs by default (see pose_sit_type / pose_serve for desk/reach variants)."""
    root = rig.pose.bones.get("Root")
    if root:
        root.location = (0.0, 0.0, -drop)
    for side, sgn in (("l", 1), ("r", -1)):
        _set(rig, f"thigh_{side}", _q((0, 1, 0), 0.035 * sgn) @ _q((1, 0, 0), -1.42))
        _set(rig, f"calf_{side}", _q((1, 0, 0), 1.42))
        _set(rig, f"foot_{side}", _q((1, 0, 0), 0.02))
        _set(rig, f"upperarm_{side}", _q((0, 1, 0), arms_y * sgn) @ _q((1, 0, 0), arm_reach))
        _set(rig, f"lowerarm_{side}", _q((0, 1, 0), elbow_y * sgn) @ _q((1, 0, 0), elbow_x))
        _set(rig, f"hand_{side}", _q((1, 0, 0), hand_x))
    torso(rig, lean=lean)
    # pelvis tilts back slightly when seated
    _set(rig, "pelvis", _q((1, 0, 0), 0.05))
    head(rig, nod=head_nod)


def pose_idle(rig, t):
    p = TAU * t
    stand(rig, arms=0.55 + 0.008 * math.sin(p), elbow_in=0.30 + 0.012 * math.sin(p + 0.6),
          legs_in=0.06, lean=-0.012 + 0.007 * math.sin(p + 0.3), twist=0.012 * math.sin(p),
          head_nod=0.015 + 0.008 * math.sin(p + 0.4), head_yaw=0.055 * math.sin(p + 0.9),
          head_roll=0.012 * math.sin(p + 1.7))
    torso(rig, lean=-0.012 + 0.007 * math.sin(p + 0.3), twist=0.012 * math.sin(p), breath=0.012 * math.sin(p))
    root = rig.pose.bones.get("Root")
    if root:
        root.location = (0.004 * math.sin(p), 0.0, 0.002 * math.sin(p + 0.5))


def pose_walk(rig, t):
    p = TAU * t
    c, s = math.cos(p), math.sin(p)
    thigh_l = -0.44 * c
    thigh_r = 0.44 * c
    knee_l = 0.10 + 0.68 * max(0.0, -s)
    knee_r = 0.10 + 0.68 * max(0.0, s)
    toe_l = 0.10 * max(0.0, -s)
    toe_r = 0.10 * max(0.0, s)
    _set(rig, "thigh_l", _q((0, 1, 0), 0.03) @ _q((1, 0, 0), thigh_l))
    _set(rig, "thigh_r", _q((0, 1, 0), -0.03) @ _q((1, 0, 0), thigh_r))
    _set(rig, "calf_l", _q((1, 0, 0), knee_l))
    _set(rig, "calf_r", _q((1, 0, 0), knee_r))
    _set(rig, "foot_l", _q((1, 0, 0), -(thigh_l + knee_l) + toe_l))
    _set(rig, "foot_r", _q((1, 0, 0), -(thigh_r + knee_r) + toe_r))
    # arms counter-swing the legs
    _set(rig, "upperarm_l", _q((1, 0, 0), 0.30 * c) @ _q((0, 1, 0), 0.56) @ _q((1, 0, 0), -0.08))
    _set(rig, "upperarm_r", _q((1, 0, 0), -0.30 * c) @ _q((0, 1, 0), -0.56) @ _q((1, 0, 0), -0.08))
    _set(rig, "lowerarm_l", _q((0, 1, 0), 0.26 + 0.08 * c))
    _set(rig, "lowerarm_r", _q((0, 1, 0), -(0.26 - 0.08 * c)))
    _set(rig, "spine_02", _q((0, 0, 1), -0.055 * c) @ _q((1, 0, 0), -0.035))
    _set(rig, "spine_03", _q((0, 0, 1), -0.045 * c) @ _q((1, 0, 0), -0.02))
    _set(rig, "spine_01", _q((0, 0, 1), 0.03 * c) @ _q((1, 0, 0), -0.01))
    _set(rig, "pelvis", _q((0, 0, 1), 0.05 * c) @ _q((0, 1, 0), 0.025 * s))
    head(rig, nod=0.02, yaw=0.035 * c, roll=0.015 * s)
    fingers_relaxed(rig, grip=1.0, sway=0.02 * s)
    root = rig.pose.bones.get("Root")
    if root:
        root.location = (0.008 * s, 0.0, -0.010 - 0.012 * math.cos(2 * p))


def pose_sit_idle(rig, t):
    p = TAU * t
    reset(rig)
    seated_base(rig, lean=-0.06 + 0.012 * math.sin(p), head_nod=0.06 + 0.02 * math.sin(p + 0.4))
    head(rig, nod=0.06 + 0.02 * math.sin(p + 0.4), yaw=0.09 * math.sin(p + 0.8), roll=0.018 * math.sin(p))
    torso(rig, lean=-0.06 + 0.012 * math.sin(p), twist=0.022 * math.sin(p + 0.5), breath=0.016 * math.sin(p))
    fingers_relaxed(rig, grip=0.9)
    # hands rest on the thighs and breathe with the torso
    for side, sgn in (("l", 1), ("r", -1)):
        _set(rig, f"upperarm_{side}", _q((0, 1, 0), 0.78 * sgn) @ _q((1, 0, 0), -0.30 + 0.012 * math.sin(p + 0.3)))
        _set(rig, f"hand_{side}", _q((1, 0, 0), -0.12 + 0.03 * math.sin(p + (0.0 if side == "l" else 0.9))))


def pose_sit_type(rig, t):
    p = TAU * t
    reset(rig)
    seated_base(rig, lean=-0.085, head_nod=0.11, arms_y=0.62, arm_reach=-0.80, elbow_y=0.35, elbow_x=-0.50)
    # alternate index/middle taps on the keyboard
    tap_l = max(0.0, math.sin(2 * p))
    tap_r = max(0.0, math.sin(2 * p + math.pi))
    _set_local(rig, "hand_l", Quaternion((1, 0, 0), -0.10 + 0.08 * tap_l) @ Quaternion((0, 0, 1), 0.03 * math.sin(p)))
    _set_local(rig, "hand_r", Quaternion((1, 0, 0), -0.10 + 0.08 * tap_r) @ Quaternion((0, 0, 1), -0.03 * math.sin(p)))
    _set(rig, "lowerarm_l", _q((0, 1, 0), 0.35) @ _q((1, 0, 0), -0.50 + 0.035 * math.sin(p)))
    _set(rig, "lowerarm_r", _q((0, 1, 0), -0.35) @ _q((1, 0, 0), -0.50 + 0.035 * math.sin(p + 0.7)))
    fingers_relaxed(rig, grip=1.0, side_offsets={"l": 0.22 * tap_l, "r": 0.22 * tap_r})
    head(rig, nod=0.10 + 0.025 * math.sin(p * 2 + 0.4), yaw=0.06 * math.sin(p + 0.3))
    torso(rig, lean=-0.085, twist=0.02 * math.sin(p))


def pose_talk(rig, t):
    p = TAU * t
    reset(rig)
    stand(rig, arms=0.53, elbow_in=0.32, legs_in=0.065, lean=-0.02, twist=0.02 * math.sin(p + 0.2),
          head_nod=0.02 + 0.025 * math.sin(2 * p + 0.3), head_yaw=0.08 * math.sin(p), head_roll=0.03 * math.sin(p + 0.5))
    # right hand gestures while explaining; left arm stays relaxed
    _set(rig, "upperarm_r", _q((1, 0, 0), -0.30 + 0.10 * math.sin(p)) @ _q((0, 1, 0), -0.48) @ _q((1, 0, 0), -0.08))
    _set(rig, "lowerarm_r", _q((0, 1, 0), -0.62 - 0.10 * math.sin(p + 0.3)) @ _q((1, 0, 0), -0.36))
    _set_local(rig, "hand_r", Quaternion((0, 0, 1), 0.25 * math.sin(p + 0.4)) @ Quaternion((1, 0, 0), -0.08))
    _set(rig, "upperarm_l", _q((1, 0, 0), 0.06 * math.sin(p + 0.8)) @ _q((0, 1, 0), 0.56) @ _q((1, 0, 0), -0.08))
    _set(rig, "lowerarm_l", _q((0, 1, 0), 0.30 + 0.04 * math.sin(p + 0.8)))
    fingers_relaxed(rig, grip=0.85)
    # open right hand a little
    for finger, amts in (("index", (0.12, 0.20, 0.12)), ("middle", (0.14, 0.22, 0.14)), ("ring", (0.22, 0.30, 0.2)), ("pinky", (0.26, 0.34, 0.22))):
        for seg, amt in zip(("01", "02", "03"), amts):
            _set_local(rig, f"{finger}_{seg}_r", Quaternion((1, 0, 0), amt) @ Quaternion((0, 0, 1), 0.06))
    torso(rig, lean=-0.02 + 0.01 * math.sin(p), twist=0.035 * math.sin(p + 0.4), breath=0.01 * math.sin(p + 0.2))


def pose_serve(rig, t):
    p = TAU * t
    reset(rig)
    seated_base(rig, arms_y=0.74, arm_reach=-0.32, elbow_y=0.46, elbow_x=-0.36, head_nod=0.06)
    # right arm extends toward the customer with a document, returns slightly, nods
    reach = 0.5 - 0.5 * math.cos(p)  # 0..1..0 over the loop
    _set(rig, "spine_02", _q((0, 1, 0), 0.06 * reach) @ _q((1, 0, 0), -0.07 - 0.05 * reach) @ _q((0, 0, 1), 0.06 * reach))
    _set(rig, "spine_03", _q((0, 1, 0), 0.06 * reach) @ _q((1, 0, 0), -0.05 - 0.06 * reach) @ _q((0, 0, 1), 0.08 * reach))
    _set(rig, "upperarm_r", _q((0, 1, 0), -0.66) @ _q((1, 0, 0), -0.46 - 0.42 * reach))
    _set(rig, "lowerarm_r", _q((0, 1, 0), -0.34 - 0.18 * reach) @ _q((1, 0, 0), -0.30 - 0.36 * reach))
    _set_local(rig, "hand_r", Quaternion((1, 0, 0), -0.05 - 0.16 * reach))
    _set(rig, "upperarm_l", _q((0, 1, 0), 0.78) @ _q((1, 0, 0), -0.30))
    _set(rig, "lowerarm_l", _q((0, 1, 0), 0.50) @ _q((1, 0, 0), -0.35))
    head(rig, nod=0.06 + 0.11 * reach, yaw=0.04 * reach, roll=0.02 * reach)
    fingers_relaxed(rig, grip=0.85)


POSE_FUNCS = {
    "Idle": pose_idle, "Walk": pose_walk, "SitIdle": pose_sit_idle,
    "SitType": pose_sit_type, "Talk": pose_talk, "Serve": pose_serve,
}


def apply_clip_frame(rig, clip, t):
    reset(rig)
    POSE_FUNCS[clip](rig, t)


def make_action(rig, clip, duration, step):
    n = max(1, round(duration * FPS))
    frames = sorted(set([0] + [int(round(f)) for f in _frange(0, n, max(1, round(step * FPS)))] + [n]))
    if rig.animation_data is None:
        rig.animation_data_create()
    act = bpy.data.actions.new(clip)
    rig.animation_data.action = act
    # make sure a slot exists (Blender 4.4+ layered actions)
    try:
        if hasattr(rig.animation_data, "action_slot") and rig.animation_data.action_slot is None:
            slot = act.slots.new(id_type="OBJECT", name=rig.name)
            rig.animation_data.action_slot = slot
    except Exception:
        pass
    for f in frames:
        t = (f / n) if n else 0.0
        if f == n:
            t = 1.0  # exact loop-back; functions are periodic
        reset(rig)
        POSE_FUNCS[clip](rig, t)
        for pb in rig.pose.bones:
            pb.keyframe_insert(data_path="rotation_quaternion", frame=f, group=pb.name)
            if pb.name == "Root":
                pb.keyframe_insert(data_path="location", frame=f, group=pb.name)
    act.use_fake_user = True
    # set frame range explicitly for exporters that do not infer it
    try:
        act.use_frame_range = True
        act.frame_start = 0
        act.frame_end = n
    except Exception:
        pass
    rig.animation_data.action = None
    return act


def _frange(a, b, step):
    x = a
    while x < b:
        yield x
        x += step


def add_all_clips(rig, spec=None):
    bpy = sys_bpy()
    try:
        bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
    except Exception:
        pass
    acts = []
    for clip, duration, step in CLIPS:
        acts.append(make_action(rig, clip, duration, step))
    reset(rig)
    # clear active action so export starts from rest pose
    if rig.animation_data:
        rig.animation_data.action = None
    print("ANIM_CLIPS", [(a.name, tuple(round(x, 2) for x in a.frame_range)) for a in acts])
    return acts


def sys_bpy():
    import bpy
    return bpy
