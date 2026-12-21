import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import { BLOCKS, getAtlasTexture, getItemDef, getTileUV } from './blocks';
import { GamepadManager, GamepadState } from './gamepad';
import { MobKind, MobManager } from './mobs';
import { BlockId, ItemId, PlayerHudState, TargetBlockInfo, WorldSettings } from './types';
import { CHUNK_HEIGHT, VoxelWorld } from './world';

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface PrimedTNT {
  x: number;
  y: number;
  z: number;
  fuse: number;
  mesh: THREE.Mesh;
}

export type GamepadMenuAction =
  | 'confirm'
  | 'back'
  | 'start'
  | 'inventory'
  | 'navUp'
  | 'navDown'
  | 'navLeft'
  | 'navRight'
  | 'prevSlot'
  | 'nextSlot';

export interface EngineCallbacks {
  onHudUpdate: (hud: PlayerHudState) => void;
  onBlockDrop: (itemId: ItemId, count: number) => void;
  onConsumeSelected: () => void;
  onOpenCraftingTable: () => void;
  onPointerLockChange: (locked: boolean) => void;
  onPauseRequested: () => void;
  onToggleInventory: () => void;
  onSelectHotbar: (index: number) => void;
  onPlayerDied: () => void;
  onGamepadStatusChange: (connected: boolean, name: string) => void;
  onGamepadMenuAction: (action: GamepadMenuAction) => void;
}

const _vec3 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

const PLAYER_WIDTH = 0.6;
const PLAYER_HEIGHT = 1.75;
const EYE_HEIGHT = 1.55;

