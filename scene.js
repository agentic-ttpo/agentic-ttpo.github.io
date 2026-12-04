import * as THREE from "./assets/vendor/three-webgl.js";
import { bowlRadius, bowlStart, drawer } from "./motion.js";

const basePosition = new THREE.Vector3(-1.10, .425, -.77);
const robotUp = new THREE.Vector3(0, 1, 0);
const traceLength = 81;

function surface(color, roughness = .52, metalness = .08) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const item = new THREE.Mesh(geometry, material);
  item.position.set(x, y, z);
  parent.add(item);
  return item;
}

function box(parent, material, width, height, depth, x, y, z) {
  return mesh(parent, new THREE.BoxGeometry(width, height, depth), material, x, y, z);
}

function cylinder(parent, material, radius, height, x, y, z, segments = 28) {
  return mesh(parent, new THREE.CylinderGeometry(radius, radius, height, segments), material, x, y, z);
}

function contactTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(32, 32, 2, 32, 32, 31);
  gradient.addColorStop(0, "rgba(0, 0, 0, .85)");
  gradient.addColorStop(.5, "rgba(0, 0, 0, .42)");
  gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

let shadowTexture;
function contactShadow(parent, x, z, width, depth, opacity) {
  shadowTexture ??= contactTexture();
  const material = new THREE.MeshBasicMaterial({
    map: shadowTexture, transparent: true, depthWrite: false, opacity,
  });
  const plane = mesh(parent, new THREE.PlaneGeometry(width, depth), material, x, .006, z);
  plane.rotation.x = -Math.PI / 2;
  return plane;
}

function createWorkbench(scene) {
  const steel = surface("#334355", .66, .28);
  const lip = surface("#657489", .45, .48);
  const floor = surface("#0a111f", .9, .02);

  box(scene, floor, 24, .06, 24, 0, -.26, 0);
  box(scene, steel, 3.65, .12, 2.42, .06, -.062, -.115);
  box(scene, lip, 3.63, .024, .036, .06, -.016, 1.078);
  box(scene, lip, .035, .023, 2.39, -1.75, -.016, -.112);

  const grid = new THREE.GridHelper(3.58, 20, 0x597183, 0x45596c);
  grid.scale.z = .661;
  grid.position.set(.061, .002, -.116);
  grid.material.transparent = true;
  grid.material.opacity = .38;
  scene.add(grid);

  for (const z of [-1.25, 1.01]) {
    for (const x of [-1.68, 1.80]) {
      cylinder(scene, lip, .027, .011, x, .001, z, 16);
      box(scene, steel, .026, .005, .005, x, .007, z);
    }
  }
}

function createDrawer(scene) {
  const walnut = surface("#80563a", .62, .02);
  const edge = surface("#ad7d55", .51, .01);
  const inset = surface("#503524", .73, .01);
  const grain = surface("#956947", .58, .02);
  const metal = surface("#b3bdc2", .33, .64);

  const cabinet = new THREE.Group();
  cabinet.position.set(drawer.x, 0, -.614);
  scene.add(cabinet);
  box(cabinet, walnut, .049, .43, .90, -.48, .226, 0);
  box(cabinet, walnut, .049, .43, .90, .48, .226, 0);
  box(cabinet, inset, .93, .41, .048, 0, .216, -.421);
  box(cabinet, edge, 1.014, .068, .922, 0, .444, .004);
  box(cabinet, inset, .935, .052, .87, 0, .056, .004);
  box(cabinet, walnut, .930, .118, .047, 0, .342, .431);
  for (let i = 0; i < 13; i++) {
    const z = -.419 + i * .067;
    const x = .023 * Math.sin(i * 2.2);
    box(cabinet, grain, .73 + (i % 4) * .049, .0005, .0025, x, .480, z);
  }
  for (const x of [-.43, .43]) {
    box(cabinet, metal, .027, .021, .88, x, .102, .024);
  }
  contactShadow(scene, drawer.x, -.523, 1.36, 1.23, .69);

  const tray = new THREE.Group();
  tray.position.x = drawer.x;
  scene.add(tray);
  box(tray, edge, .835, .025, .713, 0, drawer.floor - .0125, .012);
  box(tray, walnut, .038, .126, .71, -.405, .158, .011);
  box(tray, walnut, .038, .126, .71, .405, .158, .011);
  box(tray, walnut, .82, .126, .042, 0, .158, -.336);
  box(tray, edge, .91, .22, .055, 0, .170, .366);
  for (let i = 0; i < 5; i++) {
    box(tray, grain, .745 - .015 * i, .001, .002, -.015, drawer.floor + .001, -.19 + i * .10);
  }
  for (const x of [-.12, .12]) {
    box(tray, metal, .034, .035, .066, x, .173, .417);
  }
  box(tray, metal, .273, .032, .03, 0, .173, .445);
  return tray;
}

