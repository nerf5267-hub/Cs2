import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Octree } from 'three/addons/math/Octree.js';
import { Capsule } from 'three/addons/math/Capsule.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

// ============================================================
// Глобальное состояние
// ============================================================
const state = {
  phase: 'loading',
  selectedWeapon: 'ak47',
  selectedKnife: 'butterfly',
  selectedSkin: 'standard',
  hp: 100,
  ammo: 30,
  reserve: 120,
  maxAmmo: 30,
  isMobile: false,
  spawnPoint: new THREE.Vector3(0, 5, 0),
};

const dom = {
  loadingScreen: document.getElementById('loading-screen'),
  loaderBar: document.getElementById('loader-bar-fill'),
  loaderPercent: document.getElementById('loader-percent'),
  loaderSub: document.getElementById('loader-sub'),
  mainMenu: document.getElementById('main-menu'),
  hud: document.getElementById('hud'),
  hpValue: document.getElementById('hp-value'),
  ammoValue: document.getElementById('ammo-value'),
  ammoReserve: document.getElementById('ammo-reserve'),
  animList: document.getElementById('anim-list'),
  touchControls: document.getElementById('touch-controls'),
  btnPlay: document.getElementById('btn-play'),
  weaponSelect: document.getElementById('weapon-select'),
  knifeSelect: document.getElementById('knife-select'),
  skinSelect: document.getElementById('skin-select'),
  joystickZone: document.getElementById('joystick-zone'),
  joystickKnob: document.getElementById('joystick-knob'),
  btnFire: document.getElementById('btn-fire'),
  btnJump: document.getElementById('btn-jump'),
  btnInspect: document.getElementById('btn-inspect'),
  btnSwitch: document.getElementById('btn-switch'),
};

// ============================================================
// Сцена, камера и рендерер
// ============================================================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 40, 180);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 500);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
document.body.appendChild(renderer.domElement);

const ambientLight = new THREE.AmbientLight(0xffffff, 1.2);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffeedd, 1.4);
dirLight.position.set(30, 60, 20);
dirLight.castShadow = true;
scene.add(dirLight);

// ============================================================
// Менеджер загрузки
// ============================================================
const loadingManager = new THREE.LoadingManager();

loadingManager.onProgress = (url, loaded, total) => {
  const pct = Math.round((loaded / total) * 100);
  dom.loaderBar.style.width = pct + '%';
  dom.loaderPercent.textContent = pct + '%';
  dom.loaderSub.textContent = `Загрузка: ${url.split('/').pop() || '...'}`;
};

loadingManager.onLoad = () => {
  dom.loaderBar.style.width = '100%';
  dom.loaderPercent.textContent = '100%';
  dom.loaderSub.textContent = 'Готово';
  setTimeout(() => {
    dom.loadingScreen.classList.add('hidden');
    dom.mainMenu.classList.remove('hidden');
    state.phase = 'menu';
  }, 400);
};

// ============================================================
// Загрузка ресурсов
// ============================================================
const gltfLoader = new GLTFLoader(loadingManager);
const textureLoader = new THREE.TextureLoader(loadingManager);

const assets = {
  map: null,
  bot: null,
  weapons: { ak47: null, karambit: null, butterfly: null },
  skins: { gold: null, dragon: null },
};

gltfLoader.load(
  './sandstone.glb',
  (gltf) => {
    assets.map = gltf;
    setupMap(gltf.scene);
  },
  undefined,
  () => {
    createFallbackArena();
  }
);

gltfLoader.load(
  './bot.glb',
  (gltf) => {
    assets.bot = gltf;
    rebuildBotsWithAgent();
  },
  undefined,
  () => {}
);

function loadWeapon(name, path) {
  return new Promise((resolve) => {
    gltfLoader.load(
      path,
      (gltf) => {
        assets.weapons[name] = gltf;
        resolve(gltf);
      },
      undefined,
      () => {
        const placeholder = createWeaponPlaceholder(name);
        assets.weapons[name] = { scene: placeholder, animations: [], isPlaceholder: true };
        resolve(assets.weapons[name]);
      }
    );
  });
}

