import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  BOARD_SPEC,
  SIGNALS,
  CN4_TEST_PADS,
  POWER_TEST_PADS,
  KEY_RESISTORS,
  TRACE_ROUTES,
  CAMERA_PRESETS
} from './boardData.js';
import { createPCBTextures } from './textures.js';

// ============================================================================
// Application State
// ============================================================================
const state = {
  mode: 'normal',           // 'normal' | 'bypass'
  isolation: 'resistors',   // 'resistors' (R104/R111) | 'cn4_cut'
  bypassMethod: 'split',    // 'split' (VGH+VGL) | 'both_vgh'
  swapped: false,           // false: ODD->VGH, EVEN->VGL | true: ODD->VGL, EVEN->VGH
  xray: 0,                  // 0..85 (%)
  showTopTraces: true,
  showBackTraces: true,
  showLabels: true,
  animateFlow: true,
  selectedSignal: null,
  visibleSignals: new Set(SIGNALS.map(s => s.id))
};

// ============================================================================
// Three.js Scene Setup
// ============================================================================
const container = document.getElementById('canvas-container');
const labelsLayer = document.getElementById('labels-layer');

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(...CAMERA_PRESETS.iso.pos);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.minDistance = 2.0;
controls.maxDistance = 28.0;
controls.target.set(...CAMERA_PRESETS.iso.target);

// Lighting Rig
const ambientLight = new THREE.AmbientLight(0xdbeafe, 0.85);
scene.add(ambientLight);

const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x0f172a, 0.75);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 1.55);
dirLight.position.set(8, 14, 8);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(2048, 2048);
dirLight.shadow.camera.near = 1;
dirLight.shadow.camera.far = 35;
dirLight.shadow.camera.left = -10;
dirLight.shadow.camera.right = 10;
dirLight.shadow.camera.top = 10;
dirLight.shadow.camera.bottom = -10;
scene.add(dirLight);

const bottomLight = new THREE.DirectionalLight(0x93c5fd, 0.7);
bottomLight.position.set(-6, -12, -4);
scene.add(bottomLight);

// Subtle engineering grid floor below board
const gridHelper = new THREE.GridHelper(32, 32, 0x1e3a5f, 0x0f1f36);
gridHelper.position.y = -2.2;
scene.add(gridHelper);

// Groups
const boardGroup = new THREE.Group();
scene.add(boardGroup);

const topTracesGroup = new THREE.Group();
const backTracesGroup = new THREE.Group();
const viasGroup = new THREE.Group();
const bypassGroup = new THREE.Group();
const pulseParticlesGroup = new THREE.Group();

boardGroup.add(topTracesGroup, backTracesGroup, viasGroup, bypassGroup, pulseParticlesGroup);

const interactables = [];
const traceMeshesBySignal = new Map();
const resistorMeshes = new Map();
const floatingLabels = [];
const pulseItems = [];

let pcbTopMat, pcbBackMat, pcbEdgeMat;

// ============================================================================
// 1. Build Stepped PCB Geometry (Faithful L-Shape + 4 Mounting Holes)
// ============================================================================
function createBoardShape() {
  const s = new THREE.Shape();
  // Shape coordinates (X = board X, Y = -board Z so rotateX(-PI/2) aligns properly)
  const xL = -7.4, xR = 7.4;
  const yTop = 3.2;      // z = -3.2
  const yBot = -3.2;     // z = +3.2
  const xStep = BOARD_SPEC.stepX;
  const yStep = -BOARD_SPEC.stepZ; // z = +0.18

  s.moveTo(xL, yStep);
  s.lineTo(xStep - 0.15, yStep);
  s.quadraticCurveTo(xStep, yStep, xStep, yStep - 0.15);
  s.lineTo(xStep, yBot + 0.18);
  s.quadraticCurveTo(xStep, yBot, xStep + 0.18, yBot);
  s.lineTo(xR - 0.18, yBot);
  s.quadraticCurveTo(xR, yBot, xR, yBot + 0.18);
  s.lineTo(xR, yTop - 0.18);
  s.quadraticCurveTo(xR, yTop, xR - 0.18, yTop);
  s.lineTo(xL + 0.18, yTop);
  s.quadraticCurveTo(xL, yTop, xL, yTop - 0.18);
  s.closePath();

  // 4 Mounting Holes (2 left, 2 right)
  const holes = [
    [-6.86, 1.50, 0.34],
    [-6.86, 0.42, 0.34],
    [6.84, 1.92, 0.34],
    [6.84, 0.84, 0.34]
  ];
  holes.forEach(([hx, hy, hr]) => {
    const h = new THREE.Path();
    h.absarc(hx, hy, hr, 0, Math.PI * 2, true);
    s.holes.push(h);
  });

  return s;
}

function buildPCB() {
  const { topTex, backTex } = createPCBTextures();
  const shape = createBoardShape();
  const extrudeSettings = {
    depth: BOARD_SPEC.thickness,
    bevelEnabled: false,
    curveSegments: 20
  };
  const geom = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  // Rotate so board lies flat in XZ plane, centered at Y = 0
  geom.rotateX(-Math.PI / 2);
  geom.translate(0, -BOARD_SPEC.thickness / 2, 0);

  // Normalize planar UVs for top & bottom faces
  const pos = geom.attributes.position;
  const uv = geom.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    uv.setXY(i, (x + 7.4) / 14.8, 1 - (z + 3.2) / 6.4);
  }
  uv.needsUpdate = true;

  pcbEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x0f3b1f,
    roughness: 0.65,
    metalness: 0.05,
    transparent: true,
    opacity: 1
  });

  pcbTopMat = new THREE.MeshStandardMaterial({
    map: topTex,
    roughness: 0.42,
    metalness: 0.12,
    transparent: true,
    opacity: 1
  });

  pcbBackMat = new THREE.MeshStandardMaterial({
    map: backTex,
    roughness: 0.5,
    metalness: 0.1,
    transparent: true,
    opacity: 1,
    side: THREE.FrontSide
  });

  // Main PCB core body
  const pcbMesh = new THREE.Mesh(geom, [pcbTopMat, pcbEdgeMat]);
  pcbMesh.receiveShadow = true;
  pcbMesh.castShadow = true;
  boardGroup.add(pcbMesh);

  // Dedicated Back Skin Plane (matches shape cleanly on -Y face)
  const backShapeGeom = new THREE.ShapeGeometry(shape, 20);
  backShapeGeom.rotateX(Math.PI / 2);
  const bPos = backShapeGeom.attributes.position;
  const bUv = backShapeGeom.attributes.uv;
  for (let i = 0; i < bPos.count; i++) {
    const x = bPos.getX(i);
    const z = bPos.getZ(i);
    bUv.setXY(i, (x + 7.4) / 14.8, 1 - (z + 3.2) / 6.4);
  }
  bUv.needsUpdate = true;
  const backMesh = new THREE.Mesh(backShapeGeom, pcbBackMat);
  backMesh.position.y = -BOARD_SPEC.thickness / 2 - 0.002;
  boardGroup.add(backMesh);

  // Plated Copper Rings around 4 mounting holes
  const ringGeom = new THREE.RingGeometry(0.34, 0.50, 28);
  ringGeom.rotateX(-Math.PI / 2);
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xd98a42,
    metalness: 0.78,
    roughness: 0.28,
    side: THREE.DoubleSide
  });
  const holeCoords = [[-6.86, -1.50], [-6.86, -0.42], [6.84, -1.92], [6.84, -0.84]];
  holeCoords.forEach(([hx, hz]) => {
    const rTop = new THREE.Mesh(ringGeom, copperMat);
    rTop.position.set(hx, BOARD_SPEC.thickness / 2 + 0.004, hz);
    boardGroup.add(rTop);
    const rBot = new THREE.Mesh(ringGeom, copperMat);
    rBot.position.set(hx, -BOARD_SPEC.thickness / 2 - 0.004, hz);
    boardGroup.add(rBot);
  });
}

