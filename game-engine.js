import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Octree } from 'three/addons/math/Octree.js';
import { Capsule } from 'three/addons/math/Capsule.js';

// ============================================================
// Глобальное состояние
// ============================================================
const state = {
  phase: 'loading', // loading | menu | playing
  selectedWeapon: 'ak47',
  selectedKnife: 'karambit',
  selectedSkin: 'standard',
  hp: 100,
  ammo: 30,
  reserve: 120,
  maxAmmo: 30,
  isMobile: false,
  pointerLocked: false,
  gameStarted: false,
};

// DOM-элементы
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
// Сцена, камера и рендерер Three.js
// ============================================================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0c10);
scene.fog = new THREE.Fog(0x0a0c10, 20, 80);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 2, 5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
document.body.appendChild(renderer.domElement);

// Освещение
const ambientLight = new THREE.AmbientLight(0x404860, 0.8);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xffeedd, 1.5);
dirLight.position.set(15, 30, 10);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 1024;
dirLight.shadow.mapSize.height = 1024;
dirLight.shadow.camera.near = 1;
dirLight.shadow.camera.far = 80;
dirLight.shadow.camera.left = -30;
dirLight.shadow.camera.right = 30;
dirLight.shadow.camera.top = 30;
dirLight.shadow.camera.bottom = -30;
scene.add(dirLight);

const fillLight = new THREE.PointLight(0x4466aa, 0.5, 50);
fillLight.position.set(-10, 10, -10);
scene.add(fillLight);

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

loadingManager.onError = (url) => {
  console.warn('Ошибка загрузки:', url);
  dom.loaderSub.textContent = `Пропуск: ${url.split('/').pop()}`;
};

// ============================================================
// Загрузка моделей и текстур
// ============================================================
const gltfLoader = new GLTFLoader(loadingManager);
const textureLoader = new THREE.TextureLoader(loadingManager);

const assets = {
  map: null,
  weapons: { ak47: null, karambit: null, butterfly: null },
  skins: { gold: null, dragon: null },
};

// Карта Sandstone
gltfLoader.load(
  './sandstone.glb',
  (gltf) => {
    assets.map = gltf;
    setupMap(gltf.scene);
  },
  undefined,
  () => {
    console.warn('sandstone.glb не найден, создаю тестовую арену');
    createFallbackArena();
  }
);

// Модели оружия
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
        console.warn(`${path} не найден, создаю заглушку для ${name}`);
        const placeholder = createWeaponPlaceholder(name);
        assets.weapons[name] = { scene: placeholder, animations: [] };
        resolve(assets.weapons[name]);
      }
    );
  });
}

loadWeapon('ak47', './ak47.glb');
loadWeapon('karambit', './karambit.glb');
loadWeapon('butterfly', './butterfly.glb');

// Текстуры скинов
textureLoader.load('./skin_gold.png', (tex) => { assets.skins.gold = tex; }, undefined, () => {});
textureLoader.load('./skin_dragon.png', (tex) => { assets.skins.dragon = tex; }, undefined, () => {});

// ============================================================
// Физика мира (Octree + Capsule)
// ============================================================
const worldOctree = new Octree();
const GRAVITY = 30;
const STEPS_PER_FRAME = 5;

const playerCollider = new Capsule(
  new THREE.Vector3(0, 0.35, 0),
  new THREE.Vector3(0, 1.7, 0),
  0.35
);

const playerVelocity = new THREE.Vector3();
let playerOnFloor = false;

// ============================================================
// Карта и тестовая арена
// ============================================================
const arenaGroup = new THREE.Group();
scene.add(arenaGroup);

function setupMap(mapScene) {
  mapScene.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  arenaGroup.add(mapScene);
  worldOctree.fromGraphNode(mapScene);
}

