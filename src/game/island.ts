import * as THREE from 'three';
import { GameTextureSet } from './textures';

export interface BoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  isShield?: boolean;
  hp?: number;
  mesh?: THREE.Object3D;
}

export interface HouseFloorRegion {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorY: number;
}

export interface GlassPaneRef {
  id: string;
  mesh: THREE.Mesh;
  broken: boolean;
}

export interface IslandBuildResult {
  group: THREE.Group;
  colliders: BoxCollider[];
  raycastObstacles: THREE.Object3D[];
  houseFloors: HouseFloorRegion[];
  glassPanes: Map<string, GlassPaneRef>;
  interiorLootSpots: Array<{ x: number; z: number; y: number }>;
  waterMesh: THREE.Mesh;
  dispose: () => void;
}

export const ISLAND_PLAYABLE_RADIUS = 152;

export function groundHeightAt(x: number, z: number): number {
  const r = Math.hypot(x, z);
  // Smooth falloff into coastal ocean beyond r = 135
  const islandMask = Math.max(0, 1 - Math.pow(r / 172, 3.2));

  // Rolling hills
  const rolling =
    Math.sin(x * 0.032) * Math.cos(z * 0.028) * 1.9 +
    Math.sin(x * 0.075 + 1.2) * Math.sin(z * 0.068 - 0.7) * 0.65;

  // Peak Base central plateau around (0, 0)
  const peakDist = Math.hypot(x, z);
  const peakLift = Math.max(0, 1 - peakDist / 42) * 3.8;

  // Bimasakti Ridge northeast (74, -56)
  const ridgeDist = Math.hypot(x - 74, z + 56);
  const ridgeLift = Math.max(0, 1 - ridgeDist / 38) * 4.6;

  // Flatten Clockyard (-72, -24) and Factory (28, 76) slightly for clean compound footing
  const clockFlatten = Math.max(0, 1 - Math.hypot(x + 72, z + 24) / 28);
  const factoryFlatten = Math.max(0, 1 - Math.hypot(x - 28, z - 76) / 28);
  const flattenFactor = 1 - Math.max(clockFlatten, factoryFlatten) * 0.75;

  const baseElevation = (1.6 + rolling * flattenFactor + peakLift + ridgeLift) * islandMask;
  const seaFloor = (1 - islandMask) * -2.8;
  return baseElevation + seaFloor;
}