// ============================================================================
// 2. Build Connectors (CN4: 50-pin, CN3: 50-pin, CN1: 51-pin)
// ============================================================================
function buildFFCConnector({ id, label, xCenter, zCenter, pinCount, width, isRightPin1, desc }) {
  const group = new THREE.Group();
  const yTop = BOARD_SPEC.thickness / 2;

  // Cream plastic housing
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.36, 0.20, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xebe6d5, roughness: 0.45 })
  );
  body.position.set(xCenter, yTop + 0.10, zCenter);
  body.castShadow = true;
  body.userData = { type: 'component', title: label, badge: 'کانکتور FFC', volt: '50 پین پنل', desc };
  interactables.push(body);
  group.add(body);

  // Black flip-lock latch
  const latch = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.12, 0.09, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.55 })
  );
  latch.position.set(xCenter, yTop + 0.21, zCenter - 0.10);
  group.add(latch);

  // Individual 50 Pins
  const pitch = width / (pinCount - 1);
  const startX = xCenter - width / 2;
  const pinGeom = new THREE.BoxGeometry(pitch * 0.48, 0.04, 0.26);
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe5c158, metalness: 0.85, roughness: 0.22 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.88, roughness: 0.22 });

  // Map right-side GIP pins (1..12) to signals
  const gipPinSignalMap = {
    1: { sig: 'VST_VCOM', name: 'VCOM_top' },
    2: { sig: 'VST_VCOM', name: 'VST' },
    3: { sig: 'VST_VCOM', name: 'VCOM_bottom' },
    4: { sig: 'VGH_EVEN', name: 'VGH_EVEN' },
    5: { sig: 'VGL',      name: 'VGL (-5V)' },
    6: { sig: 'CLK',      name: 'CLK6' },
    7: { sig: 'VGH_ODD',  name: 'VGH_ODD' },
    8: { sig: 'CLK',      name: 'CLK4' },
    9: { sig: 'CLK',      name: 'CLK5' },
    10: { sig: 'CLK',     name: 'CLK2' },
    11: { sig: 'CLK',     name: 'CLK3' },
    12: { sig: 'CLK',     name: 'CLK1' }
  };

  for (let i = 0; i < pinCount; i++) {
    const px = startX + i * pitch;
    const pinNum = isRightPin1 ? (pinCount - i) : (i + 1);
    const mapped = gipPinSignalMap[pinNum];

    const pinMesh = new THREE.Mesh(pinGeom, mapped ? goldMat : silverMat);
    pinMesh.position.set(px, yTop + 0.02, zCenter + 0.26);

    pinMesh.userData = {
      type: 'pin',
      signal: mapped ? mapped.sig : null,
      title: `${id} — پین ${pinNum}${mapped ? ` (${mapped.name})` : ''}`,
      badge: `کانکتور ${id}`,
      volt: mapped ? SIGNALS.find(s => s.id === mapped.sig).normalVoltage : 'داده Mini-LVDS / تغذیه',
      desc: mapped
        ? `پین شماره ${pinNum} کانکتور ${id} متعلق به مسیر ${mapped.name}. جهت شمارش در این کانکتور از راست (پین ۱) به چپ (پین ۵۰) است.`
        : `پین شماره ${pinNum} کانکتور ${id} (ارسال دیتای تصویر و رفرنس گاما به برد آدرس پنل).`
    };
    interactables.push(pinMesh);
    group.add(pinMesh);
  }

  boardGroup.add(group);
  registerLabel(id, new THREE.Vector3(xCenter, yTop + 0.38, zCenter - 0.25));
}

function buildLVDSConnector() {
  const yTop = BOARD_SPEC.thickness / 2;
  const xCenter = -0.45, zCenter = 2.66, width = 3.1;

  // Metallic outer shield
  const shield = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.42, 0.34, 0.56),
    new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.85, roughness: 0.3 })
  );
  shield.position.set(xCenter, yTop + 0.17, zCenter + 0.05);
  shield.castShadow = true;
  shield.userData = {
    type: 'component',
    title: 'CN1 — ورودی LVDS و تغذیه ۱۲ ولت',
    badge: 'کانکتور ورودی ۵۱ پین',
    volt: '+12V DC (پین‌های ۴۷ تا ۵۱)',
    desc: 'ورودی کابل فلت از مین‌برد تلویزیون. پین ۱ در سمت چپ و پین‌های تغذیه ۱۲ ولت در سمت راست (متصل به فیوز F1) قرار دارند.'
  };
  interactables.push(shield);
  boardGroup.add(shield);

  // Black inner housing
  const housing = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.15, 0.26, 0.36),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6 })
  );
  housing.position.set(xCenter, yTop + 0.18, zCenter - 0.12);
  boardGroup.add(housing);

  // 51 Individual pins emerging upward (-Z)
  const pinCount = 51;
  const pitch = width / (pinCount - 1);
  const startX = xCenter - width / 2;
  const pinGeom = new THREE.BoxGeometry(pitch * 0.48, 0.04, 0.24);
  const pinMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.88, roughness: 0.22 });
  const pwrMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.22 });

  for (let i = 0; i < pinCount; i++) {
    const pinNum = i + 1;
    const is12V = pinNum >= 47;
    const pm = new THREE.Mesh(pinGeom, is12V ? pwrMat : pinMat);
    pm.position.set(startX + i * pitch, yTop + 0.02, zCenter - 0.35);
    pm.userData = {
      type: 'pin',
      title: `CN1 — پین ${pinNum}${is12V ? ' (VIN +12V)' : ''}`,
      badge: 'کانکتور CN1',
      volt: is12V ? '+12.0V DC' : 'سیگنال LVDS / GND',
      desc: is12V
        ? 'ورودی برق ۱۲ ولت از مین‌برد که مستقیماً به فیوز F1 (2A) می‌رود.'
        : `پین شماره ${pinNum} ورودی LVDS از مین‌برد به پردازنده تصویر UC1.`
    };
    interactables.push(pm);
    boardGroup.add(pm);
  }

  registerLabel('CN1 (LVDS / 12V)', new THREE.Vector3(xCenter, yTop + 0.48, zCenter + 0.15));
}