loadWeapon('ak47', './ak47.glb');
loadWeapon('karambit', './karambit.glb');
loadWeapon('butterfly', './butterfly.glb');

textureLoader.load('./skin_gold.png', (tex) => { assets.skins.gold = tex; }, undefined, () => {});
textureLoader.load('./skin_dragon.png', (tex) => { assets.skins.dragon = tex; }, undefined, () => {});

// ============================================================
// Физика и авто-настройка карты
// ============================================================
const worldOctree = new Octree();
const GRAVITY = 30;
const STEPS_PER_FRAME = 5;

const playerCollider = new Capsule(
  new THREE.Vector3(0, 2, 0),
  new THREE.Vector3(0, 3.35, 0),
  0.35
);

const playerVelocity = new THREE.Vector3();
let playerOnFloor = false;

const arenaGroup = new THREE.Group();
scene.add(arenaGroup);

function findGroundY(x, z, fallbackY = 2) {
  const downRay = new THREE.Raycaster(
    new THREE.Vector3(x, 150, z),
    new THREE.Vector3(0, -1, 0),
    0,
    300
  );
  const hits = downRay.intersectObjects(arenaGroup.children, true);
  if (hits.length > 0) {
    return hits[hits.length - 1].point.y;
  }
  return fallbackY;
}

function teleportPlayerToSpawn() {
  const gy = findGroundY(state.spawnPoint.x, state.spawnPoint.z, state.spawnPoint.y);
  playerCollider.start.set(state.spawnPoint.x, gy + 0.5, state.spawnPoint.z);
  playerCollider.end.set(state.spawnPoint.x, gy + 1.85, state.spawnPoint.z);
  playerVelocity.set(0, 0, 0);
  camera.position.copy(playerCollider.end);
}

function setupMap(mapScene) {
  mapScene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(mapScene);
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.z);

  if (maxDim > 0) {
    const scale = 120 / maxDim;
    mapScene.scale.setScalar(scale);
  }

  mapScene.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(mapScene);
  const center = scaledBox.getCenter(new THREE.Vector3());

  mapScene.position.sub(new THREE.Vector3(center.x, scaledBox.min.y, center.z));
  mapScene.updateMatrixWorld(true);

  mapScene.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      if (child.material) {
        child.material.side = THREE.DoubleSide;
      }
    }
  });

  arenaGroup.add(mapScene);
  worldOctree.fromGraphNode(mapScene);

  let foundSafe = false;
  for (let r = 0; r <= 30; r += 3) {
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
      const tx = Math.cos(a) * r;
      const tz = Math.sin(a) * r;
      const downRay = new THREE.Raycaster(new THREE.Vector3(tx, 150, tz), new THREE.Vector3(0, -1, 0), 0, 300);
      const hits = downRay.intersectObjects(arenaGroup.children, true);
      if (hits.length > 0) {
        const floorHit = hits[hits.length - 1];
        state.spawnPoint.set(tx, floorHit.point.y, tz);
        foundSafe = true;
        break;
      }
    }
    if (foundSafe) break;
  }

  teleportPlayerToSpawn();
  bots.forEach((b) => respawnBot(b));
}

function createFallbackArena() {
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(40, 1, 40),
    new THREE.MeshStandardMaterial({ color: 0x3a3a4a, roughness: 0.8 })
  );
  floor.position.y = -0.5;
  arenaGroup.add(floor);
  worldOctree.fromGraphNode(arenaGroup);
  state.spawnPoint.set(0, 0, 0);
  teleportPlayerToSpawn();
}

// ============================================================
// Оружие, авто-масштаб, подсветка и анимации (встроенные + кодом)
// ============================================================
const weaponHolder = new THREE.Group();
camera.add(weaponHolder);
scene.add(camera);

