/* Main Three.js setup for sunflower phototropism demo */
const stageInfo = [
  {
    label: "种子",
    desc: "埋在土壤中，吸收水分和能量，为萌发做准备。",
    reaction: 0.15,
  },
  {
    label: "幼苗",
    desc: "刚破土而出，细小叶片开始感知光线。",
    reaction: 0.35,
  },
  {
    label: "成株",
    desc: "植株健壮，茎秆更容易向光弯曲。",
    reaction: 0.65,
  },
  {
    label: "开花",
    desc: "花盘明显，向光性最强，主动面向太阳。",
    reaction: 0.85,
  },
];

const state = {
  stage: 0,
  sunAngle: 60,
  targetRotation: 0,
  autoPlay: false,
  autoTimer: null,
};

let renderer, scene, camera;
let plantRoot, stageGroups, directionalLight, sunMesh;
let useCanvasFallback = false;
let fallbackCanvas, fallbackCtx;
const container = document.getElementById("app");
const dial = document.getElementById("sunDial");
const dialPointer = document.getElementById("dialPointer");
const slider = document.getElementById("stageSlider");
const stageLabel = document.getElementById("stageLabel");
const stageDesc = document.getElementById("stageDesc");
const autoBtn = document.getElementById("autoBtn");

// Sun path configuration (world units)
const SUN_ARC_RADIUS = 12; // radius of the semicircle path above horizon
const HORIZON_Y = 0.5;    // horizon line for sun center (slightly above ground plane)
const SUN_Z = -6;         // keep sun in front of the camera (camera looks toward -Z)

const FALLBACK_SUN_RADIUS_PX = 24;

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
function degToRad(deg) {
  return deg * DEG2RAD;
}
function radToDeg(rad) {
  return rad * RAD2DEG;
}

initScene();
initUI();
animate();

function initScene() {
  if (!window.THREE) {
    useCanvasFallback = true;
    initCanvasFallback();
    return;
  }

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x93c8ff, 1);
  container.insertBefore(renderer.domElement, container.firstChild);

  scene = new THREE.Scene();

  camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 3, 6);
  camera.lookAt(0, 1.4, 0);
  scene.add(camera);

  const hemi = new THREE.HemisphereLight(0xdff1ff, 0x554433, 0.75);
  scene.add(hemi);

  directionalLight = new THREE.DirectionalLight(0xfff1c1, 1.2);
  directionalLight.castShadow = false;
  directionalLight.position.set(5, 6, -5);
  directionalLight.target.position.set(0, 2, 0);
  scene.add(directionalLight);
  scene.add(directionalLight.target);

  const groundGeo = new THREE.PlaneGeometry(40, 40);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0xc8b08a, roughness: 0.9, metalness: 0.0 });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = true;
  scene.add(ground);

  plantRoot = new THREE.Group();
  plantRoot.position.y = 0;
  scene.add(plantRoot);

  stageGroups = createStageMeshes();
  stageGroups.forEach((g) => {
    g.visible = false;
    plantRoot.add(g);
  });
  setStage(0);

  sunMesh = createSunBillboard();
  scene.add(sunMesh);

  window.addEventListener("resize", onResize);
  updateSunDirection(state.sunAngle);
}

function createSunBillboard() {
  const sunGeo = new THREE.SphereGeometry(0.5, 18, 18);
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xffe07d });
  const sun = new THREE.Mesh(sunGeo, sunMat);
  return sun;
}