// ============================================================================
// 3. Build Essential ICs, Power Components, Test Pads & Bypass Resistors
// ============================================================================
function buildComponents() {
  const yTop = BOARD_SPEC.thickness / 2;
  const icMat = new THREE.MeshStandardMaterial({ color: 0x1b2029, roughness: 0.38, metalness: 0.15 });
  const leadMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.9, roughness: 0.2 });

  // Helper for QFN IC with side silver pins
  const createQFN = ({ name, sub, x, z, size, h, volt, desc, tip }) => {
    const g = new THREE.Group();
    const chip = new THREE.Mesh(new THREE.BoxGeometry(size, h, size), icMat);
    chip.position.set(x, yTop + h / 2, z);
    chip.castShadow = true;
    chip.userData = { type: 'component', title: `${name} (${sub})`, badge: 'آی‌سی اصلی', volt, desc, tip };
    interactables.push(chip);
    g.add(chip);

    // Pin 1 dot
    const dot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.01, 12),
      new THREE.MeshBasicMaterial({ color: 0x94a3b8 })
    );
    dot.position.set(x - size * 0.36, yTop + h + 0.005, z - size * 0.36);
    g.add(dot);

    // Subtle side leads
    const leadsPerSide = 12;
    const lg = new THREE.BoxGeometry(0.03, 0.035, 0.07);
    for (let i = 0; i < leadsPerSide; i++) {
      const off = -size * 0.42 + (i / (leadsPerSide - 1)) * size * 0.84;
      const pN = new THREE.Mesh(lg, leadMat); pN.position.set(x + off, yTop + 0.018, z - size / 2 - 0.02); g.add(pN);
      const pS = new THREE.Mesh(lg, leadMat); pS.position.set(x + off, yTop + 0.018, z + size / 2 + 0.02); g.add(pS);
      const pW = new THREE.Mesh(lg, leadMat); pW.rotation.y = Math.PI / 2; pW.position.set(x - size / 2 - 0.02, yTop + 0.018, z + off); g.add(pW);
      const pE = new THREE.Mesh(lg, leadMat); pE.rotation.y = Math.PI / 2; pE.position.set(x + size / 2 + 0.02, yTop + 0.018, z + off); g.add(pE);
    }

    boardGroup.add(g);
    registerLabel(`${name} (${sub})`, new THREE.Vector3(x, yTop + h + 0.24, z));
  };

  // UC1 - T-Con Processor (SW0871)
  createQFN({
    name: 'UC1',
    sub: 'SW0871',
    x: -0.58,
    z: 0.08,
    size: 0.92,
    h: 0.14,
    volt: 'VCC +3.3V / Core +1.2V',
    desc: 'آی‌سی پردازشگر اصلی T-Con (مدل LG Display SW0871). دیتای LVDS را از CN1 دریافت کرده و سیگنال‌های Mini-LVDS و پالس‌های کنترلی GCLK/GST/MCLK را به U11 و پنل می‌فرستد.'
  });

  // U11 - DC-DC PMIC + Level Shifter (SW5084B)
  createQFN({
    name: 'U11',
    sub: 'SW5084B',
    x: 2.98,
    z: 0.36,
    size: 1.04,
    h: 0.16,
    volt: 'VGH +28V | VGL -5V | VDD +15.9V',
    desc: 'آی‌سی ترکیبی تغذیه (DC-DC PMIC) و لول‌شیفتر (Level Shifter). تمام ولتاژهای پنل و همچنین سیگنال‌های CLK1–6، VST، VGH_ODD و VGH_EVEN را تولید می‌کند.',
    tip: 'در مشکل فریز شدن تصویر، با برداشتن مقاومت‌های R104 و R111 در سمت راست این آی‌سی، خروجی‌های متناوب VGH_ODD/EVEN را از آن جدا کرده و بایپس انجام می‌دهیم.'
  });

  // Fuse F1 (ET 2A / 125V)
  const fuseBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.16, 0.26),
    new THREE.MeshStandardMaterial({ color: 0xf5f0dc, roughness: 0.4 })
  );
  fuseBody.position.set(1.12, yTop + 0.08, 1.96);
  fuseBody.userData = {
    type: 'component',
    title: 'F1 — فیوز ورودی (ET 2A / 125V)',
    badge: 'محافظت تغذیه',
    volt: '+12.0V DC دو سر فیوز',
    desc: 'فیوز ۲ آمپر ورودی ۱۲ ولت برد. در اولین مرحله عیب‌یابی، ولتاژ ۱۲ ولت در هر دو طرف این فیوز چک می‌شود.'
  };
  interactables.push(fuseBody);
  boardGroup.add(fuseBody);

  const capMat = new THREE.MeshStandardMaterial({ color: 0xd4a644, metalness: 0.85, roughness: 0.25 });
  [-0.20, 0.20].forEach(dx => {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.17, 0.27), capMat);
    cap.position.set(1.12 + dx, yTop + 0.085, 1.96);
    boardGroup.add(cap);
  });
  registerLabel('F1 (2A)', new THREE.Vector3(1.12, yTop + 0.30, 1.96));

  // Shielded Inductors L1 (220) & L3 (220)
  const indMat = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: 0.55, metalness: 0.35 });
  [
    { id: 'L1', x: 1.56, z: 1.18, desc: 'سلف ۲۲ میکروهانری (220) مدار مبدل باک VCC/HVDD.' },
    { id: 'L3', x: 3.68, z: 1.96, desc: 'سلف ۲۲ میکروهانری (220) مدار بوست تولید AVDD/VDD (+15.9V) و VGH.' }
  ].forEach(ind => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.32, 0.76), indMat);
    mesh.position.set(ind.x, yTop + 0.16, ind.z);
    mesh.castShadow = true;
    mesh.userData = { type: 'component', title: `${ind.id} — سلف قدرت 220 (22µH)`, badge: 'مدار DC-DC', volt: 'سوئیچینگ تغذیه', desc: ind.desc };
    interactables.push(mesh);
    boardGroup.add(mesh);
  });

  // Back-side SMD Capacitors C116 & C122
  const cerMat = new THREE.MeshStandardMaterial({ color: 0x9c6b43, roughness: 0.4 });
  [
    { id: 'C116', x: 3.92, z: 2.02 },
    { id: 'C122', x: 3.24, z: 2.26 }
  ].forEach(c => {
    const cm = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.14), cerMat);
    cm.position.set(c.x, -BOARD_SPEC.thickness / 2 - 0.04, c.z);
    cm.userData = { type: 'component', title: `${c.id} (پشت برد)`, badge: 'خازن فیلتر SMD', volt: 'فیلتر ریل تغذیه', desc: `خازن سرامیکی ${c.id} در سطح پشت برد نزدیک بخش تغذیه.` };
    interactables.push(cm);
    boardGroup.add(cm);
  });

  // Key Bypass & Power Resistors (R104, R111, R513, R108, R107)
  KEY_RESISTORS.forEach(r => {
    const rg = new THREE.Group();
    // Copper solder pads underneath (remain visible when resistor is removed in bypass mode!)
    const padMat = new THREE.MeshStandardMaterial({ color: 0xe6b84c, metalness: 0.85, roughness: 0.2 });
    const pL = new THREE.Mesh(new THREE.BoxGeometry(r.w * 0.42, 0.015, r.d * 1.15), padMat);
    pL.position.set(r.x - r.w * 0.35, yTop + 0.008, r.z);
    const pR = new THREE.Mesh(new THREE.BoxGeometry(r.w * 0.42, 0.015, r.d * 1.15), padMat);
    pR.position.set(r.x + r.w * 0.35, yTop + 0.008, r.z);
    boardGroup.add(pL, pR);

    // Resistor body
    const bodyMat = new THREE.MeshStandardMaterial({
      color: r.isBypassResistor ? 0x1e293b : 0x262626,
      roughness: 0.35
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(r.w, 0.065, r.d), bodyMat);
    body.position.set(r.x, yTop + 0.042, r.z);
    body.userData = {
      type: 'resistor',
      id: r.id,
      signal: r.signal,
      title: r.name,
      badge: r.isBypassResistor ? 'مقاومت کلیدی بایپس' : 'مقاومت ریل ولتاژ',
      volt: r.volt,
      desc: r.desc,
      tip: r.tip
    };
    interactables.push(body);
    rg.add(body);

    // Silver end caps
    const capG = new THREE.BoxGeometry(r.w * 0.22, 0.07, r.d * 1.02);
    const c1 = new THREE.Mesh(capG, leadMat); c1.position.set(r.x - r.w * 0.42, yTop + 0.042, r.z);
    const c2 = new THREE.Mesh(capG, leadMat); c2.position.set(r.x + r.w * 0.42, yTop + 0.042, r.z);
    rg.add(c1, c2);

    boardGroup.add(rg);
    resistorMeshes.set(r.id, rg);

    if (r.isBypassResistor) {
      registerLabel(r.id, new THREE.Vector3(r.x + 0.14, yTop + 0.22, r.z));
    }
  });

  // 12 Staggered Golden Test Pads under CN4
  const padGeom = new THREE.CylinderGeometry(0.065, 0.065, 0.018, 18);
  CN4_TEST_PADS.forEach(tp => {
    const sigObj = SIGNALS.find(s => s.id === tp.signal);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xf4c44e,
      emissive: sigObj ? sigObj.hex : 0x000000,
      emissiveIntensity: 0.18,
      metalness: 0.85,
      roughness: 0.2
    });
    const m = new THREE.Mesh(padGeom, mat);
    m.position.set(tp.x, yTop + 0.012, tp.z);
    m.userData = {
      type: 'testpad',
      id: tp.id,
      signal: tp.signal,
      title: `تست‌پد ${tp.name} (زیر CN4 — پین ${tp.pin})`,
      badge: 'تست‌پد طلایی CN4',
      volt: tp.volt,
      desc: `نقطه تست و لحیم‌کاری ${tp.name} متصل به پین شماره ${tp.pin} کانکتور CN4.`,
      tip: (tp.signal === 'VGH_ODD' || tp.signal === 'VGH_EVEN')
        ? 'در حالت بایپس می‌توانید سر سیم جامپر را مستقیماً به این تست‌پد طلایی لحیم کنید.'
        : null
    };
    interactables.push(m);
    boardGroup.add(m);
  });

  // Key Power Test Pads (VGH, VGL, VCC, HVDD, VDD, VIN)
  const pPadGeom = new THREE.CylinderGeometry(0.085, 0.085, 0.02, 20);
  POWER_TEST_PADS.forEach(tp => {
    const sigObj = tp.signal ? SIGNALS.find(s => s.id === tp.signal) : null;
    const mat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: sigObj ? sigObj.hex : 0x000000,
      emissiveIntensity: sigObj ? 0.35 : 0.08,
      metalness: 0.85,
      roughness: 0.18
    });
    const m = new THREE.Mesh(pPadGeom, mat);
    m.position.set(tp.x, yTop + 0.014, tp.z);
    m.userData = {
      type: 'testpad',
      id: tp.id,
      signal: tp.signal,
      title: `تست‌پد ${tp.name}`,
      badge: 'تست‌پد تغذیه',
      volt: tp.volt,
      desc: tp.desc
    };
    interactables.push(m);
    boardGroup.add(m);

    if (tp.id === 'TP_VGH' || tp.id === 'TP_VGL') {
      registerLabel(tp.name, new THREE.Vector3(tp.x, yTop + 0.24, tp.z));
    }
  });
}

