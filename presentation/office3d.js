// Bureau Équipia en 3D pour le site : le visiteur fait tourner la scène, zoome, et voit les agents travailler.
// Même style que le logiciel : formes simples, couleurs franches. Si la 3D n'est pas disponible, la photo reste affichée.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const AGENTS = [
  { id: "direction", name: "Nora", role: "Direction", job: "répartit le travail entre ses collègues", color: "#8b5cf6", desk: [0, -5], skin: "#e8b48f", hair: "#3b2a20", hairStyle: "bun" },
  { id: "mail", name: "Léa", role: "Mails & clients", job: "répond à vos clients et prépare les mails", color: "#ec4899", desk: [-5, -1], skin: "#f1c7a5", hair: "#c58b3b", hairStyle: "long" },
  { id: "compta", name: "Marc", role: "Comptabilité", job: "suit les factures, la TVA et les marges", color: "#10b981", desk: [-5, 3.5], skin: "#8d5a3b", hair: "#1f1a17", glasses: true },
  { id: "prospect", name: "Sami", role: "Prospection", job: "trouve des clients, fournisseurs et partenaires", color: "#f59e0b", desk: [5, -1], skin: "#c98f65", hair: "#111827", beard: true },
  { id: "marketing", name: "Chloé", role: "Marketing", job: "prépare vos pubs et vos posts", color: "#ef4444", desk: [5, 3.5], skin: "#f3d0b5", hair: "#7c2d12", hairStyle: "long" },
  { id: "documents", name: "Hugo", role: "Documents", job: "rédige fiches produits, devis et contrats", color: "#3b82f6", desk: [-2.8, 6.3], skin: "#e0a77f", hair: "#4b3621", hairStyle: "curly" },
  { id: "rh", name: "Inès", role: "RH & planning", job: "fait les plannings et suit les absences", color: "#14b8a6", desk: [2.8, 6.3], skin: "#6b4430", hair: "#0f0f0f", hairStyle: "curly" },
];
const WORKING = new Set(["direction", "prospect", "marketing", "mail"]);
const LINKS = [["direction", "prospect"], ["direction", "marketing"]];

