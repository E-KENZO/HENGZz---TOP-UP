/* E-KENZO Roblox Top Up frontend */
'use strict';

// Cloudflare Worker proxy configured for this store. The Worker must be deployed
// and accept POST /lookup with JSON { username: "RobloxUsername" }.
const ROBLOX_API_PROXY = 'https://jn-roblox-lookup.azhary01966.workers.dev/lookup';

let verifiedRobloxUser = null;
let selectedRobuxPackage = null;
let paymentTimer = null;
let countdownSeconds = 120;

function openMenu() { document.getElementById('side-menu')?.classList.add('active'); }
function closeMenu() { document.getElementById('side-menu')?.classList.remove('active'); }
window.openMenu = openMenu;
window.closeMenu = closeMenu;

function setVisible(element, visible) {
  if (element) element.style.display = visible ? (element.id === 'player-info' ? 'flex' : 'block') : 'none';
}
function getValue(obj, paths) {
  for (const path of paths) {
    const value = path.split('.').reduce((v, key) => v && v[key] !== undefined ? v[key] : undefined, obj);
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return null;
}
function normalizeRobloxResponse(data) {
  const user = data?.user || data?.data?.user || data?.result?.user || data?.data || data?.result || data;
  const avatar = getValue(data, ['avatarUrl','avatar','imageUrl','thumbnailUrl','data.avatarUrl','data.avatar','user.avatarUrl','user.avatar','result.avatarUrl','result.avatar']);
  const nestedThumb = getValue(data, ['thumbnails.data.0.imageUrl','thumbnail.data.0.imageUrl','avatar.data.0.imageUrl']);
  return {
    id: getValue(user, ['id','userId','user_id']) || getValue(data, ['userId','user_id','id']),
    username: getValue(user, ['name','username','userName']) || getValue(data, ['username','name']),
    displayName: getValue(user, ['displayName','display_name']) || getValue(data, ['displayName','display_name']),
    avatar: typeof avatar === 'string' ? avatar : (typeof nestedThumb === 'string' ? nestedThumb : getValue(avatar, ['imageUrl','url']))
  };
}

async function lookupRobloxUser() {
  const input = document.getElementById('player-id');
  const button = document.getElementById('checkPlayerBtn');
  const loading = document.getElementById('loading');
  const errorBox = document.getElementById('lookupError');
  const info = document.getElementById('player-info');
  const verified = document.getElementById('verifiedMessage');
  const username = (input?.value || '').trim();
  verifiedRobloxUser = null;
  selectedRobuxPackage = null;
  document.querySelectorAll('.package-card.selected').forEach(card => card.classList.remove('selected'));
  document.getElementById('selectedPackage')?.replaceChildren(document.createTextNode('មិនទាន់ជ្រើសរើស'));
  document.getElementById('selectedPrice')?.replaceChildren(document.createTextNode('$0.00'));
  document.getElementById('summaryUsername')?.replaceChildren(document.createTextNode('-'));
  setVisible(info, false); setVisible(verified, false); setVisible(errorBox, false);
  if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) {
    if (errorBox) { errorBox.textContent = 'សូមបញ្ចូល Username ត្រឹមត្រូវ (3–20 តួអក្សរ)។'; setVisible(errorBox, true); }
    return;
  }
  setVisible(loading, true);
  if (button) { button.disabled = true; button.textContent = 'កំពុងស្វែងរក...'; }
  try {
    const response = await fetch(ROBLOX_API_PROXY, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ username })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.success === false || data.error) {
      throw new Error(data.message || data.error?.message || data.error || 'រកមិនឃើញ Roblox Username នេះទេ។');
    }
    const user = normalizeRobloxResponse(data);
    if (!user.id || !user.username) throw new Error('API បានឆ្លើយតប ប៉ុន្តែទិន្នន័យ Username/User ID មិនពេញលេញ។');
    verifiedRobloxUser = user;
    document.getElementById('player-name').textContent = user.displayName || user.username;
    document.getElementById('robloxUsername').textContent = user.username;
    document.getElementById('player-id-show').textContent = String(user.id);
    const avatarImg = document.getElementById('robloxAvatar');
    if (avatarImg) {
      avatarImg.src = user.avatar || 'assets/icons/player.png';
      avatarImg.onerror = () => { avatarImg.onerror = null; avatarImg.src = 'assets/icons/player.png'; };
    }
    setVisible(info, true); setVisible(verified, true);
    const summaryUser = document.getElementById('summaryUsername');
    if (summaryUser) summaryUser.textContent = user.username;
    document.getElementById('packageSection')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    if (errorBox) {
      errorBox.textContent = err.message.includes('Failed to fetch')
        ? 'មិនអាចភ្ជាប់ API បានទេ។ សូមពិនិត្យថា Cloudflare Worker បាន Deploy ហើយ និងបើក CORS។'
        : err.message;
      setVisible(errorBox, true);
    }
  } finally {
    setVisible(loading, false);
    if (button) { button.disabled = false; button.textContent = 'ស្វែងរកអ្នកប្រើប្រាស់'; }
  }
}