function createFallbackArena() {
  const floorGeo = new THREE.BoxGeometry(40, 1, 40);
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x3a3a4a, roughness: 0.8 });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = -0.5;
  floor.receiveShadow = true;
  arenaGroup.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x4a4a5a, roughness: 0.7 });
  const wallPositions = [
    { pos: [0, 2, -20], size: [40, 4, 1] },
    { pos: [0, 2, 20], size: [40, 4, 1] },
    { pos: [-20, 2, 0], size: [1, 4, 40] },
    { pos: [20, 2, 0], size: [1, 4, 40] },
  ];
  wallPositions.forEach(({ pos, size }) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(...size), wallMat);
    wall.position.set(...pos);
    wall.castShadow = true;
    wall.receiveShadow = true;
    arenaGroup.add(wall);
  });

  const obstacleMat = new THREE.MeshStandardMaterial({ color: 0x5a5a6a, roughness: 0.6 });
  const obstacles = [
    { pos: [6, 1, 6], size: [2, 2, 2] },
    { pos: [-8, 1.5, -5], size: [2, 3, 2] },
    { pos: [10, 0.75, -8], size: [4, 1.5, 4] },
    { pos: [-6, 1, 10], size: [3, 2, 1] },
  ];
  obstacles.forEach(({ pos, size }) => {
    const obs = new THREE.Mesh(new THREE.BoxGeometry(...size), obstacleMat);
    obs.position.set(...pos);
    obs.castShadow = true;
    obs.receiveShadow = true;
    arenaGroup.add(obs);
  });

  worldOctree.fromGraphNode(arenaGroup);
}

// ============================================================
// Оружие, скины и анимации
// ============================================================
const weaponHolder = new THREE.Group();
camera.add(weaponHolder);
scene.add(camera);

let currentWeaponMesh = null;
let currentWeaponName = 'ak47';
let currentMixer = null;
let currentAnimations = [];
let currentActions = {};
let inspectAction = null;
let fireAction = null;

const weaponBasePos = new THREE.Vector3(0.25, -0.2, -0.5);
const weaponBaseRot = new THREE.Euler(0, 0, 0);

function createWeaponPlaceholder(name) {
  const geo = new THREE.BoxGeometry(0.08, 0.08, 0.5);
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

  const weaponData = assets.weapons[name];
  if (!weaponData) return;

  const model = weaponData.scene.clone(true);
  model.position.copy(weaponBasePos);
  model.rotation.copy(weaponBaseRot);
  model.scale.set(1, 1, 1);
  model.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = false;
      child.renderOrder = 1;
    }
  });

  weaponHolder.add(model);
  currentWeaponMesh = model;
  currentWeaponName = name;

  // Анимации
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
      if (lower.includes('inspect') || lower.includes('look')) {
        inspectAction = action;
      }
      if (lower.includes('fire') || lower.includes('shoot') || lower.includes('attack')) {
        fireAction = action;
      }
    }

    if (!inspectAction && currentAnimations.length > 0) {
      inspectAction = currentActions[currentAnimations[0].name];
    }
    if (!fireAction && currentAnimations.length > 0) {
      fireAction = currentActions[currentAnimations[0].name];
    }
  }

  updateAnimList();
  applySkin(state.selectedSkin);
}