// Подсветка оружия в руках, чтобы тёмные клинки и скины красиво блестели
const viewmodelLight = new THREE.PointLight(0xffffff, 1.5, 3);
viewmodelLight.position.set(0.1, 0.3, -0.2);
camera.add(viewmodelLight);

let currentWeaponMesh = null;
let currentWeaponName = 'ak47';
let currentMixer = null;
let currentAnimations = [];
let currentActions = {};
let inspectAction = null;
let fireAction = null;

const baseWeaponPos = new THREE.Vector3(0.22, -0.2, -0.45);
const baseWeaponRot = new THREE.Euler(0, Math.PI, 0);
let proceduralAnim = { type: null, progress: 0 };
let walkBobTimer = 0;

function createWeaponPlaceholder(name) {
  const geo = new THREE.BoxGeometry(0.06, 0.06, 0.4);
  const mat = new THREE.MeshStandardMaterial({ color: name === 'ak47' ? 0x444444 : 0xc8a84e });
  return new THREE.Mesh(geo, mat);
}

function equipWeapon(name) {
  if (currentWeaponMesh) {
    weaponHolder.remove(currentWeaponMesh);
    currentWeaponMesh = null;
  }
  if (currentMixer) {
    currentMixer.stopAllAction();
    currentMixer = null;
  }
  proceduralAnim.type = null;

  const weaponData = assets.weapons[name];
  if (!weaponData) return;

  const model = SkeletonUtils.clone(weaponData.scene);
  const wrapper = new THREE.Group();
  wrapper.add(model);

  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z);

  if (!weaponData.isPlaceholder && maxDim > 0) {
    const targetSize = name === 'ak47' ? 0.75 : 0.42;
    const scaleFactor = targetSize / maxDim;
    model.scale.setScalar(scaleFactor);

    model.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(model);
    const center = scaledBox.getCenter(new THREE.Vector3());
    model.position.sub(center);
  }

  wrapper.position.copy(baseWeaponPos);
  wrapper.rotation.copy(baseWeaponRot);

  wrapper.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = false;
      child.receiveShadow = false;
      child.frustumCulled = false;
    }
  });

  weaponHolder.add(wrapper);
  currentWeaponMesh = wrapper;
  currentWeaponName = name;

  currentAnimations = weaponData.animations || [];
  currentActions = {};
  inspectAction = null;
  fireAction = null;

  if (currentAnimations.length > 0) {
    currentMixer = new THREE.AnimationMixer(model);
    currentAnimations.forEach((clip) => {
      const action = currentMixer.clipAction(clip);
      currentActions[clip.name] = action;
    });

    for (const [clipName, action] of Object.entries(currentActions)) {
      const lower = clipName.toLowerCase();
      if (lower.includes('inspect') || lower.includes('look') || lower.includes('idle')) inspectAction = action;
      if (lower.includes('fire') || lower.includes('shoot') || lower.includes('attack') || lower.includes('slash') || lower.includes('hit')) fireAction = action;
    }

    if (!inspectAction) inspectAction = currentActions[currentAnimations[0].name];
    if (!fireAction) fireAction = currentActions[currentAnimations[currentAnimations.length - 1].name];
  }

  playInspect();
  updateAnimList();
  applySkin(state.selectedSkin);
}

function updateAnimList() {
  dom.animList.innerHTML = '';
  if (currentAnimations.length === 0) {
    dom.animList.innerHTML = `
      <div class="anim-item highlight" style="pointer-events:auto;cursor:pointer;padding:3px 0;" id="btn-proc-inspect">▶ Осмотр (360°)</div>
      <div class="anim-item highlight" style="pointer-events:auto;cursor:pointer;padding:3px 0;" id="btn-proc-fire">▶ Удар / Выпад</div>
    `;
    document.getElementById('btn-proc-inspect')?.addEventListener('click', playInspect);
    document.getElementById('btn-proc-fire')?.addEventListener('click', playFireAnim);
    return;
  }
  currentAnimations.forEach((clip) => {
    const btn = document.createElement('div');
    btn.className = 'anim-item highlight';
    btn.style.pointerEvents = 'auto';
    btn.style.cursor = 'pointer';
    btn.style.padding = '4px 0';
    btn.textContent = '▶ ' + clip.name;
    btn.addEventListener('click', () => {
      if (currentMixer && currentActions[clip.name]) {
        currentMixer.stopAllAction();
        const act = currentActions[clip.name];
        act.reset();
        act.setLoop(THREE.LoopOnce);
        act.clampWhenFinished = true;
        act.play();
      }
    });
    dom.animList.appendChild(btn);
  });
}

