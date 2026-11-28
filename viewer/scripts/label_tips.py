"""Pick, for each labelled organ, a point that is really visible from the front.

A small software depth buffer is filled with every opaque organ; the leader line then ends in the
middle of the largest patch of that organ which nothing else covers. Called by build_models.py.
"""
import numpy as np
from scipy import ndimage

# id -> side of the screen its label sits on (-1 left, +1 right); must match CALLOUTS in Scene.tsx
LABELLED = {"cerebral_cortex": 1, "lung_r": -1, "heart": 1, "liver": -1, "stomach": 1, "small_intestine": -1, "large_intestine": 1}
SEE_THROUGH_SYSTEMS = {"Skin", "Skeletal", "Muscular"}
SEE_THROUGH_IDS = {"diaphragm", "lung_r", "lung_l"}
CAMERA = np.array([0.0, 0.375, 1.837])  # the opening desktop front view (CameraRig in Scene.tsx)
SCALE = 2600.0

def project(v):
    d = CAMERA[2] - v[:, 2]
    k = CAMERA[2] / d
    return np.column_stack([(v[:, 0] * k + 0.4) * SCALE, (1.0 - ((v[:, 1] - CAMERA[1]) * k + CAMERA[1])) * SCALE, d])

def raster(tris, depth, ident, tag):
    for a, b, c in tris:
        x0, x1 = int(max(min(a[0], b[0], c[0]), 0)), int(min(max(a[0], b[0], c[0]) + 1, depth.shape[1] - 1))
        y0, y1 = int(max(min(a[1], b[1], c[1]), 0)), int(min(max(a[1], b[1], c[1]) + 1, depth.shape[0] - 1))
        det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if x1 < x0 or y1 < y0 or abs(det) < 1e-9:
            continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        l1 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / det
        l2 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / det
        l3 = 1 - l1 - l2
        inside = (l1 >= 0) & (l2 >= 0) & (l3 >= 0)
        z = l1 * a[2] + l2 * b[2] + l3 * c[2]
        d, i = depth[y0:y1 + 1, x0:x1 + 1], ident[y0:y1 + 1, x0:x1 + 1]
        near = inside & (z < d)
        d[near] = z[near]
        i[near] = tag

def tips(meshes, systems):
    """meshes: {id: trimesh}, systems: {id: system} -> {id: [x, y, z]}"""
    shape = (int(1.2 * SCALE), int(0.8 * SCALE))
    depth, ident = np.full(shape, np.inf), np.zeros(shape, np.int32)
    tags = {k: n + 1 for n, k in enumerate(meshes)}
    for k, m in meshes.items():
        if systems[k] in SEE_THROUGH_SYSTEMS or k in SEE_THROUGH_IDS or k == "bronchi":
            continue
        raster(project(m.vertices)[m.faces], depth, ident, tags[k])
    result = {}
    for k in LABELLED:
        if k not in meshes:
            continue
        if k in SEE_THROUGH_IDS:  # glass: only where no solid organ is in front or behind, so a tap there selects it
            own_d, own_i = np.full(shape, np.inf), np.zeros(shape, np.int32)
            raster(project(meshes[k].vertices)[meshes[k].faces], own_d, own_i, 1)
            mask, z = (own_i == 1) & np.isinf(depth), own_d
        else:
            mask, z = ident == tags[k], depth
        if not mask.any():
            continue
        half = mask.copy()  # prefer the part facing the label, so lines do not cross the body
        mid = int(0.4 * SCALE)
        half[:, slice(0, mid) if LABELLED[k] > 0 else slice(mid, None)] = False
        if half.sum() > 0.15 * mask.sum():
            mask = half
        dist = ndimage.distance_transform_edt(mask)
        row, col = np.unravel_index(np.argmax(dist), dist.shape)
        d = z[row, col]
        f = d / CAMERA[2]
        x = ((col + 0.5) / SCALE - 0.4) * f
        y = ((1.0 - (row + 0.5) / SCALE) - CAMERA[1]) * f + CAMERA[1]
        result[k] = [round(float(x), 4), round(float(y), 4), round(float(CAMERA[2] - d), 4)]
    return result
