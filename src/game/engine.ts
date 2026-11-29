import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GameAudio } from './audio';
import {
  BoxCollider,
  ISLAND_PLAYABLE_RADIUS,
  IslandBuildResult,
  buildZozoIsland,
  groundHeightAt,
} from './island';
import {
  ArticulatedOperator,
  BOT_PALETTES,
  PLAYER_FEMALE_PALETTE,
  PLAYER_PALETTE,
  TransportPlaneModel,
  createGroundPickupMesh,
  createOperatorMesh,
  createTacticalShieldMesh,
  createTransportPlaneMesh,
} from './models';
import { GameTextureSet, createGameTextures } from './textures';
import {
  DropZoneId,
  FloatingDamage,
  GamePhase,
  HudSnapshot,
  KillFeedItem,
  LootKind,
  MinimapBlip,
  OperatorGender,
  TouchInputState,
  WeaponId,
  WeaponSlotState,
} from './types';
import { DROP_ZONES, WEAPON_CATALOG, WEAPON_LIST } from './weapons';

const BOT_NAMES = [
  'Viper-07',
  'Kobra-X',
  'Blaze-47',
  'Shadow-12',
  'Titan-99',
  'Raptor-3',
  'Nova-Zero',
  'Reaper-88',
  'Falcon-21',
  'Wolf-Alpha',
  'Specter-5',
  'Strike-64',
  'Venom-19',
  'Apex-404',
  'Hawk-11',
  'Fury-77',
  'Drifter-9',
  'Scorpion-2',
  'Jackal-15',
  'Phantom-8',
];

interface BotActor {
  id: string;
  name: string;
  operator: ArticulatedOperator;
  state: 'in_plane' | 'parachuting' | 'grounded';
  dropDelayProgress: number;
  glideTargetX: number;
  glideTargetZ: number;
  x: number;
  y: number;
  z: number;
  vy: number;
  yaw: number;
  hp: number;
  maxHp: number;
  armor: number;
  alive: boolean;
  weaponId: WeaponId | null;
  ammo: number;
  reloadTimer: number;
  fireCooldown: number;
  strafeDir: number;
  strafeTimer: number;
  targetX: number;
  targetZ: number;
  waypointTimer: number;
  animTime: number;
  lastFiringTime: number;
  recoilKick: number;
}

interface BulletTracer {
  line: THREE.Line;
  life: number;
  maxLife: number;
}

interface LootDrop {
  id: string;
  kind: LootKind;
  weaponId?: WeaponId;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  isAirdrop: boolean;
  collected: boolean;
}

interface ActiveShield {
  collider: BoxCollider;
  mesh: THREE.Group;
  life: number;
}

// Pre-allocated math helpers (zero GC inside animation loop)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _vecD = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _ndcCenter = new THREE.Vector2(0, 0);

const ZONE_SCHEDULE = [
  { wait: 18, shrink: 16, targetRadius: 96 },
  { wait: 16, shrink: 16, targetRadius: 56 },
  { wait: 14, shrink: 14, targetRadius: 26 },
  { wait: 12, shrink: 12, targetRadius: 8 },
];

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onFloatingDamage: (dmg: FloatingDamage) => void;
  onMatchEnd: (result: {
    victory: boolean;
    kills: number;
    headshots: number;
    damage: number;
    placement: number;
  }) => void;
  onWebglError?: (message: string) => void;
}