// ============================================================================
// 4. Build 6 Critical Signal Traces (Top & Back Layers + 3D Copper Vias)
// ============================================================================
function buildTraces() {
  const yTop = BOARD_SPEC.thickness / 2 + 0.022;
  const yBack = -BOARD_SPEC.thickness / 2 - 0.022;
  const viaMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.9, roughness: 0.2 });

  SIGNALS.forEach(s => traceMeshesBySignal.set(s.id, []));

  TRACE_ROUTES.forEach(route => {
    const sigObj = SIGNALS.find(s => s.id === route.signal);
    const y = route.layer === 'top' ? yTop : yBack;
    const targetGroup = route.layer === 'top' ? topTracesGroup : backTracesGroup;

    const pts3D = route.points.map(([x, z]) => new THREE.Vector3(x, y, z));
    const curve = new THREE.CatmullRomCurve3(pts3D, false, 'catmullrom', 0.05);
    const tubeGeom = new THREE.TubeGeometry(curve, Math.max(24, pts3D.length * 14), route.width * 0.55, 8, false);

    const mat = new THREE.MeshStandardMaterial({
      color: sigObj.hex,
      emissive: sigObj.hex,
      emissiveIntensity: 0.35,
      roughness: 0.28,
      metalness: 0.25,
      transparent: true,
      opacity: 0.95
    });

    const mesh = new THREE.Mesh(tubeGeom, mat);
    mesh.userData = {
      type: 'trace',
      signal: route.signal,
      layer: route.layer,
      title: sigObj.faName,
      badge: route.layer === 'top' ? 'مسیر لایه رو (Top)' : 'مسیر لایه پشت / داخلی',
      volt: sigObj.normalVoltage,
      desc: sigObj.desc,
      tip: sigObj.bypassDesc
    };
    interactables.push(mesh);
    targetGroup.add(mesh);
    traceMeshesBySignal.get(route.signal).push(mesh);

    // Animated signal flow pulse dot
    const pulseDot = new THREE.Mesh(
      new THREE.SphereGeometry(route.width * 0.95, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    pulseParticlesGroup.add(pulseDot);
    pulseItems.push({
      mesh: pulseDot,
      curve,
      signal: route.signal,
      layer: route.layer,
      t: Math.random(),
      speed: 0.18 + Math.random() * 0.12
    });

    // 3D Copper Vias connecting Top & Back layers
    if (route.vias) {
      route.vias.forEach(([vx, vz]) => {
        const viaMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.052, 0.052, BOARD_SPEC.thickness + 0.06, 14),
          viaMat
        );
        viaMesh.position.set(vx, 0, vz);
        viaMesh.userData = {
          type: 'via',
          signal: route.signal,
          title: `Via اتصال لایه — ${sigObj.name}`,
          badge: 'پلیتد ویا (Through-Via)',
          volt: sigObj.normalVoltage,
          desc: `حفره متالیزه انتقال مسیر ${sigObj.name} بین لایه رو و لایه پشت/داخلی برد.`
        };
        interactables.push(viaMesh);
        viasGroup.add(viaMesh);
        traceMeshesBySignal.get(route.signal).push(viaMesh);
      });
    }
  });
}

