#!/usr/bin/env bash
# Downloads the CC0 source packs into .sources/ (git-ignored). Only needed to
# re-run tools/prepare-assets.mjs; the prepared .glb files are committed.
#
# Originals (all by Quaternius, CC0 1.0): https://quaternius.com
#   Universal Base Characters [Standard], Universal Animation Library 1 & 2 [Standard],
#   Modular Character Outfits - Fantasy.
# Fetched from public GitHub mirrors because quaternius.com / itch.io are not reachable
# from our build sandbox. Swap in the official downloads if you have them.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .sources/ubc .sources/ual .sources/outfits .sources/hair
raw() { curl -fsSL --retry 3 -o "$2" "$1"; }

M=https://raw.githubusercontent.com/NafisRayan/Animate-Rigged-Humanoid-No-Blender/main
UBC="$M/Universal%20Base%20Characters%5BStandard%5D/Universal%20Base%20Characters%5BStandard%5D/Base%20Characters/Godot%20-%20UE"
for f in Superhero_Female_FullBody.gltf Superhero_Female_FullBody.bin Superhero_Male_FullBody.gltf Superhero_Male_FullBody.bin \
         T_Eye_Brown.png T_Hair_1_BaseColor.png T_Hair_2_BaseColor.png T_Superhero_Female_Dark_BaseColor.png T_Superhero_Male_Dark.png; do
  raw "$UBC/$f" ".sources/ubc/$f"
done
raw "$M/Universal%20Base%20Characters%5BStandard%5D/Universal%20Base%20Characters%5BStandard%5D/License_Standard.txt" .sources/ubc/License.txt
HAIR="$M/Universal%20Base%20Characters%5BStandard%5D/Universal%20Base%20Characters%5BStandard%5D/Hairstyles/Origin%20at%200/glTF%20(Godot)"
for f in Hair_Buns Hair_Beard Hair_Buzzed Hair_Long; do
  raw "$HAIR/$f.gltf" ".sources/hair/$f.gltf"; raw "$HAIR/$f.bin" ".sources/hair/$f.bin"
done
raw "$HAIR/T_Hair_1_BaseColor.png" .sources/hair/T_Hair_1_BaseColor.png
raw "$HAIR/T_Hair_2_BaseColor.png" .sources/hair/T_Hair_2_BaseColor.png
raw "$M/Universal%20Animation%20Library%5BStandard%5D/Universal%20Animation%20Library%5BStandard%5D/Unreal-Godot/UAL1_Standard.glb" .sources/ual/UAL1_Standard.glb
raw "$M/Universal%20Animation%20Library%202%5BStandard%5D/Universal%20Animation%20Library%202%5BStandard%5D/Unreal-Godot/UAL2_Standard.glb" .sources/ual/UAL2_Standard.glb
raw "$M/Universal%20Animation%20Library%202%5BStandard%5D/Universal%20Animation%20Library%202%5BStandard%5D/License.txt" .sources/ual/License.txt

O=https://raw.githubusercontent.com/254684589-max/ooglex-site/main/games/ironcrown/godot/assets/characters/outfits
for f in Outfit_Female_Peasant.gltf Outfit_Female_Peasant.bin Outfit_Male_Peasant.gltf Outfit_Male_Peasant.bin \
         Outfit_Female_Ranger.gltf Outfit_Female_Ranger.bin Outfit_Male_Ranger.gltf Outfit_Male_Ranger.bin \
         T_Peasant_BaseColor.png T_Ranger_BaseColor.png T_Regular_Male_Dark_BaseColor.png; do
  raw "$O/$f" ".sources/outfits/$f"
done
echo "sources ready in .sources/"

