/* =========================================================
   Burger 3D interactif (Three.js)
   - tourne doucement, suit la souris / le doigt
   - les étages s'écartent quand on fait défiler la page
   ========================================================= */
import * as THREE from "three";

const stage = document.getElementById("burger-stage");
const canvas = document.getElementById("burger-canvas");
const fallback = document.querySelector(".burger-fallback");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function webglOK() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); }
  catch { return false; }
}

if (stage && canvas && webglOK()) {
  if (fallback) fallback.hidden = true;
  init();
}

function init() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 2.6, 7.4);
  camera.lookAt(0, 1.0, 0);

  /* Lumières chaudes "cuisine" */
  scene.add(new THREE.HemisphereLight(0xfff1dd, 0x2a1a0c, 1.1));
  const key = new THREE.DirectionalLight(0xffe2c0, 2.6);
  key.position.set(3, 6, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -3;
  key.shadow.camera.right = key.shadow.camera.top = 3;
  key.shadow.radius = 6;
  scene.add(key);
  const rim = new THREE.PointLight(0xff7a1a, 30, 12);
  rim.position.set(-3, 2, -2.5);
  scene.add(rim);

  /* Sol qui reçoit l'ombre */
  const ground = new THREE.Mesh(new THREE.CircleGeometry(3, 48), new THREE.ShadowMaterial({ opacity: 0.35 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const burger = new THREE.Group();
  scene.add(burger);
  const layers = []; // { mesh, baseY, order }

  const mat = (color, rough = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
  const add = (mesh, y, order) => {
    mesh.position.y = y;
    mesh.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    burger.add(mesh);
    layers.push({ mesh, baseY: y, order });
  };

  /* Pain du bas */
  {
    const pts = [];
    const R = 1.25, H = 0.42;
    pts.push(new THREE.Vector2(0.001, 0));
    for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(R * 0.9 + R * 0.1 * Math.sin(t * Math.PI / 2), H * 0.35 * t)); }
    pts.push(new THREE.Vector2(R, H));
    pts.push(new THREE.Vector2(0.001, H));
    const g = new THREE.LatheGeometry(pts, 64);
    add(new THREE.Mesh(g, mat(0xd48a3e, 0.65)), 0.02, 0);
  }

  /* Steak (surface irrégulière) */
  {
    const g = new THREE.CylinderGeometry(1.32, 1.3, 0.36, 64, 3);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const a = Math.atan2(z, x);
      const n = Math.sin(a * 9) * 0.025 + Math.sin(a * 23 + y * 10) * 0.015;
      const r = Math.hypot(x, z);
      if (r > 0.01) { p.setX(i, x * (1 + n)); p.setZ(i, z * (1 + n)); }
      p.setY(i, y + (Math.sin(x * 7) * Math.cos(z * 6)) * 0.02);
    }
    g.computeVertexNormals();
    add(new THREE.Mesh(g, mat(0x4a2614, 0.95)), 0.62, 1);
  }

  /* Fromage fondu qui coule sur les bords */
  {
    const g = new THREE.PlaneGeometry(2.55, 2.55, 40, 40);
    g.rotateX(-Math.PI / 2);
    g.rotateY(Math.PI / 4);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const d = Math.hypot(p.getX(i), p.getZ(i));
      if (d > 1.12) p.setY(i, -Math.pow(d - 1.12, 1.6) * 0.9);
    }
    g.computeVertexNormals();
    add(new THREE.Mesh(g, mat(0xffb627, 0.35, { side: THREE.DoubleSide })), 0.83, 2);
  }

  /* Salade ondulée */
  {
    const g = new THREE.RingGeometry(0, 1.48, 160, 8);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const r = Math.hypot(x, z) / 1.48, a = Math.atan2(z, x);
      p.setY(i, Math.sin(a * 16) * 0.07 * r * r - r * r * 0.06);
    }
    g.computeVertexNormals();
    add(new THREE.Mesh(g, mat(0x6fbf3a, 0.6, { side: THREE.DoubleSide })), 0.9, 3);
  }

  /* Tomates */
  {
    const grp = new THREE.Group();
    const tg = new THREE.CylinderGeometry(0.55, 0.55, 0.11, 40);
    const tm = mat(0xe0372b, 0.35);
    [[0.48, 0.25], [-0.5, 0.3], [0.05, -0.55]].forEach(([x, z]) => {
      const t = new THREE.Mesh(tg, tm);
      t.position.set(x, 0, z);
      grp.add(t);
    });
    add(grp, 0.98, 4);
  }

  /* Oignons (compotée) */
  {
    const grp = new THREE.Group();
    const og = new THREE.TorusGeometry(0.28, 0.05, 10, 30);
    const om = mat(0xb5683a, 0.5);
    for (let i = 0; i < 6; i++) {
      const o = new THREE.Mesh(og, om);
      const a = (i / 6) * Math.PI * 2;
      o.position.set(Math.cos(a) * 0.65, 0, Math.sin(a) * 0.65);
      o.rotation.x = Math.PI / 2 + (Math.random() - 0.5) * 0.4;
      grp.add(o);
    }
    add(grp, 1.07, 5);
  }

  /* Pain du haut + graines de sésame */
  {
    const grp = new THREE.Group();
    const R = 1.3, H = 0.95;
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const t = (i / 24) * (Math.PI / 2);
      pts.push(new THREE.Vector2(Math.max(0.001, R * Math.sin(t)), H * Math.cos(t) + 0.08));
    }
    pts.push(new THREE.Vector2(R * 0.97, 0));
    pts.push(new THREE.Vector2(0.001, 0));
    const bun = new THREE.Mesh(new THREE.LatheGeometry(pts, 72), mat(0xd9893a, 0.55));
    grp.add(bun);

    const sg = new THREE.SphereGeometry(0.045, 8, 6);
    sg.scale(1, 0.45, 0.6);
    const sm = mat(0xfff3d6, 0.4);
    const seeds = new THREE.InstancedMesh(sg, sm, 70);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 70; i++) {
      const th = Math.acos(1 - Math.random() * 0.75); // calotte supérieure
      const ph = Math.random() * Math.PI * 2;
      const x = R * Math.sin(th) * Math.cos(ph), z = R * Math.sin(th) * Math.sin(ph);
      const y = H * Math.cos(th) + 0.08;
      dummy.position.set(x * 1.005, y + 0.005, z * 1.005);
      dummy.lookAt(x * 2, y * 2 + 0.2, z * 2);
      dummy.rotateZ(Math.random() * Math.PI);
      dummy.updateMatrix();
      seeds.setMatrixAt(i, dummy.matrix);
    }
    grp.add(seeds);
    add(grp, 1.14, 6);
  }

  /* Particules (graines qui flottent) */
  const pCount = 60;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 8;
    pPos[i * 3 + 1] = Math.random() * 5 - 0.5;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 5 - 1;
  }
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0xffb627, size: 0.05, transparent: true, opacity: 0.7 }));
  scene.add(particles);

  /* Interactions */
  let targetRX = 0, targetRY = 0, rx = 0, ry = 0, explode = 0, targetExplode = 0;
  const onPointer = (cx, cy) => {
    const r = stage.getBoundingClientRect();
    targetRY = ((cx - r.left) / r.width - 0.5) * 1.2;
    targetRX = ((cy - r.top) / r.height - 0.5) * 0.5;
  };
  window.addEventListener("pointermove", (e) => onPointer(e.clientX, e.clientY), { passive: true });

  const onScroll = () => {
    const h = stage.closest(".hero")?.offsetHeight || window.innerHeight;
    targetExplode = Math.min(1, Math.max(0, window.scrollY / (h * 0.6)));
  };
  window.addEventListener("scroll", onScroll, { passive: true });

  /* Intro : les étages tombent un par un */
  const intro = performance.now();

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = stage;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = w < 500 ? 7.2 : 7.4;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(stage);
  resize();

  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(stage);

  const clock = new THREE.Clock();
  const ease = (t) => 1 - Math.pow(1 - t, 3);

  function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;
    const t = clock.getElapsedTime();
    const since = (performance.now() - intro) / 1000;

    rx += (targetRX - rx) * 0.06;
    ry += (targetRY - ry) * 0.06;
    explode += (targetExplode - explode) * 0.08;

    burger.rotation.y = (reduceMotion ? 0 : t * 0.35) + ry;
    burger.rotation.x = rx;
    burger.position.y = reduceMotion ? 0 : Math.sin(t * 1.4) * 0.06;

    for (const L of layers) {
      const k = reduceMotion ? 1 : ease(Math.min(1, Math.max(0, (since - L.order * 0.12) / 0.7)));
      const drop = (1 - k) * 4;
      L.mesh.position.y = L.baseY + drop + explode * L.order * 0.38;
      L.mesh.rotation.y = explode * (L.order % 2 ? 0.4 : -0.4);
    }

    if (!reduceMotion) {
      const a = pGeo.attributes.position;
      for (let i = 0; i < pCount; i++) {
        let y = a.getY(i) + 0.004;
        if (y > 4.5) y = -0.5;
        a.setY(i, y);
      }
      a.needsUpdate = true;
    }
    renderer.render(scene, camera);
  }
  frame();
}