export class VoxelGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private settings: WorldSettings;

  private renderer: THREE.WebGLRenderer;
  private isSoftwareGl: boolean;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private world!: VoxelWorld;
  private mobs = new MobManager();

  // Lighting & Sky
  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private sunMesh!: THREE.Mesh;
  private moonMesh!: THREE.Mesh;
  private cloudsGroup = new THREE.Group();
  private skyDayColor = new THREE.Color(0x7cb9ff);
  private skySunsetColor = new THREE.Color(0xe6845a);
  private skyNightColor = new THREE.Color(0x0b1222);
  private currentSkyColor = new THREE.Color(0x7cb9ff);
  private torchLights: THREE.PointLight[] = [];

  // Selection wireframe & Hand viewmodel
  private selectionBox!: THREE.LineSegments;
  private handGroup = new THREE.Group();
  private handItemMesh: THREE.Mesh | null = null;
  private handSwing = 0;

  // Particles & TNT
  private particles: Particle[] = [];
  private particleGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  private primedTNTs: PrimedTNT[] = [];

  // Player state
  private px = 8.5;
  private py = 32;
  private pz = 8.5;
  private vx = 0;
  private vy = 0;
  private vz = 0;
  private yaw = 0;
  private pitch = -0.1;
  private onGround = false;
  private isFlying = false;
  private isUnderwater = false;
  private health = 20;
  private hunger = 20;
  private fallStartY: number | null = null;
  private stepDist = 0;
  private hungerTimer = 0;
  private healTimer = 0;

  // Input state
  private keys = new Set<string>();
  private pointerLocked = false;
  private isDraggingLook = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private isMining = false;
  private gamepadMining = false;
  private miningTargetKey = '';
  private miningProgress = 0;
  private hitSoundCooldown = 0;
  private lastSpacePress = 0;

  // Gamepad state
  private gamepad = new GamepadManager();
  private lastGpConnected = false;
  private lastGpName = '';
  private gpSprintToggled = false;
  private gpPlaceRepeatTimer = 0;
  private gpLastJumpPress = 0;
  private gpCurrentState: GamepadState | null = null;

  // Selected hotbar item (synced from React)
  private selectedItem: ItemId | null = BlockId.Grass;
  private isPaused = true;
  private timeOfDay = 0.24; // 0.25 = noon
  private dayCount = 1;

  // Loop & timing
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private hudThrottle = 0;
  private fpsFrames = 0;
  private fpsAccum = 0;
  private currentFps = 60;
  private saveThrottle = 0;

  constructor(
    container: HTMLElement,
    settings: WorldSettings,
    callbacks: EngineCallbacks,
    savedState?: {
      edits?: Record<string, BlockId>;
      playerPos?: { x: number; y: number; z: number; yaw: number; pitch: number };
      timeOfDay?: number;
      dayCount?: number;
      health?: number;
      hunger?: number;
    },
  ) {
    this.container = container;
    this.settings = { ...settings };
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = this.skyDayColor.clone();
    this.scene.fog = new THREE.Fog(0x7cb9ff, 26, settings.renderDistance * 16 - 2);

    // Studio PMREM Environment Map for realistic PBR reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const aspect = (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(72, aspect, 0.1, 260);
    this.scene.add(this.camera);

    this.setupLightingAndSky();
    this.setupSelectionAndHand();

    // Initialize Voxel World
    this.world = new VoxelWorld(
      settings.seed,
      settings.terrainPreset,
      this.renderer,
      savedState?.edits,
    );
    this.scene.add(this.world.group);
    this.scene.add(this.mobs.group);

    // Restore or spawn player
    if (savedState?.playerPos) {
      this.px = savedState.playerPos.x;
      this.py = savedState.playerPos.y;
      this.pz = savedState.playerPos.z;
      this.yaw = savedState.playerPos.yaw;
      this.pitch = savedState.playerPos.pitch;
    } else {
      this.world.prewarmAround(this.px, this.pz, settings.renderDistance);
      this.py = this.world.getSurfaceY(this.px, this.pz) + 1.2;
    }

    if (savedState?.timeOfDay !== undefined) this.timeOfDay = savedState.timeOfDay;
    if (savedState?.dayCount !== undefined) this.dayCount = savedState.dayCount;
    if (savedState?.health !== undefined) this.health = savedState.health;
    if (savedState?.hunger !== undefined) this.hunger = savedState.hunger;

    this.world.prewarmAround(this.px, this.pz, settings.renderDistance);
    this.mobs.spawnInitial(this.world, this.px, this.pz, 12);
    soundEngine.setVolume(settings.volume);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  private setupLightingAndSky() {
    this.hemiLight = new THREE.HemisphereLight(0xaad6ff, 0x4b4236, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4d6, 1.55);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    const d = 28;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 140;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Sun & Moon voxel billboards
    this.sunMesh = new THREE.Mesh(
      new THREE.BoxGeometry(10, 10, 2),
      new THREE.MeshBasicMaterial({ color: 0xfff3a8, fog: false }),
    );
    this.moonMesh = new THREE.Mesh(
      new THREE.BoxGeometry(8, 8, 2),
      new THREE.MeshBasicMaterial({ color: 0xd9e6ff, fog: false }),
    );
    this.scene.add(this.sunMesh, this.moonMesh);

    // Drifting blocky clouds
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 1,
      metalness: 0,
      transparent: true,
      opacity: 0.84,
      fog: true,
    });
    for (let i = 0; i < 18; i++) {
      const w = 6 + Math.floor(Math.random() * 10);
      const len = 5 + Math.floor(Math.random() * 8);
      const cloud = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, len), cloudMat);
      cloud.position.set(
        (Math.random() - 0.5) * 160,
        54 + (i % 3) * 1.6,
        (Math.random() - 0.5) * 160,
      );
      this.cloudsGroup.add(cloud);
    }
    this.scene.add(this.cloudsGroup);

    // Pool of 4 dynamic point lights for nearby torches/lava
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(0xffaa44, 0, 11, 1.8);
      this.scene.add(pl);
      this.torchLights.push(pl);
    }
  }

  private setupSelectionAndHand() {
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006));
    this.selectionBox = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0x0b0f14, transparent: true, opacity: 0.78 }),
    );
    this.selectionBox.visible = false;
    this.scene.add(this.selectionBox);

    // Hand viewmodel attached to camera
    this.handGroup.position.set(0.42, -0.34, -0.58);
    this.camera.add(this.handGroup);
    this.setSelectedItem(this.selectedItem);
  }

  public setSelectedItem(itemId: ItemId | null) {
    this.selectedItem = itemId;
    if (this.handItemMesh) {
      this.handGroup.remove(this.handItemMesh);
      this.handItemMesh.geometry.dispose();
      if (Array.isArray(this.handItemMesh.material)) {
        this.handItemMesh.material.forEach((m) => m.dispose());
      } else {
        this.handItemMesh.material.dispose();
      }
      this.handItemMesh = null;
    }

    if (itemId !== null && typeof itemId === 'number' && BLOCKS[itemId]) {
      const def = BLOCKS[itemId];
      const atlas = getAtlasTexture(this.renderer);
      const geo = new THREE.BoxGeometry(0.26, 0.26, 0.26);
      const uvAttr = geo.attributes.uv;
      // BoxGeometry has 6 faces x 4 vertices = 24 vertices (order: +x,-x,+y,-y,+z,-z)
      const tileMap = [
        def.textures.side,
        def.textures.side,
        def.textures.top,
        def.textures.bottom,
        def.textures.side,
        def.textures.side,
      ];
      for (let f = 0; f < 6; f++) {
        const { u0, v0, u1, v1 } = getTileUV(tileMap[f]);
        const i = f * 4;
        uvAttr.setXY(i, u0, v1);
        uvAttr.setXY(i + 1, u1, v1);
        uvAttr.setXY(i + 2, u0, v0);
        uvAttr.setXY(i + 3, u1, v0);
      }
      uvAttr.needsUpdate = true;

      const mat = new THREE.MeshStandardMaterial({
        map: atlas,
        roughness: 0.85,
        metalness: 0.05,
        transparent: def.transparent,
        opacity: itemId === BlockId.Water ? 0.82 : 1,
      });
      this.handItemMesh = new THREE.Mesh(geo, mat);
      this.handItemMesh.rotation.set(0.2, -0.55, 0.05);
      this.handGroup.add(this.handItemMesh);
    } else {
      // Bare hand or tool cuboid tinted to tool material
      const color =
        itemId === 'diamond_pickaxe' || itemId === 'diamond_sword'
          ? 0x35dde6
          : itemId === 'iron_pickaxe' || itemId === 'iron_sword'
            ? 0xd6d6d6
            : itemId === 'stone_pickaxe' || itemId === 'stone_sword'
              ? 0x808080
              : itemId === 'wood_pickaxe' || itemId === 'wood_sword'
                ? 0xa47844
                : 0xd9a78b;
      const geo =
        typeof itemId === 'string' && (itemId.includes('pickaxe') || itemId.includes('sword'))
          ? new THREE.BoxGeometry(0.08, 0.36, 0.08)
          : new THREE.BoxGeometry(0.14, 0.14, 0.34);
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1 });
      this.handItemMesh = new THREE.Mesh(geo, mat);
      this.handItemMesh.rotation.set(-0.35, -0.2, 0.15);
      this.handGroup.add(this.handItemMesh);
    }
  }

  public setPaused(paused: boolean) {
    this.isPaused = paused;
    if (paused) {
      this.keys.clear();
      this.isMining = false;
      this.gamepadMining = false;
      this.isDraggingLook = false;
      this.gpPlaceRepeatTimer = 0;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
    }
  }

  public requestLock() {
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // Fallback drag-to-look remains active if iframe blocks pointer lock
    }
  }

  public updateSettings(next: WorldSettings) {
    const prevRenderDist = this.settings.renderDistance;
    this.settings = { ...next };
    soundEngine.setVolume(next.volume);
    if (next.gameMode === 'creative') {
      this.health = 20;
      this.hunger = 20;
    } else {
      this.isFlying = false;
    }
    if (prevRenderDist !== next.renderDistance) {
      (this.scene.fog as THREE.Fog).far = next.renderDistance * 16 - 2;
    }
  }

  public respawnPlayer() {
    this.health = 20;
    this.hunger = 20;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.px = 8.5;
    this.pz = 8.5;
    this.py = this.world.getSurfaceY(this.px, this.pz) + 1.5;
    this.fallStartY = null;
  }

  public restoreHunger(amount: number) {
    this.hunger = Math.min(20, this.hunger + amount);
    this.health = Math.min(20, this.health + Math.ceil(amount / 2));
  }

  public exportWorldSnapshot() {
    return {
      edits: this.world.getEditsObject(),
      playerPos: { x: this.px, y: this.py, z: this.pz, yaw: this.yaw, pitch: this.pitch },
      timeOfDay: this.timeOfDay,
      dayCount: this.dayCount,
      health: this.health,
      hunger: this.hunger,
    };
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('mousemove', this.handleMouseMove);
    canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
    canvas.addEventListener('wheel', this.handleWheel, { passive: true });
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handlePointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.callbacks.onPointerLockChange(this.pointerLocked);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (!this.isPaused) {
        this.callbacks.onPauseRequested();
      }
      return;
    }
    if (e.code === 'KeyE' || e.code === 'Tab') {
      e.preventDefault();
      this.callbacks.onToggleInventory();
      return;
    }
    if (this.isPaused) return;

    if (e.code >= 'Digit1' && e.code <= 'Digit9') {
      const idx = Number(e.code.replace('Digit', '')) - 1;
      this.callbacks.onSelectHotbar(idx);
      return;
    }

    if (e.code === 'KeyF') {
      // Trackpad-friendly alternative to Right Click (place/interact)
      this.performSecondaryAction();
    }

    if (e.code === 'Space' && !e.repeat) {
      const now = performance.now();
      if (this.settings.gameMode === 'creative' && now - this.lastSpacePress < 280) {
        this.isFlying = !this.isFlying;
        this.vy = 0;
      }
      this.lastSpacePress = now;
    }

    this.keys.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handleMouseMove = (e: MouseEvent) => {
    if (this.isPaused) return;
    const sens = 0.0022 * this.settings.mouseSensitivity;

    if (this.pointerLocked) {
      this.yaw -= e.movementX * sens;
      this.pitch -= e.movementY * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch, -Math.PI / 2 + 0.02, Math.PI / 2 - 0.02);
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.yaw -= dx * sens * 1.4;
      this.pitch -= dy * sens * 1.4;
      this.pitch = THREE.MathUtils.clamp(this.pitch, -Math.PI / 2 + 0.02, Math.PI / 2 - 0.02);
    }
  };

  private handleMouseDown = (e: MouseEvent) => {
    if (this.isPaused) return;
    if (!this.pointerLocked) {
      this.requestLock();
      this.isDraggingLook = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }

    if (e.button === 0) {
      // Check if hitting a mob first
      this.handSwing = 1.0;
      const origin = this.camera.position;
      this.camera.getWorldDirection(_dir);
      const itemDef = this.selectedItem ? getItemDef(this.selectedItem) : undefined;
      const dmg = itemDef?.damage ?? 2;
      const mobHit = this.mobs.tryHitMob(origin, _dir, dmg);
      if (mobHit.hit) {
        soundEngine.playHurt();
        if (mobHit.killed) {
          this.spawnMobDrop(mobHit.kind!);
        }
        return;
      }
      this.isMining = true;
      if (this.settings.gameMode === 'creative') {
        this.tryInstantBreak();
      }
    } else if (e.button === 2) {
      this.performSecondaryAction();
    }
  };

  private handleMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      this.isMining = false;
      this.miningProgress = 0;
    }
    this.isDraggingLook = false;
  };

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private handleWheel = (e: WheelEvent) => {
    if (this.isPaused) return;
    if (Math.abs(e.deltaY) < 4) return;
    // Emits +1 or -1 via negative/positive index sentinel handled in React or track locally
    const dir = e.deltaY > 0 ? 1 : -1;
    this.callbacks.onSelectHotbar(dir === 1 ? -1 : -2);
  };

  private spawnMobDrop(kind: MobKind) {
    if (kind === 'pig') this.callbacks.onBlockDrop('apple', 1);
    else if (kind === 'sheep') this.callbacks.onBlockDrop(BlockId.Snow, 1);
    else this.callbacks.onBlockDrop(BlockId.Leaves, 1);
  }

  private getTargetBlock(): TargetBlockInfo | null {
    this.camera.getWorldDirection(_dir);
    return this.world.raycast(this.camera.position, _dir, 6.0);
  }

  private tryInstantBreak() {
    const target = this.getTargetBlock();
    if (!target) return;
    if (target.blockId === BlockId.Bedrock) return;
    this.breakBlockAt(target.x, target.y, target.z, target.blockId);
  }

  private breakBlockAt(x: number, y: number, z: number, blockId: BlockId) {
    this.world.setBlock(x, y, z, BlockId.Air);
    this.spawnBreakParticles(x + 0.5, y + 0.5, z + 0.5, BLOCKS[blockId].colorHex, 10);

    const matType =
      blockId === BlockId.Glass
        ? 'glass'
        : blockId === BlockId.Log || blockId === BlockId.Planks || blockId === BlockId.CraftingTable
          ? 'wood'
          : blockId === BlockId.Stone || blockId === BlockId.Cobble || blockId === BlockId.CoalOre || blockId === BlockId.IronOre
            ? 'stone'
            : 'dirt';
    soundEngine.playBreak(matType);
    this.gamepad.rumble(65, 0.35, 0.2);

    if (this.settings.gameMode === 'survival') {
      const def = BLOCKS[blockId];
      const dropItem = def.dropId ?? blockId;
      const dropCount = def.dropCount ?? 1;
      if (dropItem !== BlockId.Air) {
        this.callbacks.onBlockDrop(dropItem, dropCount);
      }
    }
  }

  private performSecondaryAction() {
    this.handSwing = 1.0;
    const target = this.getTargetBlock();

    // 1. Check food consumption
    if (this.selectedItem === 'apple' && this.settings.gameMode === 'survival' && this.hunger < 20) {
      this.restoreHunger(5);
      this.callbacks.onConsumeSelected();
      soundEngine.playPop();
      return;
    }

    // 2. Check interactive blocks (Crafting Table, TNT)
    if (target) {
      if (target.blockId === BlockId.CraftingTable) {
        this.callbacks.onOpenCraftingTable();
        return;
      }
      if (target.blockId === BlockId.TNT) {
        this.igniteTNT(target.x, target.y, target.z);
        return;
      }
    }

    // 3. Place block
    if (!target || this.selectedItem === null || typeof this.selectedItem !== 'number') return;
    const placeX = target.x + target.nx;
    const placeY = target.y + target.ny;
    const placeZ = target.z + target.nz;
    if (placeY <= 0 || placeY >= CHUNK_HEIGHT - 1) return;

    // Prevent placing inside player's AABB (unless Torch)
    if (this.selectedItem !== BlockId.Torch && this.selectedItem !== BlockId.Water) {
      const pMinX = this.px - PLAYER_WIDTH / 2;
      const pMaxX = this.px + PLAYER_WIDTH / 2;
      const pMinY = this.py;
      const pMaxY = this.py + PLAYER_HEIGHT;
      const pMinZ = this.pz - PLAYER_WIDTH / 2;
      const pMaxZ = this.pz + PLAYER_WIDTH / 2;

      if (
        pMaxX > placeX &&
        pMinX < placeX + 1 &&
        pMaxY > placeY &&
        pMinY < placeY + 1 &&
        pMaxZ > placeZ &&
        pMinZ < placeZ + 1
      ) {
        return;
      }
    }

    if (this.world.setBlock(placeX, placeY, placeZ, this.selectedItem)) {
      soundEngine.playPlace();
      if (this.settings.gameMode === 'survival') {
        this.callbacks.onConsumeSelected();
      }
    }
  }

  private igniteTNT(x: number, y: number, z: number) {
    this.world.setBlock(x, y, z, BlockId.Air);
    soundEngine.playPop();
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 1.02, 1.02),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
    this.scene.add(mesh);
    this.primedTNTs.push({ x, y, z, fuse: 2.2, mesh });
  }

  private explodeTNT(tnt: PrimedTNT) {
    this.scene.remove(tnt.mesh);
    tnt.mesh.geometry.dispose();
    (tnt.mesh.material as THREE.Material).dispose();
    soundEngine.playExplosion();
    this.gamepad.rumble(260, 0.65, 0.9);

    const r = 3;
    for (let dx = -r; dx <= r; dx++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dz = -r; dz <= r; dz++) {
          if (dx * dx + dy * dy + dz * dz > r * r + 1) continue;
          const bx = tnt.x + dx;
          const by = tnt.y + dy;
          const bz = tnt.z + dz;
          if (by <= 0 || by >= CHUNK_HEIGHT) continue;
          const b = this.world.getBlock(bx, by, bz);
          if (b === BlockId.Air || b === BlockId.Bedrock || b === BlockId.Obsidian) continue;
          if (b === BlockId.TNT) {
            this.igniteTNT(bx, by, bz);
          } else {
            this.world.setBlock(bx, by, bz, BlockId.Air);
          }
        }
      }
    }
    this.spawnBreakParticles(tnt.x + 0.5, tnt.y + 0.5, tnt.z + 0.5, '#ff7722', 24);
  }

  private spawnBreakParticles(x: number, y: number, z: number, hex: string, count: number) {
    const mat = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.9 });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.set(
        x + (Math.random() - 0.5) * 0.6,
        y + (Math.random() - 0.5) * 0.6,
        z + (Math.random() - 0.5) * 0.6,
      );
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * 5,
        vy: 1.5 + Math.random() * 4.5,
        vz: (Math.random() - 0.5) * 5,
        life: 0.55 + Math.random() * 0.35,
        maxLife: 0.9,
      });
    }
  }

  private collidesAt(cx: number, cy: number, cz: number): boolean {
    const half = PLAYER_WIDTH / 2;
    const minX = Math.floor(cx - half);
    const maxX = Math.floor(cx + half - 0.0001);
    const minY = Math.floor(cy + 0.01);
    const maxY = Math.floor(cy + PLAYER_HEIGHT - 0.01);
    const minZ = Math.floor(cz - half);
    const maxZ = Math.floor(cz + half - 0.0001);

    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        for (let z = minZ; z <= maxZ; z++) {
          const b = this.world.getBlock(x, y, z);
          if (b !== BlockId.Air && BLOCKS[b].solid) return true;
        }
      }
    }
    return false;
  }

  private updatePlayer(dt: number) {
    const wasInWater = this.isUnderwater;
    const bodyBlock = this.world.getBlock(this.px, this.py + 0.5, this.pz);
    const eyeBlock = this.world.getBlock(this.px, this.py + EYE_HEIGHT, this.pz);
    const inWater = bodyBlock === BlockId.Water || eyeBlock === BlockId.Water;
    this.isUnderwater = eyeBlock === BlockId.Water;

    if (!wasInWater && inWater && this.vy < -3) {
      soundEngine.playSplash();
    }

    // Combine keyboard + gamepad analog look
    const gp = this.gpCurrentState;
    if (gp && gp.connected && (gp.lookX !== 0 || gp.lookY !== 0)) {
      const gpSens = 2.4 * (this.settings.gamepadSensitivity ?? 1.0);
      this.yaw -= gp.lookX * gpSens * dt;
      this.pitch -= gp.lookY * gpSens * dt;
      this.pitch = THREE.MathUtils.clamp(this.pitch, -Math.PI / 2 + 0.02, Math.PI / 2 - 0.02);
    }

    // Movement direction from yaw
    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();

    let moveF = 0;
    let moveR = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveF += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveF -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveR += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveR -= 1;

    if (gp && gp.connected) {
      moveF -= gp.moveY; // stick up is -1
      moveR += gp.moveX;
      if (Math.hypot(gp.moveX, gp.moveY) < 0.12 && moveF === 0 && moveR === 0) {
        this.gpSprintToggled = false;
      }
    }

    _vec3.set(0, 0, 0);
    if (moveF !== 0) _vec3.addScaledVector(_forward, moveF);
    if (moveR !== 0) _vec3.addScaledVector(_right, moveR);
    const inputMag = Math.min(1, _vec3.length());
    if (_vec3.lengthSq() > 0) _vec3.normalize();

    const sprinting =
      (this.keys.has('ShiftLeft') ||
        this.keys.has('ShiftRight') ||
        this.gpSprintToggled ||
        (gp?.sprintHeld ?? false)) &&
      moveF > 0.2 &&
      (this.hunger > 4 || this.settings.gameMode === 'creative');
    const baseSpeed = (this.isFlying ? 11.5 : sprinting ? 7.2 : inWater ? 3.4 : 4.9) * (inputMag > 0 ? Math.max(0.25, inputMag) : 1);

    const targetVx = _vec3.x * baseSpeed;
    const targetVz = _vec3.z * baseSpeed;
    const accel = this.onGround || this.isFlying ? 18 : 6;
    this.vx = THREE.MathUtils.lerp(this.vx, targetVx, Math.min(1, accel * dt));
    this.vz = THREE.MathUtils.lerp(this.vz, targetVz, Math.min(1, accel * dt));

    const jumpHeld = this.keys.has('Space') || (gp?.jumpHeld ?? false);
    const crouchHeld = this.keys.has('KeyC') || this.keys.has('ControlLeft') || (gp?.crouchHeld ?? false);

    // Vertical physics
    if (this.isFlying) {
      let flyY = 0;
      if (jumpHeld) flyY += 8.5;
      if (crouchHeld) flyY -= 8.5;
      this.vy = THREE.MathUtils.lerp(this.vy, flyY, Math.min(1, 14 * dt));
    } else if (inWater) {
      this.vy -= 8.5 * dt;
      if (jumpHeld) {
        this.vy = Math.min(this.vy + 22 * dt, 4.8);
      }
      this.vy = Math.max(-5, this.vy);
      this.fallStartY = null;
    } else {
      this.vy -= 26 * dt;
      if (jumpHeld && this.onGround) {
        this.vy = 8.4;
        this.onGround = false;
      }
    }

    // Sub-step axis-separated AABB collision
    const nextX = this.px + this.vx * dt;
    if (!this.collidesAt(nextX, this.py, this.pz)) {
      this.px = nextX;
    } else {
      this.vx = 0;
    }

    const nextZ = this.pz + this.vz * dt;
    if (!this.collidesAt(this.px, this.py, nextZ)) {
      this.pz = nextZ;
    } else {
      this.vz = 0;
    }

    const nextY = this.py + this.vy * dt;
    if (!this.collidesAt(this.px, nextY, this.pz)) {
      if (this.vy < 0 && this.fallStartY === null && !this.isFlying && !inWater) {
        this.fallStartY = this.py;
      }
      this.py = nextY;
      this.onGround = false;
    } else {
      if (this.vy < 0) {
        // Landed
        if (
          this.settings.gameMode === 'survival' &&
          this.fallStartY !== null &&
          !inWater &&
          !this.isFlying
        ) {
          const fallen = this.fallStartY - this.py;
          if (fallen > 3.5) {
            const dmg = Math.floor(fallen - 3);
            this.health = Math.max(0, this.health - dmg);
            soundEngine.playHurt();
            this.gamepad.rumble(140, 0.5, 0.7);
            if (this.health <= 0) {
              this.callbacks.onPlayerDied();
            }
          }
        }
        this.fallStartY = null;
        this.py = Math.floor(nextY + 0.01) + 1;
        // Clamp up only if we were moving down into a block
        if (this.collidesAt(this.px, this.py, this.pz)) {
          this.py = Math.floor(this.py);
        }
        this.onGround = true;
      }
      this.vy = 0;
    }

    // Lava damage
    if (this.settings.gameMode === 'survival' && bodyBlock === BlockId.Lava) {
      this.health = Math.max(0, this.health - 6 * dt);
      if (this.health <= 0) this.callbacks.onPlayerDied();
    }

    // Footstep sound & hunger
    const horizSpeed = Math.hypot(this.vx, this.vz);
    if (this.onGround && horizSpeed > 0.6 && !this.isFlying) {
      this.stepDist += horizSpeed * dt;
      if (this.stepDist > 1.85) {
        this.stepDist = 0;
        const under = this.world.getBlock(this.px, this.py - 0.15, this.pz);
        const surf =
          under === BlockId.Sand || under === BlockId.Snow
            ? 'sand'
            : under === BlockId.Stone || under === BlockId.Cobble
              ? 'stone'
              : under === BlockId.Planks || under === BlockId.Log
                ? 'wood'
                : inWater
                  ? 'water'
                  : 'grass';
        soundEngine.playStep(surf);
      }
    }

    if (this.settings.gameMode === 'survival') {
      this.hungerTimer += dt * (sprinting ? 2.4 : 0.7);
      if (this.hungerTimer > 18) {
        this.hungerTimer = 0;
        if (this.hunger > 0) this.hunger = Math.max(0, this.hunger - 1);
      }
      if (this.hunger >= 16 && this.health < 20) {
        this.healTimer += dt;
        if (this.healTimer > 3.5) {
          this.healTimer = 0;
          this.health = Math.min(20, this.health + 1);
        }
      }
    }

    // Camera sync & subtle sprint FOV widening
    const targetFov = sprinting ? 78 : 72;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, 10 * dt));
      this.camera.updateProjectionMatrix();
    }

    const bob =
      this.onGround && horizSpeed > 0.6 && !this.isFlying
        ? Math.sin(performance.now() * 0.011) * 0.045
        : 0;

    this.camera.position.set(this.px, this.py + EYE_HEIGHT + bob, this.pz);
    _euler.set(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(_euler);

    // Hand viewmodel swing animation
    if (this.handSwing > 0) {
      this.handSwing = Math.max(0, this.handSwing - dt * 4.5);
    }
    const swingAngle = Math.sin(this.handSwing * Math.PI) * 0.85;
    this.handGroup.position.set(
      0.42 + Math.sin(performance.now() * 0.006) * (horizSpeed > 0.5 ? 0.018 : 0.002),
      -0.34 - Math.abs(bob) * 0.5 - swingAngle * 0.08,
      -0.58 - swingAngle * 0.14,
    );
    this.handGroup.rotation.set(-swingAngle * 0.9, swingAngle * 0.35, 0);
  }

  private updateMining(dt: number, target: TargetBlockInfo | null) {
    const activeMining = this.isMining || this.gamepadMining;
    if (!activeMining || this.settings.gameMode === 'creative' || !target) {
      this.miningProgress = 0;
      this.miningTargetKey = '';
      return;
    }

    if (target.blockId === BlockId.Bedrock) {
      this.miningProgress = 0;
      return;
    }

    const key = `${target.x},${target.y},${target.z}`;
    if (key !== this.miningTargetKey) {
      this.miningTargetKey = key;
      this.miningProgress = 0;
    }

    const def = BLOCKS[target.blockId];
    const itemDef = this.selectedItem ? getItemDef(this.selectedItem) : undefined;
    const toolSpeed = itemDef?.miningSpeed && def.toolMultiplier === 'pickaxe' ? itemDef.miningSpeed : 1.0;
    const duration = Math.max(0.15, def.hardness / toolSpeed);

    this.handSwing = Math.max(this.handSwing, 0.45);
    this.miningProgress += dt / duration;

    this.hitSoundCooldown -= dt;
    if (this.hitSoundCooldown <= 0) {
      this.hitSoundCooldown = 0.24;
      soundEngine.playHit();
    }

    if (this.miningProgress >= 1) {
      this.breakBlockAt(target.x, target.y, target.z, target.blockId);
      this.miningProgress = 0;
      this.miningTargetKey = '';
    }
  }

  private updateSkyAndLights(dt: number) {
    if (this.settings.timeMode === 'day') {
      this.timeOfDay = 0.25;
    } else if (this.settings.timeMode === 'night') {
      this.timeOfDay = 0.75;
    } else if (!this.isPaused) {
      // 1 full day = ~4 minutes
      this.timeOfDay += dt / 240;
      if (this.timeOfDay >= 1) {
        this.timeOfDay -= 1;
        this.dayCount++;
      }
    }

    const sunAngle = this.timeOfDay * Math.PI * 2;
    const sunY = Math.sin(sunAngle);
    const sunX = Math.cos(sunAngle);

    this.sunMesh.position.set(this.px + sunX * 110, this.py + sunY * 110, this.pz - 35);
    this.sunMesh.lookAt(this.px, this.py, this.pz);
    this.moonMesh.position.set(this.px - sunX * 110, this.py - sunY * 110, this.pz + 35);
    this.moonMesh.lookAt(this.px, this.py, this.pz);

    // Light follows player for crisp shadows nearby
    if (sunY >= -0.08) {
      this.sunLight.position.set(this.px + sunX * 45, this.py + Math.max(8, sunY * 55), this.pz - 18);
      this.sunLight.color.setHex(sunY < 0.22 ? 0xffb375 : 0xfff4d6);
      this.sunLight.intensity = THREE.MathUtils.clamp((sunY + 0.1) * 1.9, 0.2, 1.55);
    } else {
      // Moonlight
      this.sunLight.position.set(this.px - sunX * 45, this.py + Math.max(10, -sunY * 45), this.pz + 18);
      this.sunLight.color.setHex(0x88a8e6);
      this.sunLight.intensity = 0.38;
    }
    this.sunLight.target.position.set(this.px, this.py, this.pz);

    // Sky & fog color
    if (sunY > 0.22) {
      this.currentSkyColor.copy(this.skyDayColor);
    } else if (sunY > -0.15) {
      const t = (sunY + 0.15) / 0.37;
      if (t > 0.5) {
        this.currentSkyColor.lerpColors(this.skySunsetColor, this.skyDayColor, (t - 0.5) * 2);
      } else {
        this.currentSkyColor.lerpColors(this.skyNightColor, this.skySunsetColor, t * 2);
      }
    } else {
      this.currentSkyColor.copy(this.skyNightColor);
    }

    if (this.isUnderwater) {
      this.currentSkyColor.setHex(0x1b4c8c);
      (this.scene.fog as THREE.Fog).near = 2;
      (this.scene.fog as THREE.Fog).far = 22;
    } else {
      (this.scene.fog as THREE.Fog).near = 26;
      (this.scene.fog as THREE.Fog).far = this.settings.renderDistance * 16 - 2;
    }

    (this.scene.background as THREE.Color).copy(this.currentSkyColor);
    (this.scene.fog as THREE.Fog).color.copy(this.currentSkyColor);
    this.hemiLight.intensity = THREE.MathUtils.clamp(0.28 + Math.max(0, sunY) * 0.5, 0.24, 0.78);

    // Drift clouds gently
    this.cloudsGroup.position.x = ((performance.now() * 0.0005) % 40) - 20;

    // Assign dynamic PointLights to nearby torches/lava
    let lightIdx = 0;
    const baseX = Math.floor(this.px);
    const baseY = Math.floor(this.py);
    const baseZ = Math.floor(this.pz);
    for (let dx = -5; dx <= 5 && lightIdx < this.torchLights.length; dx += 2) {
      for (let dy = -3; dy <= 4 && lightIdx < this.torchLights.length; dy++) {
        for (let dz = -5; dz <= 5 && lightIdx < this.torchLights.length; dz += 2) {
          const b = this.world.getBlock(baseX + dx, baseY + dy, baseZ + dz);
          if (b === BlockId.Torch || b === BlockId.Lava || b === BlockId.Glowstone) {
            const pl = this.torchLights[lightIdx++];
            pl.position.set(baseX + dx + 0.5, baseY + dy + 0.65, baseZ + dz + 0.5);
            pl.color.setHex(b === BlockId.Lava ? 0xff5a1f : 0xffbe55);
            pl.intensity = 3.2;
          }
        }
      }
    }
    while (lightIdx < this.torchLights.length) {
      this.torchLights[lightIdx++].intensity = 0;
    }
  }

  private updateParticlesAndTNT(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 18 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const scale = p.life / p.maxLife;
      p.mesh.scale.setScalar(Math.max(0.1, scale));
    }

    for (let i = this.primedTNTs.length - 1; i >= 0; i--) {
      const tnt = this.primedTNTs[i];
      tnt.fuse -= dt;
      const flash = Math.floor(tnt.fuse * 10) % 2 === 0;
      (tnt.mesh.material as THREE.MeshBasicMaterial).color.setHex(flash ? 0xffffff : 0xd93829);
      tnt.mesh.scale.setScalar(1 + Math.sin(tnt.fuse * 20) * 0.04);
      if (tnt.fuse <= 0) {
        this.primedTNTs.splice(i, 1);
        this.explodeTNT(tnt);
      }
    }
  }

  private handleGamepadFrame(dt: number) {
    const gp = this.gamepad.poll(dt);
    this.gpCurrentState = gp;

    if (gp.connected !== this.lastGpConnected || gp.name !== this.lastGpName) {
      this.lastGpConnected = gp.connected;
      this.lastGpName = gp.name;
      this.callbacks.onGamepadStatusChange(gp.connected, gp.name);
    }

    if (!gp.connected) return;

    if (this.isPaused) {
      if (gp.pausePressed) this.callbacks.onGamepadMenuAction('start');
      if (gp.backPressed) this.callbacks.onGamepadMenuAction('back');
      if (gp.confirmPressed) this.callbacks.onGamepadMenuAction('confirm');
      if (gp.inventoryPressed) this.callbacks.onGamepadMenuAction('inventory');
      if (gp.navUpPressed) this.callbacks.onGamepadMenuAction('navUp');
      if (gp.navDownPressed) this.callbacks.onGamepadMenuAction('navDown');
      if (gp.navLeftPressed) this.callbacks.onGamepadMenuAction('navLeft');
      if (gp.navRightPressed) this.callbacks.onGamepadMenuAction('navRight');
      if (gp.prevSlotPressed) this.callbacks.onGamepadMenuAction('prevSlot');
      if (gp.nextSlotPressed) this.callbacks.onGamepadMenuAction('nextSlot');
      return;
    }

    // Active gameplay controller bindings
    if (gp.pausePressed) {
      this.callbacks.onPauseRequested();
      return;
    }
    if (gp.inventoryPressed) {
      this.callbacks.onToggleInventory();
      return;
    }
    if (gp.prevSlotPressed) {
      this.callbacks.onSelectHotbar(-2);
    }
    if (gp.nextSlotPressed) {
      this.callbacks.onSelectHotbar(-1);
    }
    if (gp.sprintPressed) {
      this.gpSprintToggled = !this.gpSprintToggled;
    }
    if (gp.flyTogglePressed) {
      if (this.settings.gameMode === 'creative') {
        this.isFlying = !this.isFlying;
        this.vy = 0;
      } else {
        this.callbacks.onToggleInventory();
        return;
      }
    }
    if (gp.jumpPressed && this.settings.gameMode === 'creative') {
      const now = performance.now();
      if (now - this.gpLastJumpPress < 300) {
        this.isFlying = !this.isFlying;
        this.vy = 0;
      }
      this.gpLastJumpPress = now;
    }

    // RT / R2: Mine or Attack
    if (gp.minePressed) {
      this.handSwing = 1.0;
      const origin = this.camera.position;
      this.camera.getWorldDirection(_dir);
      const itemDef = this.selectedItem ? getItemDef(this.selectedItem) : undefined;
      const dmg = itemDef?.damage ?? 2;
      const mobHit = this.mobs.tryHitMob(origin, _dir, dmg);
      if (mobHit.hit) {
        soundEngine.playHurt();
        this.gamepad.rumble(90, 0.4, 0.55);
        if (mobHit.killed) {
          this.spawnMobDrop(mobHit.kind!);
        }
      } else {
        this.gamepadMining = true;
        if (this.settings.gameMode === 'creative') {
          this.tryInstantBreak();
        }
      }
    }
    if (!gp.mineHeld) {
      this.gamepadMining = false;
    }

    // LT / L2: Place / Interact with hold repeat
    if (gp.placePressed) {
      this.performSecondaryAction();
      this.gpPlaceRepeatTimer = 0.28;
    } else if (gp.placeHeld) {
      this.gpPlaceRepeatTimer -= dt;
      if (this.gpPlaceRepeatTimer <= 0) {
        this.performSecondaryAction();
        this.gpPlaceRepeatTimer = 0.16;
      }
    } else {
      this.gpPlaceRepeatTimer = 0;
    }
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;

      const dt = Math.min(this.clock.getDelta(), 0.08);
      this.handleGamepadFrame(dt);
      this.world.updateAround(this.px, this.pz, this.settings.renderDistance, 3);

      let target: TargetBlockInfo | null = null;
      if (!this.isPaused) {
        this.updatePlayer(dt);
        target = this.getTargetBlock();
        this.updateMining(dt, target);
        this.mobs.update(dt, this.world, this.px, this.pz);
      } else {
        // Gentle scenic idle rotation when menu is open
        this.camera.position.set(this.px, this.py + EYE_HEIGHT, this.pz);
        _euler.set(this.pitch, this.yaw, 0, 'YXZ');
        this.camera.quaternion.setFromEuler(_euler);
      }

      if (target) {
        this.selectionBox.visible = true;
        this.selectionBox.position.set(target.x + 0.5, target.y + 0.5, target.z + 0.5);
      } else {
        this.selectionBox.visible = false;
      }

      this.updateSkyAndLights(dt);
      this.updateParticlesAndTNT(dt);

      this.renderer.render(this.scene, this.camera);

      // FPS & HUD throttle (~15Hz)
      this.fpsFrames++;
      this.fpsAccum += dt;
      if (this.fpsAccum >= 0.5) {
        this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
        this.fpsFrames = 0;
        this.fpsAccum = 0;
      }

      this.hudThrottle += dt;
      if (this.hudThrottle >= 0.065) {
        this.hudThrottle = 0;
        this.callbacks.onHudUpdate({
          x: Math.floor(this.px),
          y: Math.floor(this.py),
          z: Math.floor(this.pz),
          biome: this.world.getBiomeAt(this.px, this.pz),
          health: Math.ceil(this.health),
          maxHealth: 20,
          hunger: Math.ceil(this.hunger),
          maxHunger: 20,
          isFlying: this.isFlying,
          isUnderwater: this.isUnderwater,
          isSprinting:
            (this.keys.has('ShiftLeft') ||
              this.keys.has('ShiftRight') ||
              this.gpSprintToggled ||
              (this.gpCurrentState?.sprintHeld ?? false)) &&
            !this.isPaused,
          dayCount: this.dayCount,
          timeOfDay: this.timeOfDay,
          targetBlock: target,
          breakProgress: this.miningProgress,
          fps: this.currentFps,
        });
      }

      this.saveThrottle += dt;
      if (this.saveThrottle > 8) {
        this.saveThrottle = 0;
        try {
          localStorage.setItem('craftbloc_world_v1', JSON.stringify({
            settings: this.settings,
            snapshot: this.exportWorldSnapshot(),
          }));
        } catch {
          // Ignore storage quota issues
        }
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    window.removeEventListener('mouseup', this.handleMouseUp);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('mousemove', this.handleMouseMove);
    canvas.removeEventListener('mousedown', this.handleMouseDown);
    canvas.removeEventListener('contextmenu', this.handleContextMenu);
    canvas.removeEventListener('wheel', this.handleWheel);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);

    this.gamepad.dispose();
    this.world.dispose();
    this.mobs.clear();
    this.particleGeo.dispose();
    this.selectionBox.geometry.dispose();
    (this.selectionBox.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