function selectPackage(card) {
  if (!verifiedRobloxUser) {
    const errorBox = document.getElementById('lookupError');
    if (errorBox) { errorBox.textContent = 'សូមស្វែងរក និងផ្ទៀងផ្ទាត់ Roblox Username ជាមុនសិន។'; setVisible(errorBox, true); }
    document.getElementById('robloxLookup')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  document.querySelectorAll('.package-card').forEach(item => item.classList.remove('selected'));
  card.classList.add('selected');
  selectedRobuxPackage = { name: card.dataset.name, price: Number(card.dataset.price) };
  document.getElementById('selectedPackage').textContent = selectedRobuxPackage.name;
  document.getElementById('selectedPrice').textContent = `$${selectedRobuxPackage.price.toFixed(2)}`;
}

function startPaymentCountdown() {
  clearInterval(paymentTimer);
  countdownSeconds = 120;
  const output = document.getElementById('paymentCountdown');
  const expired = document.getElementById('paymentExpired');
  setVisible(expired, false);
  const tick = () => {
    const m = String(Math.floor(countdownSeconds / 60)).padStart(2, '0');
    const s = String(countdownSeconds % 60).padStart(2, '0');
    if (output) output.textContent = `${m}:${s}`;
    if (countdownSeconds <= 0) {
      clearInterval(paymentTimer); setVisible(expired, true);
    } else countdownSeconds -= 1;
  };
  tick(); paymentTimer = setInterval(tick, 1000);
}
function closePaymentModal() {
  document.getElementById('khqrModal')?.classList.remove('active');
  clearInterval(paymentTimer);
}
function beginPayment() {
  if (!verifiedRobloxUser) {
    alert('សូមស្វែងរក និងផ្ទៀងផ្ទាត់ Roblox Username ជាមុនសិន។');
    document.getElementById('robloxLookup')?.scrollIntoView({ behavior: 'smooth' }); return;
  }
  if (!selectedRobuxPackage) { alert('សូមជ្រើសរើសកញ្ចប់ Robux ជាមុនសិន។'); return; }
  const modal = document.getElementById('khqrModal');
  if (modal) modal.classList.add('active');
  startPaymentCountdown();
}

function initBanner() {
  const banner = document.getElementById('banner');
  const slider = document.querySelector('.banner-slider');
  if (!banner || !slider) return;

  const sources = [
    'assets/banners/banner1.png',
    'assets/banners/banner2.png',
    'assets/banners/banner3.png'
  ];
  const dots = [...document.querySelectorAll('.dot')];
  let current = 0;
  let isChanging = false;
  let autoTimer;
  let touchStartX = 0;
  let touchStartY = 0;

  const updateDots = () => {
    dots.forEach((dot, i) => {
      dot.classList.toggle('active', i === current);
      dot.setAttribute('aria-current', i === current ? 'true' : 'false');
    });
  };

  const show = index => {
    if (isChanging) return;
    const next = (index + sources.length) % sources.length;
    if (next === current) return;
    isChanging = true;
    banner.classList.add('fade-out');

    window.setTimeout(() => {
      current = next;
      banner.src = sources[current];
      updateDots();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          banner.classList.remove('fade-out');
          window.setTimeout(() => { isChanging = false; }, 480);
        });
      });
    }, 300);
  };

  const restartAuto = () => {
    window.clearInterval(autoTimer);
    autoTimer = window.setInterval(() => show(current + 1), 5500);
  };

  dots.forEach((dot, i) => {
    dot.setAttribute('role', 'button');
    dot.setAttribute('tabindex', '0');
    dot.setAttribute('aria-label', `បង្ហាញរូបទី ${i + 1}`);
    dot.addEventListener('click', () => { show(i); restartAuto(); });
    dot.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        show(i);
        restartAuto();
      }
    });
  });

  slider.addEventListener('touchstart', event => {
    if (!event.touches.length) return;
    touchStartX = event.touches[0].clientX;
    touchStartY = event.touches[0].clientY;
  }, { passive: true });

  slider.addEventListener('touchend', event => {
    if (!event.changedTouches.length) return;
    const dx = event.changedTouches[0].clientX - touchStartX;
    const dy = event.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      show(current + (dx < 0 ? 1 : -1));
      restartAuto();
    }
  }, { passive: true });

  updateDots();
  restartAuto();
}


document.addEventListener('DOMContentLoaded', () => {
  initBanner();
  document.getElementById('checkPlayerBtn')?.addEventListener('click', lookupRobloxUser);
  document.getElementById('player-id')?.addEventListener('keydown', event => { if (event.key === 'Enter') lookupRobloxUser(); });
  document.querySelectorAll('.package-card').forEach(card => card.addEventListener('click', () => selectPackage(card)));
  document.getElementById('payNow')?.addEventListener('click', beginPayment);
  document.getElementById('closeKhqr')?.addEventListener('click', closePaymentModal);
  document.getElementById('khqrModal')?.addEventListener('click', event => { if (event.target.id === 'khqrModal') closePaymentModal(); });
});const bannerImages = [
  "https://res.cloudinary.com/fdvap2mv/image/upload/f_auto,q_auto/2465",
  "https://res.cloudinary.com/fdvap2mv/image/upload/f_auto,q_auto/2464",
  "https://res.cloudinary.com/fdvap2mv/image/upload/f_auto,q_auto/2466"
];

let currentBanner = 0;

const banner = document.getElementById("banner");

function changeBanner() {
  banner.style.opacity = "0";

  setTimeout(() => {
    currentBanner = (currentBanner + 1) % bannerImages.length;
    banner.src = bannerImages[currentBanner];
    banner.style.opacity = "1";
  }, 400);
}

setInterval(changeBanner, 5000);