// ============================================================================
// 5. Bypass Overlay Builder (Cut/Desolder Markers + 3D Curved Jumper Wires)
// ============================================================================
let bypassDynamicLabels = [];

function clearBypassVisuals() {
  while (bypassGroup.children.length > 0) {
    const child = bypassGroup.children[0];
    if (child.geometry) child.geometry.dispose();
    if (child.material) child.material.dispose();
    bypassGroup.remove(child);
  }
  bypassDynamicLabels.forEach(item => item.el.remove());
  bypassDynamicLabels = [];
}

function addBypassLabel(text, pos3D, cssClass = 'cut-marker', borderColor = null) {
  const el = document.createElement('div');
  el.className = `floating-label ${cssClass}`;
  el.textContent = text;
  if (borderColor) el.style.borderColor = borderColor;
  labelsLayer.appendChild(el);
  bypassDynamicLabels.push({ el, pos: pos3D });
}

function createCurvedJumperWire(startVec, endVec, peakY, hexColor, labelText) {
  const mid1 = new THREE.Vector3().lerpVectors(startVec, endVec, 0.25);
  mid1.y = peakY * 0.85;
  const mid2 = new THREE.Vector3().lerpVectors(startVec, endVec, 0.5);
  mid2.y = peakY;
  const mid3 = new THREE.Vector3().lerpVectors(startVec, endVec, 0.75);
  mid3.y = peakY * 0.85;

  const curve = new THREE.CatmullRomCurve3([startVec, mid1, mid2, mid3, endVec]);
  const wireGeom = new THREE.TubeGeometry(curve, 48, 0.045, 12, false);
  const wireMat = new THREE.MeshStandardMaterial({
    color: hexColor,
    emissive: hexColor,
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.15
  });
  const wireMesh = new THREE.Mesh(wireGeom, wireMat);
  wireMesh.castShadow = true;
  bypassGroup.add(wireMesh);

  // Shiny solder beads at both ends
  const solderGeom = new THREE.SphereGeometry(0.085, 16, 16);
  const solderMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.95,
    roughness: 0.15
  });
  const s1 = new THREE.Mesh(solderGeom, solderMat); s1.position.copy(startVec);
  const s2 = new THREE.Mesh(solderGeom, solderMat); s2.position.copy(endVec);
  bypassGroup.add(s1, s2);

  addBypassLabel(labelText, mid2.clone().add(new THREE.Vector3(0, 0.18, 0)), 'wire-label', `#${hexColor.toString(16).padStart(6, '0')}`);
}

function createCutRing(x, z, text) {
  const yTop = BOARD_SPEC.thickness / 2 + 0.05;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.20, 0.032, 12, 24),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, yTop, z);
  bypassGroup.add(ring);

  // Cross X icon
  const barG = new THREE.BoxGeometry(0.28, 0.035, 0.045);
  const barM = new THREE.MeshBasicMaterial({ color: 0xff2222 });
  const b1 = new THREE.Mesh(barG, barM); b1.position.set(x, yTop + 0.02, z); b1.rotation.y = Math.PI / 4;
  const b2 = new THREE.Mesh(barG, barM); b2.position.set(x, yTop + 0.02, z); b2.rotation.y = -Math.PI / 4;
  bypassGroup.add(b1, b2);

  addBypassLabel(text, new THREE.Vector3(x, yTop + 0.25, z), 'cut-marker');
}

