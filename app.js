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

/* ---------- Cartes en 3D qui suivent la souris ---------- */
if (window.matchMedia("(hover: hover)").matches) {
  document.querySelectorAll(".burger-card").forEach((card) => {
    card.addEventListener("mousemove", (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 14}deg) translateZ(10px)`;
    });
    card.addEventListener("mouseleave", () => (card.style.transform = ""));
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