function addColliderBox(
  colliders: BoxCollider[],
  raycastObstacles: THREE.Object3D[],
  mesh: THREE.Mesh,
  id: string,
  cx: number,
  bottomY: number,
  cz: number,
  w: number,
  h: number,
  d: number,
): void {
  mesh.position.set(cx, bottomY + h * 0.5, cz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  colliders.push({
    id,
    minX: cx - w * 0.5,
    maxX: cx + w * 0.5,
    minY: bottomY,
    maxY: bottomY + h,
    minZ: cz - d * 0.5,
    maxZ: cz + d * 0.5,
    mesh,
  });
  raycastObstacles.push(mesh);
}

export function buildZozoIsland(textures: GameTextureSet): IslandBuildResult {
  const group = new THREE.Group();
  const colliders: BoxCollider[] = [];
  const raycastObstacles: THREE.Object3D[] = [];
  const houseFloors: HouseFloorRegion[] = [];
  const glassPanes = new Map<string, GlassPaneRef>();
  const interiorLootSpots: Array<{ x: number; z: number; y: number }> = [];
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Terrain Heightfield Mesh
  const terrainSize = 440;
  const segs = 120;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cSand = new THREE.Color(0xcab282);
  const cGrass = new THREE.Color(0x526b3f);
  const cHigh = new THREE.Color(0x6d6952);
  const cPad = new THREE.Color(0x676b68);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = groundHeightAt(x, z);
    posAttr.setY(i, y);

    if (y < 0.75) {
      tmpColor.copy(cSand);
    } else if (y > 4.6) {
      tmpColor.copy(cGrass).lerp(cHigh, Math.min(1, (y - 4.6) / 3.2));
    } else {
      tmpColor.copy(cGrass);
    }

    // Subtle compound pad tint near POIs
    const nearPeak = Math.hypot(x, z) < 24;
    const nearClock = Math.hypot(x + 72, z + 24) < 22;
    const nearFactory = Math.hypot(x - 28, z - 76) < 22;
    if (nearPeak || nearClock || nearFactory) {
      tmpColor.lerp(cPad, 0.55);
    }

    // Slight organic noise variation
    const n = (Math.sin(x * 0.45) * Math.cos(z * 0.45)) * 0.035;
    colors[i * 3] = Math.min(1, Math.max(0, tmpColor.r + n));
    colors[i * 3 + 1] = Math.min(1, Math.max(0, tmpColor.g + n));
    colors[i * 3 + 2] = Math.min(1, Math.max(0, tmpColor.b + n));
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);
  raycastObstacles.push(terrainMesh);
  disposables.push(terrainGeo, terrainMat);

  // 2. Surrounding Tropical Ocean extending to horizon
  const waterGeo = new THREE.CircleGeometry(700, 48);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x166988,
    roughness: 0.18,
    metalness: 0.4,
    transparent: true,
    opacity: 0.92,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = -0.35;
  group.add(waterMesh);
  disposables.push(waterGeo, waterMat);

  // Shared Architectural Materials
  const concreteMat = new THREE.MeshStandardMaterial({
    map: textures.concreteWall,
    color: 0xc2c5c0,
    roughness: 0.86,
    metalness: 0.08,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x2b313a,
    roughness: 0.52,
    metalness: 0.55,
  });
  const containerRed = new THREE.MeshStandardMaterial({
    map: textures.corrugatedMetal,
    color: 0xa63c32,
    roughness: 0.52,
    metalness: 0.48,
  });
  const containerBlue = new THREE.MeshStandardMaterial({
    map: textures.corrugatedMetal,
    color: 0x2f5d7c,
    roughness: 0.52,
    metalness: 0.48,
  });
  const containerAmber = new THREE.MeshStandardMaterial({
    map: textures.corrugatedMetal,
    color: 0xb07c2b,
    roughness: 0.52,
    metalness: 0.48,
  });
  const crateMat = new THREE.MeshStandardMaterial({
    map: textures.crateWood,
    roughness: 0.82,
    metalness: 0.06,
  });
  const sandbagMat = new THREE.MeshStandardMaterial({
    color: 0x9b8a6b,
    roughness: 0.94,
    metalness: 0.02,
  });
  const interiorFloorMat = new THREE.MeshStandardMaterial({
    color: 0x3b4048,
    roughness: 0.78,
    metalness: 0.08,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.14,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  disposables.push(
    concreteMat,
    darkTrimMat,
    containerRed,
    containerBlue,
    containerAmber,
    crateMat,
    sandbagMat,
    interiorFloorMat,
    glassMat,
  );

  let glassCounter = 1;

  // Helper: Enterable 3D Tactical House with Doorways + Breakable Glass Windows + Interior Floor
  const buildEnterableHouse = (
    id: string,
    cx: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    twoDoors = false,
  ) => {
    // Sample perimeter ground heights so the floor slab sits cleanly above terrain slope
    const gCenter = groundHeightAt(cx, cz);
    const gCorners = Math.max(
      groundHeightAt(cx - w * 0.45, cz - d * 0.45),
      groundHeightAt(cx + w * 0.45, cz - d * 0.45),
      groundHeightAt(cx - w * 0.45, cz + d * 0.45),
      groundHeightAt(cx + w * 0.45, cz + d * 0.45),
    );
    const floorY = Math.max(gCenter, gCorners) + 0.16;
    const baseBottom = floorY - 1.1;
    const wallThick = 0.42;
    const doorW = 2.7;
    const doorH = 2.75;
    const winSillH = 1.05;
    const winH = 1.35;
    const winW = Math.min(3.2, Math.max(2.0, Math.min(w, d) * 0.36));

    const bldgGroup = new THREE.Group();

    // Walkable Foundation & Floor Slab
    const slabH = 1.1;
    const floorGeo = new THREE.BoxGeometry(w, slabH, d);
    const floorMesh = new THREE.Mesh(floorGeo, interiorFloorMat);
    floorMesh.position.set(cx, floorY - slabH * 0.5, cz);
    floorMesh.receiveShadow = true;
    floorMesh.castShadow = true;
    bldgGroup.add(floorMesh);
    raycastObstacles.push(floorMesh);
    disposables.push(floorGeo);

    houseFloors.push({
      minX: cx - w * 0.5 + 0.15,
      maxX: cx + w * 0.5 - 0.15,
      minZ: cz - d * 0.5 + 0.15,
      maxZ: cz + d * 0.5 - 0.15,
      floorY,
    });

    const addWallSeg = (
      segId: string,
      sx: number,
      bottomY: number,
      sz: number,
      sw: number,
      sh: number,
      sd: number,
      withCollider = true,
    ) => {
      if (sw <= 0.05 || sh <= 0.05 || sd <= 0.05) return;
      const geo = new THREE.BoxGeometry(sw, sh, sd);
      const mesh = new THREE.Mesh(geo, concreteMat);
      mesh.position.set(sx, bottomY + sh * 0.5, sz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      bldgGroup.add(mesh);
      raycastObstacles.push(mesh);
      disposables.push(geo);
      if (withCollider) {
        colliders.push({
          id: segId,
          minX: sx - sw * 0.5,
          maxX: sx + sw * 0.5,
          minY: bottomY,
          maxY: bottomY + sh,
          minZ: sz - sd * 0.5,
          maxZ: sz + sd * 0.5,
          mesh,
        });
      }
    };

    const addWindowGlass = (
      gx: number,
      gy: number,
      gz: number,
      gw: number,
      gh: number,
      gd: number,
    ) => {
      const glassId = `glass_${glassCounter++}`;
      const gGeo = new THREE.BoxGeometry(gw, gh, gd);
      const gMesh = new THREE.Mesh(gGeo, glassMat);
      gMesh.position.set(gx, gy, gz);
      gMesh.userData = { isGlass: true, glassId };
      bldgGroup.add(gMesh);
      raycastObstacles.push(gMesh);
      glassPanes.set(glassId, { id: glassId, mesh: gMesh, broken: false });
      disposables.push(gGeo);

      // Slim dark window frame sill accent
      const frameGeo = new THREE.BoxGeometry(
        gw > gd ? gw + 0.1 : wallThick + 0.08,
        0.09,
        gd > gw ? gd + 0.1 : wallThick + 0.08,
      );
      const frameMesh = new THREE.Mesh(frameGeo, darkTrimMat);
      frameMesh.position.set(gx, gy - gh * 0.5, gz);
      bldgGroup.add(frameMesh);
      disposables.push(frameGeo);
    };

    const buildDoorWallAlongX = (wz: number, tag: string) => {
      const sideW = (w - doorW) * 0.5;
      addWallSeg(`${id}_${tag}_L`, cx - (doorW * 0.5 + sideW * 0.5), floorY, wz, sideW, h, wallThick);
      addWallSeg(`${id}_${tag}_R`, cx + (doorW * 0.5 + sideW * 0.5), floorY, wz, sideW, h, wallThick);
      // Lintel above doorway (high enough so players walk right under without collision)
      addWallSeg(`${id}_${tag}_top`, cx, floorY + doorH, wz, doorW, h - doorH, wallThick, false);
    };

    const buildWindowWallAlongX = (wz: number, tag: string) => {
      const sideW = (w - winW) * 0.5;
      addWallSeg(`${id}_${tag}_L`, cx - (winW * 0.5 + sideW * 0.5), floorY, wz, sideW, h, wallThick);
      addWallSeg(`${id}_${tag}_R`, cx + (winW * 0.5 + sideW * 0.5), floorY, wz, sideW, h, wallThick);
      addWallSeg(`${id}_${tag}_sill`, cx, floorY, wz, winW, winSillH, wallThick);
      addWallSeg(`${id}_${tag}_top`, cx, floorY + winSillH + winH, wz, winW, h - (winSillH + winH), wallThick, false);
      addWindowGlass(cx, floorY + winSillH + winH * 0.5, wz, winW, winH, 0.06);
    };

    const buildWindowWallAlongZ = (wx: number, tag: string) => {
      const sideD = (d - winW) * 0.5;
      addWallSeg(`${id}_${tag}_N`, wx, floorY, cz - (winW * 0.5 + sideD * 0.5), wallThick, h, sideD);
      addWallSeg(`${id}_${tag}_S`, wx, floorY, cz + (winW * 0.5 + sideD * 0.5), wallThick, h, sideD);
      addWallSeg(`${id}_${tag}_sill`, wx, floorY, cz, wallThick, winSillH, winW);
      addWallSeg(`${id}_${tag}_top`, wx, floorY + winSillH + winH, cz, wallThick, h - (winSillH + winH), winW, false);
      addWindowGlass(wx, floorY + winSillH + winH * 0.5, cz, 0.06, winH, winW);
    };

    // Front (+Z) Door, Back (-Z) Door or Window, Left (-X) & Right (+X) Glass Windows
    buildDoorWallAlongX(cz + d * 0.5 - wallThick * 0.5, 'front');
    if (twoDoors) {
      buildDoorWallAlongX(cz - d * 0.5 + wallThick * 0.5, 'back');
    } else {
      buildWindowWallAlongX(cz - d * 0.5 + wallThick * 0.5, 'back');
    }
    buildWindowWallAlongZ(cx - w * 0.5 + wallThick * 0.5, 'left');
    buildWindowWallAlongZ(cx + w * 0.5 - wallThick * 0.5, 'right');

    // Roof + Overhang + AC Unit
    const roofGeo = new THREE.BoxGeometry(w + 0.7, 0.34, d + 0.7);
    const roof = new THREE.Mesh(roofGeo, darkTrimMat);
    roof.position.set(cx, floorY + h + 0.17, cz);
    roof.castShadow = true;
    roof.receiveShadow = true;
    bldgGroup.add(roof);
    raycastObstacles.push(roof);
    disposables.push(roofGeo);

    const ventGeo = new THREE.BoxGeometry(w * 0.22, 0.65, d * 0.22);
    const vent = new THREE.Mesh(ventGeo, darkTrimMat);
    vent.position.set(cx + w * 0.2, floorY + h + 0.62, cz - d * 0.18);
    vent.castShadow = true;
    bldgGroup.add(vent);
    disposables.push(ventGeo);

    // Interior tactical cover crate (offset from center doorway path)
    const boxSize = 1.05;
    const iCrateGeo = new THREE.BoxGeometry(boxSize, boxSize, boxSize);
    const iCrate = new THREE.Mesh(iCrateGeo, crateMat);
    const icx = cx - w * 0.24;
    const icz = cz - d * 0.18;
    addColliderBox(
      colliders,
      raycastObstacles,
      iCrate,
      `${id}_icrate`,
      icx,
      floorY,
      icz,
      boxSize,
      boxSize,
      boxSize,
    );
    bldgGroup.add(iCrate);
    disposables.push(iCrateGeo);

    // Register 2 interior loot spots inside this house (away from walls & crate)
    interiorLootSpots.push(
      { x: cx + w * 0.2, z: cz + 0.2, y: floorY },
      { x: cx - w * 0.18, z: cz + d * 0.2, y: floorY },
    );

    // Ensure foundation base collider isn't needed since floor is low (<0.4m step)
    void baseBottom;

    group.add(bldgGroup);
  };

  // Helper: Shipping Container
  const buildContainer = (
    id: string,
    cx: number,
    cz: number,
    lenAlongX: boolean,
    mat: THREE.Material,
    stacked = false,
  ) => {
    const w = lenAlongX ? 6.8 : 2.8;
    const d = lenAlongX ? 2.8 : 6.8;
    const h = 2.9;
    const gy = groundHeightAt(cx, cz) - 0.2 + (stacked ? h : 0);
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    addColliderBox(colliders, raycastObstacles, mesh, id, cx, gy, cz, w, h, d);
    group.add(mesh);
    disposables.push(geo);
  };

  // Helper: Watchtower
  const buildWatchtower = (id: string, cx: number, cz: number) => {
    const gy = groundHeightAt(cx, cz) - 0.2;
    const tower = new THREE.Group();
    const legH = 5.4;
    const legGeo = new THREE.BoxGeometry(0.45, legH, 0.45);
    const legOffsets = [
      [-1.5, -1.5],
      [1.5, -1.5],
      [-1.5, 1.5],
      [1.5, 1.5],
    ];
    legOffsets.forEach(([ox, oz], idx) => {
      const leg = new THREE.Mesh(legGeo, darkTrimMat);
      addColliderBox(
        colliders,
        raycastObstacles,
        leg,
        `${id}_leg_${idx}`,
        cx + ox,
        gy,
        cz + oz,
        0.5,
        legH,
        0.5,
      );
      tower.add(leg);
    });

    const deckGeo = new THREE.BoxGeometry(4.2, 0.4, 4.2);
    const deck = new THREE.Mesh(deckGeo, concreteMat);
    deck.position.set(cx, gy + legH, cz);
    deck.castShadow = true;
    deck.receiveShadow = true;
    tower.add(deck);
    raycastObstacles.push(deck);

    const roofGeo = new THREE.BoxGeometry(4.4, 0.3, 4.4);
    const roof = new THREE.Mesh(roofGeo, darkTrimMat);
    roof.position.set(cx, gy + legH + 2.7, cz);
    roof.castShadow = true;
    tower.add(roof);

    const postGeo = new THREE.BoxGeometry(0.24, 2.5, 0.24);
    legOffsets.forEach(([ox, oz]) => {
      const post = new THREE.Mesh(postGeo, darkTrimMat);
      post.position.set(cx + ox * 1.15, gy + legH + 1.35, cz + oz * 1.15);
      tower.add(post);
    });

    disposables.push(legGeo, deckGeo, roofGeo, postGeo);
    group.add(tower);
  };

  // Helper: Tactical Cover Crates & Sandbags
  const buildCoverCrate = (id: string, cx: number, cz: number, size = 1.6) => {
    const gy = groundHeightAt(cx, cz) - 0.08;
    const geo = new THREE.BoxGeometry(size, size, size);
    const mesh = new THREE.Mesh(geo, crateMat);
    addColliderBox(colliders, raycastObstacles, mesh, id, cx, gy, cz, size, size, size);
    group.add(mesh);
    disposables.push(geo);
  };

  const buildSandbagWall = (
    id: string,
    cx: number,
    cz: number,
    alongX: boolean,
    length = 4.2,
  ) => {
    const gy = groundHeightAt(cx, cz) - 0.06;
    const w = alongX ? length : 0.9;
    const d = alongX ? 0.9 : length;
    const h = 1.15;
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, sandbagMat);
    addColliderBox(colliders, raycastObstacles, mesh, id, cx, gy, cz, w, h, d);
    group.add(mesh);
    disposables.push(geo);
  };

  // === POI 1: PEAK BASE (Center Plateau) ===
  buildEnterableHouse('peak_hq', -8, -8, 10.5, 4.0, 9.0, true);
  buildEnterableHouse('peak_barracks', 12, 8, 9.5, 3.8, 8.2, false);
  buildWatchtower('peak_tower', 13, -13);
  buildSandbagWall('peak_sb1', -1, 10, true, 5);
  buildSandbagWall('peak_sb2', -15, 4, false, 4.5);
  buildCoverCrate('peak_c1', 3, -2, 1.7);
  buildCoverCrate('peak_c2', 4.8, -2, 1.4);
  buildCoverCrate('peak_c3', -5, 13, 1.6);

  // === POI 2: CLOCKYARD (West Container Depot) ===
  buildEnterableHouse('clock_office', -84, -34, 9.5, 4.0, 8.5, true);
  buildContainer('clock_c1', -66, -18, true, containerRed);
  buildContainer('clock_c2', -66, -18, true, containerBlue, true);
  buildContainer('clock_c3', -75, -10, false, containerAmber);
  buildContainer('clock_c4', -60, -32, false, containerBlue);
  buildContainer('clock_c5', -78, -24, true, containerRed);
  buildSandbagWall('clock_sb1', -64, -26, true, 4.5);
  buildCoverCrate('clock_box1', -69, -27, 1.5);
  buildCoverCrate('clock_box2', -70, -14, 1.6);

  // === POI 3: FACTORY PIER (South Coastal Facility) ===
  buildEnterableHouse('fac_warehouse', 28, 84, 13.5, 4.3, 9.5, true);
  buildEnterableHouse('fac_bunker', 12, 70, 8.5, 3.8, 7.5, false);
  buildContainer('fac_c1', 38, 68, true, containerAmber);
  buildContainer('fac_c2', 24, 65, false, containerRed);
  buildWatchtower('fac_tower', 44, 80);
  buildSandbagWall('fac_sb1', 25, 74, true, 5);
  buildCoverCrate('fac_box1', 19, 78, 1.7);
  buildCoverCrate('fac_box2', 33, 73, 1.5);

  // === POI 4: BIMASAKTI RIDGE (Northeast Lookout) ===
  buildWatchtower('ridge_tower', 74, -56);
  buildEnterableHouse('ridge_outpost', 62, -64, 9.0, 3.8, 8.0, false);
  buildSandbagWall('ridge_sb1', 80, -48, true, 4.6);
  buildSandbagWall('ridge_sb2', 66, -48, false, 4.6);
  buildCoverCrate('ridge_c1', 72, -63, 1.6);

  // Mid-field tactical houses & cover between POIs
  buildEnterableHouse('mid_north', -14, -68, 8.8, 3.8, 8.0, false);
  buildEnterableHouse('mid_east', 68, 22, 9.0, 3.8, 8.0, true);
  buildEnterableHouse('mid_west', -62, 52, 8.8, 3.8, 8.0, false);
  buildContainer('mid_c1', 34, -28, false, containerBlue);
  buildContainer('mid_c2', -28, 34, true, containerRed);
  buildSandbagWall('mid_sb1', 28, -22, true, 4.2);
  buildSandbagWall('mid_sb2', -30, -34, false, 4.2);
  buildSandbagWall('mid_sb3', 42, 32, true, 4.2);
  buildCoverCrate('mid_box1', -26, 26, 1.6);
  buildCoverCrate('mid_box2', 30, -34, 1.6);

  // 3. Instanced Palm / Pine Groves & Natural Rocks (Zero single-primitive look; multi-part instancing)
  const treeCoords: Array<[number, number]> = [];
  const rockCoords: Array<[number, number, number]> = [];

  const isNearBuilding = (x: number, z: number) => {
    for (const c of colliders) {
      if (x > c.minX - 3.5 && x < c.maxX + 3.5 && z > c.minZ - 3.5 && z < c.maxZ + 3.5) {
        return true;
      }
    }
    return false;
  };

  // Deterministic pseudo-random scatter across island
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 190; i++) {
    const angle = rand() * Math.PI * 2;
    const rad = 18 + Math.sqrt(rand()) * 124;
    const tx = Math.cos(angle) * rad;
    const tz = Math.sin(angle) * rad;
    if (groundHeightAt(tx, tz) > 0.9 && !isNearBuilding(tx, tz)) {
      treeCoords.push([tx, tz]);
    }
  }

  for (let i = 0; i < 65; i++) {
    const angle = rand() * Math.PI * 2;
    const rad = 15 + Math.sqrt(rand()) * 135;
    const rx = Math.cos(angle) * rad;
    const rz = Math.sin(angle) * rad;
    if (groundHeightAt(rx, rz) > 0.25 && !isNearBuilding(rx, rz)) {
      rockCoords.push([rx, rz, 1.1 + rand() * 1.4]);
    }
  }

  // Instanced Trunks + 2-tier Pine/Tropical Foliage Canopies
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 4.4, 7);
  trunkGeo.translate(0, 2.2, 0);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x5c422c,
    roughness: 0.9,
    metalness: 0.02,
  });

  const canopyLowerGeo = new THREE.ConeGeometry(2.25, 3.2, 7);
  canopyLowerGeo.translate(0, 4.6, 0);
  const canopyUpperGeo = new THREE.ConeGeometry(1.55, 2.6, 7);
  canopyUpperGeo.translate(0, 6.2, 0);
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x2f5e36,
    roughness: 0.85,
    metalness: 0.02,
  });

  const treeCount = treeCoords.length;
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const canopyLowerInst = new THREE.InstancedMesh(canopyLowerGeo, canopyMat, treeCount);
  const canopyUpperInst = new THREE.InstancedMesh(canopyUpperGeo, canopyMat, treeCount);
  trunkInst.castShadow = true;
  canopyLowerInst.castShadow = true;
  canopyUpperInst.castShadow = true;

  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();

  treeCoords.forEach(([tx, tz], idx) => {
    const gy = groundHeightAt(tx, tz);
    const scale = 0.85 + rand() * 0.34;
    dummy.position.set(tx, gy - 0.1, tz);
    dummy.rotation.set((rand() - 0.5) * 0.06, rand() * Math.PI * 2, (rand() - 0.5) * 0.06);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);
    canopyLowerInst.setMatrixAt(idx, dummy.matrix);
    canopyUpperInst.setMatrixAt(idx, dummy.matrix);

    const shade = 0.82 + rand() * 0.32;
    tintColor.setRGB(0.18 * shade, 0.42 * shade, 0.22 * shade);
    canopyLowerInst.setColorAt(idx, tintColor);
    canopyUpperInst.setColorAt(idx, tintColor);

    // Trunk collider
    colliders.push({
      id: `tree_${idx}`,
      minX: tx - 0.42,
      maxX: tx + 0.42,
      minY: gy,
      maxY: gy + 4.0 * scale,
      minZ: tz - 0.42,
      maxZ: tz + 0.42,
    });
  });

  trunkInst.instanceMatrix.needsUpdate = true;
  canopyLowerInst.instanceMatrix.needsUpdate = true;
  canopyUpperInst.instanceMatrix.needsUpdate = true;
  if (canopyLowerInst.instanceColor) canopyLowerInst.instanceColor.needsUpdate = true;
  if (canopyUpperInst.instanceColor) canopyUpperInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  canopyLowerInst.computeBoundingSphere();
  canopyUpperInst.computeBoundingSphere();
  group.add(trunkInst, canopyLowerInst, canopyUpperInst);
  raycastObstacles.push(trunkInst);
  disposables.push(trunkGeo, trunkMat, canopyLowerGeo, canopyUpperGeo, canopyMat);

  // Instanced Rocks
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x707478,
    roughness: 0.9,
    metalness: 0.06,
  });
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCoords.length);
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;

  rockCoords.forEach(([rx, rz, rScale], idx) => {
    const gy = groundHeightAt(rx, rz);
    dummy.position.set(rx, gy + rScale * 0.35, rz);
    dummy.rotation.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5);
    dummy.scale.set(rScale * 1.15, rScale * 0.8, rScale);
    dummy.updateMatrix();
    rockInst.setMatrixAt(idx, dummy.matrix);

    const v = 0.78 + rand() * 0.35;
    tintColor.setRGB(0.45 * v, 0.46 * v, 0.48 * v);
    rockInst.setColorAt(idx, tintColor);

    colliders.push({
      id: `rock_${idx}`,
      minX: rx - rScale * 0.9,
      maxX: rx + rScale * 0.9,
      minY: gy,
      maxY: gy + rScale * 1.25,
      minZ: rz - rScale * 0.85,
      maxZ: rz + rScale * 0.85,
    });
  });

  rockInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  rockInst.computeBoundingSphere();
  group.add(rockInst);
  raycastObstacles.push(rockInst);
  disposables.push(rockGeo, rockMat);

  return {
    group,
    colliders,
    raycastObstacles,
    houseFloors,
    glassPanes,
    interiorLootSpots,
    waterMesh,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