# Realistic props (CC BY 4.0, credited in assets/CREDITS.md), from the Objaverse 1.0
# snapshot of Sketchfab on Hugging Face (allenai/objaverse).
mkdir -p .sources/props
OBJ=https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs
raw "$OBJ/000-061/a08d416576c64bec96b10fd889d6d274.glb" .sources/props/vw-t3.glb
raw "$OBJ/000-075/dd400ed693cf416e940c5b8e3107205e.glb" .sources/props/old-residential.glb
raw "$OBJ/000-056/e2b6f532e1fe4f7280890971d78183f4.glb" .sources/props/modular-slums.glb
raw "$OBJ/000-008/e902e0af80804d01924387da6af8eecf.glb" .sources/props/slum-house.glb
raw "$OBJ/000-131/edc8c38a80f5419092f72e8febf3598b.glb" .sources/props/wall-clock.glb
# Seed Vault (CC BY 4.0, credited in assets/CREDITS.md)
# "Wasteland Robot" by luddepubde
raw "$OBJ/000-146/23e952d905ca4bc788517afd9086edd7.glb" .sources/props/wasteland-robot.glb
# "Devil's Slide Bunker - Pacifica, CA" by azadbal
raw "$OBJ/000-126/52982f5a24834be48dab4057d2df1c3d.glb" .sources/props/vault-bunker.glb
# "Plastic Jerrycan" by sk9542
raw "$OBJ/000-042/071ee7fa1d4548aba415b0558a5379ed.glb" .sources/props/jerrycan.glb
# "Old Dead Tree" by Harry_L
raw "$OBJ/000-088/8c680561463a4e909fd24b4cc8bc7e48.glb" .sources/props/dead-tree.glb
# "Car Wreck Low-Poly" by vinrax
raw "$OBJ/000-095/87cbb2ec7a994c2a9e7bd7a62f1f7ff3.glb" .sources/props/car-wreck.glb
# "Rusted alfa romeo old car" by mimekiru
raw "$OBJ/000-045/83bcb308c4434646946b7ed08c154f3c.glb" .sources/props/rusted-car.glb
# "Canteen" by Multipainkiller_Studio
raw "$OBJ/000-096/af1878eba1a94ef3ae44d67d43fb6f3e.glb" .sources/props/canteen.glb
# "Realistic looking Mango Tree" by nsrossy
raw "$OBJ/000-086/10e08d36d61543d7860f3847038d56a1.glb" .sources/props/mango-tree.glb
# "Redbud Tree Seedling Week 8" by ryannsoup
raw "$OBJ/000-041/c926cea98b1a461c95232fccd0c62133.glb" .sources/props/seedling.glb
# "African Makehuman Character with PBR Textures" by mertbbicak (CC BY 4.0), rigged by tools/skin-transfer.mjs
mkdir -p .sources/people
raw "$OBJ/000-079/1a88f2e4a0724c639e81e6fe92587b9c.glb" .sources/people/makehuman-african-woman.glb

# Hello, Goat and the grazing land (CC BY 4.0, credited in assets/CREDITS.md)
# "Scifi Drone 1.1" by Jj.Mmhh
raw "$OBJ/000-103/dd21953e81a24bd385d16eaf0c6a8ae7.glb" .sources/props/probe.glb
# "Acacia tree" by evolveduk
raw "$OBJ/000-015/bb14c2bb679b4d0bb1c578a27e2ddabf.glb" .sources/props/acacia.glb
# "Rocks 3D scan" by gsxn
raw "$OBJ/000-072/b9220720cec942fd870fd9c8af9c1494.glb" .sources/props/rock-outcrop.glb
# "Pine wood stone 3" by 3dhdscan
raw "$OBJ/000-123/3fa3abb88d16439ea992741b1c8c102a.glb" .sources/props/boulder.glb
# "Termite Mound" by chaitanyak
raw "$OBJ/000-013/1479964b7e2a4190b107a0d2e0bc2cf8.glb" .sources/props/termite-mound.glb
# "Mud Hut" by rhcreations
raw "$OBJ/000-074/033e9356487346dabbf2ac61134bf236.glb" .sources/props/mud-hut.glb
# "Grass patches" by bumstrum
raw "$OBJ/000-083/6952780b80594a31aab2dedf7249a47a.glb" .sources/props/grass-patches.glb
# "Cow bell from Poly by Google" by ie-niels
raw "$OBJ/000-159/b1d86b6624174981b08f0c0c8bdc4f31.glb" .sources/props/cowbell.glb
# "Wooden Fence" by shedmon
raw "$OBJ/000-074/bd8afe2fa6c24d238a761bc4751ebb03.glb" .sources/props/wooden-fence.glb

# Realistic people (MIT): Microsoft Rocketbox avatars and animations, from GitHub.
# Only the files we use are checked out (the full repository is several GB).
RB=.sources/rocketbox/repo
if [ ! -d "$RB" ]; then
  git clone -q --filter=blob:none --no-checkout --depth 1 https://github.com/microsoft/Microsoft-Rocketbox.git "$RB"