function createBowl(scene) {
  const bowl = new THREE.Group();
  scene.add(bowl);
  const ceramic = surface("#dfebfb", .255, .08);
  const rim = surface("#9bc5ff", .29, .17);
  const points = [
    [.003, 0], [.091, 0], [.120, .008], [.144, .022], [.165, .048],
    [.192, .082], [.214, .128], [.230, .171], [bowlRadius, .187],
    [.224, .193], [.216, .175], [.203, .141], [.184, .107],
    [.154, .076], [.118, .053], [.077, .044], [.003, .044],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  mesh(bowl, new THREE.LatheGeometry(points, 56), ceramic);
  const ring = mesh(bowl, new THREE.TorusGeometry(.228, .007, 8, 56), rim, 0, .186);
  ring.rotation.x = Math.PI / 2;
  return bowl;
}

function joint(parent, dark, metal, ring, radius) {
  const assembly = new THREE.Group();
  parent.add(assembly);
  mesh(assembly, new THREE.SphereGeometry(radius, 18, 12), dark);
  for (const side of [-1, 1]) {
    const collar = cylinder(assembly, metal, radius * .65, .034, side * radius * .80, 0, 0, 24);
    collar.rotation.z = Math.PI / 2;
    const cap = cylinder(assembly, ring, radius * .42, .017, side * radius, 0, 0, 24);
    cap.rotation.z = Math.PI / 2;
  }
  return assembly;
}

function link(scene, dark, metal, radius) {
  const part = new THREE.Group();
  scene.add(part);
  cylinder(part, dark, radius, .86, 0, 0, 0, 20);
  for (const side of [-1, 1]) {
    box(part, metal, .022, .71, radius * 1.25, side * radius * .86, 0, 0);
  }
  cylinder(part, metal, radius * 1.06, .046, 0, -.34, 0, 20);
  return part;
}

function createRobot(scene) {
  const chassis = surface("#202a3a", .45, .26);
  const anodized = surface("#718399", .26, .66);
  const rim = surface("#3c5777", .38, .45);
  const pad = surface("#121b24", .85, .06);
  const led = new THREE.MeshBasicMaterial({ color: "#f3b56b" });
  const { x, z } = basePosition;

  cylinder(scene, chassis, .27, .062, x, .037, z);
  cylinder(scene, anodized, .232, .045, x, .089, z);
  cylinder(scene, chassis, .203, .177, x, .202, z);
  cylinder(scene, rim, .190, .036, x, .30, z);
  cylinder(scene, chassis, .154, .102, x, .353, z);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    cylinder(scene, anodized, .019, .016, x + Math.cos(a) * .229, .078, z + Math.sin(a) * .229, 12);
  }
  contactShadow(scene, x, z, .86, .77, .83);

  const shoulder = joint(scene, chassis, anodized, rim, .147);
  shoulder.position.copy(basePosition);
  const elbow = joint(scene, chassis, anodized, rim, .119);
  const upper = link(scene, chassis, anodized, .089);
  const lower = link(scene, chassis, anodized, .072);

  const gripper = new THREE.Group();
  scene.add(gripper);
  cylinder(gripper, anodized, .057, .069, 0, .241, 0, 24);
  cylinder(gripper, rim, .059, .025, 0, .198, 0, 24);
  box(gripper, chassis, .144, .067, .103, 0, .154, 0);
  box(gripper, anodized, .139, .014, .096, 0, .118, 0);
  box(gripper, led, .033, .01, .005, 0, .169, .053);
  const fingers = [-1, 1].map(() => {
    const finger = new THREE.Group();
    gripper.add(finger);
    box(finger, anodized, .021, .085, .034, 0, .070, 0);
    box(finger, pad, .026, .044, .045, 0, .023, 0);
    return finger;
  });

  const wrist = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const bend = new THREE.Vector3();
  const axis = new THREE.Vector3();

  function aim(part, start, end) {
    axis.subVectors(end, start);
    const length = axis.length();
    part.position.copy(start).lerp(end, .5);
    part.quaternion.setFromUnitVectors(robotUp, axis.normalize());
    part.scale.set(1, length, 1);
  }

  return (grip, aperture) => {
    gripper.position.set(...grip);
    wrist.copy(gripper.position);
    wrist.y += .251;
    direction.subVectors(wrist, basePosition);
    const length = Math.min(2.48, Math.max(.08, direction.length()));
    direction.normalize();
    bend.set(-.12, 1, -.23);
    bend.addScaledVector(direction, -bend.dot(direction)).normalize();
    const lift = Math.sqrt(Math.max(.05, 1.245 ** 2 - (.5 * length) ** 2));
    mid.copy(basePosition).addScaledVector(direction, length / 2).addScaledVector(bend, lift);
    elbow.position.copy(mid);
    aim(upper, basePosition, mid);
    aim(lower, mid, wrist);
    fingers[0].position.x = -aperture / 2 - .010;
    fingers[1].position.x = aperture / 2 + .010;
  };
}