function createStageMeshes() {
  const stages = [];
  const brown = 0x8a5a3b;
  const stemGreen = 0x4aa564;
  const leafGreen = 0x74c488;
  const flowerYellow = 0xf6c343;
  const centerBrown = 0x6d4a2f;

  // Stage 0: seed in soil
  const stage0 = new THREE.Group();
  const moundGeo = new THREE.CylinderGeometry(1.2, 1.6, 0.6, 16);
  const mound = new THREE.Mesh(moundGeo, new THREE.MeshStandardMaterial({ color: brown, roughness: 0.8 }));
  mound.position.y = 0.3;
  stage0.add(mound);
  const seed = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 14, 14),
    new THREE.MeshStandardMaterial({ color: 0xd8b068, roughness: 0.7 })
  );
  seed.position.set(0.1, 0.7, 0);
  stage0.add(seed);
  stages.push(stage0);

  // Stage 1: seedling
  const stage1 = new THREE.Group();
  const stem1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.1, 1.2, 10),
    new THREE.MeshStandardMaterial({ color: stemGreen, roughness: 0.6 })
  );
  stem1.position.y = 0.6;
  stage1.add(stem1);
  const leaf1 = new THREE.Mesh(
    makeCapsule(0.12, 0.4, 6, 8),
    new THREE.MeshStandardMaterial({ color: leafGreen, roughness: 0.4 })
  );
  leaf1.rotation.z = Math.PI / 6;
  leaf1.position.set(0.22, 0.9, 0);
  stage1.add(leaf1);
  const leaf2 = leaf1.clone();
  leaf2.rotation.z = -Math.PI / 6;
  leaf2.position.x = -0.22;
  stage1.add(leaf2);
  stages.push(stage1);

  // Stage 2: mature vegetative
  const stage2 = new THREE.Group();
  const stem2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.16, 2, 12),
    new THREE.MeshStandardMaterial({ color: stemGreen, roughness: 0.55 })
  );
  stem2.position.y = 1;
  stage2.add(stem2);
  const leafPair = (yPos, scale) => {
    const leaf = new THREE.Mesh(
      makeCapsule(0.18 * scale, 0.6 * scale, 6, 10),
      new THREE.MeshStandardMaterial({ color: leafGreen, roughness: 0.35 })
    );
    leaf.position.set(0.4 * scale, yPos, 0);
    leaf.rotation.z = Math.PI / 4;
    stage2.add(leaf);
    const leafMirror = leaf.clone();
    leafMirror.position.x = -0.4 * scale;
    leafMirror.rotation.z = -Math.PI / 4;
    stage2.add(leafMirror);
  };
  leafPair(0.9, 1);
  leafPair(1.5, 1.1);
  stages.push(stage2);

  // Stage 3: flowering
  const stage3 = new THREE.Group();
  const stem3 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.2, 2.4, 14),
    new THREE.MeshStandardMaterial({ color: stemGreen, roughness: 0.5 })
  );
  stem3.position.y = 1.2;
  stage3.add(stem3);
  const leafPair3 = (yPos, tilt) => {
    const leaf = new THREE.Mesh(
      makeCapsule(0.18, 0.65, 6, 10),
      new THREE.MeshStandardMaterial({ color: leafGreen, roughness: 0.32 })
    );
    leaf.position.set(0.45, yPos, 0);
    leaf.rotation.z = tilt;
    stage3.add(leaf);
    const leafM = leaf.clone();
    leafM.position.x = -0.45;
    leafM.rotation.z = -tilt;
    stage3.add(leafM);
  };
  leafPair3(0.8, Math.PI / 4);
  leafPair3(1.5, Math.PI / 5);

  const head = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.6, 0.25, 24),
    new THREE.MeshStandardMaterial({ color: flowerYellow, emissive: 0xf4b83f, emissiveIntensity: 0.3 })
  );
  head.rotation.x = Math.PI / 2;
  head.position.y = 2.3;
  stage3.add(head);

  const center = new THREE.Mesh(
    new THREE.CircleGeometry(0.28, 20),
    new THREE.MeshStandardMaterial({ color: centerBrown, roughness: 0.4 })
  );
  center.rotation.x = -Math.PI / 2;
  center.position.y = 2.43;
  stage3.add(center);
  stages.push(stage3);

  return stages;
}

function makeCapsule(radius, length, capSegments = 6, radialSegments = 8) {
  const Capsule = THREE.CapsuleGeometry || THREE.CapsuleBufferGeometry;
  if (Capsule) return new Capsule(radius, length, capSegments, radialSegments);
  return new THREE.CylinderGeometry(radius, radius, length + radius * 2, radialSegments);
}

function initUI() {
  slider.addEventListener("input", (e) => setStage(parseInt(e.target.value, 10)));

  let dragging = false;
  const startDrag = (e) => {
    dragging = true;
    updateDialFromEvent(e);
    window.addEventListener("pointermove", onDrag);
    window.addEventListener("pointerup", endDrag);
  };
  const onDrag = (e) => {
    if (!dragging) return;
    updateDialFromEvent(e);
  };
  const endDrag = () => {
    dragging = false;
    window.removeEventListener("pointermove", onDrag);
    window.removeEventListener("pointerup", endDrag);
  };

  dial.addEventListener("pointerdown", startDrag);

  autoBtn.addEventListener("click", toggleAutoPlay);

  // Initialize sun direction to default angle
  updateSunDirection(state.sunAngle);
}

function updateDialFromEvent(e) {
  const rect = dial.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height; // circle center at bottom middle

  // Screen-space deltas from circle center
  const dx = e.clientX - cx;     // right positive
  const dy = e.clientY - cy;     // down positive

  // Constrain to UPPER semicircle: if dy > 0 (below horizon), clamp to horizon (dy = 0)
  const dyClamped = Math.min(dy, 0);

  // theta in [0, PI]: 0=right horizon, PI/2=top, PI=left horizon
  const theta = Math.atan2(-dyClamped, dx); // -dyClamped => up positive
  const angleDeg = radToDeg(theta);

  updateSunDirection(angleDeg);
}