function applySkin(skinName) {
  if (skinName === 'standard' || !currentWeaponMesh) return;
  const tex = assets.skins[skinName];
  if (!tex) return;

  currentWeaponMesh.traverse((child) => {
    if (child.isMesh && child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((mat) => {
        if (mat.map !== undefined) {
          mat.map = tex;
          mat.needsUpdate = true;
        }
      });
    }
  });
}

function playInspect() {
  if (inspectAction && currentMixer) {
    currentMixer.stopAllAction();
    inspectAction.reset();
    inspectAction.setLoop(THREE.LoopOnce);
    inspectAction.clampWhenFinished = true;
    inspectAction.play();
  } else {
    proceduralAnim.type = 'inspect';
    proceduralAnim.progress = 0;
  }
}

function playFireAnim() {
  if (fireAction && currentMixer) {
    currentMixer.stopAllAction();
    fireAction.reset();
    fireAction.setLoop(THREE.LoopOnce);
    fireAction.clampWhenFinished = true;
    fireAction.play();
  } else {
    proceduralAnim.type = 'fire';
    proceduralAnim.progress = 0;
  }
}

// ============================================================
// Стрельба и удар ножом
// ============================================================
const raycaster = new THREE.Raycaster();
const muzzleFlashLight = new THREE.PointLight(0xffaa44, 0, 10);
muzzleFlashLight.position.set(0.3, -0.1, -0.8);
camera.add(muzzleFlashLight);

let muzzleFlashTimer = 0;

function shoot() {
  const isKnife = currentWeaponName !== 'ak47';

  if (!isKnife) {
    if (state.ammo <= 0) return;
    state.ammo--;
    updateAmmoHUD();
    muzzleFlashLight.intensity = 5;
    muzzleFlashTimer = 0.06;
  }

  playFireAnim();

  const direction = new THREE.Vector3();
  camera.getWorldDirection(direction);
  raycaster.set(camera.position, direction);
  raycaster.far = isKnife ? 3.5 : 200;

  const targets = [arenaGroup, ...bots.map(b => b.mesh)];
  const hits = raycaster.intersectObjects(targets, true);

  if (hits.length > 0) {
    const hit = hits[0];
    if (!isKnife) {
      spawnBulletHole(hit.point, hit.face ? hit.face.normal : new THREE.Vector3(0, 1, 0));
    }

    for (const bot of bots) {
      let obj = hit.object;
      let hitBot = false;
      while (obj) {
        if (obj === bot.mesh) { hitBot = true; break; }
        obj = obj.parent;
      }
      if (bot.alive && hitBot) {
        damageBot(bot, isKnife ? 55 : 25);
        break;
      }
    }
  }
}

const bulletHoles = [];

function spawnBulletHole(point, normal) {
  const geo = new THREE.CircleGeometry(0.06, 8);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x111111,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const hole = new THREE.Mesh(geo, mat);
  hole.position.copy(point).addScaledVector(normal, 0.01);
  hole.lookAt(point.clone().add(normal));
  scene.add(hole);
  bulletHoles.push(hole);

  if (bulletHoles.length > 50) {
    const old = bulletHoles.shift();
    scene.remove(old);
    old.geometry.dispose();
    old.material.dispose();
  }
}

// ============================================================
// Боты / Агенты (bot.glb или капсулы)
// ============================================================
const bots = [];
const BOT_COUNT = 5;

