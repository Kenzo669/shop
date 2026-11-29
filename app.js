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

/* ---- RÉSERVATIONS EN LIGNE ----
   Laisser vide : le formulaire propose d'appeler le restaurant.
   Pour recevoir les demandes par e-mail, créer un formulaire gratuit sur https://formspree.io
   et coller ici son adresse, par ex. "https://formspree.io/f/abcdwxyz". */
const FORM_ENDPOINT = "";

const TEL = "+41273211425";

/* ---------- En-tête & menu mobile ---------- */
const header = document.querySelector(".header");
const onScroll = () => header && header.classList.toggle("scrolled", window.scrollY > 30);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

const toggle = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav");
if (toggle && nav) {
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => nav.classList.remove("open")));
}

/* ---------- Apparition au défilement ---------- */
const io = new IntersectionObserver(
  (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target); } }),
  { threshold: 0.12 }
);
document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

/* ---------- Effets 3D ---------- */
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = window.matchMedia("(hover: hover)").matches;

// Cartes et assiettes qui s'inclinent sous la souris
if (finePointer && !reduce) {
  document.querySelectorAll(".tilt, .float").forEach((card) => {
    card.addEventListener("mousemove", (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = `rotateY(${x * 12}deg) rotateX(${-y * 12}deg)`;
    });
    card.addEventListener("mouseleave", () => (card.style.transform = ""));
  });
}

// Pile de photos du héros : arrivée, suit la souris, s'ouvre en éventail au défilement
const stack = document.getElementById("stack");
if (stack) {
  const inner = stack.querySelector(".stack-inner");
  const plates = stack.querySelectorAll(".plate");
  const base = ["translateZ(-60px) rotate(-7deg)", "translateZ(-20px) rotate(6deg)", "translateZ(40px) rotate(-1deg)"]; // = style.css
  requestAnimationFrame(() => setTimeout(() => stack.classList.remove("intro"), 150));
  let mx = 0, my = 0;
  if (finePointer && !reduce) {
    window.addEventListener("pointermove", (e) => {
      mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5;
      inner.style.transform = `rotateY(${mx * 14}deg) rotateX(${-my * 10}deg)`;
    }, { passive: true });
  }
  if (!reduce) {
    const spread = [[-1, -1], [1, -0.6], [0, 1]];
    window.addEventListener("scroll", () => {
      if (stack.classList.contains("intro")) return;
      const k = Math.min(1, scrollY / 500);
      plates.forEach((p, i) => {
        const [sx, sy] = spread[i];
        p.style.transform = `${base[i]} translate(${sx * k * 40}px, ${sy * k * 30}px) translateZ(${k * 30 * (i - 1)}px)`;
      });
    }, { passive: true });
  }
}

// Parallaxe de la façade
const par = document.querySelectorAll("[data-parallax]");
if (par.length && !reduce) {
  const tick = () => par.forEach((img) => {
    const r = img.parentElement.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const k = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
    img.style.transform = `translateY(${k * -60}px) scale(1.05)`;
  });
  window.addEventListener("scroll", tick, { passive: true });
  tick();
}

// Section des assiettes détourées : n'apparaît que si les photos sont présentes
const floating = document.getElementById("floating");
if (floating) {
  const imgs = floating.querySelectorAll("img");
  imgs.forEach((img) => {
    const show = () => { floating.hidden = false; };
    const hide = () => img.closest("figure").remove();
    if (img.complete) (img.naturalWidth ? show() : hide());
    img.addEventListener("load", show);
    img.addEventListener("error", hide);
    img.loading = "eager";
  });
}

/* ---------- Ouvert / fermé maintenant (heure de Sion) ---------- */
function nowInSion() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Zurich", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(new Date());
  const get = (t) => parts.find((p) => p.type === t).value;
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { day, minutes: (+get("hour") % 24) * 60 + +get("minute") };
}
const toMin = (s) => { const [h, m] = s.split(":"); return +h * 60 + +m; };

function status() {
  const { day, minutes } = nowInSion();
  const today = HORAIRES[day] || [];
  for (const [a, b] of today) {
    if (minutes >= toMin(a) && minutes < toMin(b)) return { open: true, text: `Ouvert maintenant · jusqu'à ${b.replace(":", "h")}` };
    if (minutes < toMin(a)) return { open: false, text: `Ouvre aujourd'hui à ${a.replace(":", "h")}` };
  }
  return { open: false, text: "Fermé pour le moment" };
}

document.querySelectorAll("[data-open-status]").forEach((el) => {
  const s = status();
  el.textContent = (s.open ? "● " : "○ ") + s.text;
  el.classList.add(s.open ? "open-now" : "closed-now");
});
document.querySelectorAll(".hours tr[data-day]").forEach((tr) => {
  if (+tr.dataset.day === nowInSion().day) tr.classList.add("today");
});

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

    if (data.date) {
      const d = new Date(data.date + "T12:00:00").getDay();
      if (!(HORAIRES[d] || []).length) {
        msg.className = "form-msg err";
        msg.textContent = "Le restaurant est fermé ce jour-là. Merci de choisir une autre date.";
        return;
      }
    }

    if (!FORM_ENDPOINT) {
      msg.className = "form-msg ok";
      msg.innerHTML = `Merci ${escapeHtml(data.nom || "")} ! Pour confirmer votre table pour ${escapeHtml(data.personnes || "")} personne(s), appelez-nous au <a href="tel:${TEL}"><strong>027 321 14 25</strong></a>.`;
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
      msg.innerHTML = `Oups, l'envoi n'a pas fonctionné. Appelez-nous au <a href="tel:${TEL}">027 321 14 25</a>.`;
    }
  });
}
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

/* ---------- Année du pied de page ---------- */
document.querySelectorAll("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
