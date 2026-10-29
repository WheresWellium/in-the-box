---
name: dressing-gltf-heroes
description: Use when a Three.js character is separate primitives, or a glTF or Mixamo hero looks huge, tiny, glowing, disconnected, or must be shared by two players.
---

# Dressing glTF heroes

## Overview

A hero is one skinned mesh on the skeleton that plays. A supplied glTF replaces primitives. The picture changes. The sim body does not.

## When to use

- Neck, arms, or legs read as separate pieces
- A Mixamo or Meshy file is supplied or already in the repo
- The character is centimetres tall, fills the pitch, or blows out white
- Shooter and keeper must read apart from one file

Skip this when the task is a new clip on a hero that already renders correctly. Use smoothing-skinned-motion for that.

## Recipe

1. **One `SkinnedMesh` per player.** Clone with `SkeletonUtils` (`three/addons/utils/SkeletonUtils.js`). The mixer root is the clone that contains the bones. `loadFoxCaptain()` finishes before `createMatchPlayer()`.
2. **Trust the file's scale once.** This fox is 1.635 m at the node's 0.01 scale (`FOX_HEIGHT_M`). Fit with `scale.multiplyScalar(height / FOX_HEIGHT_M)` on that node. Don't also scale the mesh 100×.
3. **Names lose the colon.** `mixamorig:Hips` becomes `mixamorigHips` in the mixer. Tracks and lookups use the sanitized name.
4. **Calm the material after load.** This export's map is also emissive, and metalness is missing. Set emissive off, metalness 0, roughness about 0.58, specular intensity about 0.15. Leave the base-color map. Clone the material before a keeper tint so the shooter stays on the authored colors.
5. **Budget the texture.** 1024 JPEG is enough at this camera. Record the file in `assets/REGISTER.md` with its source. Don't add a second copy of the 7 MB PNG.
6. **Decals sit on a bone.** The number is a child of `mixamorigSpine2`, polygon offset on, no shadow. Face it at the model's back (−Z), which the shooter's yaw turns toward the camera.
7. **Don't frustum-cull a skinned mesh** whose pose leaves the bind box. `frustumCulled = false`.

## Quick reference

| Check  | Expected                                                        |
| ------ | --------------------------------------------------------------- |
| Meshes | One skinned mesh, named `char1`                                 |
| Height | `options.height` after the fit scale                            |
| Hands  | Inside 0.35 m of each dive zone at full stretch                 |
| Plant  | Kicking foot world Z less than the group Z when facing the goal |
| Pixels | Texture visible, not a white blow-out, not a mirror             |

## Common mistakes

- Welding cylinders or spheres and calling that a body. Overlap still reads as parts.
- Sharing one material instance, then tinting it. Both heroes change color.
- Parenting the number to the mesh instead of the spine bone. It stays in the air during a kick.
- Rebuilding a rig with new bone names. Clips and tests address `mixamorig*`.

## Red flags

- `CylinderGeometry` or `SphereGeometry` for a limb when `fox-captain.glb` is in the build
- `emissiveIntensity` left at 1 with the color map assigned
- A new skeleton beside the loaded one