function buildBotVisual(group) {
  while (group.children.length > 0) group.remove(group.children[0]);

  let mixer = null;
  if (assets.bot) {
    const agentModel = SkeletonUtils.clone(assets.bot.scene);
    agentModel.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(agentModel);
    const size = box.getSize(new THREE.Vector3());
    if (size.y > 0) {
      const scale = 1.75 / size.y;
      agentModel.scale.setScalar(scale);
    }
    agentModel.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(agentModel);
    const center = scaledBox.getCenter(new THREE.Vector3());
    agentModel.position.sub(new THREE.Vector3(center.x, scaledBox.min.y, center.z));

    agentModel.traverse((c) => {
      if (c.isMesh) {
        c.castShadow = true;
        c.frustumCulled = false;
      }
    });
    group.add(agentModel);

    if (assets.bot.animations && assets.bot.animations.length > 0) {
      mixer = new THREE.AnimationMixer(agentModel);
      const runClip = assets.bot.animations.find(a => /run|walk/i.test(a.name)) || assets.bot.animations[0];
      mixer.clipAction(runClip).play();
    }
  } else {
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.35, 0.9, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0xcc3333, roughness: 0.6 })
    );
    body.position.y = 0.9;
    group.add(body);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xdd4444 })
    );
    head.position.y = 1.55;
    group.add(head);
  }

  const hitbox = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.45, 1.8, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitbox.position.y = 0.9;
  group.add(hitbox);

  return mixer;
}

function rebuildBotsWithAgent() {
  for (const bot of bots) {
    bot.mixer = buildBotVisual(bot.mesh);
  }
}

function createBot() {
  const group = new THREE.Group();
  const mixer = buildBotVisual(group);
  scene.add(group);

  const bot = {
    mesh: group,
    mixer,
    hp: 100,
    maxHp: 100,
    alive: true,
    respawnTimer: 0,
    patrolTarget: new THREE.Vector3(),
    patrolTimer: 0,
    shootTimer: 0,
    speed: 2.0 + Math.random() * 1.5,
  };

  bots.push(bot);
  respawnBot(bot);
  return bot;
}

function pickPatrolTarget(bot) {
  const angle = Math.random() * Math.PI * 2;
  const radius = 4 + Math.random() * 12;
  const tx = state.spawnPoint.x + Math.cos(angle) * radius;
  const tz = state.spawnPoint.z + Math.sin(angle) * radius;
  const ty = findGroundY(tx, tz, bot.mesh.position.y);
  // Не забираемся на высокие крыши
  if (Math.abs(ty - state.spawnPoint.y) < 3.5) {
    bot.patrolTarget.set(tx, ty, tz);
  } else {
    bot.patrolTarget.copy(state.spawnPoint);
  }
  bot.patrolTimer = 2 + Math.random() * 4;
}

function damageBot(bot, amount) {
  if (!bot.alive) return;
  bot.hp -= amount;
  if (bot.hp <= 0) {
    bot.alive = false;
    bot.mesh.visible = false;
    bot.respawnTimer = 4 + Math.random() * 2;
  }
}

function respawnBot(bot) {
  const angle = Math.random() * Math.PI * 2;
  const radius = 6 + Math.random() * 12;
  const bx = state.spawnPoint.x + Math.cos(angle) * radius;
  const bz = state.spawnPoint.z + Math.sin(angle) * radius;
  let by = findGroundY(bx, bz, state.spawnPoint.y);

  // Если точка попала на крышу, спавним на уровне игрока
  if (Math.abs(by - state.spawnPoint.y) > 4) {
    by = state.spawnPoint.y;
  }

  bot.mesh.position.set(bx, by, bz);
  bot.hp = bot.maxHp;
  bot.alive = true;
  bot.mesh.visible = true;
  pickPatrolTarget(bot);
}