function updateBypassVisuals() {
  clearBypassVisuals();

  const r104Group = resistorMeshes.get('R104');
  const r111Group = resistorMeshes.get('R111');

  if (state.mode === 'normal') {
    // Restore factory resistors
    if (r104Group) r104Group.visible = true;
    if (r111Group) r111Group.visible = true;
    return;
  }

  const yTop = BOARD_SPEC.thickness / 2 + 0.03;

  // Determine isolation points
  let targetOddPos, targetEvenPos;
  if (state.isolation === 'resistors') {
    // Hide R104 & R111 to show they are desoldered/removed
    if (r104Group) r104Group.visible = false;
    if (r111Group) r111Group.visible = false;
    createCutRing(3.92, -0.35, '✂ برداشتن R104');
    createCutRing(3.92, -0.15, '✂ برداشتن R111');
    // Solder jumpers onto the output-side pads of R104 & R111 (right pad)
    targetOddPos  = new THREE.Vector3(4.02, yTop, -0.35);
    targetEvenPos = new THREE.Vector3(4.02, yTop, -0.15);
  } else {
    // Keep R104 & R111 in place; cut right before CN4 test pads
    if (r104Group) r104Group.visible = true;
    if (r111Group) r111Group.visible = true;
    createCutRing(-3.73, -1.62, '✂ برش مسیر ODD');
    createCutRing(-3.49, -1.50, '✂ برش مسیر EVEN');
    // Solder jumpers directly to CN4 golden test pads
    targetOddPos  = new THREE.Vector3(-3.73, yTop, -2.02);
    targetEvenPos = new THREE.Vector3(-3.49, yTop, -1.80);
  }

  // Source pads
  const srcVGH = new THREE.Vector3(4.58, yTop, -1.08); // TP_VGH (+28V)
  const srcVGL = state.isolation === 'resistors'
    ? new THREE.Vector3(1.62, yTop, -0.68)             // TP_VGL near U11
    : new THREE.Vector3(-3.57, yTop, -2.02);           // TP_VGL right under CN4!

  const summaryEl = document.getElementById('bypass-summary');

  if (state.bypassMethod === 'both_vgh') {
    createCurvedJumperWire(srcVGH, targetOddPos,  0.95, 0xef4444, 'جامپر +28V → VGH_ODD');
    createCurvedJumperWire(srcVGH, targetEvenPos, 1.32, 0xf97316, 'جامپر +28V → VGH_EVEN');
    summaryEl.innerHTML = `
      <div><span class="wire-pill wire-red">سیم ۱ (+28V)</span> VGH → <strong>VGH_ODD</strong></div>
      <div><span class="wire-pill wire-red">سیم ۲ (+28V)</span> VGH → <strong>VGH_EVEN</strong></div>
    `;
  } else {
    if (!state.swapped) {
      createCurvedJumperWire(srcVGH, targetOddPos,  0.95, 0xef4444, 'سیم قرمز (+28V) → VGH_ODD');
      createCurvedJumperWire(srcVGL, targetEvenPos, 1.25, 0x38bdf8, 'سیم آبی (-5V) → VGH_EVEN');
      summaryEl.innerHTML = `
        <div><span class="wire-pill wire-red">سیم قرمز (+28V)</span> VGH → <strong>VGH_ODD</strong></div>
        <div><span class="wire-pill wire-blue">سیم آبی (-5V)</span> VGL → <strong>VGH_EVEN</strong></div>
      `;
    } else {
      createCurvedJumperWire(srcVGH, targetEvenPos, 0.95, 0xef4444, 'سیم قرمز (+28V) → VGH_EVEN');
      createCurvedJumperWire(srcVGL, targetOddPos,  1.25, 0x38bdf8, 'سیم آبی (-5V) → VGH_ODD');
      summaryEl.innerHTML = `
        <div><span class="wire-pill wire-red">سیم قرمز (+28V)</span> VGH → <strong>VGH_EVEN</strong></div>
        <div><span class="wire-pill wire-blue">سیم آبی (-5V)</span> VGL → <strong>VGH_ODD</strong></div>
      `;
    }
  }
}

// ============================================================================
// 6. Floating Labels Manager
// ============================================================================
function registerLabel(text, pos3D) {
  const el = document.createElement('div');
  el.className = 'floating-label';
  el.textContent = text;
  labelsLayer.appendChild(el);
  floatingLabels.push({ el, pos: pos3D });
}

const tempV = new THREE.Vector3();
function projectLabels() {
  const allLabels = [...floatingLabels, ...bypassDynamicLabels];
  const widthHalf = window.innerWidth / 2;
  const heightHalf = window.innerHeight / 2;

  allLabels.forEach(item => {
    const isBypassLbl = bypassDynamicLabels.includes(item);
    if (!state.showLabels && !isBypassLbl) {
      item.el.style.display = 'none';
      return;
    }
    tempV.copy(item.pos).project(camera);
    if (tempV.z > 1) {
      item.el.style.display = 'none';
      return;
    }
    item.el.style.display = 'block';
    const x = (tempV.x * widthHalf) + widthHalf;
    const y = -(tempV.y * heightHalf) + heightHalf;
    item.el.style.left = `${x}px`;
    item.el.style.top = `${y}px`;
  });
}

// ============================================================================
// 7. Camera Smooth Transition & Interaction (Raycasting + Double-Click Zoom)
// ============================================================================
let camAnim = null;

function animateCameraTo(posArr, targetArr, duration = 650) {
  camAnim = {
    startPos: camera.position.clone(),
    endPos: new THREE.Vector3(...posArr),
    startTarget: controls.target.clone(),
    endTarget: new THREE.Vector3(...targetArr),
    startTime: performance.now(),
    duration
  };
}

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const tooltipEl = document.getElementById('hover-tooltip');

function getHit(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(interactables, false);
  return hits.find(h => h.object.visible) || null;
}

renderer.domElement.addEventListener('pointermove', (e) => {
  const hit = getHit(e);
  if (hit && hit.object.userData && hit.object.userData.title) {
    renderer.domElement.style.cursor = 'pointer';
    tooltipEl.textContent = hit.object.userData.title;
    tooltipEl.style.left = `${e.clientX + 14}px`;
    tooltipEl.style.top = `${e.clientY - 10}px`;
    tooltipEl.classList.remove('hidden');
  } else {
    renderer.domElement.style.cursor = 'grab';
    tooltipEl.classList.add('hidden');
  }
});

