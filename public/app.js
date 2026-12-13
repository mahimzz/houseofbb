// House of BB: product page checkout and small page helpers.
document.getElementById('year').textContent = new Date().getFullYear();

// Ambassador codes: houseofbb.co.uk/?ref=AYSE10 (or their QR code) remembers the code for 30 days.
const REF_DAYS = 30;
function getRef() {
  try {
    const fromUrl = new URLSearchParams(location.search).get('ref');
    if (fromUrl) localStorage.setItem('hobb-ref', JSON.stringify({ code: fromUrl.toUpperCase().slice(0, 40), at: Date.now() }));
    const saved = JSON.parse(localStorage.getItem('hobb-ref') || 'null');
    if (saved && Date.now() - saved.at < REF_DAYS * 864e5) return saved.code;
  } catch (e) {}
  return '';
}
const REF = getRef();
const refNote = document.getElementById('ref-note');
if (REF && refNote) { refNote.textContent = `Code ${REF} will be applied at checkout`; refNote.hidden = false; }

// Photo gallery: switch the main image between the tee and the close-up.
const mainImage = document.getElementById('main-image');
document.querySelectorAll('.thumb').forEach((thumb) => {
  thumb.addEventListener('click', () => {
    mainImage.src = thumb.dataset.src;
    mainImage.alt = thumb.dataset.alt;
    mainImage.width = thumb.dataset.w;
    mainImage.height = thumb.dataset.h;
    document.querySelectorAll('.thumb').forEach((t) => t.setAttribute('aria-pressed', String(t === thumb)));
  });
});

const form = document.getElementById('buy-form');
if (form) {
  const button = document.getElementById('buy-button');
  const msg = document.getElementById('form-msg');
  const setInfo = (text, colour = '#13306B') => { msg.style.color = colour; msg.innerHTML = text; };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const size = form.querySelector('input[name="size"]:checked')?.value;
    if (!size) { setInfo('Please choose a size.', '#9B2C2C'); return; }

    button.disabled = true;
    button.textContent = 'Opening checkout…';
    msg.textContent = '';

    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ size, ref: REF }),
      });
      const data = await res.json();
      if (data.error === 'not_configured') {
        setInfo('Online checkout opens very soon. <a href="#newsletter">Sign up</a> to hear first.');
      } else if (res.ok && data.url) {
        window.location.href = data.url;
        return;
      } else {
        throw new Error(data.error || 'Checkout unavailable');
      }
    } catch (err) {
      setInfo('Sorry, checkout could not open. Please try again in a moment.', '#9B2C2C');
    }
    button.disabled = false;
    button.textContent = 'Buy now';
  });
}

// Mobile menu drawer.
const menuBtn = document.querySelector('.hb-menu-btn');
const drawer = document.getElementById('hb-drawer');
if (menuBtn && drawer) {
  menuBtn.addEventListener('click', () => {
    const open = menuBtn.getAttribute('aria-expanded') === 'true';
    menuBtn.setAttribute('aria-expanded', String(!open));
    menuBtn.textContent = open ? 'Menu' : 'Close';
    drawer.hidden = open;
  });
}

// Sticky "Buy now" bar: shows whenever the main Buy button is off screen.
const sticky = document.getElementById('hb-sticky');
const mainBuy = document.getElementById('buy-button');
if (sticky && mainBuy && form) {
  const sel = document.getElementById('hb-sticky-size');
  const radios = form.querySelectorAll('input[name="size"]');
  const syncFromForm = () => { const r = form.querySelector('input[name="size"]:checked'); if (r) sel.value = r.value; };
  radios.forEach((r) => r.addEventListener('change', syncFromForm));
  sel.addEventListener('change', () => radios.forEach((r) => { r.checked = r.value === sel.value; }));
  syncFromForm();
  document.getElementById('hb-sticky-buy').addEventListener('click', () => {
    radios.forEach((r) => { r.checked = r.value === sel.value; });
    form.requestSubmit();
  });
  sticky.hidden = false;
  new IntersectionObserver(([entry]) => {
    const show = !entry.isIntersecting;
    sticky.classList.toggle('is-on', show);
    document.body.classList.toggle('has-sticky', show);
  }).observe(mainBuy);
}