function makeWebGL(canvas, context, stage) {
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, alpha: false, powerPreference: "low-power" });
  renderer.setClearColor("#121d2e");
  renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog("#121d2e", 5.8, 10.8);
  scene.add(new THREE.HemisphereLight("#e1efff", "#465360", 2.45));
  const key = new THREE.DirectionalLight("#fff3e5", 2.65);
  key.position.set(-3.2, 7, 3.3);
  scene.add(key);
  const rim = new THREE.DirectionalLight("#91b8ff", 1.84);
  rim.position.set(2, 3, -4.1);
  scene.add(rim);

  const camera = new THREE.OrthographicCamera(-2, 2, 1.5, -1.5, .1, 14);
  camera.position.set(.98, 3.08, 4.82);
  camera.lookAt(.06, .57, -.04);

  createWorkbench(scene);
  const tray = createDrawer(scene);
  const bowl = createBowl(scene);
  const shadow = contactShadow(scene, bowlStart[0], bowlStart[2], .64, .60, .9);
  const moveRobot = createRobot(scene);

  const points = new THREE.BufferAttribute(new Float32Array(3 * traceLength), 3);
  const trace = new THREE.BufferGeometry();
  trace.setAttribute("position", points);
  trace.setDrawRange(0, 0);
  const trajectory = new THREE.Line(
    trace,
    new THREE.LineBasicMaterial({ color: stage === "original" ? 0xe7b889 : 0x8ce5fa, transparent: true, opacity: .63 }),
  );
  trajectory.frustumCulled = false;
  scene.add(trajectory);

  if (stage === "edit") {
    const guide = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(bowlStart[0] - .45, .438, bowlStart[2] + .063),
      new THREE.Vector3(bowlStart[0] + .45, .438, bowlStart[2] + .063),
    ]);
    const line = new THREE.Line(guide, new THREE.LineDashedMaterial({
      color: 0xeebf91, transparent: true, opacity: .48, dashSize: .031, gapSize: .024,
    }));
    line.computeLineDistances();
    scene.add(line);
  }

  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    const aspect = width / height;
    const verticalSpan = Math.max(2.94, 3.93 / aspect);
    camera.top = verticalSpan / 2;
    camera.bottom = -verticalSpan / 2;
    camera.left = -verticalSpan * aspect / 2;
    camera.right = verticalSpan * aspect / 2;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }

  return {
    resize,
    route(positions) {
      positions.forEach(([x, y, z], i) => points.setXYZ(i, x, y + .051, z));
      points.needsUpdate = true;
    },
    render(pose, progress) {
      tray.position.z = drawer.z + pose.extension;
      bowl.position.set(...pose.bowl);
      shadow.position.x = pose.bowl[0];
      shadow.position.z = pose.bowl[2];
      shadow.material.opacity = Math.max(.06, .80 - pose.bowl[1] * 1.8);
      moveRobot(pose.gripper, pose.aperture);
      trace.setDrawRange(0, Math.ceil(progress * traceLength));
      renderer.render(scene, camera);
    },
  };
}