export function mountOffice(stage, { onSelect } = {}) {
  const probe = document.createElement("canvas");
  if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) return null;

  const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.className = "office-canvas";
  canvas.setAttribute("aria-label", "Bureau Équipia en 3D : faites glisser pour tourner autour, molette ou pincement pour zoomer.");
  canvas.setAttribute("role", "img");

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 16 / 10, 0.1, 200);
  camera.position.set(9, 15, 21);

  // ---------------------------------------------------------------- lumière (jour / nuit)
  const hemi = new THREE.HemisphereLight("#ffffff", "#d6c4ad", 1.15);
  const sun = new THREE.DirectionalLight("#fff4e2", 1.5);
  sun.position.set(-6, 14, 10);
  scene.add(hemi, sun);
  const lamps = [];

  // ---------------------------------------------------------------- pièce
  const woodTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 512;
    const g = c.getContext("2d");
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 2 ? "#c99a6b" : "#d3a776";
      g.fillRect(0, i * 32, 512, 32);
      g.fillStyle = "rgba(90,55,25,.12)";
      for (let k = 0; k < 6; k++) g.fillRect(((i * 97 + k * 131) % 512), i * 32, 2, 32);
      g.fillStyle = "rgba(90,55,25,.25)"; g.fillRect(0, i * 32, 512, 1.5);
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.75 }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(3.4, 64), std("#cfd5e3"));
  rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.01, 1);
  const rugIn = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.75, 64), std("#aeb6c9"));
  rugIn.rotation.x = -Math.PI / 2; rugIn.position.set(0, 0.015, 1);
  scene.add(rug, rugIn);
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(20.4, 4, 0.2), std("#f4efe7")); backWall.position.set(0, 2, -10.1);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4, 20.4), std("#ece6dc")); leftWall.position.set(-10.1, 2, 0);
  scene.add(backWall, leftWall);
  // fenêtres
  const skyMat = new THREE.MeshStandardMaterial({ color: "#a9d8ff", emissive: "#a9d8ff", emissiveIntensity: 0.6 });
  for (const x of [-5.5, 0, 5.5]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2, 0.08), std("#ffffff")); frame.position.set(x, 2.3, -9.97);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.7), skyMat); glass.position.set(x, 2.3, -9.92);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.7, 0.04), std("#ffffff")); bar.position.set(x, 2.3, -9.9);
    scene.add(frame, glass, bar);
  }
  // tableau blanc et bibliothèque
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.6, 3.4), std("#ffffff")); board.position.set(-9.95, 2.2, 0);
  scene.add(board);
  for (const [i, c] of ["#8b5cf6", "#10b981", "#f59e0b", "#ef4444"].entries()) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.25 + i * 0.22, 0.35), std(c)); bar.position.set(-9.9, 1.6 + (0.25 + i * 0.22) / 2, -1 + i * 0.6);
    scene.add(bar);
  }
  const shelf = new THREE.Group();
  const case_ = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.4, 2.6), std("#9a6b45"));
  case_.position.set(0, 1.2, 0);
  shelf.add(case_);
  const bookColors = ["#ef4444", "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899"];
  for (let r = 0; r < 3; r++) for (let b = 0; b < 8; b++) {
    const bk = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.22), std(bookColors[(r * 8 + b) % 6]));
    bk.position.set(0.18, 0.45 + r * 0.72, -1.05 + b * 0.3); shelf.add(bk);
  }
  shelf.position.set(-9.4, 0, 6.5);
  scene.add(shelf);
  // plantes
  const plant = (x, z, s = 1) => {
    const g = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.25, 0.6, 20), std("#e7e5e4")); pot.position.y = 0.3; g.add(pot);
    for (let i = 0; i < 7; i++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12), std(i % 2 ? "#3f9b57" : "#4caf68"));
      const a = (i / 7) * Math.PI * 2;
      leaf.scale.set(0.55, 1.2, 0.55);
      leaf.position.set(Math.cos(a) * 0.25, 0.95 + (i % 3) * 0.12, Math.sin(a) * 0.25);
      leaf.rotation.set(Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5);
      g.add(leaf);
    }
    g.position.set(x, 0, z); g.scale.setScalar(s);
    scene.add(g);
  };
  plant(-8.8, -8.8, 1.2); plant(8.8, -8.8, 1); plant(8.6, 8.4, 1.25); plant(-8.6, 9, 1);
  // table de réunion
  const table = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.12, 48), std("#7c4a2a")); top.position.y = 0.95; table.add(top);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.5, 0.9, 24), std("#3f2a1d")); foot.position.y = 0.45; table.add(foot);
  const laptop = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.03, 0.45), std("#0ea5e9")); laptop.position.set(0.3, 1.03, 0.2); table.add(laptop);
  table.position.set(0, 0, 1);
  scene.add(table);

  // ---------------------------------------------------------------- personnages
  function character(a) {
    const g = new THREE.Group();
    const body = new THREE.Group(); g.add(body);
    const m = (c) => std(c, { roughness: 0.7 });
    const legs = [-0.12, 0.12].map((x) => {
      const hip = new THREE.Group(); hip.position.set(x, 0.86, 0); body.add(hip);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.6, 6, 12), m("#1f2937")); leg.position.y = -0.4; hip.add(leg);
      const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 12), m("#f8fafc")); shoe.scale.set(1, 0.6, 1.6); shoe.position.set(0, -0.8, 0.05); hip.add(shoe);
      hip.rotation.x = -1.45;
      return hip;
    });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.48, 8, 20), m(a.color)); torso.position.y = 1.25; body.add(torso);
    const head = new THREE.Group(); head.position.y = 1.85; body.add(head);
    head.add(new THREE.Mesh(new THREE.SphereGeometry(0.24, 28, 28), m(a.skin)));
    const eyes = new THREE.Group(); head.add(eyes);
    for (const ex of [-0.085, 0.085]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 10), m("#111827")); e.position.set(ex, 0.03, 0.215); eyes.add(e); }
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 16, Math.PI), m("#9f3b3b")); mouth.position.set(0, -0.07, 0.21); mouth.rotation.set(-0.25, 0, Math.PI); head.add(mouth);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.253, 28, 28, 0, Math.PI * 2, 0, Math.PI / 1.9), m(a.hair)); cap.position.set(0, 0.035, -0.025); cap.rotation.x = -0.35; head.add(cap);
    if (a.hairStyle === "long") { const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 18), m(a.hair)); l.scale.set(1.05, 1.45, 0.6); l.position.set(0, -0.12, -0.13); head.add(l); }
    if (a.hairStyle === "bun") { const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 14), m(a.hair)); b.position.set(0, 0.22, -0.13); head.add(b); }
    if (a.hairStyle === "curly") for (let i = 0; i < 12; i++) { const ang = (i / 12) * Math.PI * 2; const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.085, 1), m(a.hair)); p.position.set(Math.cos(ang) * 0.19, 0.13 + (i % 2) * 0.04, Math.sin(ang) * 0.19 - 0.03); head.add(p); }
    if (a.glasses) for (const ex of [-0.085, 0.085]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.01, 8, 18), m("#111827")); r.position.set(ex, 0.03, 0.235); head.add(r); }
    if (a.beard) { const bd = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 18, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), m(a.hair)); bd.scale.set(1, 0.75, 0.95); bd.position.set(0, -0.1, 0.08); head.add(bd); }
    const arms = [-0.34, 0.34].map((x) => {
      const sh = new THREE.Group(); sh.position.set(x, 1.47, 0); body.add(sh);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.44, 6, 10), m(a.color)); arm.position.y = -0.29; sh.add(arm);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), m(a.skin)); hand.position.y = -0.6; sh.add(hand);
      sh.rotation.x = -1.1;
      return sh;
    });
    body.position.y = -0.42;
    return { g, head, eyes, arms, seed: Math.random() * 10 };
  }

  const halos = [];
  const people = AGENTS.map((a) => {
    const [x, z] = a.desk;
    const post = new THREE.Group();
    post.position.set(x, 0, z);
    // l'agent fait face à la table de réunion
    post.rotation.y = Math.atan2(0 - x, 1 - z);
    // bureau
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.9), std("#e8d9c4")); desk.position.set(0, 0.92, 0.75); post.add(desk);
    for (const lx of [-0.85, 0.85]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.8), std("#475569")); leg.position.set(lx, 0.45, 0.75); post.add(leg); }
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.5, 0.05), std("#111827")); screen.position.set(0, 1.35, 1.05); post.add(screen);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.43), new THREE.MeshBasicMaterial({ color: a.color, transparent: true, opacity: 0.85 }));
    glow.position.set(0, 1.35, 1.022); glow.rotation.y = Math.PI; post.add(glow);
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.25, 0.08), std("#111827")); stand.position.set(0, 1.08, 1.05); post.add(stand);
    const kb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.025, 0.18), std("#cbd5e1")); kb.position.set(0, 0.97, 0.55); post.add(kb);
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 14), std(a.color)); mug.position.set(0.7, 1.02, 0.5); post.add(mug);
    // chaise
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.6), std("#334155")); seat.position.set(0, 0.5, 0); post.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 0.07), std("#334155")); back.position.set(0, 0.9, -0.3); post.add(back);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 10), std("#64748b")); pole.position.set(0, 0.25, 0); post.add(pole);
    // halo au sol
    const halo = new THREE.Mesh(new THREE.CircleGeometry(1.25, 48), new THREE.MeshBasicMaterial({ color: a.color, transparent: true, opacity: 0.16 }));
    halo.rotation.x = -Math.PI / 2; halo.position.set(0, 0.02, 0.3); post.add(halo);
    halos.push(halo);
    const c = character(a);
    c.g.position.set(0, 0.48, 0.02);
    post.add(c.g);
    scene.add(post);
    return { a, post, c, glow, anchor: new THREE.Vector3(x, 2.65, z) };
  });

  // rayons de délégation (Nora répartit le travail)
  const beams = LINKS.map(([from, to]) => {
    const A = people.find((p) => p.a.id === from).anchor.clone().setY(2.1);
    const B = people.find((p) => p.a.id === to).anchor.clone().setY(2.1);
    const mid = A.clone().add(B).multiplyScalar(0.5).setY(3.6);
    const curve = new THREE.QuadraticBezierCurve3(A, mid, B);
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(curve.getPoints(40)),
      new THREE.LineDashedMaterial({ color: people.find((p) => p.a.id === to).a.color, dashSize: 0.25, gapSize: 0.15 }),
    );
    line.computeLineDistances();
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 14), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
    scene.add(line, dot);
    return { curve, dot };
  });

  // lampes de bureau (la nuit)
  for (const p of people) {
    const l = new THREE.PointLight("#ffd79a", 0, 4.5);
    l.position.copy(p.anchor).setY(2);
    scene.add(l);
    lamps.push(l);
  }

  // ---------------------------------------------------------------- étiquettes (HTML, comme dans le logiciel)
  const labels = document.createElement("div");
  labels.className = "office-labels";
  const tags = people.map((p) => {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "office-tag";
    el.innerHTML = `<i style="background:${p.a.color}">${p.a.name[0]}</i><span><b>${p.a.name}</b><small>${WORKING.has(p.a.id) ? "au travail" : p.a.role}</small></span>`;
    el.addEventListener("click", () => onSelect?.(p.a));
    labels.appendChild(el);
    return el;
  });

  // ---------------------------------------------------------------- contrôles
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.6, 0.5);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 11;
  controls.maxDistance = 34;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = 1.2;
  controls.minAzimuthAngle = -1.15;
  controls.maxAzimuthAngle = 1.15;
  controls.autoRotate = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  controls.autoRotateSpeed = 0.5;
  let touched = false;
  controls.addEventListener("start", () => {
    touched = true;
    controls.autoRotate = false;
    stage.classList.add("is-touched");
  });
  // Sur téléphone, le glissement vertical fait défiler la page ; le glissement horizontal fait tourner le bureau.
  canvas.style.touchAction = "pan-y";
  controls.enableZoom = true;

  // ---------------------------------------------------------------- jour / nuit
  let night = 0, nightTarget = 0;
  const DAY_BG = new THREE.Color("#f3f1fb"), NIGHT_BG = new THREE.Color("#141127");
  const DAY_SKY = new THREE.Color("#a9d8ff"), NIGHT_SKY = new THREE.Color("#1d2547");
  function setNight(on) { nightTarget = on ? 1 : 0; }

  // ---------------------------------------------------------------- boucle
  stage.prepend(canvas);
  stage.appendChild(labels);
  const size = () => {
    const w = stage.clientWidth, h = Math.round(w / 1.6);
    renderer.setSize(w, h, false);
    canvas.style.width = "100%";
    canvas.style.height = h + "px";
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  size();
  new ResizeObserver(size).observe(stage);

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(stage);
  const clock = new THREE.Clock();
  const v = new THREE.Vector3();
  function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;
    const t = clock.getElapsedTime();
    controls.update();
    night += (nightTarget - night) * 0.06;
    scene.background = DAY_BG.clone().lerp(NIGHT_BG, night);
    skyMat.color.copy(DAY_SKY).lerp(NIGHT_SKY, night);
    skyMat.emissive.copy(skyMat.color);
    hemi.intensity = 1.15 - night * 0.75;
    sun.intensity = 1.5 * (1 - night);
    for (const l of lamps) l.intensity = night * 2.2;

    for (const p of people) {
      const { c, a } = p;
      const working = WORKING.has(a.id);
      // tape au clavier quand il travaille, petite respiration sinon
      c.arms[0].rotation.x = -1.1 + (working ? Math.sin(t * 14 + c.seed) * 0.08 : 0);
      c.arms[1].rotation.x = -1.1 + (working ? Math.cos(t * 13 + c.seed) * 0.08 : 0);
      c.head.rotation.x = working ? 0.12 + Math.sin(t * 2 + c.seed) * 0.03 : Math.sin(t * 0.8 + c.seed) * 0.05;
      c.head.rotation.y = working ? 0 : Math.sin(t * 0.5 + c.seed) * 0.35;
      c.eyes.scale.y = ((t + c.seed) % 3.4) < 0.12 ? 0.1 : 1;
      p.glow.material.opacity = working ? 0.75 + Math.sin(t * 3 + c.seed) * 0.15 : 0.35;
    }
    for (const [i, h] of halos.entries()) h.material.opacity = WORKING.has(AGENTS[i].id) ? 0.14 + Math.sin(t * 2.5 + i) * 0.06 : 0.08;
    for (const [i, b] of beams.entries()) b.dot.position.copy(b.curve.getPoint(((t * 0.35 + i * 0.5) % 1)));

    renderer.render(scene, camera);
    // étiquettes projetées au-dessus de chaque agent
    const w = canvas.clientWidth, h = canvas.clientHeight;
    people.forEach((p, i) => {
      v.copy(p.anchor).project(camera);
      const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
      tags[i].style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      tags[i].style.opacity = v.z < 1 ? "1" : "0";
    });
  }
  frame();
  stage.classList.add("is-3d");
  return { setNight, touched: () => touched };
}
