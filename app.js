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

/* ---- RÉSERVATIONS EN LIGNE ----
   Vide : le formulaire invite à appeler. Pour recevoir les demandes par e-mail,
   coller l'adresse d'un formulaire Formspree, ex. "https://formspree.io/f/abcdwxyz". */
const FORM_ENDPOINT = "";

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

/* ---------- Héros : fondu entre façade, terrasse et salle ---------- */
const slides = document.querySelectorAll(".hero-slides img");
if (slides.length) {
  const dots = document.querySelector(".hero-dots");
  let cur = 0, timer;
  const show = (i) => {
    slides[cur].classList.remove("on"); dots?.children[cur]?.classList.remove("on");
    cur = (i + slides.length) % slides.length;
    slides[cur].classList.add("on"); dots?.children[cur]?.classList.add("on");
  };
  if (dots) slides.forEach((_, i) => {
    const b = document.createElement("button");
    b.setAttribute("aria-label", `Photo ${i + 1}`);
    b.addEventListener("click", () => { show(i); restart(); });
    dots.appendChild(b);
  });
  const restart = () => { clearInterval(timer); if (!reduce) timer = setInterval(() => show(cur + 1), 6500); };
  requestAnimationFrame(() => show(0));
  restart();
}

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

/* ---------- Parallaxe des photos du lieu ---------- */
const par = document.querySelectorAll("[data-parallax]");
if (par.length && !reduce) {
  const tick = () => par.forEach((img) => {
    const r = img.parentElement.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const k = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
    img.style.transform = `translateY(${k * -50}px)`;
  });
  window.addEventListener("scroll", tick, { passive: true });
  tick();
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

/* ---------- Formulaire de réservation ---------- */
const form = document.querySelector("#resa-form");
if (form) {
  const date = form.querySelector('[name="date"]');
  if (date) date.min = new Date().toISOString().slice(0, 10);
  const msg = form.querySelector(".form-msg");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    msg.className = "form-msg";
    const data = Object.fromEntries(new FormData(form));
    if (data.date && !(HORAIRES[new Date(data.date + "T12:00:00").getDay()] || []).length) {
      msg.className = "form-msg err";
      msg.textContent = "Le restaurant est fermé ce jour-là. Merci de choisir une autre date.";
      return;
    }
    if (!FORM_ENDPOINT) {
      msg.className = "form-msg ok";
      msg.innerHTML = `Merci ${esc(data.nom || "")} ! Pour confirmer votre table pour ${esc(data.personnes || "")} personne(s), appelez-nous au <a href="tel:${TEL}"><strong>027 321 14 25</strong></a>.`;
      return;
    }
    try {
      const res = await fetch(FORM_ENDPOINT, { method: "POST", headers: { Accept: "application/json" }, body: new FormData(form) });
      if (!res.ok) throw new Error();
      form.reset();
      msg.className = "form-msg ok";
      msg.textContent = "Demande envoyée ! Nous vous recontactons rapidement pour confirmer votre table.";
    } catch {
      msg.className = "form-msg err";
      msg.innerHTML = `L'envoi n'a pas fonctionné. Appelez-nous au <a href="tel:${TEL}">027 321 14 25</a>.`;
    }
  });
}
function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

document.querySelectorAll("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