function makeFallback(canvas) {
  const ctx = canvas.getContext("2d");
  function resize() {
    const dpr = Math.min(1.8, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
  }

  return {
    resize,
    route() {},
    render(pose) {
      const { width, height } = canvas;
      ctx.fillStyle = "#121e30";
      ctx.fillRect(0, 0, width, height);
      const scale = Math.min(width / 3.52, height / 2.43);
      const x = (value) => width * .49 + value * scale;
      const y = (z, height = 0) => canvas.height * .60 + z * scale * .53 - height * scale;
      function plate(cx, cy, w, h, fill, edge) {
        ctx.beginPath();
        ctx.roundRect(cx, cy, w, h, 2);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = edge;
        ctx.lineWidth = Math.max(1, scale * .013);
        ctx.stroke();
      }
      for (let i = -11; i <= 11; i++) {
        ctx.strokeStyle = "#aecfe014";
        ctx.beginPath();
        ctx.moveTo(x(i / 6), height * .45);
        ctx.lineTo(x(i / 6), height * .82);
        ctx.stroke();
      }
      const d = drawer.z + pose.extension;
      plate(x(drawer.x - .44), y(d - .34), .88 * scale, .39 * scale, "#a87450", "#513b2c");
      plate(x(drawer.x - .36), y(d - .29), .72 * scale, .29 * scale, "#6d462d", "#c68c5b");
      plate(x(drawer.x - .49), y(-.90, .15), .98 * scale, .37 * scale, "#9a6a4c", "#60402f");

      const [bx, by, bz] = pose.bowl;
      ctx.beginPath();
      ctx.ellipse(x(bx), y(bz, by + .1), bowlRadius * scale, .143 * scale, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#abc7e0";
      ctx.fill();
      ctx.strokeStyle = "#edf8ff";
      ctx.lineWidth = .03 * scale;
      ctx.stroke();

      const [gx, gy, gz] = pose.gripper;
      const endY = y(gz, gy + .15);
      const baseX = x(-1.10);
      const baseY = y(-.77, .19);
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.lineTo((baseX + x(gx)) * .5, Math.min(baseY, endY) - scale * .39);
      ctx.lineTo(x(gx), endY);
      ctx.strokeStyle = "#25364b";
      ctx.lineWidth = .19 * scale;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.strokeStyle = "#8598ad";
      ctx.lineWidth = .055 * scale;
      ctx.stroke();
      for (const side of [-1, 1]) {
        const offset = side * (pose.aperture / 2 + .01);
        plate(x(gx + offset) - .012 * scale, endY, .024 * scale, .145 * scale, "#b6c8db", "#293644");
      }
    },
  };
}

export function createViewport(canvas, stage) {
  let viewport;
  let context = null;
  try {
    context = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "low-power" });
    if (context) viewport = makeWebGL(canvas, context, stage);
  } catch {
    if (context) {
      const fallbackCanvas = canvas.cloneNode();
      canvas.replaceWith(fallbackCanvas);
      canvas = fallbackCanvas;
    }
  }
  canvas.dataset.renderer = viewport ? "webgl" : "canvas";
  viewport ??= makeFallback(canvas);
  viewport.resize();
  let pose;
  let progress = 0;
  const render = () => { if (pose) viewport.render(pose, progress); };
  let pending = 0;
  new ResizeObserver(() => {
    if (pending) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      viewport.resize();
      render();
    });
  }).observe(canvas);

  return {
    route: viewport.route,
    draw(nextPose, nextProgress = 0) {
      pose = nextPose;
      progress = nextProgress;
      render();
    },
  };
}
