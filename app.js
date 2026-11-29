/* =========================================================
   La Fabrik' à Sion — interactions du site
   ========================================================= */

/* ---- HORAIRES : à modifier ici si les horaires changent ----
   0 = dimanche, 1 = lundi … 6 = samedi. Chaque service : ["HH:MM", "HH:MM"] */
const HORAIRES = {
  0: [],
  1: [["11:00", "14:30"]],
  2: [["11:00", "14:30"], ["18:00", "22:00"]],
  3: [["11:00", "14:30"], ["18:00", "22:00"]],
  4: [["11:00", "14:30"]],
  5: [["11:00", "14:30"], ["18:00", "22:00"]],
  6: [["11:00", "14:30"], ["18:00", "22:00"]],
};

/* ---- AVIS CLIENTS : copier ici de vrais avis (Google, Tripadvisor…) ----
   Exemple : { texte: "Super accueil, entrecôte parfaite !", auteur: "Marie D.", source: "Google" }
   Tant que la liste est vide, seuls la note et les liens vers Google s'affichent. */
const AVIS = [];


const TEL = "+41273211425";
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- En-tête & menu mobile ---------- */
const header = document.querySelector(".header");
const onScroll = () => header && header.classList.toggle("scrolled", window.scrollY > 40);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

const toggle = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav");
if (toggle && nav) {
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
    header.classList.toggle("solid", open);
  });
  nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => nav.classList.remove("open")));
}

/* ---------- Apparition au défilement ---------- */
const io = new IntersectionObserver(
  (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target); } }),
  { threshold: 0.12 }
);
document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

/* ---------- Carrousel 3D (avis clients) ---------- */
function initCarousel(carousel) {
  const ring = carousel.querySelector(".ring");
  const items = [...ring.children];
  const n = items.length;
  if (n < 3) return; // pas assez d'avis pour faire un cercle : simple affichage
  const step = 360 / n;
  let angle = 0, velocity = 0, dragging = false, lastX = 0, radius = 0, tiltX = -6;
  const layout = () => {
    const w = items[0].offsetWidth;
    radius = Math.round((w / 2) / Math.tan(Math.PI / n)) + 50;
    items.forEach((it, i) => (it.style.transform = `rotateY(${i * step}deg) translateZ(${radius}px)`));
  };
  layout();
  window.addEventListener("resize", layout);
  carousel.addEventListener("pointerdown", (e) => { dragging = true; lastX = e.clientX; velocity = 0; carousel.classList.add("dragging"); carousel.setPointerCapture(e.pointerId); });
  carousel.addEventListener("pointermove", (e) => {
    const r = carousel.getBoundingClientRect();
    tiltX = -6 + ((e.clientY - r.top) / r.height - 0.5) * -8;
    if (!dragging) return;
    velocity = (e.clientX - lastX) * 0.25; lastX = e.clientX; angle += velocity;
  });
  const end = () => { dragging = false; carousel.classList.remove("dragging"); };
  carousel.addEventListener("pointerup", end);
  carousel.addEventListener("pointercancel", end);
  let visible = false;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(carousel);
  const loop = () => {
    requestAnimationFrame(loop);
    if (!visible) return;
    if (!dragging) { velocity *= 0.95; angle += velocity + (reduce ? 0 : 0.1); }
    ring.style.transform = `translateZ(-${radius}px) rotateX(${tiltX}deg) rotateY(${angle}deg)`;
  };
  loop();
}

const reviewsCarousel = document.querySelector(".reviews-carousel");
if (reviewsCarousel && AVIS.length) {
  const ring = reviewsCarousel.querySelector(".ring");
  // au moins 6 cartes pour un beau cercle : on répète les avis si besoin
  const list = [];
  while (list.length < Math.max(6, AVIS.length)) list.push(...AVIS);
  list.slice(0, Math.max(6, AVIS.length)).forEach((a) => {
    const el = document.createElement("article");
    el.className = "review";
    el.innerHTML = `<div class="stars" aria-label="5 étoiles">★★★★★</div><blockquote></blockquote><footer><strong></strong> · <span></span></footer>`;
    el.querySelector("blockquote").textContent = `« ${a.texte} »`;
    el.querySelector("strong").textContent = a.auteur;
    el.querySelector("span").textContent = a.source || "Google";
    ring.appendChild(el);
  });
  reviewsCarousel.hidden = false;
  document.querySelector(".reviews-carousel + .carousel-hint")?.removeAttribute("hidden");
  initCarousel(reviewsCarousel);
}

/* ---------- Ouvert / fermé maintenant (heure de Sion) ---------- */
function nowInSion() {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Zurich", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date());
  const get = (t) => parts.find((p) => p.type === t).value;
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { day, minutes: (+get("hour") % 24) * 60 + +get("minute") };
}
const toMin = (s) => { const [h, m] = s.split(":"); return +h * 60 + +m; };
function status() {
  const { day, minutes } = nowInSion();
  for (const [a, b] of HORAIRES[day] || []) {
    if (minutes >= toMin(a) && minutes < toMin(b)) return { open: true, text: `Ouvert · jusqu'à ${b.replace(":", "h")}` };
    if (minutes < toMin(a)) return { open: false, text: `Ouvre aujourd'hui à ${a.replace(":", "h")}` };
  }
  return { open: false, text: "Fermé pour le moment" };
}
document.querySelectorAll("[data-open-status]").forEach((el) => {
  const s = status();
  el.textContent = s.text;
  el.classList.add(s.open ? "open-now" : "closed-now");
});
document.querySelectorAll(".hours tr[data-day]").forEach((tr) => { if (+tr.dataset.day === nowInSion().day) tr.classList.add("today"); });


/* ---------- Carte : un raccourci ouvre la catégorie visée ---------- */
const openTarget = () => {
  const el = location.hash && document.querySelector(location.hash);
  if (el && el.tagName === "DETAILS") el.open = true;
};
document.querySelectorAll(".menu-jump a").forEach((a) => a.addEventListener("click", () => setTimeout(openTarget, 0)));
window.addEventListener("hashchange", openTarget);
openTarget();

document.querySelectorAll("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