function updateSunDirection(angleDeg) {
  state.sunAngle = angleDeg;
  // Pointer is a vertical line by default; map 0°=right, 90°=up, 180°=left
  if (dialPointer) dialPointer.style.transform = `rotate(${90 - angleDeg}deg)`;

  // Realistic sun semicircle path with center on horizon line
  const theta = degToRad(angleDeg);
  const x = SUN_ARC_RADIUS * Math.cos(theta);
  const y = HORIZON_Y + SUN_ARC_RADIUS * Math.sin(theta);
  const z = SUN_Z;
  
  if (directionalLight) {
    directionalLight.position.set(x, y, z);
    directionalLight.target.position.set(0, 2, 0);
    directionalLight.target.updateMatrixWorld();
  }

  if (sunMesh) {
    sunMesh.position.set(x, y, z);
  }

  // Control rotation behavior per stage
  if (state.stage === 0) {
    // Seed: no reaction
  } else if (state.stage === 3) {
    // Flowering: fixed facing east (positive X)
    state.targetRotation = Math.PI / 2;
  } else {
    // Seedling & mature: follow the sun (invert to match model's forward direction)
    state.targetRotation = -Math.atan2(x, z);
  }
}

function setStage(index) {
  state.stage = index;
  if (stageGroups) {
    stageGroups.forEach((g, i) => {
      g.visible = i === index;
    });
  }

  // Reset fallback bend so previous large angles don't carry over
  if (useCanvasFallback && fallbackCtx) {
    fallbackCtx.__plantRot = 0;
  }

  slider.value = index;
  stageLabel.textContent = stageInfo[index].label;
  stageDesc.textContent = stageInfo[index].desc;
  // Reapply sun direction rule for new stage
  updateSunDirection(state.sunAngle);
}

function toggleAutoPlay() {
  state.autoPlay = !state.autoPlay;
  autoBtn.textContent = `自动播放：${state.autoPlay ? "开" : "关"}`;
  if (state.autoTimer) {
    clearInterval(state.autoTimer);
    state.autoTimer = null;
  }
  if (state.autoPlay) {
    state.autoTimer = setInterval(() => {
      const next = (state.stage + 1) % stageInfo.length;
      setStage(next);
    }, 2000);
  }
}

function onResize() {
  const { innerWidth: w, innerHeight: h } = window;
  if (useCanvasFallback) {
    if (fallbackCanvas) {
      fallbackCanvas.width = w;
      fallbackCanvas.height = h;
    }
    return;
  }
  if (!renderer || !camera) return;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function animate() {
  requestAnimationFrame(animate);
  if (useCanvasFallback) {
    drawFallbackScene();
    return;
  }

  if (!renderer || !scene || !camera || !plantRoot) return;
  const current = plantRoot.rotation.y;
  const strength = stageInfo[state.stage].reaction;
  const speed = state.stage === 0 ? 0 : 0.02 + 0.12 * strength;
  const delta = THREE.MathUtils.lerp(current, state.targetRotation, speed);
  plantRoot.rotation.y = delta;

  renderer.render(scene, camera);
}

// ---- Canvas fallback when Three.js is not available ----
function initCanvasFallback() {
  fallbackCanvas = document.createElement("canvas");
  fallbackCanvas.width = window.innerWidth;
  fallbackCanvas.height = window.innerHeight;
  fallbackCanvas.style.position = "absolute";
  fallbackCanvas.style.inset = "0";
  fallbackCanvas.style.zIndex = "0";
  container.insertBefore(fallbackCanvas, container.firstChild);
  fallbackCtx = fallbackCanvas.getContext("2d");

  window.addEventListener("resize", () => {
    fallbackCanvas.width = window.innerWidth;
    fallbackCanvas.height = window.innerHeight;
  });
}

function drawFallbackScene() {
  const ctx = fallbackCtx;
  if (!ctx) return;
  const w = fallbackCanvas.width;
  const h = fallbackCanvas.height;

  // Sky gradient
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#d8ecff");
  grad.addColorStop(1, "#78a9e0");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Ground
  ctx.fillStyle = "#c8b08a";
  ctx.fillRect(0, h * 0.6, w, h * 0.4);

  // Sun indicator (semicircle above horizon, center on horizon)
  const horizonY = h * 0.6;
  const radius = Math.min(w, h) * 0.38;
  const theta = degToRad(state.sunAngle);
  const sunX = w / 2 + radius * Math.cos(theta);
  // Offset by sun radius so it sits on the horizon instead of half-buried
  const sunY = horizonY - FALLBACK_SUN_RADIUS_PX - radius * Math.sin(theta);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 24, 0, Math.PI * 2);
  ctx.fillStyle = "#ffd25f";
  ctx.fill();
  ctx.strokeStyle = "#f6b93b";
  ctx.lineWidth = 3;
  ctx.stroke();

  drawFallbackPlant(ctx, w / 2, h * 0.6, h);
}