function updateBots(dt) {
  for (const bot of bots) {
    if (!bot.alive) {
      bot.respawnTimer -= dt;
      if (bot.respawnTimer <= 0) respawnBot(bot);
      continue;
    }

    if (bot.mixer) bot.mixer.update(dt);

    bot.patrolTimer -= dt;
    if (bot.patrolTimer <= 0) pickPatrolTarget(bot);

    const toTarget = new THREE.Vector3().subVectors(bot.patrolTarget, bot.mesh.position);
    toTarget.y = 0;
    if (toTarget.length() > 0.5) {
      toTarget.normalize();
      const nextX = bot.mesh.position.x + toTarget.x * bot.speed * dt;
      const nextZ = bot.mesh.position.z + toTarget.z * bot.speed * dt;
      const nextY = findGroundY(nextX, nextZ, bot.mesh.position.y);
      if (Math.abs(nextY - bot.mesh.position.y) < 2.0) {
        bot.mesh.position.set(nextX, nextY, nextZ);
      } else {
        pickPatrolTarget(bot);
      }
    }

    const toPlayer = new THREE.Vector3().subVectors(camera.position, bot.mesh.position);
    toPlayer.y = 0;
    const playerDist = toPlayer.length();
    bot.mesh.lookAt(camera.position.x, bot.mesh.position.y, camera.position.z);

    bot.shootTimer -= dt;
    if (bot.shootTimer <= 0 && playerDist < 28) {
      bot.shootTimer = 2.0 + Math.random() * 1.5;
      if (Math.random() < 0.35) {
        state.hp = Math.max(0, state.hp - 10);
        updateHpHUD();
        if (state.hp === 0) {
          state.hp = 100;
          updateHpHUD();
          teleportPlayerToSpawn();
        }
      }
    }
  }
}

for (let i = 0; i < BOT_COUNT; i++) createBot();

// ============================================================
// HUD и Меню
// ============================================================
function updateHpHUD() {
  dom.hpValue.textContent = state.hp;
  dom.hpValue.classList.toggle('low', state.hp <= 25);
}

function updateAmmoHUD() {
  if (currentWeaponName !== 'ak47') {
    dom.ammoValue.textContent = '∞';
    dom.ammoReserve.textContent = '';
  } else {
    dom.ammoValue.textContent = state.ammo;
    dom.ammoReserve.textContent = `/ ${state.reserve}`;
  }
}

function setupSelection(container, key) {
  container.querySelectorAll('.menu-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.menu-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state[key] = btn.dataset.weapon || btn.dataset.knife || btn.dataset.skin;
    });
  });
}

setupSelection(dom.weaponSelect, 'selectedWeapon');
setupSelection(dom.knifeSelect, 'selectedKnife');
setupSelection(dom.skinSelect, 'selectedSkin');

dom.btnPlay.addEventListener('click', () => {
  dom.mainMenu.classList.add('hidden');
  dom.hud.classList.add('visible');
  state.phase = 'playing';

  state.isMobile = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  if (state.isMobile) {
    dom.touchControls.classList.add('visible');
    document.getElementById('desktop-hint').style.display = 'none';
  } else {
    document.body.requestPointerLock();
  }

  teleportPlayerToSpawn();
  const startItem = assets.weapons[state.selectedKnife] && !assets.weapons[state.selectedKnife].isPlaceholder
    ? state.selectedKnife
    : state.selectedWeapon;
  equipWeapon(startItem);
  updateAmmoHUD();
});

// ============================================================
// Управление
// ============================================================
const keys = {};
let yaw = 0;
let pitch = 0;

document.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (state.phase !== 'playing') return;

  if (e.code === 'Digit1') { equipWeapon(state.selectedWeapon); updateAmmoHUD(); }
  if (e.code === 'Digit2') { equipWeapon(state.selectedKnife); updateAmmoHUD(); }
  if (e.code === 'KeyF') playInspect();
  if (e.code === 'KeyR' && currentWeaponName === 'ak47') {
    const need = state.maxAmmo - state.ammo;
    const take = Math.min(need, state.reserve);
    state.ammo += take;
    state.reserve -= take;
    updateAmmoHUD();
  }
});