let downPos = { x: 0, y: 0 };
renderer.domElement.addEventListener('pointerdown', (e) => {
  downPos = { x: e.clientX, y: e.clientY };
});

renderer.domElement.addEventListener('pointerup', (e) => {
  const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
  if (dist > 6) return; // Was dragging camera
  const hit = getHit(e);
  if (hit && hit.object.userData) {
    const d = hit.object.userData;
    updateInspector(d);
    if (d.signal) {
      highlightSignal(d.signal);
    } else {
      highlightSignal(null);
    }
  }
});

// Double-click to zoom microscopically onto any part of the board
renderer.domElement.addEventListener('dblclick', (e) => {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(boardGroup.children, true);
  if (hits.length > 0) {
    const p = hits[0].point;
    const dir = camera.position.clone().sub(controls.target).normalize();
    const newPos = p.clone().addScaledVector(dir, 3.6);
    if (Math.abs(newPos.y) < 1.2) newPos.y = (camera.position.y >= 0 ? 2.4 : -2.4);
    animateCameraTo([newPos.x, newPos.y, newPos.z], [p.x, p.y, p.z], 550);
  }
});

// ============================================================================
// 8. Inspector & Signal Highlighting
// ============================================================================
function updateInspector(data) {
  document.getElementById('insp-badge').textContent = data.badge || 'قطعه / مسیر';
  document.getElementById('insp-title').textContent = data.title || '—';
  document.getElementById('insp-meta').innerHTML = `
    <span class="meta-pill">ولتاژ: ${data.volt || '—'}</span>
    <span class="meta-pill">وضعیت: ${state.mode === 'bypass' ? 'حالت بایپس' : 'حالت عادی'}</span>
  `;
  document.getElementById('insp-desc').textContent = data.desc || '';
  const tipEl = document.getElementById('insp-tip');
  if (data.tip) {
    tipEl.textContent = `💡 نکته تعمیر: ${data.tip}`;
    tipEl.classList.remove('hidden');
  } else {
    tipEl.classList.add('hidden');
  }
  document.getElementById('btn-clear-selection').classList.remove('hidden');
}

function highlightSignal(signalId) {
  state.selectedSignal = signalId;

  document.querySelectorAll('.sig-row').forEach(row => {
    row.classList.toggle('selected', row.dataset.signal === signalId);
  });

  SIGNALS.forEach(sig => {
    const meshes = traceMeshesBySignal.get(sig.id) || [];
    const isVisible = state.visibleSignals.has(sig.id);
    const isSelected = !signalId || signalId === sig.id;
    meshes.forEach(m => {
      m.visible = isVisible;
      if (m.material && m.material.emissiveIntensity !== undefined) {
        m.material.emissiveIntensity = isSelected ? (signalId ? 0.95 : 0.35) : 0.05;
        m.material.opacity = isSelected ? 0.98 : 0.20;
      }
    });
  });
}

// ============================================================================
// 9. UI Bindings & Mode Switching
// ============================================================================
function setMode(newMode) {
  state.mode = newMode;
  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === newMode);
  });

  const bypassPanel = document.getElementById('bypass-panel');
  const statusEl = document.getElementById('status-mode-text');

  if (newMode === 'bypass') {
    bypassPanel.classList.remove('hidden');
    statusEl.innerHTML = 'وضعیت: <strong style="color:#fbbf24">⚡ حالت بایپس فعال است (نمایش نقاط برش و سیم‌کشی)</strong>';
    // Focus camera nicely on the active isolation zone
    if (state.isolation === 'resistors') {
      animateCameraTo(CAMERA_PRESETS.u11.pos, CAMERA_PRESETS.u11.target);
    } else {
      animateCameraTo(CAMERA_PRESETS.cn4.pos, CAMERA_PRESETS.cn4.target);
    }
  } else {
    bypassPanel.classList.add('hidden');
    statusEl.innerHTML = 'وضعیت: <strong style="color:#4ade80">حالت عادی (برد فابریک)</strong>';
  }

  updateBypassVisuals();
}