function updateAnimList() {
  dom.animList.innerHTML = '';
  if (currentAnimations.length === 0) {
    dom.animList.innerHTML = '<div class="anim-item">Нет анимаций</div>';
    return;
  }
  currentAnimations.forEach((clip) => {
    const div = document.createElement('div');
    div.className = 'anim-item';
    div.textContent = clip.name;
    dom.animList.appendChild(div);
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
    inspectAction.reset();
    inspectAction.setLoop(THREE.LoopOnce);
    inspectAction.clampWhenFinished = true;
    inspectAction.play();
  }
}

function playFireAnim() {
  if (fireAction && currentMixer) {
    fireAction.reset();
    fireAction.setLoop(THREE.LoopOnce);
    fireAction.clampWhenFinished = true;
    fireAction.play();
  }
}

// ============================================================
// Стрельба и удары ножом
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
  raycaster.far = isKnife ? 3.0 : 200;

  const targets = [arenaGroup, ...bots.map(b => b.mesh)];
  const hits = raycaster.intersectObjects(targets, true);

  if (hits.length > 0) {
    const hit = hits[0];
    if (!isKnife) {
      spawnBulletHole(hit.point, hit.face ? hit.face.normal : new THREE.Vector3(0, 1, 0));
    }

    for (const bot of bots) {
      if (bot.alive && (hit.object === bot.mesh || bot.mesh.children.includes(hit.object))) {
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
// Боты-противники
// ============================================================
const bots = [];
const BOT_COUNT = 5;

function createBot(index) {
  const group = new THREE.Group();

  const bodyGeo = new THREE.CapsuleGeometry(0.35, 0.9, 4, 8);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xcc3333,
    emissive: 0x220000,
    roughness: 0.6,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 0.9;
  body.castShadow = true;
  group.add(body);

  const headGeo = new THREE.SphereGeometry(0.25, 8, 8);
  const headMat = new THREE.MeshStandardMaterial({ color: 0xdd4444 });
  const head = new THREE.Mesh(headGeo, headMat);
  head.position.y = 1.55;
  head.castShadow = true;
  group.add(head);

  const hitGeo = new THREE.CylinderGeometry(0.4, 0.4, 1.8, 8);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitbox = new THREE.Mesh(hitGeo, hitMat);
  hitbox.position.y = 0.9;
  group.add(hitbox);

  const angle = (index / BOT_COUNT) * Math.PI * 2 + Math.random() * 0.5;
  const radius = 8 + Math.random() * 8;
  group.position.set(
    Math.cos(angle) * radius,
    0,
    Math.sin(angle) * radius
  );

  scene.add(group);

  const bot = {
    mesh: group,
    hitbox,
    body,
    head,
    hp: 100,
    maxHp: 100,
    alive: true,
    respawnTimer: 0,
    patrolTarget: new THREE.Vector3(),
    patrolTimer: 0,
    shootTimer: 0,
    speed: 1.5 + Math.random() * 1.5,
  };

  pickPatrolTarget(bot);
  bots.push(bot);
  return bot;
}

function pickPatrolTarget(bot) {
  const angle = Math.random() * Math.PI * 2;
  const radius = 5 + Math.random() * 12;
  bot.patrolTarget.set(
    Math.cos(angle) * radius,
    0,
    Math.sin(angle) * radius
  );
  bot.patrolTimer = 2 + Math.random() * 4;
}

function damageBot(bot, amount) {
  if (!bot.alive) return;
  bot.hp -= amount;
  if (bot.hp <= 0) {
    bot.alive = false;
    bot.mesh.visible = false;
    bot.respawnTimer = 5 + Math.random() * 3;
  }
}

function respawnBot(bot) {
  const angle = Math.random() * Math.PI * 2;
  const radius = 10 + Math.random() * 10;
  bot.mesh.position.set(
    Math.cos(angle) * radius,
    0,
    Math.sin(angle) * radius
  );
  bot.hp = bot.maxHp;
  bot.alive = true;
  bot.mesh.visible = true;
  pickPatrolTarget(bot);
}

function updateBots(dt) {
  for (const bot of bots) {
    if (!bot.alive) {
      bot.respawnTimer -= dt;
      if (bot.respawnTimer <= 0) {
        respawnBot(bot);
      }
      continue;
    }

    bot.patrolTimer -= dt;
    if (bot.patrolTimer <= 0) {
      pickPatrolTarget(bot);
    }

    const toTarget = new THREE.Vector3().subVectors(bot.patrolTarget, bot.mesh.position);
    toTarget.y = 0;
    const dist = toTarget.length();
    if (dist > 0.5) {
      toTarget.normalize();
      const push = bot.mesh.position.clone().normalize().multiplyScalar(-0.3);
      toTarget.add(push).normalize();

      bot.mesh.position.addScaledVector(toTarget, bot.speed * dt);
    }

    bot.mesh.position.x = Math.max(-18, Math.min(18, bot.mesh.position.x));
    bot.mesh.position.z = Math.max(-18, Math.min(18, bot.mesh.position.z));

    const toPlayer = new THREE.Vector3().subVectors(camera.position, bot.mesh.position);
    toPlayer.y = 0;
    const playerDist = toPlayer.length();
    bot.mesh.lookAt(camera.position.x, bot.mesh.position.y, camera.position.z);

    bot.shootTimer -= dt;
    if (bot.shootTimer <= 0 && playerDist < 25) {
      bot.shootTimer = 1.8 + Math.random() * 1.5;
      if (Math.random() < 0.4) {
        state.hp = Math.max(0, state.hp - 10);
        updateHpHUD();
        if (state.hp === 0) {
          state.hp = 100;
          updateHpHUD();
          playerCollider.start.set(0, 0.35, 0);
          playerCollider.end.set(0, 1.7, 0);
          playerVelocity.set(0, 0, 0);
        }
      }
    }
  }
}

for (let i = 0; i < BOT_COUNT; i++) createBot(i);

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

  equipWeapon(state.selectedWeapon);
  updateAmmoHUD();
});

// ============================================================
// Управление (ПК + Сенсорное)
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
  let moveZ = (keys['KeyW'] ? 1 : 0) - (keys['KeyS'] ? 1 : 0) - joyVector.y;
  let moveX = (keys['KeyD'] ? 1 : 0) - (keys['KeyA'] ? 1 : 0) + joyVector.x;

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
    playerCollider.start.set(0, 2, 0);
    playerCollider.end.set(0, 3.35, 0);
    playerVelocity.set(0, 0, 0);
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
