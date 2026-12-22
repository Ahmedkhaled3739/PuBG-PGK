import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { gameAudio } from './audio';
import {
  BOT_NAMES,
  MAPS,
  PLAYER_EYE_HEIGHT,
  PLAYER_RADIUS,
  WEAPONS,
  buildWorldLayoutForMap,
  groundHeightAt,
  rayHitsObstacle,
  resolveWorldCollisions,
  type WorldLayout,
} from './config';
import {
  buildBiomeEnvironment,
  buildOperatorModel,
  type BuiltWorldHandle,
  type OperatorRig,
} from './models';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import type {
  BotDifficulty,
  CombatantSnapshot,
  GameMode,
  HudSnapshot,
  KillFeedEntry,
  LootItemState,
  MapId,
  MatchResultSummary,
  SkinId,
  WeaponId,
  WowObstacleItem,
  ZoneState,
} from './types';

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _ndcCenter = new THREE.Vector2(0, 0);

type BotState = 'roam' | 'loot' | 'engage' | 'cover' | 'heal' | 'zone';

interface LocalActor {
  id: string;
  name: string;
  isBot: boolean;
  isRemoteHuman: boolean;
  skinId: SkinId;
  weaponId: WeaponId;
  x: number;
  y: number;
  z: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  yaw: number;
  targetYaw: number;
  pitch: number;
  hp: number;
  maxHp: number;
  armor: number;
  alive: boolean;
  crouching: boolean;
  firing: boolean;
  speed: number;
  kills: number;
  rig: OperatorRig;
  flashTimer: number;
  muzzleTimer: number;
  recoilVis: number;
  // Advanced tactical AI state
  aiState: BotState;
  aiThinkTimer: number;
  aiFireCooldown: number;
  aiMoveAngle: number;
  aiStrafeDir: number;
  aiBurstLeft: number;
  aiHealTimer: number;
  aiMedkits: number;
  aiCoverX: number;
  aiCoverZ: number;
  aiAlertX: number | null;
  aiAlertZ: number | null;
  aiAlertTimer: number;
}

interface LootMeshItem extends LootItemState {
  group: THREE.Group;
  beacon?: THREE.Mesh;
}

interface TracerBeam {
  line: THREE.Line;
  life: number;
  maxLife: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onMatchEnd: (summary: MatchResultSummary) => void;
  onPauseChange: (paused: boolean) => void;
  onOnlinePlayerState?: (state: {
    x: number;
    z: number;
    yaw: number;
    pitch: number;
    crouching: boolean;
    firing: boolean;
    weaponId: WeaponId;
    speed: number;
  }) => void;
  onOnlineShoot?: (targetId: string | null, headshot: boolean) => void;
  onOnlineHeal?: () => void;
  onOnlinePickup?: (lootId: string) => void;
}