document.addEventListener('keyup', (e) => { keys[e.code] = false; });

document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === document.body && state.phase === 'playing') {
    yaw -= e.movementX * 0.002;
    pitch -= e.movementY * 0.002;
    pitch = Math.max(-Math.PI / 2 + 0.05, Math.min(Math.PI / 2 - 0.05, pitch));
  }
});

document.addEventListener('mousedown', (e) => {
  if (state.phase !== 'playing' || state.isMobile) return;
  if (document.pointerLockElement !== document.body) {
    document.body.requestPointerLock();
    return;
  }
  if (e.button === 0) shoot();
});

let joyVector = { x: 0, y: 0 };
let joyTouchId = null;
let lookTouchId = null;
let lastLookPos = { x: 0, y: 0 };

dom.joystickZone.addEventListener('touchstart', (e) => {
  e.preventDefault();
  const touch = e.changedTouches[0];
  joyTouchId = touch.identifier;
  updateJoystick(touch);
});

dom.joystickZone.addEventListener('touchmove', (e) => {
  e.preventDefault();
  for (const touch of e.changedTouches) {
    if (touch.identifier === joyTouchId) updateJoystick(touch);
  }
});

dom.joystickZone.addEventListener('touchend', (e) => {
  for (const touch of e.changedTouches) {
    if (touch.identifier === joyTouchId) {
      joyTouchId = null;
      joyVector = { x: 0, y: 0 };
      dom.joystickKnob.style.transform = 'translate(-50%, -50%)';
    }
  }
});

function updateJoystick(touch) {
  const rect = dom.joystickZone.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width / 2;
  let dx = touch.clientX - cx;
  let dy = touch.clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
  dom.joystickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  joyVector.x = dx / maxR;
  joyVector.y = dy / maxR;
}

renderer.domElement.addEventListener('touchstart', (e) => {
  if (state.phase !== 'playing') return;
  for (const touch of e.changedTouches) {
    if (touch.clientX > window.innerWidth * 0.35 && lookTouchId === null) {
      lookTouchId = touch.identifier;
      lastLookPos = { x: touch.clientX, y: touch.clientY };
    }
  }
});

renderer.domElement.addEventListener('touchmove', (e) => {
  if (state.phase !== 'playing') return;
  for (const touch of e.changedTouches) {
    if (touch.identifier === lookTouchId) {
      const dx = touch.clientX - lastLookPos.x;
      const dy = touch.clientY - lastLookPos.y;
      yaw -= dx * 0.005;
      pitch -= dy * 0.005;
      pitch = Math.max(-Math.PI / 2 + 0.05, Math.min(Math.PI / 2 - 0.05, pitch));
      lastLookPos = { x: touch.clientX, y: touch.clientY };
    }
  }
});

renderer.domElement.addEventListener('touchend', (e) => {
  for (const touch of e.changedTouches) {
    if (touch.identifier === lookTouchId) lookTouchId = null;
  }
});

dom.btnFire.addEventListener('touchstart', (e) => { e.preventDefault(); shoot(); });
dom.btnJump.addEventListener('touchstart', (e) => {
  e.preventDefault();
  if (playerOnFloor) playerVelocity.y = 11;
});
dom.btnInspect.addEventListener('touchstart', (e) => { e.preventDefault(); playInspect(); });
dom.btnSwitch.addEventListener('touchstart', (e) => {
  e.preventDefault();
  const next = currentWeaponName === state.selectedWeapon ? state.selectedKnife : state.selectedWeapon;
  equipWeapon(next);
  updateAmmoHUD();
});

