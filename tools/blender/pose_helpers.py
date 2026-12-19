"""Small FK pose helpers for the MPFB game_engine rig. Global-axis deltas are converted to
bone-local basis rotations so clip authoring stays readable."""
from mathutils import Quaternion, Vector, Matrix
import math

def rot_axis(axis, angle):
    return Quaternion(Vector(axis).normalized(), angle)

def global_to_local(rig, bone_name, q_global):
    b = rig.data.bones[bone_name]
    B = b.matrix_local.to_3x3()
    return (B.inverted() @ q_global.to_matrix() @ B).to_quaternion()

def set_bone(rig, bone_name, q_global):
    pb = rig.pose.bones[bone_name]
    pb.rotation_mode = "QUATERNION"
    pb.rotation_quaternion = global_to_local(rig, bone_name, q_global)

def set_bone_euler(rig, bone_name, q_global):
    pb = rig.pose.bones[bone_name]
    pb.rotation_mode = "XYZ"
    pb.rotation_euler = global_to_local(rig, bone_name, q_global).to_euler("XYZ")

def base_pose(rig, arms=0.55, relax=0.0, head_nod=0.0, head_yaw=0.0, head_roll=0.0, torso_lean=0.0, torso_twist=0.0, elbow_in=0.30, legs_in=0.065):
    for b in rig.pose.bones:
        b.rotation_mode = "QUATERNION"; b.rotation_quaternion = (1, 0, 0, 0); b.location = (0, 0, 0); b.scale = (1, 1, 1)
    set_bone(rig, "upperarm_l", rot_axis((0, 1, 0), arms) @ rot_axis((1, 0, 0), -0.08))
    set_bone(rig, "upperarm_r", rot_axis((0, 1, 0), -arms) @ rot_axis((1, 0, 0), -0.08))
    # elbows bend gently inward (hands rest in front of the body)
    set_bone(rig, "lowerarm_l", rot_axis((0, 1, 0), elbow_in) @ rot_axis((1, 0, 0), -0.04))
    set_bone(rig, "lowerarm_r", rot_axis((0, 1, 0), -elbow_in) @ rot_axis((1, 0, 0), -0.04))
    # narrow the A-pose stance
    set_bone(rig, "thigh_l", rot_axis((0, 1, 0), legs_in))
    set_bone(rig, "thigh_r", rot_axis((0, 1, 0), -legs_in))
    if head_nod or head_yaw or head_roll:
        q = rot_axis((0, 1, 0), head_roll) @ rot_axis((1, 0, 0), head_nod) @ rot_axis((0, 0, 1), head_yaw)
        set_bone(rig, "head", q)
    if torso_lean or torso_twist:
        q = rot_axis((1, 0, 0), torso_lean) @ rot_axis((0, 0, 1), torso_twist)
        for bn in ("spine_01", "spine_02", "spine_03"):
            set_bone(rig, bn, q)
    # relaxed fingers: curl around each bone's local X axis (Y is along the finger, Z points palmward)
    for side in ("l", "r"):
        for finger, amts in (("index", (0.35, 0.48, 0.32)), ("middle", (0.38, 0.52, 0.34)),
                             ("ring", (0.42, 0.55, 0.36)), ("pinky", (0.46, 0.58, 0.38))):
            for seg, amt in zip(("01", "02", "03"), amts):
                bn = f"{finger}_{seg}_{side}"
                if bn in rig.pose.bones:
                    pb = rig.pose.bones[bn]
                    pb.rotation_mode = "QUATERNION"
                    pb.rotation_quaternion = Quaternion((1, 0, 0), amt)
        for seg, amt in zip(("01", "02", "03"), (0.05, 0.25, 0.25)):
            bn = f"thumb_{seg}_{side}"
            if bn in rig.pose.bones:
                pb = rig.pose.bones[bn]
                pb.rotation_mode = "QUATERNION"
                pb.rotation_quaternion = Quaternion((1, 0, 0), amt) @ Quaternion((0, 0, 1), -0.2 if side == "l" else 0.2)