function initUI() {
  // Build Signals Filter List
  const listEl = document.getElementById('signals-list');
  SIGNALS.forEach(sig => {
    const row = document.createElement('div');
    row.className = 'sig-row';
    row.dataset.signal = sig.id;
    row.innerHTML = `
      <div class="sig-left">
        <input type="checkbox" checked data-sig-chk="${sig.id}" />
        <span class="sig-swatch" style="background:${sig.color}"></span>
        <span class="sig-name">${sig.name}</span>
      </div>
      <span class="sig-volt">${sig.normalVoltage.split(' ')[0]}</span>
    `;
    row.addEventListener('click', (e) => {
      if (e.target.tagName === 'INPUT') return;
      const next = state.selectedSignal === sig.id ? null : sig.id;
      highlightSignal(next);
      if (next) {
        updateInspector({
          badge: 'شبکه سیگنال',
          title: sig.faName,
          volt: sig.normalVoltage,
          desc: sig.desc,
          tip: sig.bypassDesc
        });
      }
    });
    row.querySelector('input').addEventListener('change', (e) => {
      if (e.target.checked) state.visibleSignals.add(sig.id);
      else state.visibleSignals.delete(sig.id);
      highlightSignal(state.selectedSignal);
    });
    listEl.appendChild(row);
  });

  // Top Mode Switcher
  document.getElementById('btn-mode-normal').addEventListener('click', () => setMode('normal'));
  document.getElementById('btn-mode-bypass').addEventListener('click', () => setMode('bypass'));
  document.getElementById('btn-turn-off-bypass').addEventListener('click', () => setMode('normal'));

  // Bypass Isolation Toggle
  document.querySelectorAll('[data-iso]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-iso]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.isolation = btn.dataset.iso;
      document.getElementById('iso-hint').textContent = state.isolation === 'resistors'
        ? 'توصیه‌شده: برداشتن مقاومت‌های 0Ω (R104 و R111) بدون آسیب به ترک برد و کاملاً قابل برگشت.'
        : 'روش جایگزین: برش ظریف مسیر قبل از تست‌پدهای CN4 (مناسب برای ایزوله‌کردن صرفاً سمت چپ پنل).';
      updateBypassVisuals();
      const targetCam = state.isolation === 'resistors' ? CAMERA_PRESETS.u11 : CAMERA_PRESETS.cn4;
      animateCameraTo(targetCam.pos, targetCam.target);
    });
  });

  // Bypass Method Toggle
  document.querySelectorAll('[data-method]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-method]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.bypassMethod = btn.dataset.method;
      document.getElementById('btn-swap-odd-even').classList.toggle('hidden', state.bypassMethod === 'both_vgh');
      updateBypassVisuals();
    });
  });

  // Swap ODD / EVEN
  document.getElementById('btn-swap-odd-even').addEventListener('click', () => {
    state.swapped = !state.swapped;
    updateBypassVisuals();
  });

  // Bypass Nets Only Quick Filter
  let bypassFilterActive = false;
  document.getElementById('btn-bypass-nets-only').addEventListener('click', (e) => {
    bypassFilterActive = !bypassFilterActive;
    e.target.textContent = bypassFilterActive ? 'نمایش همه ۶ مسیر' : 'فقط مسیرهای بایپس';
    SIGNALS.forEach(sig => {
      const show = !bypassFilterActive || sig.isBypassTarget;
      if (show) state.visibleSignals.add(sig.id);
      else state.visibleSignals.delete(sig.id);
      const chk = document.querySelector(`[data-sig-chk="${sig.id}"]`);
      if (chk) chk.checked = show;
    });
    highlightSignal(null);
  });

  // Camera Presets
  document.querySelectorAll('.cam-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.cam-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const p = CAMERA_PRESETS[btn.dataset.cam];
      if (p) animateCameraTo(p.pos, p.target);
      document.getElementById('sidebar').classList.remove('open');
    });
  });

  document.getElementById('btn-reset-view').addEventListener('click', () => {
    animateCameraTo(CAMERA_PRESETS.iso.pos, CAMERA_PRESETS.iso.target);
    highlightSignal(null);
  });

  // X-Ray Slider
  const xraySlider = document.getElementById('slider-xray');
  xraySlider.addEventListener('input', () => {
    state.xray = Number(xraySlider.value);
    document.getElementById('xray-val').textContent = `${state.xray}%`;
    const op = Math.max(0.15, 1 - state.xray / 100);
    pcbTopMat.opacity = op;
    pcbBackMat.opacity = op;
    pcbEdgeMat.opacity = op;
  });

  // Inspection Light Angle Slider
  const lightSlider = document.getElementById('slider-light');
  lightSlider.addEventListener('input', () => {
    const deg = Number(lightSlider.value);
    document.getElementById('light-val').textContent = `${deg}°`;
    const rad = (deg * Math.PI) / 180;
    dirLight.position.set(Math.cos(rad) * 12, 13, Math.sin(rad) * 12);
  });

  // Layer Checkboxes
  document.getElementById('chk-top-traces').addEventListener('change', (e) => {
    state.showTopTraces = e.target.checked;
    topTracesGroup.visible = state.showTopTraces;
  });
  document.getElementById('chk-back-traces').addEventListener('change', (e) => {
    state.showBackTraces = e.target.checked;
    backTracesGroup.visible = state.showBackTraces;
  });
  document.getElementById('chk-labels').addEventListener('change', (e) => {
    state.showLabels = e.target.checked;
  });
  document.getElementById('chk-flow').addEventListener('change', (e) => {
    state.animateFlow = e.target.checked;
    pulseParticlesGroup.visible = state.animateFlow;
  });

  // Clear Inspector Selection
  document.getElementById('btn-clear-selection').addEventListener('click', () => {
    highlightSignal(null);
    document.getElementById('insp-badge').textContent = 'آماده بازرسی';
    document.getElementById('insp-title').textContent = 'روی هر مسیر، پین یا قطعه کلیک کنید';
    document.getElementById('insp-tip').classList.add('hidden');
    document.getElementById('btn-clear-selection').classList.add('hidden');
  });

  // Mobile Drawer & Help Modal
  const sidebar = document.getElementById('sidebar');
  document.getElementById('btn-toggle-sidebar').addEventListener('click', () => sidebar.classList.toggle('open'));
  document.getElementById('btn-close-sidebar').addEventListener('click', () => sidebar.classList.remove('open'));

  const modal = document.getElementById('help-modal');
  document.getElementById('btn-help').addEventListener('click', () => modal.classList.remove('hidden'));
  document.getElementById('btn-close-help').addEventListener('click', () => modal.classList.add('hidden'));
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.add('hidden'); });
}

// ============================================================================
// 10. Initialization & Main Animation Loop
// ============================================================================
buildPCB();
buildFFCConnector({
  id: 'CN4',
  label: 'CN4 — خروجی پنل سمت چپ (50 پین)',
  xCenter: -4.82,
  zCenter: -2.78,
  pinCount: 50,
  width: 3.16,
  isRightPin1: true,
  desc: 'کانکتور فلت سمت چپ پنل. پین ۱ در سمت راست (کنار مثلث ▲) و پین ۵۰ در سمت چپ قرار دارد. ۱۲ تست‌پد طلایی دقیقاً زیر پین‌های ۱ تا ۱۲ این کانکتور هستند.'
});
buildFFCConnector({
  id: 'CN3',
  label: 'CN3 — خروجی پنل سمت راست (50 پین)',
  xCenter: 4.30,
  zCenter: -2.78,
  pinCount: 50,
  width: 3.16,
  isRightPin1: true,
  desc: 'کانکتور فلت سمت راست پنل. پین ۱ در سمت راست (نزدیک C141 و سوراخ‌های پیچ راست) و پین ۵۰ در سمت چپ قرار دارد.'
});
buildLVDSConnector();
buildComponents();
buildTraces();
initUI();

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  // Smooth Camera Transition
  if (camAnim) {
    const elapsed = performance.now() - camAnim.startTime;
    const t = Math.min(1, elapsed / camAnim.duration);
    const ease = 1 - Math.pow(1 - t, 3);
    camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
    controls.target.lerpVectors(camAnim.startTarget, camAnim.endTarget, ease);
    if (t >= 1) camAnim = null;
  }

  // Signal Flow Pulse Particles
  if (state.animateFlow) {
    pulseItems.forEach(item => {
      const layerOn = item.layer === 'top' ? state.showTopTraces : state.showBackTraces;
      const sigOn = state.visibleSignals.has(item.signal);
      item.mesh.visible = layerOn && sigOn;
      if (item.mesh.visible) {
        item.t = (item.t + dt * item.speed) % 1;
        item.curve.getPointAt(item.t, item.mesh.position);
      }
    });
  }

  controls.update();
  renderer.render(scene, camera);
  projectLabels();
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();
