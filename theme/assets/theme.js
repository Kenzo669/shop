(() => {
  'use strict';

  /* ---------- Money ---------- */
  const formatMoney = (cents, format) => {
    const value = (Number(cents) || 0) / 100;
    const fmt = (decimals, thousands, decimal) => {
      const [int, dec] = value.toFixed(decimals).split('.');
      return int.replace(/\B(?=(\d{3})+(?!\d))/g, thousands) + (dec ? decimal + dec : '');
    };
    return (format || '{{amount}} €').replace(/\{\{\s*(\w+)\s*\}\}/, (_, key) => {
      switch (key) {
        case 'amount_no_decimals': return fmt(0, ',', '.');
        case 'amount_with_comma_separator': return fmt(2, '.', ',');
        case 'amount_no_decimals_with_comma_separator': return fmt(0, '.', ',');
        case 'amount_with_space_separator': return fmt(2, ' ', ',');
        case 'amount_with_apostrophe_separator': return fmt(2, "'", '.');
        default: return fmt(2, ',', '.');
      }
    });
  };

  const priceHTML = (variant, format) => {
    const sale = variant.compare_at_price && variant.compare_at_price > variant.price;
    let html = `<span class="price__current">${formatMoney(variant.price, format)}</span>`;
    if (sale) {
      const pct = Math.floor(((variant.compare_at_price - variant.price) * 100) / variant.compare_at_price);
      html += `<s class="price__compare"><span class="visually-hidden">Prix habituel</span>${formatMoney(variant.compare_at_price, format)}</s>`;
      html += `<span class="price__badge">-${pct} %</span>`;
    }
    return { html, sale };
  };

  /* ---------- Product ---------- */
  const initProduct = (root) => {
    const dataEl = root.querySelector('[data-variants]');
    if (!dataEl) return;
    const variants = JSON.parse(dataEl.textContent);
    const format = root.dataset.moneyFormat;
    const sectionId = root.dataset.section;
    const fieldsets = [...root.querySelectorAll('.variant-option')];
    const idInput = root.querySelector('[data-variant-id]');
    const addButtons = [...document.querySelectorAll(`[data-add-button]`)].filter(
      (b) => root.contains(b) || b.getAttribute('form') === `product-form-${sectionId}`
    );
    const prices = [root.querySelector('[data-price]'), document.querySelector('[data-sticky-price] [data-price]')].filter(Boolean);

    const selected = () => fieldsets.map((fs) => (fs.querySelector('input:checked') || {}).value);

    const markAvailability = () => {
      const current = selected();
      fieldsets.forEach((fs, i) => {
        fs.querySelectorAll('input').forEach((input) => {
          const combo = [...current];
          combo[i] = input.value;
          const ok = variants.some((v) => v.available && v.options.every((o, j) => o === combo[j]));
          const label = fs.querySelector(`label[for="${input.id}"]`);
          if (label) label.classList.toggle('is-unavailable', !ok);
        });
      });
    };

    const update = () => {
      const values = selected();
      const variant = variants.find((v) => v.options.every((o, i) => o === values[i]));
      fieldsets.forEach((fs, i) => {
        const span = fs.querySelector('[data-selected-value]');
        if (span) span.textContent = values[i] || '';
      });
      markAvailability();
      addButtons.forEach((b) => {
        b.disabled = !variant || !variant.available;
        b.textContent = !variant ? 'Indisponible' : variant.available ? 'Ajouter au panier' : 'Épuisé';
      });
      if (!variant) return;
      idInput.value = variant.id;
      const { html, sale } = priceHTML(variant, format);
      prices.forEach((p) => { p.innerHTML = html; p.classList.toggle('price--sale', sale); });
      if (variant.featured_media) scrollToMedia(root, variant.featured_media.id);
      if (root.dataset.updateUrl === 'true') {
        const url = new URL(window.location.href);
        url.searchParams.set('variant', variant.id);
        window.history.replaceState({}, '', url);
      }
    };

    fieldsets.forEach((fs) => fs.addEventListener('change', update));
    markAvailability();

    /* Add to cart error handling: surface Shopify's message instead of a blank page */
    const form = root.querySelector('form.product-form');
    const errorEl = root.querySelector('[data-form-error]');
    if (form && window.fetch) {
      form.addEventListener('submit', async (e) => {
        if (e.submitter && e.submitter.name !== 'add' && !e.submitter.hasAttribute('data-add-button')) return;
        e.preventDefault();
        errorEl && (errorEl.hidden = true);
        addButtons.forEach((b) => b.setAttribute('aria-busy', 'true'));
        try {
          const res = await fetch(`${window.Shopify && Shopify.routes ? Shopify.routes.root : '/'}cart/add.js`, {
            method: 'POST',
            headers: { Accept: 'application/json' },
            body: new FormData(form),
          });
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            throw new Error(data.description || data.message || "Impossible d'ajouter au panier.");
          }
          window.location.href = `${window.Shopify && Shopify.routes ? Shopify.routes.root : '/'}cart`;
        } catch (err) {
          if (errorEl) { errorEl.textContent = err.message; errorEl.hidden = false; }
        } finally {
          addButtons.forEach((b) => b.removeAttribute('aria-busy'));
        }
      });
    }
  };

  /* ---------- Gallery ---------- */
  const scrollToMedia = (root, mediaId) => {
    const track = root.querySelector('[data-gallery-track]');
    const slide = track && track.querySelector(`[data-media-id="${mediaId}"]`);
    if (!slide) return;
    track.scrollTo({ left: slide.offsetLeft - track.offsetLeft, behavior: 'smooth' });
    setActiveThumb(root, String(mediaId));
  };
  const setActiveThumb = (root, id) => {
    root.querySelectorAll('[data-thumb]').forEach((t) => t.setAttribute('aria-current', String(t.dataset.thumb === id)));
  };
  const initGallery = (root) => {
    const track = root.querySelector('[data-gallery-track]');
    if (!track) return;
    root.querySelectorAll('[data-thumb]').forEach((btn) =>
      btn.addEventListener('click', () => scrollToMedia(root, btn.dataset.thumb))
    );
    let t;
    track.addEventListener('scroll', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const i = Math.round(track.scrollLeft / track.clientWidth);
        const slide = track.children[i];
        if (slide && slide.dataset.mediaId) setActiveThumb(root, slide.dataset.mediaId);
      }, 80);
    }, { passive: true });
  };

  /* ---------- Quantity buttons ---------- */
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-qty]');
    if (!btn) return;
    const input = btn.parentElement.querySelector('input');
    const min = Number(input.min || 0);
    input.value = Math.max(min, (Number(input.value) || 0) + Number(btn.dataset.qty));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });

  /* ---------- Auto-submit (sort, filters, cart quantities) ---------- */
  document.addEventListener('change', (e) => {
    if (e.target.matches('[data-autosubmit]')) e.target.form.submit();
    if (e.target.matches('[data-autosubmit-delay]')) {
      clearTimeout(e.target._t);
      e.target._t = setTimeout(() => e.target.form.submit(), 500);
    }
  });

  /* ---------- Countdown ---------- */
  const initCountdown = (promo) => {
    const end = Number(promo.dataset.end) * 1000;
    const box = promo.querySelector('[data-countdown]');
    if (!end || !box) return;
    const pad = (n) => String(n).padStart(2, '0');
    const tick = () => {
      const diff = end - Date.now();
      if (diff <= 0) { promo.hidden = true; return; }
      const s = Math.floor(diff / 1000);
      box.querySelector('[data-d]').textContent = Math.floor(s / 86400);
      box.querySelector('[data-h]').textContent = pad(Math.floor((s % 86400) / 3600));
      box.querySelector('[data-m]').textContent = pad(Math.floor((s % 3600) / 60));
      box.querySelector('[data-s]').textContent = pad(s % 60);
      setTimeout(tick, 1000);
    };
    tick();
  };

  /* ---------- Copy promo code ---------- */
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-copy]');
    if (!btn) return;
    try {
      await navigator.clipboard.writeText(btn.dataset.copy);
      const label = btn.querySelector('[data-copy-label]');
      if (label) { label.textContent = 'Copié !'; setTimeout(() => (label.textContent = 'Copier'), 2000); }
    } catch (_) { /* clipboard unavailable */ }
  });

  /* ---------- Sticky add to cart ---------- */
  const initSticky = () => {
    const bar = document.querySelector('[data-sticky-buy]');
    const target = document.querySelector('.section--product .product__buy');
    if (!bar || !target || !('IntersectionObserver' in window)) return;
    new IntersectionObserver(([entry]) => {
      bar.hidden = entry.isIntersecting || entry.boundingClientRect.top > 0;
    }).observe(target);
  };

  /* ---------- Product recommendations ---------- */
  const initRecommendations = async (el) => {
    if (el.children.length || !el.dataset.url) return;
    try {
      const res = await fetch(el.dataset.url);
      const html = await res.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const fresh = doc.querySelector('[data-recommendations]');
      if (fresh && fresh.innerHTML.trim()) el.innerHTML = fresh.innerHTML;
    } catch (_) { /* ignore */ }
  };

  /* ---------- Mobile menu offset ---------- */
  const initDrawer = () => {
    const header = document.querySelector('.section-header');
    const set = () => header && document.documentElement.style.setProperty('--drawer-top', `${header.getBoundingClientRect().bottom}px`);
    document.querySelectorAll('[data-menu-drawer]').forEach((d) => d.addEventListener('toggle', () => {
      set();
      document.body.style.overflow = d.open ? 'hidden' : '';
    }));
  };

  const init = (scope = document) => {
    scope.querySelectorAll('[data-product]').forEach((p) => { initProduct(p); initGallery(p); });
    scope.querySelectorAll('[data-promo]').forEach(initCountdown);
    scope.querySelectorAll('[data-recommendations]').forEach(initRecommendations);
  };

  document.addEventListener('DOMContentLoaded', () => { init(); initSticky(); initDrawer(); });
  document.addEventListener('shopify:section:load', (e) => init(e.target));
})();