fi
AV=Assets/Avatars/Adults; ST=Assets/Animations/all_animations_max_motextr_static; XY=Assets/Animations/all_animations_max_motextr_xy
ANIMS="$ST/m_sit_chair_idle_neutral_01.max.fbx $ST/m_sit_chair_gestic_shrug_01.max.fbx $ST/m_idle_neutral_01.max.fbx $ST/f_sit_chair_idle_neutral_01.max.fbx $ST/f_sit_chair_gestic_shrug_01.max.fbx $ST/f_idle_neutral_01.max.fbx $ST/f_wave_01.max.fbx $XY/f_walk_neutral_01.max.fbx"
# The Other Lamp
ANIMS="$ANIMS $ST/f_drink_idle.max.fbx $ST/f_drink_drinking.max.fbx $ST/f_idle_look_around_01.max.fbx $ST/f_idle_nervous_01.max.fbx $ST/f_try_door_inwards.max.fbx $ST/f_gestic_thoughtful_01.max.fbx $XY/f_walk_slow_01.max.fbx"
# Seed Vault
ANIMS="$ANIMS $XY/f_walk_neutral_02.max.fbx $ST/f_idle_neutral_02.max.fbx $ST/f_crouch_in.max.fbx $ST/f_crouch_idle.max.fbx $ST/f_crouch_gestic.max.fbx $ST/f_crouch_out.max.fbx $ST/f_idle_look_around_02.max.fbx $ST/f_idle_cough_01.max.fbx $ST/f_hold_bag_idle_01.max.fbx $ST/f_cheer_02.max.fbx $ST/f_idle_dust_01.max.fbx $ST/f_gestic_listen_sad_01.max.fbx $XY/f_run_slow_01.max.fbx"
# Hello, Goat
ANIMS="$ANIMS $XY/m_walk_neutral_02.max.fbx $XY/m_walk_slow_01.max.fbx $XY/m_run_neutral_01.max.fbx $ST/m_crouch_in.max.fbx $ST/m_crouch_idle.max.fbx $ST/m_crouch_gestic.max.fbx $ST/m_crouch_out.max.fbx $ST/m_idle_neutral_03.max.fbx $ST/m_idle_look_around_01.max.fbx $ST/m_idle_scratch_head_01.max.fbx $ST/m_gestic_thoughtful_01.max.fbx $ST/m_wave_01.max.fbx $ST/m_cheer_01.max.fbx"
PRO=Assets/Avatars/Professions; KID=Assets/Avatars/Children; PET=Assets/Animals
git -C "$RB" sparse-checkout set --no-cone "$KID/Female_Child_02/Export/Female_Child_02.fbx" "$KID/Female_Child_02/Textures/*" "$KID/Male_Child_02/Export/Male_Child_02.fbx" "$KID/Male_Child_02/Textures/*" "$PET/Goat_Brown_01/Export/Goat_Brown_01.fbx" "$PET/Goat_Brown_01/Textures/*" "$PET/Goat_White_01/Export/Goat_White_01.fbx" "$PET/Goat_White_01/Textures/*" "$AV/Male_Adult_12/Export/Male_Adult_12.fbx" "$AV/Male_Adult_12/Textures/*" "$AV/Female_Party_02/Export/Female_Party_02.fbx" "$AV/Female_Party_02/Textures/*" "$PRO/Business_Female_01/Export/Business_Female_01.fbx" "$PRO/Business_Female_01/Textures/*" $ANIMS
git -C "$RB" checkout -q HEAD
mkdir -p .sources/rocketbox/avatars .sources/rocketbox/anims
for a in Male_Adult_12 Female_Party_02; do
  mkdir -p ".sources/rocketbox/avatars/$a"
  cp "$RB/$AV/$a/Export/$a.fbx" ".sources/rocketbox/avatars/$a/"
  cp -r "$RB/$AV/$a/Textures" ".sources/rocketbox/avatars/$a/"
done
for a in Business_Female_01; do
  mkdir -p ".sources/rocketbox/avatars/$a"
  cp "$RB/$PRO/$a/Export/$a.fbx" ".sources/rocketbox/avatars/$a/"
  cp -r "$RB/$PRO/$a/Textures" ".sources/rocketbox/avatars/$a/"
done
for a in Female_Child_02 Male_Child_02; do
  mkdir -p ".sources/rocketbox/avatars/$a"
  cp "$RB/$KID/$a/Export/$a.fbx" ".sources/rocketbox/avatars/$a/"
  cp -r "$RB/$KID/$a/Textures" ".sources/rocketbox/avatars/$a/"
done
for a in Goat_Brown_01 Goat_White_01; do
  mkdir -p ".sources/rocketbox/avatars/$a"
  cp "$RB/$PET/$a/Export/$a.fbx" ".sources/rocketbox/avatars/$a/"
  cp -r "$RB/$PET/$a/Textures" ".sources/rocketbox/avatars/$a/"
done
for f in $ANIMS; do cp "$RB/$f" .sources/rocketbox/anims/; done