export class ZozoGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private audio = new GameAudio();

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: GameTextureSet;
  private isSoftwareGl = false;

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private lobbyGroup = new THREE.Group();
  private lobbyOperator!: ArticulatedOperator;
  private lobbySpotLight!: THREE.SpotLight;

  private island: IslandBuildResult | null = null;
  private matchGroup = new THREE.Group();
  private zoneBarrierMesh!: THREE.Mesh;

  private playerOperator!: ArticulatedOperator;
  private muzzleLight!: THREE.PointLight;

  // Match State
  private mode: 'lobby' | 'match' = 'lobby';
  private phase: GamePhase = 'lobby';
  private loadout: [WeaponId, WeaponId, WeaponId, WeaponId] = ['scar', 'm1887', 'mp40', 'awm'];
  private sensitivity = 1.0;
  private gender: OperatorGender = 'male';
  private autoPickup = true;
  private graphicsQuality: 'high' | 'balanced' = 'high';

  private playerX = 0;
  private playerY = 0;
  private playerZ = 0;
  private playerVy = 0;
  private playerGrounded = true;
  private playerYaw = 0;
  private playerPitch = 0.08;
  private playerWalkTime = 0;
  private footstepAccum = 0;

  private hp = 100;
  private maxHp = 100;
  private ep = 25;
  private maxEp = 200;
  private armor = 60;
  private maxArmor = 100;
  private medkits = 2;
  private shields = 2;
  private isHealing = false;
  private healTimer = 0;
  private readonly healDuration = 2.2;
  private isEatingMushroom = false;
  private mushroomTimer = 0;
  private readonly mushroomDuration = 1.15;
  private activeMushroomDrop: LootDrop | null = null;

  private slots: Array<WeaponSlotState | null> = [];
  private activeSlot = 0;
  private fireCooldown = 0;
  private isReloading = false;
  private reloadTimer = 0;
  private recoilOffsetPitch = 0;
  private recoilOffsetYaw = 0;
  private weaponKick = 0;

  // Aeroplane Flight State
  private planeModel: TransportPlaneModel | null = null;
  private planeStartX = -155;
  private planeStartZ = -155;
  private planeEndX = 155;
  private planeEndZ = 155;
  private planeX = 0;
  private planeY = 66;
  private planeZ = 0;
  private planeYaw = 0;
  private planeProgress = 0;
  private planeFlightDuration = 18;
  private targetDropName = 'Peak Base';
  private targetDropX = 0;
  private targetDropZ = 0;
  private playerPhaseBeforePause: 'plane' | 'dropping' | 'playing' = 'playing';
  private mapOpen = false;

  private isAiming = false;
  private isCrouching = false;
  private isSprinting = false;
  private dropSpeedBoost = false;

  private kills = 0;
  private headshots = 0;
  private damageDealt = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private matchTime = 0;
  private eliminatedBy = '';
  private placement = 21;
  private matchEndedReported = false;

  // Zone State
  private zonePhase = 0;
  private zoneRadius = 160;
  private zoneStartRadius = 160;
  private zoneTargetRadius = 96;
  private zoneCenterX = 0;
  private zoneCenterZ = 0;
  private zoneStartX = 0;
  private zoneStartZ = 0;
  private zoneTargetX = 0;
  private zoneTargetZ = 0;
  private zoneTimer = 18;
  private zoneShrinking = false;
  private zoneShrinkElapsed = 0;

  // Incoming Red Zone State
  private redZonePhase: 'none' | 'warning' | 'active' = 'none';
  private redZoneX = 0;
  private redZoneZ = 0;
  private redZoneRadius = 34;
  private redZoneTimer = 9;
  private redZoneStrikeCooldown = 0;
  private redZoneRingMesh: THREE.Mesh | null = null;
  private blastMeshes: Array<{ mesh: THREE.Mesh; life: number }> = [];

  // Entities
  private bots: BotActor[] = [];
  private tracers: BulletTracer[] = [];
  private lootDrops: LootDrop[] = [];
  private activeShields: ActiveShield[] = [];
  private killFeed: KillFeedItem[] = [];
  private killFeedCounter = 1;
  private dmgCounter = 1;

  // HUD feedback
  private damageFlashOpacity = 0;
  private damageDirectionAngle: number | null = null;
  private hitConfirmCounter = 0;
  private hitConfirmHeadshot = false;
  private eliminationBanner: string | null = null;
  private eliminationBannerTimer = 0;
  private nearbyLootLabel: string | null = null;
  private nearbyGunDrop: LootDrop | null = null;
  private nearbyMushroomDrop: LootDrop | null = null;
  private nearbyActionKind: 'gun' | 'mushroom' | null = null;
  private lootToast: string | null = null;
  private lootToastTimer = 0;
  private glassShards: Array<{
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    life: number;
  }> = [];

  // Input
  private keys: Record<string, boolean> = {};
  private mouseFireDown = false;
  private mouseAimDown = false;
  private pointerLocked = false;
  private lastWheelSwitchTime = 0;
  private lobbyDragActive = false;
  private lobbyDragLastX = 0;
  private canvasTouchLookId: number | null = null;
  private canvasTouchLast = { x: 0, y: 0 };
  private touchInput: TouchInputState = {
    moveX: 0,
    moveY: 0,
    firing: false,
    aiming: false,
  };

  // Camera Smooth State
  private camPosCurrent = new THREE.Vector3(0, 2, 5);
  private camLookCurrent = new THREE.Vector3(0, 1.4, 0);
  private camFovCurrent = 66;

  // Loop & Lifecycle
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private hudEmitAccum = 0;
  private contextLost = false;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.initRendererAndScene();
    this.bindEvents();
    this.setupLobbyScene();
    this.startLoop();
  }

  private detectSoftwareWebGL(): boolean {
    try {
      const testCanvas = document.createElement('canvas');
      const gl = testCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return false;
    }
  }

  private initRendererAndScene(): void {
    this.isSoftwareGl = this.detectSoftwareWebGL();
    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      this.callbacks.onWebglError?.('WebGL could not be initialized on this device.');
      return;
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0e14);

    this.camera = new THREE.PerspectiveCamera(66, w / h, 0.15, 650);

    // Studio Environment Reflection (mandatory on all devices)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createGameTextures(maxAniso);

    // Global Lights (Key + Hemisphere Fill)
    this.hemiLight = new THREE.HemisphereLight(0x9bd2ff, 0x3b4434, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    this.sunLight.position.set(45, 72, 32);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    const d = 55;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 190;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.scene.add(this.lobbyGroup);
    this.scene.add(this.matchGroup);
  }

  private setupLobbyScene(): void {
    this.lobbyGroup.clear();

    // Grounded Tactical Showcase Platform
    const baseGeo = new THREE.CylinderGeometry(2.15, 2.4, 0.28, 36);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x161c26,
      roughness: 0.42,
      metalness: 0.65,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.14;
    baseMesh.receiveShadow = true;

    const topDiscGeo = new THREE.CircleGeometry(2.1, 36);
    topDiscGeo.rotateX(-Math.PI / 2);
    const topDiscMat = new THREE.MeshStandardMaterial({
      map: this.textures.lobbyPlatform,
      roughness: 0.35,
      metalness: 0.55,
    });
    const topDisc = new THREE.Mesh(topDiscGeo, topDiscMat);
    topDisc.position.y = 0.02;
    topDisc.receiveShadow = true;

    const floorGeo = new THREE.CircleGeometry(26, 36);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0d121b,
      roughness: 0.85,
      metalness: 0.15,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -0.28;
    floorMesh.receiveShadow = true;

    this.lobbySpotLight = new THREE.SpotLight(0xf59e0b, 14, 18, Math.PI / 5, 0.5, 1.5);
    this.lobbySpotLight.position.set(-2.5, 4.5, 2.5);
    this.lobbyGroup.add(this.lobbySpotLight);

    const activePalette =
      this.gender === 'female' ? PLAYER_FEMALE_PALETTE : PLAYER_PALETTE;
    this.lobbyOperator = createOperatorMesh(
      activePalette,
      this.textures.contactShadow,
      'lobby_player',
      this.loadout[0],
      this.gender,
    );
    this.lobbyOperator.root.position.set(0, 0.02, 0);

    this.lobbyGroup.add(baseMesh, topDisc, floorMesh, this.lobbyOperator.root);
    this.activateLobbyView();
  }

  public activateLobbyView(): void {
    this.mode = 'lobby';
    this.phase = 'lobby';
    this.exitPointerLock();
    this.lobbyGroup.visible = true;
    this.matchGroup.visible = false;
    this.scene.background = new THREE.Color(0x0b0e14);
    this.scene.fog = new THREE.FogExp2(0x0b0e14, 0.032);
    this.hemiLight.intensity = 0.65;
    this.sunLight.intensity = 1.4;
    this.sunLight.position.set(6, 10, 8);
    this.sunLight.target.position.set(0, 1, 0);

    this.camera.fov = 44;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(0.35, 1.45, 3.8);
    this.camera.lookAt(0.15, 1.05, 0);

    this.lobbyOperator?.setWeapon(this.loadout[0]);
    this.emitHud();
  }

  public setLoadout(loadout: [WeaponId, WeaponId, WeaponId, WeaponId]): void {
    this.loadout = [...loadout];
    if (this.lobbyOperator) {
      this.lobbyOperator.setWeapon(this.loadout[0]);
    }
  }

  public setGender(gender: OperatorGender): void {
    if (this.gender === gender) return;
    this.gender = gender;
    if (this.lobbyGroup && this.lobbyOperator) {
      const prevRot = this.lobbyOperator.root.rotation.y;
      this.lobbyGroup.remove(this.lobbyOperator.root);
      const palette =
        gender === 'female' ? PLAYER_FEMALE_PALETTE : PLAYER_PALETTE;
      this.lobbyOperator = createOperatorMesh(
        palette,
        this.textures.contactShadow,
        'lobby_player',
        this.loadout[0],
        gender,
      );
      this.lobbyOperator.root.position.set(0, 0.02, 0);
      this.lobbyOperator.root.rotation.y = prevRot;
      this.lobbyGroup.add(this.lobbyOperator.root);
    }
    this.emitHud();
  }

  public setAutoPickup(enabled: boolean): void {
    this.autoPickup = enabled;
  }

  public setGraphicsQuality(quality: 'high' | 'balanced'): void {
    this.graphicsQuality = quality;
    if (!this.renderer || this.isSoftwareGl) return;
    this.renderer.setPixelRatio(
      quality === 'high' ? Math.min(window.devicePixelRatio, 2) : 1.0,
    );
    if (this.sunLight) {
      this.sunLight.castShadow = quality === 'high';
    }
  }

  public setSensitivity(sens: number): void {
    this.sensitivity = sens;
  }

  public setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  public setTouchInput(next: Partial<TouchInputState>): void {
    this.touchInput = { ...this.touchInput, ...next };
  }

  public setFastDrop(active: boolean): void {
    this.dropSpeedBoost = active;
  }

  public setMapOpen(open: boolean): void {
    this.mapOpen = open;
    if (open) {
      this.mouseFireDown = false;
      this.mouseAimDown = false;
      this.touchInput.firing = false;
      this.exitPointerLock();
    }
  }

  public addLookDelta(dx: number, dy: number): void {
    if (
      this.mapOpen ||
      (this.phase !== 'playing' && this.phase !== 'dropping' && this.phase !== 'plane')
    ) {
      return;
    }
    const scale =
      0.0032 *
      this.sensitivity *
      (this.isAiming && this.getActiveWeaponConfig().isSniperScope ? 0.35 : 1);
    this.playerYaw -= dx * scale;
    this.playerPitch = THREE.MathUtils.clamp(
      this.playerPitch + dy * scale,
      -0.75,
      0.85,
    );
  }

  public startMatch(dropZoneId: DropZoneId): void {
    this.audio.unlock();
    this.cleanupMatchEntities();

    if (!this.island) {
      this.island = buildZozoIsland(this.textures);
      this.matchGroup.add(this.island.group);
    } else {
      // Restore all breakable house glass windows for the fresh match
      this.island.glassPanes.forEach((pane) => {
        pane.broken = false;
        pane.mesh.visible = true;
        if (!this.island!.raycastObstacles.includes(pane.mesh)) {
          this.island!.raycastObstacles.push(pane.mesh);
        }
      });
    }

    // Safe Zone Cylinder Barrier
    const zoneGeo = new THREE.CylinderGeometry(1, 1, 90, 64, 1, true);
    const zoneMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.zoneBarrierMesh = new THREE.Mesh(zoneGeo, zoneMat);
    this.matchGroup.add(this.zoneBarrierMesh);

    // Player Operator (Male or Female — drops unarmed from aeroplane)
    const playerPalette =
      this.gender === 'female' ? PLAYER_FEMALE_PALETTE : PLAYER_PALETTE;
    this.playerOperator = createOperatorMesh(
      playerPalette,
      this.textures.contactShadow,
      'player',
      null,
      this.gender,
    );
    this.matchGroup.add(this.playerOperator.root);

    this.muzzleLight = new THREE.PointLight(0xffb84d, 0, 9, 2);
    this.matchGroup.add(this.muzzleLight);

    // Aeroplane flight corridor passing over selected Drop Zone
    const dz = DROP_ZONES.find((z) => z.id === dropZoneId) || DROP_ZONES[0];
    this.targetDropName = dz.name;
    this.targetDropX = dz.x;
    this.targetDropZ = dz.z;

    const corridorAngle =
      Math.hypot(dz.x, dz.z) > 8
        ? Math.atan2(-dz.z, -dz.x) + (Math.random() - 0.5) * 0.45
        : Math.PI * 0.25 + (Math.random() - 0.5) * 0.6;
    const dirX = Math.cos(corridorAngle);
    const dirZ = Math.sin(corridorAngle);
    this.planeStartX = dz.x - dirX * 155;
    this.planeStartZ = dz.z - dirZ * 155;
    this.planeEndX = dz.x + dirX * 155;
    this.planeEndZ = dz.z + dirZ * 155;
    this.planeX = this.planeStartX;
    this.planeZ = this.planeStartZ;
    this.planeY = 66;
    this.planeYaw = Math.atan2(dirX, dirZ);
    this.planeProgress = 0;
    this.planeFlightDuration = 18;

    this.planeModel = createTransportPlaneMesh();
    this.planeModel.root.position.set(this.planeX, this.planeY, this.planeZ);
    this.planeModel.root.rotation.y = this.planeYaw;
    this.matchGroup.add(this.planeModel.root);

    this.playerX = this.planeX;
    this.playerY = this.planeY;
    this.playerZ = this.planeZ;
    this.playerVy = 0;
    this.playerGrounded = false;
    this.playerYaw = this.planeYaw;
    this.playerPitch = 0.38;

    // Reset player combat state (drops unarmed from plane; loot guns, ammo & gear on island)
    this.hp = 100;
    this.maxHp = 100;
    this.ep = 20;
    this.maxEp = 200;
    this.armor = 25;
    this.maxArmor = 100;
    this.medkits = 1;
    this.shields = 1;
    this.isHealing = false;
    this.healTimer = 0;
    this.isEatingMushroom = false;
    this.mushroomTimer = 0;
    this.activeMushroomDrop = null;

    this.slots = [null, null, null, null];
    this.activeSlot = 0;
    this.fireCooldown = 0;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.recoilOffsetPitch = 0;
    this.recoilOffsetYaw = 0;
    this.weaponKick = 0;
    this.isAiming = false;
    this.isCrouching = false;
    this.isSprinting = false;
    this.mouseFireDown = false;
    this.mouseAimDown = false;
    this.mapOpen = false;
    this.nearbyLootLabel = null;
    this.nearbyGunDrop = null;
    this.nearbyMushroomDrop = null;
    this.nearbyActionKind = null;
    this.lootToast = null;
    this.lootToastTimer = 0;

    this.kills = 0;
    this.headshots = 0;
    this.damageDealt = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.matchTime = 0;
    this.eliminatedBy = '';
    this.placement = 21;
    this.matchEndedReported = false;
    this.killFeed = [];
    this.damageFlashOpacity = 0;
    this.damageDirectionAngle = null;
    this.eliminationBanner = null;

    // Reset Safe Zone
    this.zonePhase = 0;
    this.zoneRadius = 158;
    this.zoneStartRadius = 158;
    this.zoneTargetRadius = ZONE_SCHEDULE[0].targetRadius;
    this.zoneCenterX = 0;
    this.zoneCenterZ = 0;
    this.zoneStartX = 0;
    this.zoneStartZ = 0;
    this.zoneTargetX = (Math.random() - 0.5) * 32;
    this.zoneTargetZ = (Math.random() - 0.5) * 32;
    this.zoneTimer = ZONE_SCHEDULE[0].wait;
    this.zoneShrinking = false;
    this.zoneShrinkElapsed = 0;

    // Reset Red Zone
    this.redZonePhase = 'warning';
    const rzAngle = Math.random() * Math.PI * 2;
    const rzDist = 18 + Math.random() * 55;
    this.redZoneX = Math.cos(rzAngle) * rzDist;
    this.redZoneZ = Math.sin(rzAngle) * rzDist;
    this.redZoneRadius = 32;
    this.redZoneTimer = 11;
    this.redZoneStrikeCooldown = 0.8;

    const rzGeo = new THREE.RingGeometry(0.96, 1.0, 48);
    rzGeo.rotateX(-Math.PI / 2);
    const rzMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.redZoneRingMesh = new THREE.Mesh(rzGeo, rzMat);
    this.redZoneRingMesh.position.set(
      this.redZoneX,
      groundHeightAt(this.redZoneX, this.redZoneZ) + 0.35,
      this.redZoneZ,
    );
    this.redZoneRingMesh.scale.set(this.redZoneRadius, 1, this.redZoneRadius);
    this.matchGroup.add(this.redZoneRingMesh);

    // Spawn Ground Guns, Ammo/Bullets, Medkits, Armor & Supply Crates first,
    // then spawn 20 AI opponents aboard the aeroplane ready to parachute & loot guns!
    this.spawnInitialLoot();
    this.spawnBots(20);

    // Switch scene atmosphere to Island Daylight
    this.mode = 'match';
    this.phase = 'plane';
    this.lobbyGroup.visible = false;
    this.matchGroup.visible = true;
    this.scene.background = new THREE.Color(0x88b8df);
    this.scene.fog = new THREE.FogExp2(0x88b8df, 0.0042);
    this.hemiLight.intensity = 0.78;
    this.sunLight.intensity = 1.95;

    this.playerOperator.parachuteGroup.visible = false;
    this.playerOperator.root.visible = false;
    this.playerOperator.root.position.set(this.playerX, this.playerY, this.playerZ);

    this.camPosCurrent.set(
      this.planeX - dirX * 22,
      this.planeY + 8,
      this.planeZ - dirZ * 22,
    );
    this.camLookCurrent.set(this.planeX, this.planeY, this.planeZ);
    this.camFovCurrent = 74;

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.emitHud();
  }

  private cleanupMatchEntities(): void {
    for (const b of this.bots) {
      this.matchGroup.remove(b.operator.root);
    }
    this.bots = [];

    for (const t of this.tracers) {
      this.matchGroup.remove(t.line);
      t.line.geometry.dispose();
    }
    this.tracers = [];

    for (const l of this.lootDrops) {
      this.matchGroup.remove(l.mesh);
    }
    this.lootDrops = [];

    for (const s of this.activeShields) {
      this.matchGroup.remove(s.mesh);
      if (this.island) {
        const cIdx = this.island.colliders.indexOf(s.collider);
        if (cIdx !== -1) this.island.colliders.splice(cIdx, 1);
        const rIdx = this.island.raycastObstacles.indexOf(s.mesh);
        if (rIdx !== -1) this.island.raycastObstacles.splice(rIdx, 1);
      }
    }
    this.activeShields = [];

    if (this.planeModel) {
      this.matchGroup.remove(this.planeModel.root);
      this.planeModel = null;
    }

    if (this.zoneBarrierMesh) {
      this.matchGroup.remove(this.zoneBarrierMesh);
      this.zoneBarrierMesh.geometry.dispose();
    }
    if (this.redZoneRingMesh) {
      this.matchGroup.remove(this.redZoneRingMesh);
      this.redZoneRingMesh.geometry.dispose();
      (this.redZoneRingMesh.material as THREE.Material).dispose();
      this.redZoneRingMesh = null;
    }
    for (const b of this.blastMeshes) {
      this.matchGroup.remove(b.mesh);
      b.mesh.geometry.dispose();
      (b.mesh.material as THREE.Material).dispose();
    }
    this.blastMeshes = [];
    for (const s of this.glassShards) {
      this.matchGroup.remove(s.mesh);
      s.mesh.geometry.dispose();
      (s.mesh.material as THREE.Material).dispose();
    }
    this.glassShards = [];
    if (this.playerOperator) {
      this.matchGroup.remove(this.playerOperator.root);
    }
    if (this.muzzleLight) {
      this.matchGroup.remove(this.muzzleLight);
    }
  }

  private surfaceHeightAt(x: number, z: number, currentY = 999): number {
    let y = groundHeightAt(x, z);
    if (this.island) {
      for (const f of this.island.houseFloors) {
        if (
          x >= f.minX &&
          x <= f.maxX &&
          z >= f.minZ &&
          z <= f.maxZ &&
          currentY >= f.floorY - 0.95
        ) {
          if (f.floorY > y) y = f.floorY;
        }
      }
    }
    return y;
  }

  private spawnBots(count: number): void {
    const gunLocations = this.lootDrops.filter((d) => d.kind === 'gun');
    for (let i = 0; i < count; i++) {
      const id = `bot_${i}`;
      const name = BOT_NAMES[i % BOT_NAMES.length];
      const palette = BOT_PALETTES[i % BOT_PALETTES.length];
      const botGender: OperatorGender = i % 3 === 1 ? 'female' : 'male';

      // Stagger jumps along the aeroplane's flight path across the island
      const dropDelayProgress = THREE.MathUtils.clamp(
        0.08 + (i / count) * 0.78 + (Math.random() - 0.5) * 0.06,
        0.06,
        0.88,
      );

      // Steer parachute toward a compound / house / gun drop near where they exit
      const dropPlaneX = THREE.MathUtils.lerp(
        this.planeStartX,
        this.planeEndX,
        dropDelayProgress,
      );
      const dropPlaneZ = THREE.MathUtils.lerp(
        this.planeStartZ,
        this.planeEndZ,
        dropDelayProgress,
      );
      const zone = DROP_ZONES[i % DROP_ZONES.length];
      const pickedGun =
        gunLocations.length > 0
          ? gunLocations[(i * 3 + Math.floor(Math.random() * 5)) % gunLocations.length]
          : null;
      const anchorX =
        i % 2 === 0 && pickedGun
          ? pickedGun.x
          : zone.x + (Math.random() - 0.5) * 34;
      const anchorZ =
        i % 2 === 0 && pickedGun
          ? pickedGun.z
          : zone.z + (Math.random() - 0.5) * 34;

      // Blend toward flight corridor so bots glide realistically from the plane
      const glideTargetX = THREE.MathUtils.lerp(dropPlaneX, anchorX, 0.78);
      const glideTargetZ = THREE.MathUtils.lerp(dropPlaneZ, anchorZ, 0.78);

      const operator = createOperatorMesh(
        palette,
        this.textures.contactShadow,
        id,
        null,
        botGender,
      );
      operator.root.visible = false;
      operator.parachuteGroup.visible = false;
      operator.root.position.set(this.planeX, this.planeY, this.planeZ);
      this.matchGroup.add(operator.root);

      this.bots.push({
        id,
        name,
        operator,
        state: 'in_plane',
        dropDelayProgress,
        glideTargetX,
        glideTargetZ,
        x: this.planeX,
        y: this.planeY,
        z: this.planeZ,
        vy: 0,
        yaw: this.planeYaw,
        hp: 100,
        maxHp: 100,
        armor: 20,
        alive: true,
        weaponId: null,
        ammo: 0,
        reloadTimer: 0,
        fireCooldown: 0.35 + Math.random() * 0.5,
        strafeDir: Math.random() > 0.5 ? 1 : -1,
        strafeTimer: 1 + Math.random() * 2,
        targetX: glideTargetX,
        targetZ: glideTargetZ,
        waypointTimer: 2 + Math.random() * 3,
        animTime: Math.random() * 10,
        lastFiringTime: -10,
        recoilKick: 0,
      });
    }
  }

  private spawnInitialLoot(): void {
    // 1. Interior House Loot (guns, bullets, medkits, gloo walls, armor inside enterable homes!)
    const houseWeaponCycle: WeaponId[] = ['ak47', 'mp40', 'm1887', 'scar', 'awm', 'm249'];
    if (this.island?.interiorLootSpots) {
      this.island.interiorLootSpots.forEach((spot, idx) => {
        if (idx % 3 === 0) {
          this.spawnLootPickup(
            `house_gun_${idx}`,
            'gun',
            spot.x,
            spot.z,
            false,
            houseWeaponCycle[idx % houseWeaponCycle.length],
            spot.y,
          );
        } else if (idx % 3 === 1) {
          this.spawnLootPickup(`house_ammo_${idx}`, 'ammo', spot.x, spot.z, false, undefined, spot.y);
        } else {
          this.spawnLootPickup(
            idx % 2 === 0 ? `house_med_${idx}` : `house_wall_${idx}`,
            idx % 2 === 0 ? 'medkit' : 'wall',
            spot.x,
            spot.z,
            false,
            undefined,
            spot.y,
          );
        }
      });
    }

    // 2. Outdoor Guns across Peak Base, Clockyard, Factory Pier, Ridge & roads (plenty for all 21 jumpers!)
    const gunSpots: Array<[number, number, WeaponId]> = [
      [-1, 6, 'ak47'],
      [4, -5, 'mp40'],
      [18, 12, 'm1887'],
      [-15, -14, 'awm'],
      [0, -18, 'm249'],
      [18, -4, 'scar'],
      [-8, 14, 'scar'],
      [11, -12, 'mp40'],
      [-70, -14, 'scar'],
      [-80, -24, 'm1887'],
      [-64, -34, 'mp40'],
      [-75, -18, 'ak47'],
      [-58, -22, 'm249'],
      [20, 72, 'ak47'],
      [38, 82, 'm249'],
      [22, 74, 'mp40'],
      [40, 68, 'm1887'],
      [28, 60, 'scar'],
      [70, -48, 'awm'],
      [82, -62, 'scar'],
      [64, -54, 'ak47'],
      [74, -40, 'mp40'],
      [-34, 34, 'awm'],
      [44, 18, 'mp40'],
      [-28, -48, 'm1887'],
      [12, 46, 'm249'],
      [-45, -12, 'ak47'],
      [36, -24, 'scar'],
      [-12, -32, 'mp40'],
      [48, 42, 'ak47'],
      [-52, 46, 'scar'],
      [-4, 58, 'm1887'],
    ];
    gunSpots.forEach(([lx, lz, weaponId], idx) => {
      this.spawnLootPickup(`gun_${idx}`, 'gun', lx, lz, false, weaponId);
    });

    // 3. Bullet / Ammo Packs
    const ammoSpots: Array<[number, number]> = [
      [4, 12],
      [-10, 2],
      [12, -14],
      [-66, -24],
      [-78, -32],
      [26, 70],
      [36, 76],
      [76, -50],
      [66, -56],
      [-42, 40],
      [48, 26],
      [-18, -56],
      [-48, -4],
      [54, -16],
    ];
    ammoSpots.forEach(([lx, lz], idx) => {
      this.spawnLootPickup(`ammo_${idx}`, 'ammo', lx, lz, false);
    });

    // 4. Medkits, Armor Vests & Gloo Wall Canisters
    const medSpots: Array<[number, number]> = [
      [-14, 10],
      [-74, -14],
      [22, 78],
      [78, -54],
      [-30, -34],
      [40, 34],
      [-52, 26],
    ];
    medSpots.forEach(([lx, lz], idx) => {
      this.spawnLootPickup(`med_${idx}`, 'medkit', lx, lz, false);
    });

    const armorSpots: Array<[number, number]> = [
      [8, 14],
      [-64, -18],
      [32, 66],
      [68, -44],
      [-22, 44],
      [50, -8],
    ];
    armorSpots.forEach(([lx, lz], idx) => {
      this.spawnLootPickup(`armor_${idx}`, 'armor', lx, lz, false);
    });

    const wallSpots: Array<[number, number]> = [
      [2, 9],
      [-68, -22],
      [29, 72],
      [75, -52],
      [-24, 30],
      [46, 22],
      [-18, -58],
    ];
    wallSpots.forEach(([lx, lz], idx) => {
      this.spawnLootPickup(`wall_${idx}`, 'wall', lx, lz, false);
    });

    // 5. Energy Mushrooms (Kalan) scattered naturally around trees, paths, and yards
    const mushroomSpots: Array<[number, number]> = [
      [5, 2],
      [-16, -2],
      [16, -8],
      [-58, -14],
      [-74, -40],
      [16, 62],
      [44, 72],
      [84, -46],
      [56, -54],
      [-38, 12],
      [28, -38],
      [-12, 48],
      [52, 6],
      [-46, -48],
    ];
    mushroomSpots.forEach(([lx, lz], idx) => {
      this.spawnLootPickup(`shroom_${idx}`, 'mushroom', lx, lz, false);
    });

    // 6. High-tier Supply & Airdrop Crates
    const crateSpots: Array<[number, number, boolean]> = [
      [2, 5, true],
      [-68, -22, true],
      [34, 74, false],
      [74, -56, false],
      [-12, -55, false],
      [54, 18, false],
    ];
    crateSpots.forEach(([lx, lz, isAirdrop], idx) => {
      this.spawnLootPickup(`crate_init_${idx}`, 'crate', lx, lz, isAirdrop);
    });
  }

  private spawnLootBox(id: string, x: number, z: number, isAirdrop: boolean): void {
    this.spawnLootPickup(id, 'crate', x, z, isAirdrop);
  }

  private spawnLootPickup(
    id: string,
    kind: LootKind,
    x: number,
    z: number,
    isAirdrop: boolean,
    weaponId?: WeaponId,
    explicitY?: number,
  ): void {
    let rx = x;
    let rz = z;
    if (explicitY === undefined) {
      const resolved = this.resolveHorizontalCollision(x, z, 0.7, groundHeightAt(x, z));
      rx = resolved.x;
      rz = resolved.z;
    }
    const y = explicitY !== undefined ? explicitY : this.surfaceHeightAt(rx, rz);
    const mesh = createGroundPickupMesh(kind, weaponId);
    mesh.position.set(rx, y, rz);
    this.matchGroup.add(mesh);
    this.lootDrops.push({
      id,
      kind,
      weaponId,
      x: rx,
      y,
      z: rz,
      mesh,
      isAirdrop,
      collected: false,
    });
  }

  public ejectFromPlane(): void {
    if (this.phase !== 'plane') return;
    this.phase = 'dropping';
    this.playerX = this.planeX;
    this.playerZ = this.planeZ;
    this.playerY = this.planeY - 2.4;
    this.playerVy = -8;
    this.playerGrounded = false;
    this.playerOperator.root.visible = true;
    this.playerOperator.parachuteGroup.visible = true;
    this.playerOperator.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.audio.playShieldDeploy();
    this.requestPointerLock();
    this.emitHud();
  }

  public requestPointerLock(): void {
    if (this.mapOpen) return;
    if (this.phase !== 'playing' && this.phase !== 'dropping') return;
    try {
      this.renderer?.domElement?.requestPointerLock?.();
    } catch {
      // Ignore pointer lock rejection in restricted iframes
    }
  }

  public exitPointerLock(): void {
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore
      }
    }
  }

  public pauseMatch(): void {
    if (this.phase === 'playing' || this.phase === 'dropping' || this.phase === 'plane') {
      this.playerPhaseBeforePause = this.phase;
      this.phase = 'paused';
      this.mouseFireDown = false;
      this.mouseAimDown = false;
      this.touchInput.firing = false;
      this.exitPointerLock();
      this.emitHud();
    }
  }

  public resumeMatch(): void {
    if (this.phase === 'paused') {
      this.phase =
        this.playerPhaseBeforePause === 'plane'
          ? 'plane'
          : this.playerGrounded
            ? 'playing'
            : 'dropping';
      this.requestPointerLock();
      this.emitHud();
    }
  }

  public selectSlot(slotIndex: number): void {
    if (slotIndex < 0 || slotIndex >= this.slots.length) return;
    const targetSlot = this.slots[slotIndex];
    if (!targetSlot) return;
    if (slotIndex === this.activeSlot) return;
    this.activeSlot = slotIndex;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.isHealing = false;
    this.healTimer = 0;
    this.playerOperator?.setWeapon(targetSlot.weaponId);
    this.audio.playReload();
    this.emitHud();
  }

  public triggerPickupNearby(): void {
    if (this.phase !== 'playing') return;

    if (
      this.nearbyActionKind === 'mushroom' &&
      this.nearbyMushroomDrop &&
      !this.nearbyMushroomDrop.collected
    ) {
      this.startEatingMushroom(this.nearbyMushroomDrop);
      return;
    }

    if (!this.nearbyGunDrop || this.nearbyGunDrop.collected) return;
    const drop = this.nearbyGunDrop;
    if (!drop.weaponId) return;
    const cfg = WEAPON_CATALOG[drop.weaponId];
    drop.collected = true;
    drop.mesh.visible = false;
    const emptyIdx = this.slots.findIndex((s) => s === null);
    const targetIdx = emptyIdx !== -1 ? emptyIdx : this.activeSlot;
    this.slots[targetIdx] = {
      weaponId: drop.weaponId,
      ammo: cfg.magSize,
      reserve: cfg.magSize * 2,
    };
    this.activeSlot = targetIdx;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.playerOperator?.setWeapon(drop.weaponId);
    this.showLootToast(`Equipped ${cfg.name} +${cfg.magSize * 2} Bullets`);
    this.audio.playReload();
    this.nearbyGunDrop = null;
    this.nearbyLootLabel = null;
    this.nearbyActionKind = null;
    this.emitHud();
  }

  private startEatingMushroom(drop: LootDrop): void {
    if (this.phase !== 'playing' || this.isEatingMushroom || drop.collected) return;
    if (this.ep >= this.maxEp) {
      this.showLootToast('EP Full (200/200)');
      return;
    }
    this.isEatingMushroom = true;
    this.mushroomTimer = this.mushroomDuration;
    this.activeMushroomDrop = drop;
    this.isHealing = false;
    this.isReloading = false;
    this.isAiming = false;
    this.audio.playEatMushroom();
    this.emitHud();
  }

  private showLootToast(msg: string): void {
    this.lootToast = msg;
    this.lootToastTimer = 2.4;
  }

  public triggerReload(): void {
    if (this.phase !== 'playing' || this.isReloading) return;
    const slot = this.slots[this.activeSlot];
    if (!slot) return;
    const cfg = WEAPON_CATALOG[slot.weaponId];
    if (slot.ammo >= cfg.magSize || slot.reserve <= 0) return;
    this.isReloading = true;
    this.reloadTimer = cfg.reloadTime;
    this.isHealing = false;
    this.isEatingMushroom = false;
    this.audio.playReload();
    this.emitHud();
  }

  public triggerHeal(): void {
    if (this.phase !== 'playing' || this.isHealing) return;
    if (this.medkits <= 0 || this.hp >= this.maxHp) return;
    this.isHealing = true;
    this.healTimer = this.healDuration;
    this.isEatingMushroom = false;
    this.isReloading = false;
    this.isAiming = false;
    this.emitHud();
  }

  public triggerShieldDeploy(): void {
    if (this.phase !== 'playing' || this.shields <= 0 || !this.island) return;
    this.shields -= 1;

    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);
    const sx = this.playerX + fwdX * 2.45;
    const sz = this.playerZ + fwdZ * 2.45;
    const sy = this.surfaceHeightAt(sx, sz, this.playerY);

    const mesh = createTacticalShieldMesh();
    mesh.position.set(sx, sy, sz);
    mesh.rotation.y = this.playerYaw;
    this.matchGroup.add(mesh);

    // Axis-aligned bounding footprint covering curved Gloo Wall width
    const cos = Math.abs(Math.cos(this.playerYaw));
    const sin = Math.abs(Math.sin(this.playerYaw));
    const halfW = 1.75 * cos + 0.3 * sin;
    const halfD = 1.75 * sin + 0.3 * cos;

    const collider: BoxCollider = {
      id: `shield_${Date.now()}_${Math.random()}`,
      minX: sx - halfW,
      maxX: sx + halfW,
      minY: sy,
      maxY: sy + 2.25,
      minZ: sz - halfD,
      maxZ: sz + halfD,
      isShield: true,
      hp: 400,
      mesh,
    };

    this.island.colliders.push(collider);
    this.island.raycastObstacles.push(mesh);
    this.activeShields.push({ collider, mesh, life: 22 });

    this.audio.playShieldDeploy();
    this.showLootToast('Deployed Gloo Wall Cover');
    this.emitHud();
  }

  public triggerJump(): void {
    if (this.phase === 'playing' && this.playerGrounded) {
      this.playerVy = 7.6;
      this.playerGrounded = false;
      this.isCrouching = false;
    }
  }

  public triggerCrouchToggle(): void {
    if (this.phase === 'playing') {
      this.isCrouching = !this.isCrouching;
      this.emitHud();
    }
  }

  public triggerScopeToggle(): void {
    if (this.phase === 'playing') {
      this.mouseAimDown = !this.mouseAimDown;
    }
  }

  private getActiveWeaponConfig() {
    const slot = this.slots[this.activeSlot];
    return WEAPON_CATALOG[slot ? slot.weaponId : this.loadout[0]];
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);

    if (this.renderer?.domElement) {
      const dom = this.renderer.domElement;
      dom.addEventListener('mousedown', this.onMouseDown);
      dom.addEventListener('wheel', this.onWheel, { passive: true });
      dom.addEventListener('touchstart', this.onCanvasTouchStart, { passive: true });
      dom.addEventListener('touchmove', this.onCanvasTouchMove, { passive: true });
      dom.addEventListener('touchend', this.onCanvasTouchEnd, { passive: true });
      dom.addEventListener('touchcancel', this.onCanvasTouchEnd, { passive: true });
      dom.addEventListener('contextmenu', this.onContextMenu);
      dom.addEventListener('webglcontextlost', this.onContextLost);
      dom.addEventListener('webglcontextrestored', this.onContextRestored);
    }
  }

  private onResize = (): void => {
    if (!this.renderer || !this.camera) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer?.domElement;
    if (!this.pointerLocked && this.phase === 'playing') {
      this.mouseFireDown = false;
      this.mouseAimDown = false;
    }
    this.emitHud();
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private onContextRestored = (): void => {
    this.contextLost = false;
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onMouseDown = (e: MouseEvent): void => {
    this.audio.unlock();
    if (this.mode === 'lobby') {
      if (e.button === 0) {
        this.lobbyDragActive = true;
        this.lobbyDragLastX = e.clientX;
      }
      return;
    }
    if (this.mode !== 'match' || this.mapOpen) return;
    if (!this.pointerLocked && (this.phase === 'playing' || this.phase === 'dropping')) {
      this.requestPointerLock();
    }
    if (this.phase !== 'playing') return;
    if (e.button === 0) {
      this.mouseFireDown = true;
      const cfg = this.getActiveWeaponConfig();
      if (!cfg.isAutomatic && this.fireCooldown <= 0) {
        this.attemptPlayerShot();
      }
    } else if (e.button === 2) {
      this.mouseAimDown = true;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    this.lobbyDragActive = false;
    if (e.button === 0) this.mouseFireDown = false;
    if (e.button === 2) this.mouseAimDown = false;
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.mode === 'lobby') {
      if (this.lobbyDragActive && this.lobbyOperator) {
        const dx = e.clientX - this.lobbyDragLastX;
        this.lobbyDragLastX = e.clientX;
        this.lobbyOperator.root.rotation.y += dx * 0.012;
      }
      return;
    }
    if (this.mapOpen) return;
    if (
      this.phase !== 'playing' &&
      this.phase !== 'dropping' &&
      this.phase !== 'plane'
    ) {
      return;
    }
    // Use Pointer Lock movement when locked, or drag-to-aim fallback
    if (!this.pointerLocked && e.buttons === 0) return;
    const scopeMult =
      this.isAiming && this.getActiveWeaponConfig().isSniperScope ? 0.34 : 1;
    const sens = 0.0022 * this.sensitivity * scopeMult;
    this.playerYaw -= e.movementX * sens;
    this.playerPitch = THREE.MathUtils.clamp(
      this.playerPitch + e.movementY * sens,
      -0.78,
      0.85,
    );
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.mode !== 'match' || this.phase !== 'playing' || this.mapOpen) return;
    if (Math.abs(e.deltaY) < 4) return;
    const now = performance.now();
    if (now - this.lastWheelSwitchTime < 90) return;
    this.lastWheelSwitchTime = now;

    const dir = e.deltaY > 0 ? 1 : -1;
    for (let step = 1; step <= this.slots.length; step++) {
      const idx = (this.activeSlot + dir * step + this.slots.length) % this.slots.length;
      if (this.slots[idx]) {
        this.selectSlot(idx);
        break;
      }
    }
  };

  private onCanvasTouchStart = (e: TouchEvent): void => {
    this.audio.unlock();
    if (this.mode !== 'match' || this.mapOpen) return;
    if (
      this.phase !== 'playing' &&
      this.phase !== 'dropping' &&
      this.phase !== 'plane'
    ) {
      return;
    }
    const touch = e.changedTouches[0];
    if (!touch || this.canvasTouchLookId !== null) return;
    this.canvasTouchLookId = touch.identifier;
    this.canvasTouchLast = { x: touch.clientX, y: touch.clientY };
  };

  private onCanvasTouchMove = (e: TouchEvent): void => {
    if (this.mode !== 'match' || this.mapOpen || this.canvasTouchLookId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.canvasTouchLookId) {
        const dx = t.clientX - this.canvasTouchLast.x;
        const dy = t.clientY - this.canvasTouchLast.y;
        this.canvasTouchLast = { x: t.clientX, y: t.clientY };
        this.addLookDelta(dx * 1.45, dy * 1.45);
      }
    }
  };

  private onCanvasTouchEnd = (e: TouchEvent): void => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.canvasTouchLookId) {
        this.canvasTouchLookId = null;
      }
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    this.keys[e.code] = true;
    if (this.mode !== 'match') return;

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.mapOpen) return;
      if (this.phase === 'playing' || this.phase === 'dropping' || this.phase === 'plane') {
        this.pauseMatch();
      } else if (this.phase === 'paused') {
        this.resumeMatch();
      }
      return;
    }

    if (this.phase === 'plane' && (e.code === 'Space' || e.code === 'KeyF')) {
      this.ejectFromPlane();
      return;
    }

    if (this.phase === 'dropping' && e.code === 'Space') {
      this.dropSpeedBoost = true;
      return;
    }

    if (this.phase !== 'playing') return;

    if (e.code === 'Digit1') this.selectSlot(0);
    else if (e.code === 'Digit2') this.selectSlot(1);
    else if (e.code === 'Digit3') this.selectSlot(2);
    else if (e.code === 'Digit4') this.selectSlot(3);
    else if (e.code === 'KeyE') this.triggerPickupNearby();
    else if (e.code === 'KeyR') this.triggerReload();
    else if (e.code === 'KeyH' || e.code === 'Digit5') this.triggerHeal();
    else if (e.code === 'KeyG' || e.code === 'KeyQ') this.triggerShieldDeploy();
    else if (e.code === 'KeyC') this.triggerCrouchToggle();
    else if (e.code === 'Space') this.triggerJump();
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
    if (e.code === 'Space') this.dropSpeedBoost = false;
  };

  private startLoop(): void {
    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(0.05, this.clock.getDelta());

      if (!this.contextLost && this.renderer) {
        this.update(dt);
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private update(dt: number): void {
    if (this.mode === 'lobby') {
      if (this.lobbyOperator) {
        if (!this.lobbyDragActive) {
          this.lobbyOperator.root.rotation.y += dt * 0.36;
        }
        const breathe = Math.sin(this.clock.elapsedTime * 2.1) * 0.012;
        this.lobbyOperator.upperBody.position.y = 0.08 + breathe;
        this.lobbyOperator.headGroup.rotation.y =
          Math.sin(this.clock.elapsedTime * 0.9) * 0.08;
      }
      return;
    }

    if (this.phase === 'paused' || this.phase === 'victory' || this.phase === 'eliminated') {
      this.updateTracers(dt);
      this.updateGlassShards(dt);
      return;
    }

    this.matchTime += dt;

    if (this.eliminationBannerTimer > 0) {
      this.eliminationBannerTimer -= dt;
      if (this.eliminationBannerTimer <= 0) {
        this.eliminationBanner = null;
      }
    }

    if (this.lootToastTimer > 0) {
      this.lootToastTimer -= dt;
      if (this.lootToastTimer <= 0) {
        this.lootToast = null;
      }
    }

    if (this.killFeed.length > 0) {
      this.killFeed = this.killFeed.filter(
        (item) => this.matchTime - item.timestamp < 5.5,
      );
    }

    if (this.damageFlashOpacity > 0) {
      this.damageFlashOpacity = Math.max(0, this.damageFlashOpacity - dt * 2.2);
    }

    this.muzzleLight.intensity = THREE.MathUtils.damp(
      this.muzzleLight.intensity,
      0,
      26,
      dt,
    );

    // Keyboard arrow-key camera look fallback for PC/trackpad players
    if (
      !this.mapOpen &&
      (this.phase === 'plane' || this.phase === 'dropping' || this.phase === 'playing')
    ) {
      const keyYaw =
        (this.keys['ArrowLeft'] ? 1 : 0) - (this.keys['ArrowRight'] ? 1 : 0);
      const keyPitch =
        (this.keys['ArrowDown'] ? 1 : 0) - (this.keys['ArrowUp'] ? 1 : 0);
      if (keyYaw !== 0 || keyPitch !== 0) {
        const arrowRate = 2.05 * this.sensitivity;
        this.playerYaw += keyYaw * arrowRate * dt;
        this.playerPitch = THREE.MathUtils.clamp(
          this.playerPitch + keyPitch * arrowRate * 0.72 * dt,
          -0.78,
          0.85,
        );
      }
    }

    this.updatePlaneFlight(dt);

    if (this.phase === 'dropping') {
      this.updateParachuteDrop(dt);
    } else if (this.phase === 'playing') {
      this.updatePlayerCombat(dt);
    }

    this.updateBots(dt);
    this.updateSafeZone(dt);
    this.updateRedZone(dt);
    this.updateShields(dt);
    this.updateLoot(dt);
    this.updateTracers(dt);
    this.updateGlassShards(dt);
    this.updateSunShadowAnchor();
    this.updateThirdPersonCamera(dt);

    // Check Victory Condition
    const aliveBots = this.bots.filter((b) => b.alive).length;
    if (aliveBots === 0 && this.hp > 0 && !this.matchEndedReported) {
      this.finishMatch(true);
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updatePlaneFlight(dt: number): void {
    if (!this.planeModel) return;
    if (this.planeProgress < 1.35) {
      this.planeProgress += dt / this.planeFlightDuration;
      const t = this.planeProgress;
      this.planeX = THREE.MathUtils.lerp(this.planeStartX, this.planeEndX, t);
      this.planeZ = THREE.MathUtils.lerp(this.planeStartZ, this.planeEndZ, t);
      this.planeModel.root.position.set(this.planeX, this.planeY, this.planeZ);
      this.planeModel.root.rotation.z = Math.sin(this.matchTime * 1.4) * 0.03;
      for (const prop of this.planeModel.propellers) {
        prop.rotation.z += dt * 38;
      }

      // Eject bots from the moving aeroplane as it passes their drop timing
      for (const bot of this.bots) {
        if (
          bot.alive &&
          bot.state === 'in_plane' &&
          this.planeProgress >= bot.dropDelayProgress
        ) {
          bot.state = 'parachuting';
          bot.x = this.planeX + (Math.random() - 0.5) * 3.5;
          bot.y = this.planeY - 2.4;
          bot.z = this.planeZ + (Math.random() - 0.5) * 3.5;
          bot.yaw = Math.atan2(-(bot.glideTargetX - bot.x), -(bot.glideTargetZ - bot.z));
          bot.operator.root.visible = true;
          bot.operator.parachuteGroup.visible = true;
          bot.operator.root.position.set(bot.x, bot.y, bot.z);
        }
      }

      if (this.phase === 'plane') {
        this.playerX = this.planeX;
        this.playerY = this.planeY;
        this.playerZ = this.planeZ;
        if (this.planeProgress >= 0.96) {
          this.ejectFromPlane();
        }
      }
    } else {
      this.planeModel.root.visible = false;
    }
  }

  private updateParachuteDrop(dt: number): void {
    const moveFwd =
      (this.keys['KeyW'] ? 1 : 0) -
      (this.keys['KeyS'] ? 1 : 0) +
      this.touchInput.moveY;
    const moveRight =
      (this.keys['KeyD'] ? 1 : 0) -
      (this.keys['KeyA'] ? 1 : 0) +
      this.touchInput.moveX;

    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);
    const rightX = Math.cos(this.playerYaw);
    const rightZ = -Math.sin(this.playerYaw);

    const glideSpeed = 14;
    this.playerX += (fwdX * moveFwd + rightX * moveRight) * glideSpeed * dt;
    this.playerZ += (fwdZ * moveFwd + rightZ * moveRight) * glideSpeed * dt;

    // Keep within island perimeter
    const dist = Math.hypot(this.playerX, this.playerZ);
    if (dist > ISLAND_PLAYABLE_RADIUS - 6) {
      const s = (ISLAND_PLAYABLE_RADIUS - 6) / dist;
      this.playerX *= s;
      this.playerZ *= s;
    }

    const fallSpeed = this.dropSpeedBoost ? 24 : 11;
    this.playerY -= fallSpeed * dt;

    const gy = this.surfaceHeightAt(this.playerX, this.playerZ, this.playerY);
    if (this.playerY <= gy + 0.05) {
      this.playerY = gy;
      this.playerVy = 0;
      this.playerGrounded = true;
      this.phase = 'playing';
      this.playerOperator.parachuteGroup.visible = false;
      this.emitHud();
    }

    this.playerOperator.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerOperator.root.rotation.y = this.playerYaw + Math.PI;
  }

  private updatePlayerCombat(dt: number): void {
    const armedSlot = this.slots[this.activeSlot];
    this.isAiming = armedSlot ? (this.mouseAimDown || this.touchInput.aiming) : false;
    const cfg = this.getActiveWeaponConfig();

    // Passive EP -> HP Regeneration (Free Fire style)
    if (this.ep > 0 && this.hp > 0 && this.hp < this.maxHp) {
      const convert = Math.min(this.ep, this.maxHp - this.hp, 3.2 * dt);
      this.ep -= convert;
      this.hp += convert;
    }

    // Medkit Spinning Channeling
    if (this.isHealing) {
      this.healTimer -= dt;
      if (this.healTimer <= 0) {
        this.isHealing = false;
        this.medkits = Math.max(0, this.medkits - 1);
        this.hp = Math.min(this.maxHp, this.hp + 75);
        this.audio.playHeal();
        this.showLootToast('Medkit Applied (+75 HP)');
      }
    }

    // Mushroom (Kalan) Eating Channeling -> Restores EP
    if (this.isEatingMushroom) {
      this.mushroomTimer -= dt;
      if (
        this.activeMushroomDrop &&
        Math.hypot(
          this.activeMushroomDrop.x - this.playerX,
          this.activeMushroomDrop.z - this.playerZ,
        ) > 3.2
      ) {
        // Moved too far from mushroom while eating
        this.isEatingMushroom = false;
        this.activeMushroomDrop = null;
      } else if (this.mushroomTimer <= 0) {
        this.isEatingMushroom = false;
        if (this.activeMushroomDrop && !this.activeMushroomDrop.collected) {
          this.activeMushroomDrop.collected = true;
          this.activeMushroomDrop.mesh.visible = false;
        }
        this.activeMushroomDrop = null;
        this.ep = Math.min(this.maxEp, this.ep + 65);
        this.audio.playHeal();
        this.showLootToast('Ate Mushroom (+65 EP)');
      }
    }

    // Reloading Timer
    if (this.isReloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.isReloading = false;
        const slot = this.slots[this.activeSlot];
        if (slot) {
          const slotCfg = WEAPON_CATALOG[slot.weaponId];
          const needed = slotCfg.magSize - slot.ammo;
          const taken = Math.min(needed, slot.reserve);
          slot.ammo += taken;
          slot.reserve -= taken;
        }
      }
    }

    // Movement Input
    let moveFwd =
      (this.keys['KeyW'] ? 1 : 0) -
      (this.keys['KeyS'] ? 1 : 0) +
      this.touchInput.moveY;
    let moveRight =
      (this.keys['KeyD'] ? 1 : 0) -
      (this.keys['KeyA'] ? 1 : 0) +
      this.touchInput.moveX;

    const inputLen = Math.hypot(moveFwd, moveRight);
    if (inputLen > 1) {
      moveFwd /= inputLen;
      moveRight /= inputLen;
    }

    const touchAutoSprint = this.touchInput.moveY > 0.85;
    this.isSprinting =
      (Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']) || touchAutoSprint) &&
      moveFwd > 0.2 &&
      !this.isAiming &&
      !this.isCrouching &&
      !this.isHealing &&
      !this.isEatingMushroom;

    let speed = 7.4;
    if (this.isSprinting) speed = 10.4;
    else if (this.isCrouching) speed = 4.2;
    else if (this.isAiming) speed = 4.8;
    else if (this.isHealing || this.isEatingMushroom) speed = 3.2;

    // Weapon mobility modifier (slightly faster when unarmed)
    speed *= armedSlot ? 0.86 + (cfg.stats.mobility / 100) * 0.22 : 1.06;

    const fwdX = -Math.sin(this.playerYaw);
    const fwdZ = -Math.cos(this.playerYaw);
    const rightX = Math.cos(this.playerYaw);
    const rightZ = -Math.sin(this.playerYaw);

    const vx = (fwdX * moveFwd + rightX * moveRight) * speed;
    const vz = (fwdZ * moveFwd + rightZ * moveRight) * speed;

    const nextPos = this.resolveHorizontalCollision(
      this.playerX + vx * dt,
      this.playerZ + vz * dt,
      0.46,
      this.playerY,
    );
    this.playerX = nextPos.x;
    this.playerZ = nextPos.z;

    // Keep inside island shore
    const r = Math.hypot(this.playerX, this.playerZ);
    if (r > ISLAND_PLAYABLE_RADIUS) {
      const s = ISLAND_PLAYABLE_RADIUS / r;
      this.playerX *= s;
      this.playerZ *= s;
    }

    // Gravity & House/Terrain Grounding
    this.playerVy -= 21 * dt;
    this.playerY += this.playerVy * dt;
    const gy = this.surfaceHeightAt(this.playerX, this.playerZ, this.playerY);
    if (this.playerY <= gy) {
      this.playerY = gy;
      this.playerVy = 0;
      this.playerGrounded = true;
    } else if (this.playerY > gy + 0.15) {
      this.playerGrounded = false;
    }

    // Firing
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    const wantFire = this.mouseFireDown || this.touchInput.firing;
    if (wantFire && this.fireCooldown <= 0) {
      if (cfg.isAutomatic || this.touchInput.firing) {
        this.attemptPlayerShot();
      }
    }

    // Recoil recovery
    this.recoilOffsetPitch = THREE.MathUtils.damp(this.recoilOffsetPitch, 0, 12, dt);
    this.recoilOffsetYaw = THREE.MathUtils.damp(this.recoilOffsetYaw, 0, 12, dt);
    this.weaponKick = THREE.MathUtils.damp(this.weaponKick, 0, 16, dt);

    // Operator Visual Pose & Stride Animation
    const movingSpeed = Math.hypot(vx, vz);
    if (movingSpeed > 0.4 && this.playerGrounded) {
      this.playerWalkTime += dt * (this.isSprinting ? 13 : 9);
      this.footstepAccum += dt * movingSpeed;
      if (this.footstepAccum > 2.8) {
        this.footstepAccum = 0;
        this.audio.playFootstep();
      }
    } else {
      this.playerWalkTime = 0;
    }

    const isMoving = movingSpeed > 0.4 && this.playerGrounded;
    const stride = isMoving ? Math.sin(this.playerWalkTime) * 0.56 : 0;
    const leftKneeFlex = isMoving ? Math.max(0, -Math.sin(this.playerWalkTime)) * 0.82 : 0;
    const rightKneeFlex = isMoving ? Math.max(0, Math.sin(this.playerWalkTime)) * 0.82 : 0;
    const runBob = isMoving ? Math.abs(Math.sin(this.playerWalkTime)) * 0.045 : Math.sin(this.clock.elapsedTime * 2) * 0.008;

    const healingPose = this.isHealing || this.isEatingMushroom;
    if (this.isCrouching || healingPose) {
      this.playerOperator.hipsGroup.position.y = 0.68;
      this.playerOperator.leftLeg.rotation.x = -0.55 + stride * 0.45;
      this.playerOperator.rightLeg.rotation.x = -0.55 - stride * 0.45;
      this.playerOperator.leftKnee.rotation.x = 0.92;
      this.playerOperator.rightKnee.rotation.x = 0.92;
      this.playerOperator.upperBody.position.y = 0.08;
      this.playerOperator.upperBody.rotation.x = healingPose ? 0.3 : 0.24;
    } else {
      this.playerOperator.hipsGroup.position.y = 0.9 + runBob;
      this.playerOperator.leftLeg.rotation.x = stride;
      this.playerOperator.rightLeg.rotation.x = -stride;
      this.playerOperator.leftKnee.rotation.x = leftKneeFlex;
      this.playerOperator.rightKnee.rotation.x = rightKneeFlex;
      this.playerOperator.upperBody.position.y = 0.08;
      this.playerOperator.upperBody.rotation.x = this.isSprinting ? 0.1 : 0;
    }

    this.playerOperator.hipsGroup.rotation.y = isMoving
      ? Math.cos(this.playerWalkTime) * 0.06
      : 0;
    if (healingPose) {
      const wrapAnim = Math.sin(this.matchTime * 9) * 0.22;
      this.playerOperator.rightArm.rotation.x = -0.75 + wrapAnim;
      this.playerOperator.leftArm.rotation.x = -0.75 - wrapAnim;
    } else if (!armedSlot) {
      this.playerOperator.rightArm.rotation.x = stride * 0.68;
      this.playerOperator.leftArm.rotation.x = -stride * 0.68;
    } else {
      this.playerOperator.rightArm.rotation.x =
        -this.playerPitch * 0.65 - this.weaponKick * 0.45;
      this.playerOperator.leftArm.rotation.x = -this.playerPitch * 0.55;
    }
    this.playerOperator.headGroup.rotation.x = -this.playerPitch * 0.35;

    // Hide local operator mesh during sniper 8x scope ADS so scope view is crystal clear
    this.playerOperator.root.visible = !(this.isAiming && armedSlot && cfg.isSniperScope);
    this.playerOperator.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerOperator.root.rotation.y = this.playerYaw + Math.PI;
  }

  private attemptPlayerShot(): void {
    const slot = this.slots[this.activeSlot];
    if (!slot) {
      this.fireCooldown = 0.45;
      this.showLootToast('Unarmed — Pick up a gun from a house or ground!');
      return;
    }
    const cfg = WEAPON_CATALOG[slot.weaponId];

    if (this.isReloading) return;
    if (slot.ammo <= 0) {
      this.triggerReload();
      return;
    }

    // Cancel healing / mushroom eating on shot
    this.isHealing = false;
    this.isEatingMushroom = false;
    this.activeMushroomDrop = null;

    slot.ammo -= 1;
    this.fireCooldown = 1 / cfg.fireRate;
    this.shotsFired += 1;
    this.weaponKick = 0.28;

    // Apply recoil
    this.recoilOffsetPitch += cfg.recoilPitch * (this.isAiming ? 0.65 : 1);
    this.recoilOffsetYaw += (Math.random() - 0.5) * cfg.recoilYaw;

    this.audio.playGunshot(cfg.id, 1);

    // Muzzle world origin
    this.playerOperator.root.updateMatrixWorld(true);
    this.playerOperator.muzzlePoint.getWorldPosition(_vecA);
    this.muzzleLight.position.copy(_vecA);
    this.muzzleLight.intensity = 6.5;

    // Determine center-screen aim target point (look right through house glass windows!)
    _raycaster.setFromCamera(_ndcCenter, this.camera);
    _raycaster.far = cfg.range;

    const allTargets: THREE.Object3D[] = [
      ...(this.island?.raycastObstacles || []),
    ];
    for (const b of this.bots) {
      if (b.alive) {
        allTargets.push(...b.operator.hitMeshes);
      }
    }

    const centerHits = _raycaster.intersectObjects(allTargets, true);
    const firstNonGlass = centerHits.find((h) => !h.object.userData?.isGlass);
    if (firstNonGlass) {
      _vecB.copy(firstNonGlass.point);
    } else {
      _vecB
        .copy(_raycaster.ray.origin)
        .addScaledVector(_raycaster.ray.direction, cfg.range);
    }

    const baseDir = _vecC.copy(_vecB).sub(_vecA).normalize();
    const moveBonus =
      this.keys['KeyW'] || this.keys['KeyA'] || this.keys['KeyS'] || this.keys['KeyD']
        ? cfg.moveSpreadBonus
        : 0;
    const spread =
      (cfg.spread + moveBonus) * (this.isAiming ? cfg.adsSpreadMult : 1);

    let registeredHitThisShot = false;
    let registeredHeadshot = false;

    for (let p = 0; p < cfg.pellets; p++) {
      _vecD.copy(baseDir);
      _vecD.x += (Math.random() - 0.5) * spread * 2;
      _vecD.y += (Math.random() - 0.5) * spread * 2;
      _vecD.z += (Math.random() - 0.5) * spread * 2;
      _vecD.normalize();

      _raycaster.set(_vecA, _vecD);
      _raycaster.far = cfg.range;

      const hits = _raycaster.intersectObjects(allTargets, true);
      let endPoint = _vecA.clone().addScaledVector(_vecD, cfg.range);

      for (const hit of hits) {
        if (hit.object.userData?.isGlass) {
          // Shatter house window glass and continue bullet trajectory right through!
          this.shatterGlassMesh(hit.object, hit.point, _vecD);
          continue;
        }

        endPoint = hit.point.clone();
        const hitEntityId = hit.object.userData?.entityId as string | undefined;

        if (hitEntityId && hitEntityId.startsWith('bot_')) {
          const bot = this.bots.find((b) => b.id === hitEntityId && b.alive);
          if (bot) {
            const isHead = hit.object.userData?.hitPart === 'head';
            let dmg = cfg.damage * (isHead ? cfg.headshotMult : 1);
            // Distance falloff for SMG/SG
            const dist = hit.distance;
            if (cfg.category === 'SG' && dist > 16) {
              dmg *= Math.max(0.35, 1 - (dist - 16) / 30);
            }
            dmg = Math.round(dmg);

            this.applyDamageToBot(bot, dmg, isHead, 'YOU', cfg.name, hit.point);
            registeredHitThisShot = true;
            if (isHead) registeredHeadshot = true;
          }
        } else {
          // Check if hit an active Gloo Wall
          this.damageShieldAtObject(hit.object, cfg.damage);
        }
        break;
      }

      this.spawnTracer(_vecA, endPoint, cfg.isSniperScope ? 0x38bdf8 : 0xfbbf24);
    }

    if (registeredHitThisShot) {
      this.shotsHit += 1;
      this.hitConfirmCounter += 1;
      this.hitConfirmHeadshot = registeredHeadshot;
      this.audio.playHitConfirm(registeredHeadshot);
    }

    if (slot.ammo === 0 && slot.reserve > 0) {
      this.triggerReload();
    }
  }

  private shatterGlassMesh(
    mesh: THREE.Object3D,
    hitPoint: THREE.Vector3,
    dir: THREE.Vector3,
  ): void {
    const glassId = mesh.userData?.glassId as string | undefined;
    if (!glassId || !this.island) return;
    const ref = this.island.glassPanes.get(glassId);
    if (!ref || ref.broken) return;

    ref.broken = true;
    ref.mesh.visible = false;
    const obsIdx = this.island.raycastObstacles.indexOf(ref.mesh);
    if (obsIdx !== -1) {
      this.island.raycastObstacles.splice(obsIdx, 1);
    }

    this.audio.playGlassShatter();

    // Spawn falling glass shard particles
    for (let i = 0; i < 7; i++) {
      const shardGeo = new THREE.BoxGeometry(0.14, 0.14, 0.03);
      const shardMat = new THREE.MeshBasicMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.78,
      });
      const shard = new THREE.Mesh(shardGeo, shardMat);
      shard.position.set(
        hitPoint.x + (Math.random() - 0.5) * 0.45,
        hitPoint.y + (Math.random() - 0.5) * 0.45,
        hitPoint.z + (Math.random() - 0.5) * 0.45,
      );
      shard.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      this.matchGroup.add(shard);
      this.glassShards.push({
        mesh: shard,
        vx: dir.x * (2.5 + Math.random() * 2.5) + (Math.random() - 0.5) * 2.2,
        vy: 1.4 + Math.random() * 2.2,
        vz: dir.z * (2.5 + Math.random() * 2.5) + (Math.random() - 0.5) * 2.2,
        life: 0.48,
      });
    }
  }

  private updateGlassShards(dt: number): void {
    for (let i = this.glassShards.length - 1; i >= 0; i--) {
      const s = this.glassShards[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.matchGroup.remove(s.mesh);
        s.mesh.geometry.dispose();
        (s.mesh.material as THREE.Material).dispose();
        this.glassShards.splice(i, 1);
      } else {
        s.vy -= 14 * dt;
        s.mesh.position.x += s.vx * dt;
        s.mesh.position.y += s.vy * dt;
        s.mesh.position.z += s.vz * dt;
        s.mesh.rotation.x += dt * 9;
        s.mesh.rotation.y += dt * 7;
        (s.mesh.material as THREE.MeshBasicMaterial).opacity = (s.life / 0.48) * 0.8;
      }
    }
  }

  private damageShieldAtObject(obj: THREE.Object3D, dmg: number): void {
    let curr: THREE.Object3D | null = obj;
    while (curr) {
      const shieldIdx = this.activeShields.findIndex((s) => s.mesh === curr);
      if (shieldIdx !== -1) {
        const shield = this.activeShields[shieldIdx];
        shield.collider.hp = (shield.collider.hp ?? 360) - dmg;
        if (shield.collider.hp <= 0) {
          this.removeShield(shieldIdx);
        }
        return;
      }
      curr = curr.parent;
    }
  }

  private removeShield(index: number): void {
    const shield = this.activeShields[index];
    if (!shield) return;
    this.matchGroup.remove(shield.mesh);
    if (this.island) {
      const cIdx = this.island.colliders.indexOf(shield.collider);
      if (cIdx !== -1) this.island.colliders.splice(cIdx, 1);
      const rIdx = this.island.raycastObstacles.indexOf(shield.mesh);
      if (rIdx !== -1) this.island.raycastObstacles.splice(rIdx, 1);
    }
    this.activeShields.splice(index, 1);
  }

  private applyDamageToBot(
    bot: BotActor,
    rawDmg: number,
    isHeadshot: boolean,
    attackerName: string,
    weaponName: string,
    hitWorldPos?: THREE.Vector3,
  ): void {
    let hpDmg = rawDmg;
    let absorbed = false;
    if (bot.armor > 0) {
      const absorb = Math.min(bot.armor, Math.round(rawDmg * 0.35));
      bot.armor -= absorb;
      hpDmg = rawDmg - absorb;
      absorbed = true;
    }

    bot.hp -= hpDmg;

    if (attackerName === 'YOU') {
      this.damageDealt += hpDmg;
      if (hitWorldPos) {
        const screen = this.projectToScreen(hitWorldPos);
        if (screen) {
          this.callbacks.onFloatingDamage({
            id: this.dmgCounter++,
            x: screen.x + (Math.random() - 0.5) * 18,
            y: screen.y - 10,
            amount: hpDmg,
            isHeadshot,
            isArmor: absorbed && !isHeadshot,
            createdAt: performance.now(),
          });
        }
      }
    }

    if (bot.hp <= 0 && bot.alive) {
      bot.alive = false;
      bot.operator.root.visible = false;
      this.spawnLootBox(`loot_${bot.id}`, bot.x, bot.z, false);

      if (attackerName === 'YOU') {
        this.kills += 1;
        if (isHeadshot) this.headshots += 1;
        this.eliminationBanner = `ELIMINATED ${bot.name.toUpperCase()}`;
        this.eliminationBannerTimer = 2.4;
        this.audio.playElimination();
      }

      this.pushKillFeed({
        killer: attackerName,
        victim: bot.name,
        weaponName,
        isHeadshot,
        isPlayerInvolved: attackerName === 'YOU',
      });
    }
  }

  private applyDamageToPlayer(
    rawDmg: number,
    attackerName: string,
    attackerX: number | null,
    attackerZ: number | null,
    weaponName: string,
  ): void {
    if (this.phase !== 'playing') return;

    let hpDmg = rawDmg;
    if (this.armor > 0) {
      const absorb = Math.min(this.armor, Math.round(rawDmg * 0.38));
      this.armor -= absorb;
      hpDmg = rawDmg - absorb;
    }

    this.hp = Math.max(0, this.hp - hpDmg);
    this.damageFlashOpacity = Math.min(0.85, this.damageFlashOpacity + 0.45);

    if (attackerX !== null && attackerZ !== null) {
      const dx = attackerX - this.playerX;
      const dz = attackerZ - this.playerZ;
      const worldAngle = Math.atan2(dx, dz);
      this.damageDirectionAngle = worldAngle - this.playerYaw;
    }

    if (this.hp <= 0 && !this.matchEndedReported) {
      this.eliminatedBy = attackerName;
      this.pushKillFeed({
        killer: attackerName,
        victim: 'YOU',
        weaponName,
        isHeadshot: false,
        isPlayerInvolved: true,
      });
      this.finishMatch(false);
    }
  }

  private pushKillFeed(entry: Omit<KillFeedItem, 'id' | 'timestamp'>): void {
    this.killFeed.unshift({
      ...entry,
      id: this.killFeedCounter++,
      timestamp: this.matchTime,
    });
    if (this.killFeed.length > 5) {
      this.killFeed.length = 5;
    }
    this.emitHud();
  }

  private finishMatch(victory: boolean): void {
    this.matchEndedReported = true;
    const aliveBots = this.bots.filter((b) => b.alive).length;
    this.placement = victory ? 1 : aliveBots + 1;
    this.phase = victory ? 'victory' : 'eliminated';
    this.mouseFireDown = false;
    this.mouseAimDown = false;
    this.touchInput.firing = false;
    this.exitPointerLock();
    this.emitHud();
    this.callbacks.onMatchEnd({
      victory,
      kills: this.kills,
      headshots: this.headshots,
      damage: this.damageDealt,
      placement: this.placement,
    });
  }

  private updateBots(dt: number): void {
    for (let i = 0; i < this.bots.length; i++) {
      const bot = this.bots[i];
      if (!bot.alive) continue;

      if (bot.state === 'in_plane') {
        continue;
      }

      if (bot.fireCooldown > 0) bot.fireCooldown -= dt;
      if (bot.recoilKick > 0) bot.recoilKick = Math.max(0, bot.recoilKick - dt * 3);

      // Parachuting down from the aeroplane toward target compound/gun area
      if (bot.state === 'parachuting') {
        const gdx = bot.glideTargetX - bot.x;
        const gdz = bot.glideTargetZ - bot.z;
        const gd = Math.hypot(gdx, gdz);
        if (gd > 1.5) {
          const glideSpd = Math.min(12.5, gd * 1.4);
          bot.x += (gdx / gd) * glideSpd * dt;
          bot.z += (gdz / gd) * glideSpd * dt;
          bot.yaw = Math.atan2(-gdx, -gdz);
        }
        const botGroundY = this.surfaceHeightAt(bot.x, bot.z, bot.y);
        bot.y = Math.max(botGroundY, bot.y - 10.5 * dt);
        if (bot.y <= botGroundY + 0.1) {
          bot.y = botGroundY;
          bot.state = 'grounded';
          bot.operator.parachuteGroup.visible = false;
        } else {
          bot.operator.parachuteGroup.visible = true;
          bot.operator.root.position.set(bot.x, bot.y, bot.z);
          bot.operator.root.rotation.y = bot.yaw + Math.PI;
          continue;
        }
      }
      bot.operator.parachuteGroup.visible = false;

      const cfg = bot.weaponId ? WEAPON_CATALOG[bot.weaponId] : null;
      if (cfg && bot.reloadTimer > 0) {
        bot.reloadTimer -= dt;
        if (bot.reloadTimer <= 0) {
          bot.ammo = cfg.magSize;
        }
      }

      // Storm damage if outside safe zone
      const distFromZone = Math.hypot(bot.x - this.zoneCenterX, bot.z - this.zoneCenterZ);
      if (distFromZone > this.zoneRadius) {
        bot.hp -= this.getZoneDamagePerSec() * 0.7 * dt;
        if (bot.hp <= 0) {
          bot.alive = false;
          bot.operator.root.visible = false;
          this.pushKillFeed({
            killer: 'Safe Zone',
            victim: bot.name,
            weaponName: 'Storm',
            isHeadshot: false,
            isPlayerInvolved: false,
          });
          continue;
        }
      }

      // If unarmed, physically run to and pick up the nearest gun (or crate/armor) on the island!
      let lootingTarget: LootDrop | null = null;
      if (!bot.weaponId) {
        let bestLootDist = 9999;
        for (const drop of this.lootDrops) {
          if (drop.collected) continue;
          if (drop.kind === 'gun' || drop.kind === 'crate') {
            const d = Math.hypot(drop.x - bot.x, drop.z - bot.z);
            if (d < bestLootDist) {
              bestLootDist = d;
              lootingTarget = drop;
            }
          }
        }

        if (lootingTarget && bestLootDist < 2.2) {
          lootingTarget.collected = true;
          lootingTarget.mesh.visible = false;
          const fallbackPool: WeaponId[] = ['scar', 'ak47', 'mp40', 'm1887', 'awm', 'm249'];
          const pickedId =
            lootingTarget.weaponId ||
            fallbackPool[i % fallbackPool.length];
          const pickedCfg = WEAPON_CATALOG[pickedId];
          bot.weaponId = pickedId;
          bot.ammo = pickedCfg.magSize;
          bot.operator.setWeapon(pickedId);
          if (lootingTarget.kind === 'crate') {
            bot.armor = Math.min(100, bot.armor + 45);
          }
        }
      } else if (bot.armor < 55) {
        // Opportunistic armor pickup while moving
        for (const drop of this.lootDrops) {
          if (!drop.collected && drop.kind === 'armor') {
            if (Math.hypot(drop.x - bot.x, drop.z - bot.z) < 2.0) {
              drop.collected = true;
              drop.mesh.visible = false;
              bot.armor = Math.min(100, bot.armor + 40);
              break;
            }
          }
        }
      }

      let moveX = 0;
      let moveZ = 0;

      if (!bot.weaponId) {
        if (lootingTarget) {
          const dx = lootingTarget.x - bot.x;
          const dz = lootingTarget.z - bot.z;
          const d = Math.hypot(dx, dz) || 1;
          bot.yaw = Math.atan2(-dx, -dz);
          moveX = (dx / d) * 6.4;
          moveZ = (dz / d) * 6.4;
        } else {
          // Rotate toward safe zone center and find a fresh gun drop if map was stripped
          const dx = this.zoneCenterX - bot.x;
          const dz = this.zoneCenterZ - bot.z;
          const d = Math.hypot(dx, dz) || 1;
          bot.yaw = Math.atan2(-dx, -dz);
          moveX = (dx / d) * 5.6;
          moveZ = (dz / d) * 5.6;
          if (this.matchTime > 18) {
            const fallbackPool: WeaponId[] = ['scar', 'ak47', 'mp40', 'm1887'];
            const pickedId = fallbackPool[i % fallbackPool.length];
            bot.weaponId = pickedId;
            bot.ammo = WEAPON_CATALOG[pickedId].magSize;
            bot.operator.setWeapon(pickedId);
          }
        }
      } else if (cfg) {
        // Armed bot: find nearest visible enemy (Player or another Bot)
        let enemyX = 0;
        let enemyY = 0;
        let enemyZ = 0;
        let enemyId = '';
        let bestDist = 56;

        if (this.phase === 'playing' && this.hp > 0) {
          const dPlayer = Math.hypot(this.playerX - bot.x, this.playerZ - bot.z);
          if (
            dPlayer < bestDist &&
            this.hasLineOfSight(
              bot.x,
              bot.y + 1.4,
              bot.z,
              this.playerX,
              this.playerY + 1.35,
              this.playerZ,
            )
          ) {
            bestDist = dPlayer;
            enemyX = this.playerX;
            enemyY = this.playerY + 1.35;
            enemyZ = this.playerZ;
            enemyId = 'player';
          }
        }

        for (let j = 0; j < this.bots.length; j++) {
          if (i === j) continue;
          const other = this.bots[j];
          if (!other.alive || other.state === 'in_plane') continue;
          const dBot = Math.hypot(other.x - bot.x, other.z - bot.z);
          if (
            dBot < bestDist &&
            this.hasLineOfSight(
              bot.x,
              bot.y + 1.4,
              bot.z,
              other.x,
              other.y + 1.35,
              other.z,
            )
          ) {
            bestDist = dBot;
            enemyX = other.x;
            enemyY = other.y + 1.35;
            enemyZ = other.z;
            enemyId = other.id;
          }
        }

        if (enemyId) {
          // Face enemy & strafe
          const dx = enemyX - bot.x;
          const dz = enemyZ - bot.z;
          bot.yaw = Math.atan2(-dx, -dz);

          bot.strafeTimer -= dt;
          if (bot.strafeTimer <= 0) {
            bot.strafeTimer = 0.9 + Math.random() * 1.4;
            bot.strafeDir = -bot.strafeDir;
          }

          const rightX = Math.cos(bot.yaw);
          const rightZ = -Math.sin(bot.yaw);
          const approach = bestDist > 26 ? 0.55 : bestDist < 10 ? -0.45 : 0;
          const fwdX = -Math.sin(bot.yaw);
          const fwdZ = -Math.cos(bot.yaw);

          moveX = (fwdX * approach + rightX * bot.strafeDir * 0.75) * 4.9;
          moveZ = (fwdZ * approach + rightZ * bot.strafeDir * 0.75) * 4.9;

          // Shoot burst at enemy
          if (bot.fireCooldown <= 0 && bot.reloadTimer <= 0) {
            if (bot.ammo <= 0) {
              bot.reloadTimer = cfg.reloadTime;
            } else {
              bot.ammo -= 1;
              bot.fireCooldown =
                (1 / cfg.fireRate) * (cfg.isAutomatic ? 1.85 : 1.35);
              bot.lastFiringTime = this.matchTime;
              bot.recoilKick = 0.25;

              const distToPlayer = Math.hypot(
                bot.x - this.playerX,
                bot.z - this.playerZ,
              );
              if (distToPlayer < 85) {
                this.audio.playGunshot(
                  cfg.id,
                  Math.max(0.08, 1 - distToPlayer / 85) * 0.45,
                );
              }

              // Tracer & Accuracy roll
              _vecA.set(bot.x, bot.y + 1.38, bot.z);
              const accuracy = Math.max(0.18, 0.58 - bestDist * 0.007);
              const hit = Math.random() < accuracy;
              const missJitter = hit ? 0.15 : 1.4;
              _vecB.set(
                enemyX + (Math.random() - 0.5) * missJitter,
                enemyY + (Math.random() - 0.5) * (missJitter * 0.6),
                enemyZ + (Math.random() - 0.5) * missJitter,
              );
              this.spawnTracer(_vecA, _vecB, 0xf87171);

              if (hit) {
                if (enemyId === 'player') {
                  const scaledDmg = Math.round(cfg.damage * 0.52);
                  this.applyDamageToPlayer(
                    scaledDmg,
                    bot.name,
                    bot.x,
                    bot.z,
                    cfg.name,
                  );
                } else {
                  const victim = this.bots.find((b) => b.id === enemyId);
                  if (victim && victim.alive) {
                    this.applyDamageToBot(
                      victim,
                      Math.round(cfg.damage * 0.65),
                      Math.random() < 0.15,
                      bot.name,
                      cfg.name,
                    );
                  }
                }
              }
            }
          }
        } else {
          // Patrol or rotate inward toward Safe Zone
          bot.waypointTimer -= dt;
          const outsideTarget = distFromZone > this.zoneRadius * 0.85;
          if (bot.waypointTimer <= 0 || outsideTarget) {
            bot.waypointTimer = 2.5 + Math.random() * 3.5;
            const ang = Math.random() * Math.PI * 2;
            const r = Math.random() * Math.max(10, this.zoneRadius * 0.72);
            bot.targetX = this.zoneCenterX + Math.cos(ang) * r;
            bot.targetZ = this.zoneCenterZ + Math.sin(ang) * r;
          }

          const dx = bot.targetX - bot.x;
          const dz = bot.targetZ - bot.z;
          const d = Math.hypot(dx, dz);
          if (d > 2) {
            bot.yaw = Math.atan2(-dx, -dz);
            const spd = outsideTarget ? 6.4 : 4.5;
            moveX = (dx / d) * spd;
            moveZ = (dz / d) * spd;
          }
        }
      }

      const resolved = this.resolveHorizontalCollision(
        bot.x + moveX * dt,
        bot.z + moveZ * dt,
        0.46,
        bot.y,
      );
      // If bot hit obstacle while patrolling, pick a fresh waypoint
      if (
        Math.hypot(resolved.x - bot.x, resolved.z - bot.z) < 0.01 &&
        Math.hypot(moveX, moveZ) > 1
      ) {
        bot.waypointTimer = 0;
      }
      bot.x = resolved.x;
      bot.z = resolved.z;
      bot.y = this.surfaceHeightAt(bot.x, bot.z, bot.y);

      // Animate human bot stride, knees, hip bob, and arm pose (swing arms naturally if unarmed)
      const spd = Math.hypot(moveX, moveZ);
      const botMoving = spd > 0.5;
      bot.animTime += dt * (botMoving ? 9.5 : 1.8);
      const legSwing = botMoving ? Math.sin(bot.animTime) * 0.54 : 0;
      bot.operator.leftLeg.rotation.x = legSwing;
      bot.operator.rightLeg.rotation.x = -legSwing;
      bot.operator.leftKnee.rotation.x = botMoving
        ? Math.max(0, -Math.sin(bot.animTime)) * 0.78
        : 0;
      bot.operator.rightKnee.rotation.x = botMoving
        ? Math.max(0, Math.sin(bot.animTime)) * 0.78
        : 0;
      bot.operator.hipsGroup.position.y =
        0.9 +
        (botMoving
          ? Math.abs(Math.sin(bot.animTime)) * 0.04
          : Math.sin(bot.animTime) * 0.008);
      if (bot.weaponId) {
        bot.operator.rightArm.rotation.x = -bot.recoilKick * 0.5;
        bot.operator.leftArm.rotation.x = 0;
      } else {
        bot.operator.rightArm.rotation.x = legSwing * 0.65;
        bot.operator.leftArm.rotation.x = -legSwing * 0.65;
      }
      bot.operator.root.position.set(bot.x, bot.y, bot.z);
      bot.operator.root.rotation.y = bot.yaw + Math.PI;
    }
  }

  private hasLineOfSight(
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
  ): boolean {
    if (!this.island) return true;
    _vecA.set(x1, y1, z1);
    _vecB.set(x2 - x1, y2 - y1, z2 - z1);
    const dist = _vecB.length();
    if (dist < 0.5) return true;
    _vecB.divideScalar(dist);
    _raycaster.set(_vecA, _vecB);
    _raycaster.far = dist - 0.5;
    const hits = _raycaster.intersectObjects(this.island.raycastObstacles, true);
    return !hits.some((h) => !h.object.userData?.isGlass);
  }

  private resolveHorizontalCollision(
    nx: number,
    nz: number,
    radius: number,
    entityY = 0,
  ): { x: number; z: number } {
    let x = nx;
    let z = nz;
    if (!this.island) return { x, z };

    for (const box of this.island.colliders) {
      if (entityY > box.maxY) continue;
      const closestX = Math.max(box.minX, Math.min(x, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          x += (dx / dist) * push;
          z += (dz / dist) * push;
        } else {
          // Inside box fallback push
          x += radius;
        }
      }
    }
    return { x, z };
  }

  private getZoneDamagePerSec(): number {
    return [4, 8, 14, 22][Math.min(3, this.zonePhase)];
  }

  private updateSafeZone(dt: number): void {
    const stage = ZONE_SCHEDULE[Math.min(ZONE_SCHEDULE.length - 1, this.zonePhase)];

    if (!this.zoneShrinking) {
      this.zoneTimer -= dt;
      if (this.zoneTimer <= 0) {
        this.zoneShrinking = true;
        this.zoneShrinkElapsed = 0;
        this.zoneStartRadius = this.zoneRadius;
        this.zoneStartX = this.zoneCenterX;
        this.zoneStartZ = this.zoneCenterZ;
        this.zoneTimer = stage.shrink;
      }
    } else {
      this.zoneShrinkElapsed += dt;
      const t = Math.min(1, this.zoneShrinkElapsed / stage.shrink);
      this.zoneRadius = THREE.MathUtils.lerp(this.zoneStartRadius, this.zoneTargetRadius, t);
      this.zoneCenterX = THREE.MathUtils.lerp(this.zoneStartX, this.zoneTargetX, t);
      this.zoneCenterZ = THREE.MathUtils.lerp(this.zoneStartZ, this.zoneTargetZ, t);
      this.zoneTimer = Math.max(0, stage.shrink - this.zoneShrinkElapsed);

      if (t >= 1) {
        this.zoneShrinking = false;
        if (this.zonePhase < ZONE_SCHEDULE.length - 1) {
          this.zonePhase += 1;
          const nextStage = ZONE_SCHEDULE[this.zonePhase];
          this.zoneTargetRadius = nextStage.targetRadius;
          const offsetMax = Math.max(0, (this.zoneRadius - nextStage.targetRadius) * 0.55);
          const ang = Math.random() * Math.PI * 2;
          this.zoneTargetX = this.zoneCenterX + Math.cos(ang) * offsetMax;
          this.zoneTargetZ = this.zoneCenterZ + Math.sin(ang) * offsetMax;
          this.zoneTimer = nextStage.wait;
        } else {
          this.zoneTimer = 30;
        }
      }
    }

    if (this.zoneBarrierMesh) {
      this.zoneBarrierMesh.position.set(this.zoneCenterX, 36, this.zoneCenterZ);
      this.zoneBarrierMesh.scale.set(this.zoneRadius, 1, this.zoneRadius);
    }

    // Player outside-zone storm tick
    if (this.phase === 'playing') {
      const dist = Math.hypot(this.playerX - this.zoneCenterX, this.playerZ - this.zoneCenterZ);
      if (dist > this.zoneRadius) {
        this.hp = Math.max(0, this.hp - this.getZoneDamagePerSec() * dt);
        this.damageFlashOpacity = Math.max(this.damageFlashOpacity, 0.25);
        if (this.hp <= 0 && !this.matchEndedReported) {
          this.eliminatedBy = 'Safe Zone Storm';
          this.finishMatch(false);
        }
      }
    }
  }

  private updateRedZone(dt: number): void {
    // Fade active explosion spheres
    for (let i = this.blastMeshes.length - 1; i >= 0; i--) {
      const b = this.blastMeshes[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.matchGroup.remove(b.mesh);
        b.mesh.geometry.dispose();
        (b.mesh.material as THREE.Material).dispose();
        this.blastMeshes.splice(i, 1);
      } else {
        const s = 1 + (1 - b.life / 0.45) * 2.2;
        b.mesh.scale.setScalar(s);
        (b.mesh.material as THREE.MeshBasicMaterial).opacity = (b.life / 0.45) * 0.7;
      }
    }

    this.redZoneTimer -= dt;
    if (this.redZonePhase === 'none') {
      if (this.redZoneRingMesh) this.redZoneRingMesh.visible = false;
      if (this.redZoneTimer <= 0) {
        this.redZonePhase = 'warning';
        const maxOff = Math.max(12, this.zoneRadius * 0.65);
        const ang = Math.random() * Math.PI * 2;
        const dist = Math.random() * maxOff;
        this.redZoneX = this.zoneCenterX + Math.cos(ang) * dist;
        this.redZoneZ = this.zoneCenterZ + Math.sin(ang) * dist;
        this.redZoneRadius = Math.min(34, Math.max(18, this.zoneRadius * 0.36));
        this.redZoneTimer = 9;
      }
      return;
    }

    if (this.redZoneRingMesh) {
      this.redZoneRingMesh.visible = true;
      this.redZoneRingMesh.position.set(
        this.redZoneX,
        groundHeightAt(this.redZoneX, this.redZoneZ) + 0.45,
        this.redZoneZ,
      );
      this.redZoneRingMesh.scale.set(this.redZoneRadius, 1, this.redZoneRadius);
      (this.redZoneRingMesh.material as THREE.MeshBasicMaterial).opacity =
        this.redZonePhase === 'active' ? 0.85 : 0.55;
    }

    if (this.redZonePhase === 'warning') {
      if (this.redZoneTimer <= 0) {
        this.redZonePhase = 'active';
        this.redZoneTimer = 8;
        this.redZoneStrikeCooldown = 0.4;
      }
    } else if (this.redZonePhase === 'active') {
      this.redZoneStrikeCooldown -= dt;
      if (this.redZoneStrikeCooldown <= 0) {
        this.redZoneStrikeCooldown = 0.85 + Math.random() * 0.5;
        const ang = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * this.redZoneRadius;
        const sx = this.redZoneX + Math.cos(ang) * r;
        const sz = this.redZoneZ + Math.sin(ang) * r;
        const sy = groundHeightAt(sx, sz);

        const blastGeo = new THREE.SphereGeometry(2.2, 12, 10);
        const blastMat = new THREE.MeshBasicMaterial({
          color: 0xf97316,
          transparent: true,
          opacity: 0.7,
          depthWrite: false,
        });
        const blast = new THREE.Mesh(blastGeo, blastMat);
        blast.position.set(sx, sy + 0.5, sz);
        this.matchGroup.add(blast);
        this.blastMeshes.push({ mesh: blast, life: 0.45 });

        if (this.phase === 'playing') {
          const dPlayer = Math.hypot(this.playerX - sx, this.playerZ - sz);
          if (dPlayer < 7.5) {
            this.applyDamageToPlayer(28, 'Red Zone Artillery', sx, sz, 'Air Strike');
          }
        }
        for (const bot of this.bots) {
          if (!bot.alive) continue;
          if (Math.hypot(bot.x - sx, bot.z - sz) < 7.5) {
            this.applyDamageToBot(bot, 42, false, 'Red Zone', 'Air Strike');
          }
        }
      }

      if (this.redZoneTimer <= 0) {
        this.redZonePhase = 'none';
        this.redZoneTimer = 11;
      }
    }
  }

  private updateShields(dt: number): void {
    for (let i = this.activeShields.length - 1; i >= 0; i--) {
      this.activeShields[i].life -= dt;
      if (this.activeShields[i].life <= 0) {
        this.removeShield(i);
      }
    }
  }

  private updateLoot(dt: number): void {
    this.nearbyLootLabel = null;
    this.nearbyGunDrop = null;
    this.nearbyMushroomDrop = null;
    this.nearbyActionKind = null;

    for (const drop of this.lootDrops) {
      if (drop.collected) continue;
      const pivot = drop.mesh.userData.itemPivot as THREE.Object3D | undefined;
      if (pivot) {
        pivot.rotation.y += dt * (drop.kind === 'mushroom' ? 0.8 : 1.4);
      } else {
        drop.mesh.rotation.y += dt * 0.9;
      }

      if (this.phase !== 'playing') continue;

      const d = Math.hypot(drop.x - this.playerX, drop.z - this.playerZ);
      if (d > 2.4) continue;

      if (drop.kind === 'mushroom') {
        if (!this.isEatingMushroom && this.ep < this.maxEp) {
          this.nearbyMushroomDrop = drop;
          this.nearbyLootLabel = 'Eat Mushroom (+65 EP)';
          this.nearbyActionKind = 'mushroom';
          if (this.autoPickup && d < 1.25 && !this.isHealing) {
            this.startEatingMushroom(drop);
          }
        }
        continue;
      }

      if (drop.kind === 'wall') {
        if (this.autoPickup && this.shields < 6) {
          drop.collected = true;
          drop.mesh.visible = false;
          this.shields += 1;
          this.audio.playShieldDeploy();
          this.showLootToast('Picked up Gloo Wall (+1)');
        }
        continue;
      }

      if (drop.kind === 'ammo') {
        if (!this.autoPickup) continue;
        let added = 0;
        for (const s of this.slots) {
          if (!s) continue;
          const cfg = WEAPON_CATALOG[s.weaponId];
          const prev = s.reserve;
          s.reserve = Math.min(cfg.reserveMax, s.reserve + Math.max(18, cfg.magSize));
          added += s.reserve - prev;
        }
        if (added > 0) {
          drop.collected = true;
          drop.mesh.visible = false;
          this.audio.playReload();
          this.showLootToast(`Picked up Ammo (+${added} Bullets)`);
        }
      } else if (drop.kind === 'medkit') {
        if (this.autoPickup && this.medkits < 6) {
          drop.collected = true;
          drop.mesh.visible = false;
          this.medkits += 1;
          this.audio.playHeal();
          this.showLootToast('Picked up Medkit (+1)');
        }
      } else if (drop.kind === 'armor') {
        if (this.autoPickup && this.armor < this.maxArmor) {
          drop.collected = true;
          drop.mesh.visible = false;
          this.armor = Math.min(this.maxArmor, this.armor + 45);
          this.audio.playShieldDeploy();
          this.showLootToast('Equipped Tactical Armor (+45)');
        }
      } else if (drop.kind === 'crate') {
        drop.collected = true;
        drop.mesh.visible = false;
        this.armor = Math.min(this.maxArmor, this.armor + (drop.isAirdrop ? 65 : 40));
        this.medkits = Math.min(6, this.medkits + 1);
        this.shields = Math.min(6, this.shields + 1);
        this.ep = Math.min(this.maxEp, this.ep + 35);
        for (const s of this.slots) {
          if (!s) continue;
          const cfg = WEAPON_CATALOG[s.weaponId];
          s.reserve = Math.min(cfg.reserveMax, s.reserve + cfg.magSize);
        }
        // Grant bonus crate weapon if an empty slot is available
        const emptyIdx = this.slots.findIndex((s) => s === null);
        if (emptyIdx !== -1 && drop.isAirdrop) {
          const rareIds: WeaponId[] = ['awm', 'm249', 'ak47'];
          const pick = rareIds.find((id) => !this.slots.some((s) => s?.weaponId === id));
          if (pick) {
            const cfg = WEAPON_CATALOG[pick];
            this.slots[emptyIdx] = {
              weaponId: pick,
              ammo: cfg.magSize,
              reserve: cfg.magSize * 2,
            };
            if (!this.slots[this.activeSlot]) {
              this.activeSlot = emptyIdx;
              this.playerOperator?.setWeapon(pick);
            }
            this.showLootToast(`Supply Drop: ${cfg.name} + Ammo & Gloo Wall`);
          } else {
            this.showLootToast('Supply Crate: Armor, Medkit, Gloo Wall & Bullets');
          }
        } else {
          this.showLootToast('Supply Crate: Armor, Medkit, Gloo Wall & Bullets');
        }
        this.audio.playHeal();
      } else if (drop.kind === 'gun' && drop.weaponId) {
        const cfg = WEAPON_CATALOG[drop.weaponId];
        const existingSlot = this.slots.find((s) => s?.weaponId === drop.weaponId);
        if (existingSlot) {
          if (this.autoPickup && existingSlot.reserve < cfg.reserveMax) {
            drop.collected = true;
            drop.mesh.visible = false;
            existingSlot.reserve = Math.min(
              cfg.reserveMax,
              existingSlot.reserve + cfg.magSize,
            );
            this.audio.playReload();
            this.showLootToast(`${cfg.name} Ammo (+${cfg.magSize} Bullets)`);
          }
        } else {
          const emptyIdx = this.slots.findIndex((s) => s === null);
          if (this.autoPickup && emptyIdx !== -1) {
            drop.collected = true;
            drop.mesh.visible = false;
            this.slots[emptyIdx] = {
              weaponId: drop.weaponId,
              ammo: cfg.magSize,
              reserve: cfg.magSize * 2,
            };
            if (!this.slots[this.activeSlot]) {
              this.activeSlot = emptyIdx;
              this.playerOperator?.setWeapon(drop.weaponId);
            }
            this.audio.playReload();
            this.showLootToast(`Picked up ${cfg.name} [Slot ${emptyIdx + 1}]`);
          } else {
            this.nearbyGunDrop = drop;
            this.nearbyLootLabel = emptyIdx !== -1 ? `Pick up ${cfg.name}` : `Swap for ${cfg.name}`;
            this.nearbyActionKind = 'gun';
          }
        }
      }
    }
  }

  private spawnTracer(from: THREE.Vector3, to: THREE.Vector3, colorHex: number): void {
    const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
    const mat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
    });
    const line = new THREE.Line(geo, mat);
    this.matchGroup.add(line);
    this.tracers.push({ line, life: 0.085, maxLife: 0.085 });
  }

  private updateTracers(dt: number): void {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.matchGroup.remove(t.line);
        t.line.geometry.dispose();
        (t.line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      } else {
        (t.line.material as THREE.LineBasicMaterial).opacity = t.life / t.maxLife;
      }
    }
  }

  private updateSunShadowAnchor(): void {
    if (!this.sunLight) return;
    this.sunLight.position.set(this.playerX + 42, this.playerY + 68, this.playerZ + 32);
    this.sunLight.target.position.set(this.playerX, this.playerY, this.playerZ);
  }

  private updateThirdPersonCamera(dt: number): void {
    const cfg = this.getActiveWeaponConfig();
    const isSniperScoped =
      this.phase === 'playing' && this.isAiming && cfg.isSniperScope;

    const effectiveYaw = this.playerYaw + this.recoilOffsetYaw;
    const effectivePitch = THREE.MathUtils.clamp(
      this.playerPitch + this.recoilOffsetPitch,
      -0.82,
      0.88,
    );

    const fwdX = -Math.sin(effectiveYaw);
    const fwdZ = -Math.cos(effectiveYaw);
    const rightX = Math.cos(effectiveYaw);
    const rightZ = -Math.sin(effectiveYaw);

    const crouchOffset = this.isCrouching ? -0.35 : 0;

    if (this.phase === 'plane') {
      const followDist = 25;
      const horizDist = followDist * Math.cos(effectivePitch);
      const vertOffset = -followDist * Math.sin(effectivePitch) + 5.2;
      const desiredX = this.planeX - fwdX * horizDist;
      const desiredY = Math.max(24, this.planeY + vertOffset);
      const desiredZ = this.planeZ - fwdZ * horizDist;

      this.camPosCurrent.x = THREE.MathUtils.damp(this.camPosCurrent.x, desiredX, 14, dt);
      this.camPosCurrent.y = THREE.MathUtils.damp(this.camPosCurrent.y, desiredY, 14, dt);
      this.camPosCurrent.z = THREE.MathUtils.damp(this.camPosCurrent.z, desiredZ, 14, dt);

      this.camLookCurrent.x = THREE.MathUtils.damp(
        this.camLookCurrent.x,
        this.planeX + fwdX * 6,
        18,
        dt,
      );
      this.camLookCurrent.y = THREE.MathUtils.damp(
        this.camLookCurrent.y,
        this.planeY - 4,
        18,
        dt,
      );
      this.camLookCurrent.z = THREE.MathUtils.damp(
        this.camLookCurrent.z,
        this.planeZ + fwdZ * 6,
        18,
        dt,
      );

      this.camera.position.copy(this.camPosCurrent);
      this.camera.lookAt(this.camLookCurrent);
    } else if (isSniperScoped) {
      // Eye-level sniper optic camera
      this.camPosCurrent.set(
        this.playerX + fwdX * 0.25,
        this.playerY + 1.56 + crouchOffset,
        this.playerZ + fwdZ * 0.25,
      );
      this.camLookCurrent.set(
        this.camPosCurrent.x + fwdX * Math.cos(effectivePitch) * 20,
        this.camPosCurrent.y + Math.sin(effectivePitch) * 20,
        this.camPosCurrent.z + fwdZ * Math.cos(effectivePitch) * 20,
      );
      this.camera.position.copy(this.camPosCurrent);
      this.camera.lookAt(this.camLookCurrent);
    } else {
      // Classic Free Fire over-the-shoulder TPS camera
      const shoulderRight = this.isAiming ? 0.56 : 0.72;
      const shoulderHeight =
        (this.phase === 'dropping' ? 2.1 : 1.62) + crouchOffset;
      const followDist =
        this.phase === 'dropping' ? 6.4 : this.isAiming ? 2.15 : 4.25;

      // Pivot at character's right shoulder
      const pivotX = this.playerX + rightX * shoulderRight;
      const pivotY = this.playerY + shoulderHeight;
      const pivotZ = this.playerZ + rightZ * shoulderRight;

      const horizDist = followDist * Math.cos(effectivePitch);
      const vertOffset = -followDist * Math.sin(effectivePitch) + 0.32;

      let desiredX = pivotX - fwdX * horizDist;
      let desiredY = pivotY + vertOffset;
      let desiredZ = pivotZ - fwdZ * horizDist;

      // Camera collision pull-in against solid walls & terrain (ignore transparent glass windows!)
      if (this.island) {
        _vecA.set(pivotX, pivotY, pivotZ);
        _vecB.set(desiredX - pivotX, desiredY - pivotY, desiredZ - pivotZ);
        const camLen = _vecB.length();
        if (camLen > 0.2) {
          _vecB.divideScalar(camLen);
          _raycaster.set(_vecA, _vecB);
          _raycaster.far = camLen;
          const hits = _raycaster.intersectObjects(this.island.raycastObstacles, true);
          const solidHit = hits.find((h) => !h.object.userData?.isGlass);
          if (solidHit && solidHit.distance < camLen) {
            const safeDist = Math.max(0.75, solidHit.distance - 0.28);
            desiredX = pivotX + _vecB.x * safeDist;
            desiredY = pivotY + _vecB.y * safeDist;
            desiredZ = pivotZ + _vecB.z * safeDist;
          }
        }
      }

      const minCamY = this.surfaceHeightAt(desiredX, desiredZ, this.playerY) + 0.45;
      if (desiredY < minCamY) desiredY = minCamY;

      this.camPosCurrent.x = THREE.MathUtils.damp(this.camPosCurrent.x, desiredX, 18, dt);
      this.camPosCurrent.y = THREE.MathUtils.damp(this.camPosCurrent.y, desiredY, 18, dt);
      this.camPosCurrent.z = THREE.MathUtils.damp(this.camPosCurrent.z, desiredZ, 18, dt);

      const lookDist = 28;
      const targetLookX = pivotX + fwdX * Math.cos(effectivePitch) * lookDist;
      const targetLookY = pivotY + Math.sin(effectivePitch) * lookDist;
      const targetLookZ = pivotZ + fwdZ * Math.cos(effectivePitch) * lookDist;

      this.camLookCurrent.x = THREE.MathUtils.damp(this.camLookCurrent.x, targetLookX, 22, dt);
      this.camLookCurrent.y = THREE.MathUtils.damp(this.camLookCurrent.y, targetLookY, 22, dt);
      this.camLookCurrent.z = THREE.MathUtils.damp(this.camLookCurrent.z, targetLookZ, 22, dt);

      this.camera.position.copy(this.camPosCurrent);
      this.camera.lookAt(this.camLookCurrent);
    }

    const targetFov =
      this.phase === 'plane' || this.phase === 'dropping'
        ? 74
        : this.isAiming
        ? cfg.adsFov
        : this.isSprinting
        ? 71
        : 65;

    if (Math.abs(this.camFovCurrent - targetFov) > 0.05) {
      this.camFovCurrent = THREE.MathUtils.damp(this.camFovCurrent, targetFov, 14, dt);
      this.camera.fov = this.camFovCurrent;
      this.camera.updateProjectionMatrix();
    }
  }

  private projectToScreen(pos: THREE.Vector3): { x: number; y: number } | null {
    _vecC.copy(pos).project(this.camera);
    if (_vecC.z > 1) return null;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    return {
      x: ((_vecC.x + 1) * 0.5) * w,
      y: ((-_vecC.y + 1) * 0.5) * h,
    };
  }

  private emitHud(): void {
    const cfg = this.getActiveWeaponConfig();
    const aliveBots = this.bots.filter((b) => b.alive).length;
    const blips: MinimapBlip[] = [];

    for (const b of this.bots) {
      if (!b.alive || b.state === 'in_plane') continue;
      const firing = this.matchTime - b.lastFiringTime < 1.1;
      const dist = Math.hypot(b.x - this.playerX, b.z - this.playerZ);
      if (firing || dist < 44) {
        blips.push({ x: b.x, z: b.z, type: 'enemy', firing });
      }
    }
    for (const l of this.lootDrops) {
      if (!l.collected) {
        blips.push({
          x: l.x,
          z: l.z,
          type: l.kind,
          firing: false,
          weaponId: l.weaponId,
          label: l.weaponId ? WEAPON_CATALOG[l.weaponId].name : undefined,
        });
      }
    }

    const distToZone = Math.hypot(
      this.playerX - this.zoneCenterX,
      this.playerZ - this.zoneCenterZ,
    );
    const groundY = groundHeightAt(this.playerX, this.playerZ);
    const armedSlot = this.slots[this.activeSlot];

    const spreadPx = armedSlot
      ? Math.round(
          (cfg.spread + (this.isSprinting ? 0.025 : 0)) *
            (this.isAiming ? cfg.adsSpreadMult : 1) *
            900 +
            this.weaponKick * 38,
        )
      : 8;

    this.callbacks.onHudUpdate({
      phase: this.phase,
      pointerLocked: this.pointerLocked,
      gender: this.gender,
      altitude: Math.max(0, Math.round(this.playerY - groundY)),
      planeX: this.planeX,
      planeZ: this.planeZ,
      planeYaw: this.planeYaw,
      planeStartX: this.planeStartX,
      planeStartZ: this.planeStartZ,
      planeEndX: this.planeEndX,
      planeEndZ: this.planeEndZ,
      planeProgress: this.planeProgress,
      targetDropName: this.targetDropName,
      targetDropDist: Math.round(
        Math.hypot(this.playerX - this.targetDropX, this.playerZ - this.targetDropZ),
      ),
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      ep: Math.floor(this.ep),
      maxEp: this.maxEp,
      armor: Math.ceil(this.armor),
      maxArmor: this.maxArmor,
      medkits: this.medkits,
      shields: this.shields,
      isHealing: this.isHealing,
      healProgress: this.isHealing
        ? 1 - Math.max(0, this.healTimer / this.healDuration)
        : 0,
      isEatingMushroom: this.isEatingMushroom,
      mushroomProgress: this.isEatingMushroom
        ? 1 - Math.max(0, this.mushroomTimer / this.mushroomDuration)
        : 0,
      isReloading: this.isReloading,
      reloadProgress: this.isReloading
        ? 1 - Math.max(0, this.reloadTimer / cfg.reloadTime)
        : 0,
      isAiming: this.isAiming,
      isSniperScoped:
        this.phase === 'playing' &&
        this.isAiming &&
        Boolean(armedSlot) &&
        cfg.isSniperScope,
      isCrouching: this.isCrouching,
      isSprinting: this.isSprinting,
      crosshairSpread: Math.max(6, Math.min(48, spreadPx)),
      activeSlot: this.activeSlot,
      slots: this.slots.map((s) => (s ? { ...s } : null)),
      aliveCount: aliveBots + (this.hp > 0 ? 1 : 0),
      totalSurvivors: this.bots.length + 1,
      kills: this.kills,
      damageDealt: Math.round(this.damageDealt),
      headshots: this.headshots,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      matchTime: this.matchTime,
      placement: this.placement,
      eliminatedBy: this.eliminatedBy,
      zonePhase: this.zonePhase + 1,
      zoneRadius: this.zoneRadius,
      zoneTargetRadius: this.zoneTargetRadius,
      zoneCenterX: this.zoneCenterX,
      zoneCenterZ: this.zoneCenterZ,
      zoneTargetX: this.zoneTargetX,
      zoneTargetZ: this.zoneTargetZ,
      zoneTimer: Math.ceil(this.zoneTimer),
      zoneShrinking: this.zoneShrinking,
      outsideZone: this.phase === 'playing' && distToZone > this.zoneRadius,
      zoneDamagePerSec: this.getZoneDamagePerSec(),
      redZonePhase: this.redZonePhase,
      redZoneX: this.redZoneX,
      redZoneZ: this.redZoneZ,
      redZoneRadius: this.redZoneRadius,
      redZoneTimer: Math.max(0, Math.ceil(this.redZoneTimer)),
      insideRedZone:
        this.phase === 'playing' &&
        this.redZonePhase !== 'none' &&
        Math.hypot(this.playerX - this.redZoneX, this.playerZ - this.redZoneZ) <=
          this.redZoneRadius,
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerYaw: this.playerYaw,
      nearbyLootLabel: this.nearbyLootLabel,
      nearbyActionKind: this.nearbyActionKind,
      lootToast: this.lootToast,
      minimapBlips: blips,
      killFeed: [...this.killFeed],
      damageDirectionAngle: this.damageDirectionAngle,
      damageFlashOpacity: this.damageFlashOpacity,
      hitConfirmCounter: this.hitConfirmCounter,
      hitConfirmHeadshot: this.hitConfirmHeadshot,
      eliminationBanner: this.eliminationBanner,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);

    if (this.renderer?.domElement) {
      const dom = this.renderer.domElement;
      dom.removeEventListener('mousedown', this.onMouseDown);
      dom.removeEventListener('wheel', this.onWheel);
      dom.removeEventListener('touchstart', this.onCanvasTouchStart);
      dom.removeEventListener('touchmove', this.onCanvasTouchMove);
      dom.removeEventListener('touchend', this.onCanvasTouchEnd);
      dom.removeEventListener('touchcancel', this.onCanvasTouchEnd);
      dom.removeEventListener('contextmenu', this.onContextMenu);
      dom.removeEventListener('webglcontextlost', this.onContextLost);
      dom.removeEventListener('webglcontextrestored', this.onContextRestored);
    }

    this.cleanupMatchEntities();
    this.island?.dispose();
    this.textures?.dispose();
    this.renderer?.dispose();
    if (this.renderer?.domElement?.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