function drawFallbackPlant(ctx, cx, groundY, h) {
  const strength = stageInfo[state.stage].reaction;
  const speed = 0.05 + 0.18 * strength;
  let current = ctx.__plantRot || 0;
  // Canvas fallback is a 2D side-view: use a small bend/tilt angle so the plant never goes underground.
  // Map sunAngle (0=right horizon, 90=top, 180=left horizon) to tilt in [-maxTilt, +maxTilt].
  // Stage-specific maximum tilt (radians)
  const stageMaxTilt = state.stage === 1 ? 0.38 : state.stage === 2 ? 0.55 : state.stage === 3 ? 0.28 : 0;

  // Clamp any previously stored value
  current = Math.max(-stageMaxTilt, Math.min(stageMaxTilt, current));

  let targetTilt = current;
  if (state.stage === 0) {
    targetTilt = current; // seed does not react
  } else if (state.stage === 3) {
    targetTilt = 0.28; // flowering fixed east (lean right a bit)
  } else {
    const maxTilt = stageMaxTilt; // seedling < mature
    const normalized = (state.sunAngle - 90) / 90;   // [-1..1]
    targetTilt = -normalized * maxTilt;              // right sun -> +tilt (clockwise)
  }

  targetTilt = Math.max(-stageMaxTilt, Math.min(stageMaxTilt, targetTilt));
  const nextRot = current + (targetTilt - current) * speed;
  ctx.__plantRot = Math.max(-stageMaxTilt, Math.min(stageMaxTilt, nextRot));

  ctx.save();
  ctx.translate(cx, groundY);
  ctx.rotate(ctx.__plantRot);

  // Draw per stage
  switch (state.stage) {
    case 0:
      drawSeed(ctx, h);
      break;
    case 1:
      drawSeedling(ctx, h);
      break;
    case 2:
      drawMature(ctx, h);
      break;
    case 3:
      drawFlower(ctx, h);
      break;
    default:
      drawSeed(ctx, h);
  }

  ctx.restore();
}

function drawStem(ctx, height, width, color) {
  ctx.fillStyle = color;
  ctx.fillRect(-width / 2, -height, width, height);
}

function drawLeaf(ctx, x, y, w, h, tilt, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, w, h, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSeed(ctx, h) {
  ctx.fillStyle = "#8a5a3b";
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.02, h * 0.04, h * 0.012, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawSeedling(ctx, h) {
  drawStem(ctx, h * 0.18, h * 0.02, "#4aa564");
  drawLeaf(ctx, h * 0.03, -h * 0.16, h * 0.025, h * 0.045, Math.PI / 6, "#74c488");
  drawLeaf(ctx, -h * 0.03, -h * 0.16, h * 0.025, h * 0.045, -Math.PI / 6, "#74c488");
}

function drawMature(ctx, h) {
  drawStem(ctx, h * 0.28, h * 0.028, "#4aa564");
  drawLeaf(ctx, h * 0.05, -h * 0.22, h * 0.04, h * 0.07, Math.PI / 4, "#74c488");
  drawLeaf(ctx, -h * 0.05, -h * 0.22, h * 0.04, h * 0.07, -Math.PI / 4, "#74c488");
  drawLeaf(ctx, h * 0.06, -h * 0.12, h * 0.035, h * 0.06, Math.PI / 5, "#74c488");
  drawLeaf(ctx, -h * 0.06, -h * 0.12, h * 0.035, h * 0.06, -Math.PI / 5, "#74c488");
}

function drawFlower(ctx, h) {
  drawStem(ctx, h * 0.32, h * 0.032, "#4aa564");
  drawLeaf(ctx, h * 0.06, -h * 0.24, h * 0.04, h * 0.07, Math.PI / 4, "#74c488");
  drawLeaf(ctx, -h * 0.06, -h * 0.24, h * 0.04, h * 0.07, -Math.PI / 4, "#74c488");
  drawLeaf(ctx, h * 0.07, -h * 0.14, h * 0.04, h * 0.065, Math.PI / 6, "#74c488");
  drawLeaf(ctx, -h * 0.07, -h * 0.14, h * 0.04, h * 0.065, -Math.PI / 6, "#74c488");

  // Head
  ctx.save();
  ctx.translate(0, -h * 0.34);
  ctx.fillStyle = "#f6c343";
  ctx.beginPath();
  ctx.arc(0, 0, h * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#6d4a2f";
  ctx.beginPath();
  ctx.arc(0, 0, h * 0.03, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