// ============================================================
// Физика игрока и рендер-цикл
// ============================================================
function updatePlayer(dt) {
  camera.rotation.order = 'YXZ';
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;

  const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);

  const moveSpeed = playerOnFloor ? 25 : 8;
  const moveZ = (keys['KeyW'] ? 1 : 0) - (keys['KeyS'] ? 1 : 0) - joyVector.y;
  const moveX = (keys['KeyD'] ? 1 : 0) - (keys['KeyA'] ? 1 : 0) + joyVector.x;

  playerVelocity.addScaledVector(forward, moveZ * moveSpeed * dt);
  playerVelocity.addScaledVector(right, moveX * moveSpeed * dt);

  if (keys['Space'] && playerOnFloor) {
    playerVelocity.y = 11;
  }

  let damping = Math.exp(-4 * dt) - 1;
  if (!playerOnFloor) {
    playerVelocity.y -= GRAVITY * dt;
    damping *= 0.1;
  }
  playerVelocity.addScaledVector(playerVelocity, damping);

  const deltaPosition = playerVelocity.clone().multiplyScalar(dt);
  playerCollider.translate(deltaPosition);

  const result = worldOctree.capsuleIntersect(playerCollider);
  playerOnFloor = false;
  if (result) {
    playerOnFloor = result.normal.y > 0;
    if (!playerOnFloor) {
      playerVelocity.addScaledVector(result.normal, -result.normal.dot(playerVelocity));
    }
    playerCollider.translate(result.normal.multiplyScalar(result.depth));
  }

  if (playerCollider.end.y < -15) {
    teleportPlayerToSpawn();
  }

  camera.position.copy(playerCollider.end);
}

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());

  if (muzzleFlashTimer > 0) {
    muzzleFlashTimer -= dt;
    if (muzzleFlashTimer <= 0) muzzleFlashLight.intensity = 0;
  }

  if (currentMixer) currentMixer.update(dt);

  // Анимации кодом (осмотр, удар и покачивание при ходьбе)
  if (currentWeaponMesh && state.phase === 'playing') {
    const speed = Math.hypot(playerVelocity.x, playerVelocity.z);
    if (speed > 0.5 && playerOnFloor && !proceduralAnim.type) {
      walkBobTimer += dt * 10;
      currentWeaponMesh.position.x = baseWeaponPos.x + Math.cos(walkBobTimer * 0.5) * 0.015;
      currentWeaponMesh.position.y = baseWeaponPos.y + Math.abs(Math.sin(walkBobTimer)) * 0.015;
    } else if (!proceduralAnim.type) {
      currentWeaponMesh.position.lerp(baseWeaponPos, dt * 10);
    }

    if (proceduralAnim.type === 'inspect') {
      proceduralAnim.progress += dt * 1.4;
      const p = proceduralAnim.progress;
      if (p >= 1) {
        proceduralAnim.type = null;
        currentWeaponMesh.position.copy(baseWeaponPos);
        currentWeaponMesh.rotation.copy(baseWeaponRot);
      } else {
        const wave = Math.sin(p * Math.PI);
        currentWeaponMesh.position.set(baseWeaponPos.x - wave * 0.08, baseWeaponPos.y + wave * 0.08, baseWeaponPos.z);
        currentWeaponMesh.rotation.set(wave * 0.4, Math.PI + p * Math.PI * 2, wave * 0.5);
      }
    } else if (proceduralAnim.type === 'fire') {
      proceduralAnim.progress += dt * 4.5;
      const p = proceduralAnim.progress;
      if (p >= 1) {
        proceduralAnim.type = null;
        currentWeaponMesh.position.copy(baseWeaponPos);
        currentWeaponMesh.rotation.copy(baseWeaponRot);
      } else {
        const thrust = Math.sin(p * Math.PI);
        currentWeaponMesh.position.set(baseWeaponPos.x - thrust * 0.05, baseWeaponPos.y + thrust * 0.03, baseWeaponPos.z - thrust * 0.22);
        currentWeaponMesh.rotation.set(-thrust * 0.35, Math.PI, 0);
      }
    }
  }

  if (state.phase === 'playing') {
    for (let i = 0; i < STEPS_PER_FRAME; i++) {
      updatePlayer(dt / STEPS_PER_FRAME);
    }
    updateBots(dt);
  }

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();