export class GameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private textures: ProceduralTextureSet;
  private worldHandle: BuiltWorldHandle;
  private isSoftwareGl: boolean;

  private activeMapId: MapId = 'erangel';
  private activeMapDisplayName = 'إرانغل';
  private activeLayout: WorldLayout;

  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private hudEmitTimer = 0;
  private netEmitTimer = 0;
  private footstepTimer = 0;
  private hitstopTimer = 0;

  private viewMode: 'showcase' | 'lobby' | 'playing' = 'showcase';
  private matchMode: GameMode = 'offline';
  private difficulty: BotDifficulty = 'normal';
  private paused = false;
  private matchActive = false;
  private matchElapsed = 0;
  private totalCount = 16;

  private playerId = 'local_player';
  private playerName = 'مقاتل_01';
  private playerSkin: SkinId = 'desert';
  private playerRig: OperatorRig;
  private playerX = 0;
  private playerY = 1;
  private playerZ = 6;
  private playerVelY = 0;
  private playerGrounded = true;
  private playerYaw = Math.PI;
  private playerPitch = 0.08;
  private playerHp = 100;
  private playerMaxHp = 100;
  private playerArmor = 40;
  private playerAlive = true;
  private playerKills = 0;
  private playerDamage = 0;
  private playerSpeed = 0;
  private playerCrouching = false;

  private slot1Weapon: WeaponId = 'm416';
  private slot2Weapon: WeaponId = 'ak47';
  private activeSlot: 1 | 2 = 1;
  private ammoMap: Record<WeaponId, { mag: number; reserve: number }> = {
    m416: { mag: 30, reserve: 150 },
    ak47: { mag: 30, reserve: 120 },
    mp5: { mag: 35, reserve: 180 },
    awm: { mag: 5, reserve: 25 },
  };
  private fireCooldown = 0;
  private reloading = false;
  private reloadTimer = 0;
  private medkits = 2;
  private healing = false;
  private healTimer = 0;
  private muzzleTimer = 0;
  private recoilKick = 0;
  private shakeAmt = 0;
  private adsActive = false;
  private hitMarker: 'none' | 'body' | 'head' | 'kill' = 'none';
  private hitMarkerTimer = 0;
  private damageDir: number | null = null;
  private damageDirTimer = 0;

  private lobbyYaw = 0.35;
  private lobbyDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerLocked = false;
  private lookDragging = false;

  private keys = new Set<string>();
  private fireHeld = false;
  private touchMoveX = 0;
  private touchMoveY = 0;

  private actors = new Map<string, LocalActor>();
  private lootItems: LootMeshItem[] = [];
  private tracers: TracerBeam[] = [];
  private particles: Particle[] = [];
  private particleGeo: THREE.BoxGeometry;
  private killFeed: KillFeedEntry[] = [];
  private muzzleLight: THREE.PointLight;
  private zone: ZoneState = {
    centerX: 0,
    centerZ: 0,
    radius: 105,
    targetCenterX: 0,
    targetCenterZ: 0,
    targetRadius: 58,
    phase: 1,
    timer: 22,
    shrinking: false,
    damagePerSec: 3,
  };
  private onlineRoomCode: string | null = null;
  private onlineStatus: HudSnapshot['onlineStatus'] = 'idle';
  private onlinePlayersCount = 0;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight
    );
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.15,
      580
    );

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.hemiLight = new THREE.HemisphereLight(0x8fb8de, 0x7d6b4e, 0.9);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe8bd, 2.25);
    this.sunLight.position.set(68, 86, -54);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 260;
    const d = 98;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);

    const rim = new THREE.DirectionalLight(0x6da6d9, 0.52);
    rim.position.set(-55, 32, 65);
    this.scene.add(rim);

    this.muzzleLight = new THREE.PointLight(0xffb84d, 0, 12, 2);
    this.scene.add(this.muzzleLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso, MAPS.erangel);
    this.activeLayout = buildWorldLayoutForMap('erangel');
    this.worldHandle = buildBiomeEnvironment(
      this.scene,
      'erangel',
      this.activeLayout,
      this.textures,
      this.sunLight,
      this.hemiLight
    );

    this.playerRig = buildOperatorModel(this.playerSkin, this.slot1Weapon, this.textures);
    const padY = groundHeightAt(0, 6, 'erangel') + 0.2;
    this.playerX = 0;
    this.playerZ = 6;
    this.playerY = padY;
    this.playerRig.root.position.set(0, padY, 6);
    this.scene.add(this.playerRig.root);

    this.particleGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.lastTime = performance.now();
    this.tick();
  }

  public getActiveLayout(): WorldLayout {
    return this.activeLayout;
  }

  public setMap(mapId: MapId, customObstacles?: WowObstacleItem[], customName?: string): void {
    const isCustom = Boolean(customObstacles && customObstacles.length > 0);
    if (!isCustom && this.activeMapId === mapId && this.activeMapDisplayName === MAPS[mapId].arabicName) {
      return;
    }
    this.activeMapId = mapId;
    this.activeMapDisplayName = customName || MAPS[mapId].arabicName;
    this.activeLayout = buildWorldLayoutForMap(mapId, customObstacles);
    this.worldHandle.dispose();
    this.worldHandle = buildBiomeEnvironment(
      this.scene,
      mapId,
      this.activeLayout,
      this.textures,
      this.sunLight,
      this.hemiLight
    );
    const padY = groundHeightAt(0, 6, mapId) + 0.2;
    if (this.viewMode !== 'playing') {
      this.playerY = padY;
      this.playerRig.root.position.set(0, padY, 6);
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('mousedown', this.onMouseDown);
    document.addEventListener('mouseup', this.onMouseUp);
    document.addEventListener('contextmenu', this.onContextMenu);
  }

  private onResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onWindowBlur = (): void => {
    this.keys.clear();
    this.fireHeld = false;
    this.adsActive = false;
    this.lookDragging = false;
    this.lobbyDragging = false;
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (!this.pointerLocked) this.fireHeld = false;
    this.emitHud();
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (this.viewMode === 'playing' && !this.paused) e.preventDefault();
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.viewMode !== 'playing') return;
    if (e.code === 'Escape') {
      this.togglePause();
      return;
    }
    if (this.paused) return;
    this.keys.add(e.code);

    if (e.code === 'Space' && this.playerGrounded && this.playerAlive) {
      this.playerVelY = 7.5;
      this.playerGrounded = false;
    } else if (e.code === 'KeyC') {
      this.playerCrouching = !this.playerCrouching;
    } else if (e.code === 'KeyR') {
      this.startReload();
    } else if (e.code === 'Digit1') {
      this.switchSlot(1);
    } else if (e.code === 'Digit2') {
      this.switchSlot(2);
    } else if (e.code === 'Digit3' || e.code === 'KeyH') {
      this.startHeal();
    } else if (e.code === 'KeyE' || e.code === 'KeyF') {
      this.tryPickupNearestLoot();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onMouseDown = (e: MouseEvent): void => {
    gameAudio.unlock();
    const target = e.target as HTMLElement;
    if (target.closest('button, input, select, textarea, [data-ui-interactive="true"]')) return;

    if (this.viewMode === 'lobby') {
      this.lobbyDragging = true;
      this.lastPointerX = e.clientX;
      return;
    }
    if (this.viewMode === 'playing' && !this.paused && this.playerAlive) {
      if (!this.pointerLocked) {
        try {
          this.renderer.domElement.requestPointerLock?.();
        } catch {
          // fallback drag look
        }
        this.lookDragging = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
      if (e.button === 0) this.fireHeld = true;
      else if (e.button === 2) this.adsActive = true;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    this.lobbyDragging = false;
    this.lookDragging = false;
    if (e.button === 0) this.fireHeld = false;
    if (e.button === 2) this.adsActive = false;
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.viewMode === 'lobby' && this.lobbyDragging) {
      const dx = e.clientX - this.lastPointerX;
      this.lastPointerX = e.clientX;
      this.lobbyYaw += dx * 0.01;
      return;
    }
    if (this.viewMode === 'playing' && !this.paused && this.playerAlive) {
      const sens = this.adsActive ? 0.0014 : 0.0024;
      if (this.pointerLocked) {
        this.playerYaw -= e.movementX * sens;
        this.playerPitch = Math.max(-0.55, Math.min(0.68, this.playerPitch - e.movementY * sens));
      } else if (this.lookDragging) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.playerYaw -= dx * sens * 1.4;
        this.playerPitch = Math.max(-0.55, Math.min(0.68, this.playerPitch - dy * sens * 1.4));
      }
    }
  };

  public setShowcaseMode(mode: 'showcase' | 'lobby'): void {
    this.viewMode = mode;
    this.matchActive = false;
    this.paused = false;
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock();
      } catch {
        // ignore
      }
    }
    this.clearDynamicEntities();
    this.playerRig.root.visible = true;
    const padY = groundHeightAt(0, 6, this.activeMapId) + 0.2;
    this.playerX = 0;
    this.playerZ = 6;
    this.playerY = padY;
    this.playerRig.root.position.set(0, padY, 6);
    this.playerRig.root.rotation.set(0, this.lobbyYaw, 0);
    this.playerRig.setWeapon(this.slot1Weapon);
    this.playerRig.setSkin(this.playerSkin);
  }

  public setPlayerIdentity(name: string, skinId: SkinId, weaponId: WeaponId): void {
    this.playerName = name;
    this.playerSkin = skinId;
    this.slot1Weapon = weaponId;
    this.slot2Weapon = weaponId === 'awm' ? 'mp5' : weaponId === 'ak47' ? 'm416' : 'ak47';
    this.playerRig.setSkin(skinId);
    this.playerRig.setWeapon(weaponId);
  }

  public setOnlineMeta(code: string | null, status: HudSnapshot['onlineStatus'], count: number): void {
    this.onlineRoomCode = code;
    this.onlineStatus = status;
    this.onlinePlayersCount = count;
  }

  public setTouchMove(dx: number, dy: number): void {
    this.touchMoveX = Math.max(-1, Math.min(1, dx));
    this.touchMoveY = Math.max(-1, Math.min(1, dy));
  }

  public setTouchLook(dx: number, dy: number): void {
    this.playerYaw -= dx * 0.0055;
    this.playerPitch = Math.max(-0.55, Math.min(0.68, this.playerPitch - dy * 0.0045));
  }

  public setFireHeld(held: boolean): void {
    gameAudio.unlock();
    this.fireHeld = held;
  }

  public toggleAds(): void {
    this.adsActive = !this.adsActive;
  }

  public triggerReload(): void {
    this.startReload();
  }

  public triggerHeal(): void {
    this.startHeal();
  }

  public triggerJump(): void {
    if (this.playerGrounded && this.playerAlive) {
      this.playerVelY = 7.5;
      this.playerGrounded = false;
    }
  }

  public toggleCrouch(): void {
    this.playerCrouching = !this.playerCrouching;
  }

  public togglePause(): void {
    if (this.viewMode !== 'playing') return;
    this.paused = !this.paused;
    if (this.paused) {
      this.keys.clear();
      this.fireHeld = false;
      this.adsActive = false;
      if (document.pointerLockElement) {
        try {
          document.exitPointerLock();
        } catch {
          // ignore
        }
      }
    }
    this.callbacks.onPauseChange(this.paused);
    this.emitHud();
  }

  public resumeGame(): void {
    if (!this.paused) return;
    this.paused = false;
    this.callbacks.onPauseChange(false);
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // ignore
    }
    this.emitHud();
  }

  public switchSlot(slot: 1 | 2): void {
    if (this.activeSlot === slot) return;
    this.activeSlot = slot;
    this.reloading = false;
    this.playerRig.setWeapon(this.getActiveWeaponId());
    gameAudio.playReload();
  }

  public getActiveWeaponId(): WeaponId {
    return this.activeSlot === 1 ? this.slot1Weapon : this.slot2Weapon;
  }

  public startOfflineMatch(
    difficulty: BotDifficulty,
    mode: 'offline' | 'wow' = 'offline',
    botCount = 15
  ): void {
    gameAudio.unlock();
    this.clearDynamicEntities();
    this.matchMode = mode;
    this.difficulty = difficulty;
    this.viewMode = 'playing';
    this.paused = false;
    this.matchActive = true;
    this.matchElapsed = 0;
    this.playerId = 'local_player';
    this.resetPlayerStats();

    const sp = this.activeLayout.spawnPoints[0];
    this.playerX = sp.x;
    this.playerZ = sp.z;
    this.playerY = groundHeightAt(sp.x, sp.z, this.activeMapId);
    this.playerYaw = Math.atan2(-sp.x, -sp.z);
    this.playerPitch = 0.02;
    this.playerRig.setSkin(this.playerSkin);
    this.playerRig.setWeapon(this.getActiveWeaponId());
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);

    const mapR = MAPS[this.activeMapId].worldRadius;
    const zAngle = Math.random() * Math.PI * 2;
    const zDist = 8 + Math.random() * 16;
    this.zone = {
      centerX: 0,
      centerZ: 0,
      radius: mapR,
      targetCenterX: Math.cos(zAngle) * zDist,
      targetCenterZ: Math.sin(zAngle) * zDist,
      targetRadius: mapR * 0.55,
      phase: 1,
      timer: 20,
      shrinking: false,
      damagePerSec: 3,
    };

    const skins: SkinId[] = ['desert', 'jungle', 'shadow', 'crimson', 'arctic', 'gold'];
    const weapons: WeaponId[] = ['m416', 'ak47', 'mp5', 'awm'];
    for (let i = 0; i < botCount; i++) {
      const bsp = this.activeLayout.spawnPoints[(i + 1) % this.activeLayout.spawnPoints.length];
      const by = groundHeightAt(bsp.x, bsp.z, this.activeMapId);
      const id = `bot_${i}`;
      const skinId = skins[i % skins.length];
      const weaponId = i % 5 === 0 ? 'awm' : weapons[i % 3];
      const rig = buildOperatorModel(skinId, weaponId, this.textures, id);
      rig.root.position.set(bsp.x, by, bsp.z);
      this.scene.add(rig.root);

      this.actors.set(id, {
        id,
        name: BOT_NAMES[i % BOT_NAMES.length],
        isBot: true,
        isRemoteHuman: false,
        skinId,
        weaponId,
        x: bsp.x,
        y: by,
        z: bsp.z,
        targetX: bsp.x,
        targetY: by,
        targetZ: bsp.z,
        yaw: Math.atan2(-bsp.x, -bsp.z),
        targetYaw: Math.atan2(-bsp.x, -bsp.z),
        pitch: 0,
        hp: 100,
        maxHp: 100,
        armor: difficulty === 'hard' ? 75 : difficulty === 'normal' ? 40 : 15,
        alive: true,
        crouching: false,
        firing: false,
        speed: 0,
        kills: 0,
        rig,
        flashTimer: 0,
        muzzleTimer: 0,
        recoilVis: 0,
        aiState: 'roam',
        aiThinkTimer: 0.4 + Math.random() * 1.3,
        aiFireCooldown: 0.6 + Math.random() * 0.9,
        aiMoveAngle: Math.random() * Math.PI * 2,
        aiStrafeDir: Math.random() < 0.5 ? 1 : -1,
        aiBurstLeft: 0,
        aiHealTimer: 0,
        aiMedkits: difficulty === 'hard' ? 3 : 2,
        aiCoverX: bsp.x,
        aiCoverZ: bsp.z,
        aiAlertX: null,
        aiAlertZ: null,
        aiAlertTimer: 0,
      });
    }

    this.totalCount = this.actors.size + 1;
    this.spawnLootCrates(
      this.activeLayout.lootSpawns.map((s, i) => ({
        id: `loot_${i}`,
        x: s.x,
        z: s.z,
        kind: s.isAirdrop ? 'weapon' : i % 3 === 0 ? 'medkit' : i % 3 === 1 ? 'armor' : 'ammo',
        weaponId: s.isAirdrop ? (i % 2 === 0 ? 'awm' : 'ak47') : undefined,
        pickedUp: false,
        isAirdrop: Boolean(s.isAirdrop),
      }))
    );

    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // drag fallback
    }
    this.emitHud();
  }

  public startOnlineMatch(
    myId: string,
    mapId: MapId,
    zone: ZoneState,
    loot: LootItemState[],
    actors: CombatantSnapshot[]
  ): void {
    gameAudio.unlock();
    this.setMap(mapId);
    this.clearDynamicEntities();
    this.matchMode = 'online';
    this.viewMode = 'playing';
    this.paused = false;
    this.matchActive = true;
    this.matchElapsed = 0;
    this.playerId = myId;
    this.zone = { ...zone };
    this.resetPlayerStats();

    const me = actors.find((a) => a.id === myId);
    if (me) {
      this.playerX = me.x;
      this.playerY = me.y;
      this.playerZ = me.z;
      this.playerYaw = Math.atan2(-me.x, -me.z);
      this.playerHp = me.hp;
      this.playerArmor = me.armor;
      this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    }

    this.totalCount = actors.length;
    this.syncOnlineActors(actors);
    this.spawnLootCrates(loot);
    this.onlineStatus = 'active';
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // ignore
    }
    this.emitHud();
  }

  public syncOnlineActors(snapshots: CombatantSnapshot[], zone?: ZoneState): void {
    if (zone) this.zone = { ...zone };
    for (const s of snapshots) {
      if (s.id === this.playerId) {
        this.playerKills = s.kills;
        if (!s.alive && this.playerAlive) this.playerAlive = false;
        continue;
      }
      const existing = this.actors.get(s.id);
      if (!existing) {
        const rig = buildOperatorModel(s.skinId, s.weaponId, this.textures, s.id);
        rig.root.position.set(s.x, s.y, s.z);
        this.scene.add(rig.root);
        this.actors.set(s.id, {
          id: s.id,
          name: s.name,
          isBot: s.isBot,
          isRemoteHuman: !s.isBot,
          skinId: s.skinId,
          weaponId: s.weaponId,
          x: s.x,
          y: s.y,
          z: s.z,
          targetX: s.x,
          targetY: s.y,
          targetZ: s.z,
          yaw: s.yaw,
          targetYaw: s.yaw,
          pitch: s.pitch,
          hp: s.hp,
          maxHp: s.maxHp,
          armor: s.armor,
          alive: s.alive,
          crouching: s.crouching,
          firing: s.firing,
          speed: s.speed,
          kills: s.kills,
          rig,
          flashTimer: 0,
          muzzleTimer: 0,
          recoilVis: 0,
          aiState: 'roam',
          aiThinkTimer: 0,
          aiFireCooldown: 0,
          aiMoveAngle: 0,
          aiStrafeDir: 1,
          aiBurstLeft: 0,
          aiHealTimer: 0,
          aiMedkits: 0,
          aiCoverX: s.x,
          aiCoverZ: s.z,
          aiAlertX: null,
          aiAlertZ: null,
          aiAlertTimer: 0,
        });
      } else {
        existing.targetX = s.x;
        existing.targetY = s.y;
        existing.targetZ = s.z;
        existing.targetYaw = s.yaw;
        existing.hp = s.hp;
        existing.armor = s.armor;
        existing.crouching = s.crouching;
        existing.speed = s.speed;
        existing.kills = s.kills;
        if (s.firing && !existing.firing) {
          existing.muzzleTimer = 0.08;
          existing.recoilVis = 1;
          const dist = Math.hypot(s.x - this.playerX, s.z - this.playerZ);
          if (dist < 85) gameAudio.playShot(s.weaponId, Math.max(0.08, 1 - dist / 90) * 0.55);
        }
        existing.firing = s.firing;
        existing.rig.setWeapon(s.weaponId);
        existing.rig.setSkin(s.skinId);
        if (!s.alive && existing.alive) {
          existing.alive = false;
          existing.rig.root.visible = false;
        }
      }
    }
  }

  public applyOnlineHurt(hp: number, armor: number, fromX: number | null, fromZ: number | null): void {
    if (hp < this.playerHp) {
      this.shakeAmt = Math.min(0.45, this.shakeAmt + 0.14);
      if (fromX !== null && fromZ !== null) {
        this.damageDir = Math.atan2(fromX - this.playerX, fromZ - this.playerZ) - this.playerYaw;
        this.damageDirTimer = 0.9;
      }
    }
    this.playerHp = hp;
    this.playerArmor = armor;
  }

  public applyOnlineHitConfirm(damage: number, headshot: boolean, killed: boolean): void {
    this.playerDamage += damage;
    this.hitMarker = killed ? 'kill' : headshot ? 'head' : 'body';
    this.hitMarkerTimer = killed ? 0.36 : 0.18;
    if (killed) {
      gameAudio.playKill();
      this.hitstopTimer = 0.045;
    } else {
      gameAudio.playHit(headshot);
    }
  }

  public applyOnlineKill(victimId: string, entry: KillFeedEntry, placement: number): void {
    this.killFeed = [
      { ...entry, isPlayerInvolved: entry.killer === this.playerName || entry.victim === this.playerName },
      ...this.killFeed,
    ].slice(0, 5);
    if (victimId === this.playerId) {
      this.playerAlive = false;
      this.finishMatch(false, placement);
    }
  }

  public applyOnlineLootPicked(lootId: string): void {
    const item = this.lootItems.find((l) => l.id === lootId);
    if (item && !item.pickedUp) {
      item.pickedUp = true;
      item.group.visible = false;
      if (item.beacon) item.beacon.visible = false;
    }
  }

  public applyOnlineMatchEnd(winnerId: string | null): void {
    if (!this.matchActive) return;
    if (winnerId === this.playerId) this.finishMatch(true, 1);
    else if (this.playerAlive) {
      this.finishMatch(false, Array.from(this.actors.values()).filter((a) => a.alive).length + 1);
    }
  }

  private resetPlayerStats(): void {
    this.playerHp = 100;
    this.playerMaxHp = 100;
    this.playerArmor = 40;
    this.playerAlive = true;
    this.playerKills = 0;
    this.playerDamage = 0;
    this.playerCrouching = false;
    this.playerVelY = 0;
    this.playerGrounded = true;
    this.activeSlot = 1;
    this.medkits = 2;
    this.healing = false;
    this.reloading = false;
    this.killFeed = [];
    this.hitMarker = 'none';
    this.adsActive = false;
    this.ammoMap = {
      m416: { mag: WEAPONS.m416.magSize, reserve: WEAPONS.m416.reserveAmmo },
      ak47: { mag: WEAPONS.ak47.magSize, reserve: WEAPONS.ak47.reserveAmmo },
      mp5: { mag: WEAPONS.mp5.magSize, reserve: WEAPONS.mp5.reserveAmmo },
      awm: { mag: WEAPONS.awm.magSize, reserve: WEAPONS.awm.reserveAmmo },
    };
  }

  private clearDynamicEntities(): void {
    for (const actor of this.actors.values()) this.scene.remove(actor.rig.root);
    this.actors.clear();
    for (const l of this.lootItems) {
      this.scene.remove(l.group);
      if (l.beacon) this.scene.remove(l.beacon);
    }
    this.lootItems = [];
    for (const t of this.tracers) {
      this.scene.remove(t.line);
      t.line.geometry.dispose();
    }
    this.tracers = [];
    for (const p of this.particles) this.scene.remove(p.mesh);
    this.particles = [];
  }

  private spawnLootCrates(list: LootItemState[]): void {
    for (const item of list) {
      const y = groundHeightAt(item.x, item.z, this.activeMapId);
      const group = new THREE.Group();
      group.position.set(item.x, y, item.z);

      const boxColor = item.isAirdrop
        ? 0xb82b2e
        : item.kind === 'medkit'
        ? 0x22a355
        : item.kind === 'armor'
        ? 0x2c8ec2
        : 0xc28a27;

      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(item.isAirdrop ? 1.55 : 0.9, item.isAirdrop ? 1.2 : 0.52, item.isAirdrop ? 1.55 : 0.72),
        new THREE.MeshStandardMaterial({ color: boxColor, roughness: 0.48, metalness: 0.35 })
      );
      crate.position.y = item.isAirdrop ? 0.6 : 0.26;
      crate.castShadow = true;
      group.add(crate);

      const strap = new THREE.Mesh(
        new THREE.BoxGeometry(item.isAirdrop ? 1.62 : 0.95, 0.14, item.isAirdrop ? 0.32 : 0.18),
        new THREE.MeshStandardMaterial({ color: item.isAirdrop ? 0x1e3a8a : 0xe5e5e5, roughness: 0.42 })
      );
      strap.position.y = item.isAirdrop ? 0.92 : 0.42;
      group.add(strap);

      let beacon: THREE.Mesh | undefined;
      if (item.isAirdrop) {
        beacon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.38, 44, 10, 1, true),
          new THREE.MeshBasicMaterial({
            color: 0xff5a36,
            transparent: true,
            opacity: 0.2,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        beacon.position.set(item.x, y + 22, item.z);
        this.scene.add(beacon);
      }
      this.scene.add(group);
      this.lootItems.push({ ...item, group, beacon });
    }
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, color = 0xffe49c): void {
    const geo = new THREE.BufferGeometry().setFromPoints([start.clone(), end.clone()]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0.08, maxLife: 0.08 });
  }

  private spawnBurst(pos: THREE.Vector3, color: number, count: number): void {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.copy(pos);
      const speed = 2.2 + Math.random() * 5.2;
      const a = Math.random() * Math.PI * 2;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: Math.cos(a) * speed,
        vy: 1.8 + Math.random() * 4.5,
        vz: Math.sin(a) * speed,
        life: 0.28 + Math.random() * 0.2,
        maxLife: 0.48,
      });
    }
  }

  private startReload(): void {
    if (this.reloading || !this.playerAlive) return;
    const wId = this.getActiveWeaponId();
    const spec = WEAPONS[wId];
    const ammo = this.ammoMap[wId];
    if (ammo.mag >= spec.magSize || ammo.reserve <= 0) return;
    this.reloading = true;
    this.reloadTimer = spec.reloadTime;
    this.healing = false;
    gameAudio.playReload();
  }

  private startHeal(): void {
    if (this.healing || this.medkits <= 0 || this.playerHp >= this.playerMaxHp || !this.playerAlive) return;
    this.healing = true;
    this.healTimer = 2.4;
    this.reloading = false;
    gameAudio.playPickup();
  }

  private findNearestLoot(): LootMeshItem | null {
    let best: LootMeshItem | null = null;
    let bestDist = 4.2;
    for (const l of this.lootItems) {
      if (l.pickedUp) continue;
      const d = Math.hypot(l.x - this.playerX, l.z - this.playerZ);
      if (d < bestDist) {
        bestDist = d;
        best = l;
      }
    }
    return best;
  }

  private tryPickupNearestLoot(): void {
    const item = this.findNearestLoot();
    if (!item || !this.playerAlive) return;
    item.pickedUp = true;
    item.group.visible = false;
    if (item.beacon) item.beacon.visible = false;
    gameAudio.playPickup();

    if (item.kind === 'medkit') this.medkits = Math.min(5, this.medkits + 1);
    else if (item.kind === 'armor') this.playerArmor = 100;
    else if (item.kind === 'ammo') {
      const wId = this.getActiveWeaponId();
      this.ammoMap[wId].reserve += WEAPONS[wId].magSize * 2;
    } else if (item.kind === 'weapon' && item.weaponId) {
      if (this.activeSlot === 1) this.slot1Weapon = item.weaponId;
      else this.slot2Weapon = item.weaponId;
      this.ammoMap[item.weaponId] = {
        mag: WEAPONS[item.weaponId].magSize,
        reserve: WEAPONS[item.weaponId].reserveAmmo,
      };
      this.playerRig.setWeapon(item.weaponId);
      this.playerArmor = Math.max(this.playerArmor, 85);
    }
    if (this.matchMode === 'online') this.callbacks.onOnlinePickup?.(item.id);
  }

  private alertBotsOfGunfire(x: number, z: number): void {
    for (const bot of this.actors.values()) {
      if (!bot.isBot || !bot.alive) continue;
      if (Math.hypot(bot.x - x, bot.z - z) < 58 && bot.aiState !== 'heal' && bot.aiState !== 'cover') {
        bot.aiAlertX = x;
        bot.aiAlertZ = z;
        bot.aiAlertTimer = 6.0;
      }
    }
  }

  private firePlayerWeapon(): void {
    const wId = this.getActiveWeaponId();
    const spec = WEAPONS[wId];
    const ammo = this.ammoMap[wId];
    if (this.reloading || ammo.mag <= 0) {
      this.startReload();
      return;
    }

    this.fireCooldown = 1 / spec.fireRate;
    ammo.mag -= 1;
    this.muzzleTimer = 0.065;
    this.recoilKick = Math.min(1, this.recoilKick + 0.85);
    this.shakeAmt = Math.min(0.42, this.shakeAmt + spec.recoil * 3.8);
    this.playerPitch = Math.min(0.68, this.playerPitch + spec.recoil * (this.adsActive ? 0.52 : 0.82));
    this.healing = false;
    gameAudio.playShot(wId, 0.92);
    this.alertBotsOfGunfire(this.playerX, this.playerZ);

    _raycaster.setFromCamera(_ndcCenter, this.camera);
    const spread = spec.spread * (this.adsActive ? 0.22 : 1.0);
    _raycaster.ray.direction.x += (Math.random() - 0.5) * spread;
    _raycaster.ray.direction.y += (Math.random() - 0.5) * spread;
    _raycaster.ray.direction.z += (Math.random() - 0.5) * spread;
    _raycaster.ray.direction.normalize();

    const muzzleWorld = this.playerRig.weaponRig.muzzleTip.getWorldPosition(_v1);
    const obsDist = rayHitsObstacle(
      _raycaster.ray.origin.x,
      _raycaster.ray.origin.y,
      _raycaster.ray.origin.z,
      _raycaster.ray.direction.x,
      _raycaster.ray.direction.y,
      _raycaster.ray.direction.z,
      spec.range,
      this.activeLayout
    );

    const targets: THREE.Object3D[] = [];
    for (const actor of this.actors.values()) {
      if (!actor.alive) continue;
      targets.push(...actor.rig.hitMeshes);
    }

    const hits = _raycaster.intersectObjects(targets, false);
    const endPoint = _v2.copy(_raycaster.ray.origin).addScaledVector(_raycaster.ray.direction, obsDist ?? spec.range);
    let hitActor: LocalActor | null = null;
    let isHead = false;

    if (hits.length > 0 && (obsDist === null || hits[0].distance < obsDist)) {
      endPoint.copy(hits[0].point);
      const actorId = hits[0].object.userData.actorId as string | undefined;
      isHead = Boolean(hits[0].object.userData.isHead);
      if (actorId && this.actors.has(actorId)) hitActor = this.actors.get(actorId)!;
    }

    this.spawnTracer(muzzleWorld, endPoint, wId === 'awm' ? 0xffd166 : 0xffe8a3);

    if (hitActor) {
      this.spawnBurst(endPoint, isHead ? 0xffd166 : 0xd63638, isHead ? 8 : 5);
      hitActor.flashTimer = 0.14;
      if (this.matchMode === 'online') {
        this.callbacks.onOnlineShoot?.(hitActor.id, isHead);
      } else {
        let dmg = spec.damage * (isHead ? spec.headshotMult : 1);
        if (hitActor.armor > 0) {
          const ab = Math.min(hitActor.armor, dmg * 0.42);
          hitActor.armor = Math.max(0, hitActor.armor - ab);
          dmg -= ab * 0.6;
        }
        hitActor.hp = Math.max(0, hitActor.hp - dmg);
        this.playerDamage += Math.round(dmg);

        // Trigger smart tactical retreat to cover when damaged below 44 HP
        if (hitActor.hp > 0 && hitActor.hp < 44 && hitActor.aiMedkits > 0) {
          this.assignBotCover(hitActor);
          hitActor.aiState = 'cover';
        } else if (hitActor.hp > 0) {
          hitActor.aiAlertX = this.playerX;
          hitActor.aiAlertZ = this.playerZ;
          hitActor.aiAlertTimer = 8;
        }

        if (hitActor.hp <= 0) {
          this.eliminateOfflineActor(hitActor, this.playerId, this.playerName, spec.name, isHead);
          this.hitMarker = 'kill';
          this.hitMarkerTimer = 0.36;
          this.hitstopTimer = 0.045;
          gameAudio.playKill();
        } else {
          this.hitMarker = isHead ? 'head' : 'body';
          this.hitMarkerTimer = 0.16;
          gameAudio.playHit(isHead);
        }
      }
    } else if (obsDist !== null) {
      this.spawnBurst(endPoint, 0xc9b48d, 4);
      if (this.matchMode === 'online') this.callbacks.onOnlineShoot?.(null, false);
    } else if (this.matchMode === 'online') {
      this.callbacks.onOnlineShoot?.(null, false);
    }

    if (ammo.mag === 0) this.startReload();
  }

  private assignBotCover(bot: LocalActor): void {
    let bestDist = 42;
    let cx = bot.x;
    let cz = bot.z;
    for (const o of this.activeLayout.obstacles) {
      const d = Math.hypot(o.x - bot.x, o.z - bot.z);
      if (d < bestDist && d > 3) {
        bestDist = d;
        const dx = o.x - this.playerX;
        const dz = o.z - this.playerZ;
        const len = Math.max(0.1, Math.hypot(dx, dz));
        cx = o.x + (dx / len) * (Math.max(o.w, o.d) * 0.55 + 1.3);
        cz = o.z + (dz / len) * (Math.max(o.w, o.d) * 0.55 + 1.3);
      }
    }
    bot.aiCoverX = cx;
    bot.aiCoverZ = cz;
  }

  private eliminateOfflineActor(
    victim: LocalActor,
    killerId: string | null,
    killerName: string,
    weaponName: string,
    headshot: boolean
  ): void {
    if (!victim.alive) return;
    victim.alive = false;
    victim.hp = 0;
    victim.rig.root.visible = false;
    this.spawnBurst(_v3.set(victim.x, victim.y + 1.0, victim.z), 0xf5a623, 12);

    if (killerId === this.playerId) this.playerKills += 1;
    else if (killerId && this.actors.has(killerId)) this.actors.get(killerId)!.kills += 1;

    this.killFeed = [
      {
        id: `kf_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        killer: killerName,
        victim: victim.name,
        weapon: weaponName,
        headshot,
        isPlayerInvolved: killerId === this.playerId,
        time: Date.now(),
      },
      ...this.killFeed,
    ].slice(0, 5);

    const botsAlive = Array.from(this.actors.values()).filter((a) => a.alive).length;
    if (this.playerAlive && botsAlive === 0) this.finishMatch(true, 1);
  }

  private finishMatch(won: boolean, placement: number): void {
    if (!this.matchActive) return;
    this.matchActive = false;
    this.fireHeld = false;
    this.adsActive = false;
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock();
      } catch {
        // ignore
      }
    }
    if (won) gameAudio.playVictory();

    const xpEarned = Math.min(2500, (won ? 380 : 65) + this.playerKills * 80 + Math.round(this.matchElapsed * 1.4));
    const coinsEarned = Math.min(1200, (won ? 240 : 40) + this.playerKills * 50 + Math.round(this.playerDamage * 0.1));

    this.callbacks.onMatchEnd({
      won,
      placement,
      totalPlayers: this.totalCount,
      kills: this.playerKills,
      damage: Math.round(this.playerDamage),
      survivedSec: Math.round(this.matchElapsed),
      xpEarned,
      coinsEarned,
      mode: this.matchMode,
      mapId: this.activeMapId,
    });
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(Math.max((now - this.lastTime) / 1000, 0.001), 0.05);
    this.lastTime = now;
    this.elapsed += dt;

    if (this.hitstopTimer > 0) this.hitstopTimer -= dt;
    else if (this.viewMode === 'showcase') this.updateShowcaseCamera();
    else if (this.viewMode === 'lobby') this.updateLobbyCamera(dt);
    else if (this.viewMode === 'playing' && !this.paused) this.updateGameplay(dt);

    this.worldHandle.updateEnvironment(this.elapsed, this.zone.centerX, this.zone.centerZ, this.zone.radius);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) this.frameId = window.setTimeout(poll, 5);
      else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateShowcaseCamera(): void {
    const angle = this.elapsed * 0.12 + 0.65;
    const camX = Math.sin(angle) * 26;
    const camZ = 6 + Math.cos(angle) * 26;
    this.camera.position.set(camX, groundHeightAt(camX, camZ, this.activeMapId) + 9.2, camZ);
    this.camera.lookAt(0, this.playerY + 2.2, 2);
    this.playerRig.animate(this.elapsed, 0, false, 0);
    this.playerRig.root.rotation.y = Math.sin(this.elapsed * 0.25) * 0.28;
  }

  private updateLobbyCamera(dt: number): void {
    if (!this.lobbyDragging) this.lobbyYaw += dt * 0.09;
    this.playerRig.root.rotation.y = THREE.MathUtils.damp(this.playerRig.root.rotation.y, this.lobbyYaw, 8, dt);
    this.playerRig.animate(this.elapsed, 0, false, 0);

    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 44, 6, dt);
    this.camera.updateProjectionMatrix();

    // True PUBG Mobile landscape lobby hero framing (soldier stands crisp in center-right/center!)
    _camTarget.set(-0.25, this.playerY + 1.38, this.playerZ + 4.35);
    this.camera.position.lerp(_camTarget, 1 - Math.exp(-6 * dt));
    _lookTarget.set(0.0, this.playerY + 1.15, this.playerZ);
    this.camera.lookAt(_lookTarget);
  }

  private updateGameplay(dt: number): void {
    this.matchElapsed += dt;
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.muzzleTimer = Math.max(0, this.muzzleTimer - dt);
    this.recoilKick = THREE.MathUtils.damp(this.recoilKick, 0, 14, dt);
    this.shakeAmt = THREE.MathUtils.damp(this.shakeAmt, 0, 12, dt);
    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer -= dt;
      if (this.hitMarkerTimer <= 0) this.hitMarker = 'none';
    }
    if (this.damageDirTimer > 0) {
      this.damageDirTimer -= dt;
      if (this.damageDirTimer <= 0) this.damageDir = null;
    }

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const wId = this.getActiveWeaponId();
        const spec = WEAPONS[wId];
        const ammo = this.ammoMap[wId];
        const take = Math.min(spec.magSize - ammo.mag, ammo.reserve);
        ammo.mag += take;
        ammo.reserve -= take;
        this.reloading = false;
      }
    }

    if (this.healing) {
      this.healTimer -= dt;
      if (this.healTimer <= 0) {
        this.healing = false;
        this.medkits = Math.max(0, this.medkits - 1);
        this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 55);
        gameAudio.playHeal();
        if (this.matchMode === 'online') this.callbacks.onOnlineHeal?.();
      }
    }

    const maxR = MAPS[this.activeMapId].worldRadius;
    if (this.playerAlive) {
      let forward = 0;
      let right = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) right += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) right -= 1;
      forward += -this.touchMoveY;
      right += this.touchMoveX;
      const len = Math.hypot(forward, right);
      if (len > 1) {
        forward /= len;
        right /= len;
      }

      const sprinting = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && !this.playerCrouching && !this.adsActive && forward > 0.1;
      const moveSpeed = this.healing ? 3.2 : this.playerCrouching ? 4.0 : this.adsActive ? 4.6 : sprinting ? 10.6 : 7.5;
      const sinY = Math.sin(this.playerYaw);
      const cosY = Math.cos(this.playerYaw);
      const nextPos = resolveWorldCollisions(
        this.playerX + (forward * sinY - right * cosY) * moveSpeed * dt,
        this.playerZ + (forward * cosY + right * sinY) * moveSpeed * dt,
        PLAYER_RADIUS,
        this.activeLayout,
        maxR
      );
      this.playerSpeed = Math.hypot(nextPos.x - this.playerX, nextPos.z - this.playerZ) / dt;
      this.playerX = nextPos.x;
      this.playerZ = nextPos.z;

      const groundY = groundHeightAt(this.playerX, this.playerZ, this.activeMapId);
      this.playerVelY -= 20.5 * dt;
      this.playerY += this.playerVelY * dt;
      if (this.playerY <= groundY) {
        this.playerY = groundY;
        this.playerVelY = 0;
        this.playerGrounded = true;
      }

      if (this.playerGrounded && this.playerSpeed > 1.8) {
        this.footstepTimer -= dt;
        if (this.footstepTimer <= 0) {
          gameAudio.playFootstep();
          this.footstepTimer = sprinting ? 0.28 : 0.42;
        }
      }

      if (this.fireHeld && this.fireCooldown <= 0 && !this.reloading) {
        this.firePlayerWeapon();
        if (!WEAPONS[this.getActiveWeaponId()].auto) this.fireHeld = false;
      }

      this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
      this.playerRig.root.rotation.y = this.playerYaw;
      this.playerRig.animate(this.elapsed, this.playerSpeed, this.playerCrouching, this.recoilKick);
      this.playerRig.weaponRig.flashSprite.material.opacity = this.muzzleTimer > 0 ? 1 : 0;
      this.playerRig.weaponRig.flashSprite.rotation.z = Math.random() * Math.PI * 2;
      this.muzzleLight.intensity = this.muzzleTimer > 0 ? 5.5 : 0;
      if (this.muzzleTimer > 0) this.playerRig.weaponRig.muzzleTip.getWorldPosition(this.muzzleLight.position);
      this.playerRig.root.visible = !(this.adsActive && this.getActiveWeaponId() === 'awm');
    }

    const wSpec = WEAPONS[this.getActiveWeaponId()];
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, this.adsActive ? wSpec.adsFov : 62, 12, dt);
    this.camera.updateProjectionMatrix();

    const eyeH = this.playerCrouching ? 1.24 : PLAYER_EYE_HEIGHT;
    const camDist = this.adsActive ? (wSpec.id === 'awm' ? 0.25 : 1.75) : 4.2;
    const shoulderOffset = this.adsActive ? (wSpec.id === 'awm' ? 0 : 0.68) : 0.9;
    const fwdX = Math.sin(this.playerYaw) * Math.cos(this.playerPitch);
    const fwdY = Math.sin(this.playerPitch);
    const fwdZ = Math.cos(this.playerYaw) * Math.cos(this.playerPitch);
    const rightX = -Math.cos(this.playerYaw);
    const rightZ = Math.sin(this.playerYaw);

    const pivotX = this.playerX + rightX * shoulderOffset;
    const pivotY = this.playerY + eyeH;
    const pivotZ = this.playerZ + rightZ * shoulderOffset;
    const desiredX = pivotX - fwdX * camDist + (Math.random() - 0.5) * this.shakeAmt;
    let desiredY = pivotY - fwdY * camDist + 0.34 + (Math.random() - 0.5) * this.shakeAmt;
    const desiredZ = pivotZ - fwdZ * camDist;
    const minCamY = groundHeightAt(desiredX, desiredZ, this.activeMapId) + 0.45;
    if (desiredY < minCamY) desiredY = minCamY;
    this.camera.position.set(desiredX, desiredY, desiredZ);
    this.camera.lookAt(pivotX + fwdX * 45, pivotY + fwdY * 45, pivotZ + fwdZ * 45);

    if ((this.matchMode === 'offline' || this.matchMode === 'wow') && this.matchActive) {
      this.updateOfflineZone(dt);
      this.updateAdvancedBots(dt);
    } else {
      for (const actor of this.actors.values()) {
        if (!actor.alive) continue;
        actor.x = THREE.MathUtils.damp(actor.x, actor.targetX, 12, dt);
        actor.y = THREE.MathUtils.damp(actor.y, actor.targetY, 12, dt);
        actor.z = THREE.MathUtils.damp(actor.z, actor.targetZ, 12, dt);
        actor.yaw = this.dampAngle(actor.yaw, actor.targetYaw, 12, dt);
        actor.rig.root.position.set(actor.x, actor.y, actor.z);
        actor.rig.root.rotation.y = actor.yaw;
        actor.recoilVis = THREE.MathUtils.damp(actor.recoilVis, 0, 12, dt);
        actor.muzzleTimer = Math.max(0, actor.muzzleTimer - dt);
        actor.flashTimer = Math.max(0, actor.flashTimer - dt);
        actor.rig.setHitFlash(actor.flashTimer > 0 ? actor.flashTimer / 0.14 : 0);
        actor.rig.weaponRig.flashSprite.material.opacity = actor.muzzleTimer > 0 ? 1 : 0;
        actor.rig.animate(this.elapsed, actor.speed, actor.crouching, actor.recoilVis);
      }
    }

    for (const l of this.lootItems) {
      if (!l.pickedUp) l.group.rotation.y = this.elapsed * 0.9;
    }
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.scene.remove(tr.line);
        tr.line.geometry.dispose();
        this.tracers.splice(i, 1);
      } else (tr.line.material as THREE.LineBasicMaterial).opacity = tr.life / tr.maxLife;
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      } else {
        p.vy -= 14 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.scale.setScalar(p.life / p.maxLife);
      }
    }

    if (this.matchMode === 'online' && this.playerAlive) {
      this.netEmitTimer += dt;
      if (this.netEmitTimer >= 0.06) {
        this.netEmitTimer = 0;
        this.callbacks.onOnlinePlayerState?.({
          x: Number(this.playerX.toFixed(2)),
          z: Number(this.playerZ.toFixed(2)),
          yaw: Number(this.playerYaw.toFixed(3)),
          pitch: Number(this.playerPitch.toFixed(3)),
          crouching: this.playerCrouching,
          firing: this.fireHeld && this.muzzleTimer > 0,
          weaponId: this.getActiveWeaponId(),
          speed: Number(this.playerSpeed.toFixed(2)),
        });
      }
    }

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.065) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private dampAngle(a: number, b: number, lambda: number, dt: number): number {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * (1 - Math.exp(-lambda * dt));
  }

  private updateOfflineZone(dt: number): void {
    const z = this.zone;
    if (!z.shrinking) {
      z.timer -= dt;
      if (z.timer <= 0) {
        z.shrinking = true;
        z.timer = 18;
      }
    } else {
      const diffR = z.radius - z.targetRadius;
      if (diffR > 0.1) {
        const step = Math.min(diffR, 2.9 * dt);
        const ratio = step / diffR;
        z.radius -= step;
        z.centerX += (z.targetCenterX - z.centerX) * ratio;
        z.centerZ += (z.targetCenterZ - z.centerZ) * ratio;
      } else {
        z.shrinking = false;
        z.phase += 1;
        z.timer = Math.max(9, 18 - z.phase * 2);
        z.damagePerSec = Math.min(18, 3 + z.phase * 2.6);
        z.targetRadius = Math.max(7, z.radius * 0.54);
        const a = Math.random() * Math.PI * 2;
        const shift = Math.random() * (z.radius - z.targetRadius) * 0.5;
        z.targetCenterX = z.centerX + Math.cos(a) * shift;
        z.targetCenterZ = z.centerZ + Math.sin(a) * shift;
      }
    }

    if (this.playerAlive && Math.hypot(this.playerX - z.centerX, this.playerZ - z.centerZ) > z.radius) {
      this.playerHp = Math.max(0, this.playerHp - z.damagePerSec * dt);
      if (this.playerHp <= 0) {
        this.playerAlive = false;
        this.finishMatch(false, Array.from(this.actors.values()).filter((a) => a.alive).length + 1);
      }
    }
  }

  /**
   * Advanced Tactical Bot AI:
   * - Cover-seeking retreat & crouching Medkit healing when < 44 HP
   * - Tactical 3-round bursts with realistic recoil/aim spread
   * - Gunfire hearing reaction & flanking strafes
   * - Looting airdrops & safe zone rotation
   */
  private updateAdvancedBots(dt: number): void {
    const accuracyScale = this.difficulty === 'hard' ? 1.38 : this.difficulty === 'normal' ? 1.05 : 0.68;
    const damageScale = this.difficulty === 'hard' ? 0.62 : this.difficulty === 'normal' ? 0.44 : 0.25;
    const maxR = MAPS[this.activeMapId].worldRadius;
    const allBots = Array.from(this.actors.values()).filter((a) => a.alive);

    for (const bot of allBots) {
      bot.flashTimer = Math.max(0, bot.flashTimer - dt);
      bot.muzzleTimer = Math.max(0, bot.muzzleTimer - dt);
      bot.recoilVis = THREE.MathUtils.damp(bot.recoilVis, 0, 12, dt);
      bot.aiThinkTimer -= dt;
      bot.aiFireCooldown -= dt;
      if (bot.aiAlertTimer > 0) {
        bot.aiAlertTimer -= dt;
        if (bot.aiAlertTimer <= 0) {
          bot.aiAlertX = null;
          bot.aiAlertZ = null;
        }
      }

      const distCenter = Math.hypot(bot.x - this.zone.centerX, bot.z - this.zone.centerZ);
      if (distCenter > this.zone.radius) {
        bot.hp -= this.zone.damagePerSec * dt;
        if (bot.hp <= 0) {
          this.eliminateOfflineActor(bot, null, 'الزون', 'العاصفة', false);
          continue;
        }
      }

      // Check healing state
      if (bot.aiState === 'heal') {
        bot.crouching = true;
        bot.aiHealTimer -= dt;
        if (Math.random() < 0.14) {
          this.spawnBurst(_v3.set(bot.x, bot.y + 1.1, bot.z), 0x4ade80, 1);
        }
        if (bot.aiHealTimer <= 0) {
          bot.hp = Math.min(bot.maxHp, bot.hp + 52);
          bot.aiMedkits = Math.max(0, bot.aiMedkits - 1);
          bot.crouching = false;
          bot.aiState = 'roam';
        }
        bot.rig.root.position.set(bot.x, bot.y, bot.z);
        bot.rig.animate(this.elapsed, 0, true, 0);
        continue;
      }

      // Check cover retreat state
      if (bot.aiState === 'cover') {
        const dx = bot.aiCoverX - bot.x;
        const dz = bot.aiCoverZ - bot.z;
        const d = Math.hypot(dx, dz);
        if (d < 2.2) {
          bot.aiState = 'heal';
          bot.aiHealTimer = 2.0;
          continue;
        }
        const nextPos = resolveWorldCollisions(
          bot.x + (dx / d) * 7.8 * dt,
          bot.z + (dz / d) * 7.8 * dt,
          PLAYER_RADIUS,
          this.activeLayout,
          maxR
        );
        bot.speed = Math.hypot(nextPos.x - bot.x, nextPos.z - bot.z) / dt;
        bot.x = nextPos.x;
        bot.z = nextPos.z;
        bot.y = groundHeightAt(bot.x, bot.z, this.activeMapId);
        bot.yaw = this.dampAngle(bot.yaw, Math.atan2(dx, dz), 10, dt);
        bot.rig.root.position.set(bot.x, bot.y, bot.z);
        bot.rig.root.rotation.y = bot.yaw;
        bot.rig.animate(this.elapsed, bot.speed, false, 0);
        continue;
      }

      // Find nearest enemy (player or another bot!)
      let targetX = 0;
      let targetZ = 0;
      let targetY = 0;
      let targetId: string | null = null;
      let bestDist = 80;

      if (this.playerAlive) {
        const dp = Math.hypot(this.playerX - bot.x, this.playerZ - bot.z);
        if (dp < bestDist) {
          bestDist = dp;
          targetX = this.playerX;
          targetZ = this.playerZ;
          targetY = this.playerY;
          targetId = this.playerId;
        }
      }
      for (const other of allBots) {
        if (other.id === bot.id || !other.alive) continue;
        const od = Math.hypot(other.x - bot.x, other.z - bot.z);
        if (od < bestDist * 0.96) {
          bestDist = od;
          targetX = other.x;
          targetZ = other.z;
          targetY = other.y;
          targetId = other.id;
        }
      }

      let moveX = 0;
      let moveZ = 0;
      let speed = 5.6;
      bot.crouching = false;

      if (distCenter > this.zone.radius * 0.85) {
        bot.aiState = 'zone';
        const dx = this.zone.centerX - bot.x;
        const dz = this.zone.centerZ - bot.z;
        const len = Math.max(0.01, Math.hypot(dx, dz));
        moveX = dx / len;
        moveZ = dz / len;
        bot.yaw = this.dampAngle(bot.yaw, Math.atan2(dx, dz), 7, dt);
        speed = 6.8;
      } else if (targetId) {
        bot.aiState = 'engage';
        const dx = targetX - bot.x;
        const dz = targetZ - bot.z;
        const len = Math.max(0.01, Math.hypot(dx, dz));
        bot.yaw = this.dampAngle(bot.yaw, Math.atan2(dx, dz), 10, dt);

        if (bot.aiThinkTimer <= 0) {
          bot.aiThinkTimer = 0.9 + Math.random() * 1.2;
          bot.aiStrafeDir = Math.random() < 0.5 ? 1 : -1;
        }
        if (bestDist > 34) {
          moveX = dx / len * 0.8 + (-dz / len) * bot.aiStrafeDir * 0.4;
          moveZ = dz / len * 0.8 + (dx / len) * bot.aiStrafeDir * 0.4;
        } else if (bestDist < 12) {
          moveX = (-dx / len) * 0.65;
          moveZ = (-dz / len) * 0.65;
          speed = 4.2;
        } else {
          moveX = (-dz / len) * bot.aiStrafeDir;
          moveZ = (dx / len) * bot.aiStrafeDir;
          speed = 4.8;
          if (Math.random() < 0.2) bot.crouching = true;
        }

        const eyeY = bot.y + PLAYER_EYE_HEIGHT;
        const tgtY = targetY + 1.22;
        const d3 = Math.max(0.1, Math.hypot(dx, tgtY - eyeY, dz));
        const blocked = rayHitsObstacle(
          bot.x,
          eyeY,
          bot.z,
          dx / d3,
          (tgtY - eyeY) / d3,
          dz / d3,
          d3 - 0.5,
          this.activeLayout
        );
        if (!blocked && bot.aiFireCooldown <= 0) {
          // Tactical 3-round burst cadence
          const inBurst = bot.aiBurstLeft > 0;
          bot.aiBurstLeft = inBurst ? bot.aiBurstLeft - 1 : 2;
          bot.aiFireCooldown = (inBurst ? 0.14 : 0.78 + Math.random() * 0.55) / accuracyScale;
          bot.muzzleTimer = 0.08;
          bot.recoilVis = 1;
          const spec = WEAPONS[bot.weaponId];
          const vol = Math.max(0.06, 1 - Math.hypot(bot.x - this.playerX, bot.z - this.playerZ) / 88) * 0.45;
          if (vol > 0.08) gameAudio.playShot(bot.weaponId, vol);

          const mPos = bot.rig.weaponRig.muzzleTip.getWorldPosition(_v1);
          const endPos = _v2.set(
            targetX + (Math.random() - 0.5) * 1.4,
            tgtY + (Math.random() - 0.5) * 0.85,
            targetZ + (Math.random() - 0.5) * 1.4
          );
          this.spawnTracer(mPos, endPos, 0xffd699);

          const hitProb = Math.max(0.16, (0.6 - bestDist * 0.005) * accuracyScale);
          if (Math.random() < hitProb) {
            const rawDmg = spec.damage * damageScale;
            if (targetId === this.playerId) {
              let dmg = rawDmg;
              if (this.playerArmor > 0) {
                const ab = Math.min(this.playerArmor, dmg * 0.45);
                this.playerArmor = Math.max(0, this.playerArmor - ab);
                dmg -= ab * 0.65;
              }
              this.playerHp = Math.max(0, this.playerHp - dmg);
              this.shakeAmt = Math.min(0.42, this.shakeAmt + 0.11);
              this.damageDir = Math.atan2(bot.x - this.playerX, bot.z - this.playerZ) - this.playerYaw;
              this.damageDirTimer = 0.9;
              if (this.playerHp <= 0) {
                this.playerAlive = false;
                this.finishMatch(false, Array.from(this.actors.values()).filter((a) => a.alive).length + 1);
              }
            } else {
              const victim = this.actors.get(targetId);
              if (victim && victim.alive) {
                victim.hp -= rawDmg;
                victim.flashTimer = 0.12;
                if (victim.hp > 0 && victim.hp < 42 && victim.aiMedkits > 0) {
                  this.assignBotCover(victim);
                  victim.aiState = 'cover';
                } else if (victim.hp <= 0) {
                  this.eliminateOfflineActor(victim, bot.id, bot.name, spec.name, Math.random() < 0.18);
                }
              }
            }
          }
        }
      } else if (bot.aiAlertX !== null && bot.aiAlertZ !== null) {
        // Investigate recent gunfire!
        const dx = bot.aiAlertX - bot.x;
        const dz = bot.aiAlertZ - bot.z;
        const len = Math.max(0.01, Math.hypot(dx, dz));
        moveX = dx / len;
        moveZ = dz / len;
        bot.yaw = this.dampAngle(bot.yaw, Math.atan2(dx, dz), 7, dt);
        speed = 6.0;
      } else {
        bot.aiState = 'roam';
        if (bot.aiThinkTimer <= 0) {
          bot.aiThinkTimer = 2.0 + Math.random() * 2.5;
          bot.aiMoveAngle = Math.atan2(this.zone.centerX - bot.x, this.zone.centerZ - bot.z) + (Math.random() - 0.5) * 1.9;
        }
        moveX = Math.sin(bot.aiMoveAngle);
        moveZ = Math.cos(bot.aiMoveAngle);
        bot.yaw = this.dampAngle(bot.yaw, bot.aiMoveAngle, 5, dt);
        speed = 4.9;
      }

      const nextPos = resolveWorldCollisions(
        bot.x + moveX * speed * dt,
        bot.z + moveZ * speed * dt,
        PLAYER_RADIUS,
        this.activeLayout,
        maxR
      );
      bot.speed = Math.hypot(nextPos.x - bot.x, nextPos.z - bot.z) / dt;
      bot.x = nextPos.x;
      bot.z = nextPos.z;
      bot.y = groundHeightAt(bot.x, bot.z, this.activeMapId);
      bot.rig.root.position.set(bot.x, bot.y, bot.z);
      bot.rig.root.rotation.y = bot.yaw;
      bot.rig.setHitFlash(bot.flashTimer > 0 ? bot.flashTimer / 0.14 : 0);
      bot.rig.weaponRig.flashSprite.material.opacity = bot.muzzleTimer > 0 ? 1 : 0;
      bot.rig.animate(this.elapsed, bot.speed, bot.crouching, bot.recoilVis);
    }
  }

  private emitHud(): void {
    const wId = this.getActiveWeaponId();
    const spec = WEAPONS[wId];
    const ammo = this.ammoMap[wId];
    const nearestLoot = this.findNearestLoot();
    const promptText = nearestLoot
      ? nearestLoot.kind === 'medkit'
        ? 'اضغط E لالتقاط حقيبة إسعاف'
        : nearestLoot.kind === 'armor'
        ? 'اضغط E لالتقاط درع مستوى 3'
        : nearestLoot.kind === 'ammo'
        ? 'اضغط E لالتقاط ذخيرة'
        : `اضغط E لأخذ ${WEAPONS[nearestLoot.weaponId ?? 'ak47'].name} (إنزال جوي)`
      : null;

    const aliveActors = Array.from(this.actors.values()).filter((a) => a.alive);
    const yawDeg = (((-this.playerYaw * 180) / Math.PI) % 360 + 360) % 360;

    this.callbacks.onHudUpdate({
      hp: Math.round(this.playerHp),
      maxHp: this.playerMaxHp,
      armor: Math.round(this.playerArmor),
      maxArmor: 100,
      weaponId: wId,
      activeSlot: this.activeSlot,
      slot1Weapon: this.slot1Weapon,
      slot2Weapon: this.slot2Weapon,
      ammo: ammo.mag,
      magSize: spec.magSize,
      reserve: ammo.reserve,
      reloading: this.reloading,
      reloadProgress: this.reloading ? Math.max(0, Math.min(1, 1 - this.reloadTimer / spec.reloadTime)) : 0,
      healing: this.healing,
      healProgress: this.healing ? Math.max(0, Math.min(1, 1 - this.healTimer / 2.4)) : 0,
      medkits: this.medkits,
      aliveCount: aliveActors.length + (this.playerAlive ? 1 : 0),
      totalCount: this.totalCount,
      kills: this.playerKills,
      damage: Math.round(this.playerDamage),
      yawDeg,
      outsideZone: Math.hypot(this.playerX - this.zone.centerX, this.playerZ - this.zone.centerZ) > this.zone.radius,
      zone: { ...this.zone },
      killFeed: this.killFeed,
      hitMarker: this.hitMarker,
      damageDir: this.damageDir,
      pointerLocked: this.pointerLocked,
      ads: this.adsActive,
      crouching: this.playerCrouching,
      paused: this.paused,
      promptText,
      mapId: this.activeMapId,
      mapDisplayName: this.activeMapDisplayName,
      minimapEntities: [
        { x: this.playerX, z: this.playerZ, isPlayer: true, yaw: this.playerYaw },
        ...aliveActors
          .filter((a) => Math.hypot(a.x - this.playerX, a.z - this.playerZ) < 62 || a.muzzleTimer > 0)
          .map((a) => ({ x: a.x, z: a.z, isPlayer: false, firing: a.muzzleTimer > 0 })),
      ],
      minimapLoot: this.lootItems
        .filter((l) => !l.pickedUp)
        .map((l) => ({ x: l.x, z: l.z, isAirdrop: Boolean(l.isAirdrop) })),
      playerX: this.playerX,
      playerZ: this.playerZ,
      onlineRoomCode: this.onlineRoomCode,
      onlineStatus: this.onlineStatus,
      onlinePlayersCount: this.onlinePlayersCount,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('mousedown', this.onMouseDown);
    document.removeEventListener('mouseup', this.onMouseUp);
    document.removeEventListener('contextmenu', this.onContextMenu);
    if (document.pointerLockElement === this.renderer.domElement) {
      try {
        document.exitPointerLock();
      } catch {
        // ignore
      }
    }
    this.clearDynamicEntities();
    this.worldHandle.dispose();
    this.particleGeo.dispose();
    this.textures.dispose();
    this.renderer.dispose();
  }
}
