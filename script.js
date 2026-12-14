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
let orderCheckTimer = null;

function closePaymentModal() {
  document.getElementById('khqrModal')?.classList.remove('active');
  clearInterval(paymentTimer);
  clearInterval(orderCheckTimer);
}

function checkOrderStatus(orderId) {
  clearInterval(orderCheckTimer);

  const check = async () => {
    try {
      const response = await fetch(
        'https://jn-telegram-api.azhary01966.workers.dev/status?id=' +
        encodeURIComponent(orderId),
        { cache: 'no-store' }
      );

      const result = await response.json();

      if (!response.ok || !result.success) return;

      if (result.status === 'approved') {
        closePaymentModal();
        alert('✅ ការបញ្ជាទិញរបស់អ្នកត្រូវបានអនុម័តជោគជ័យ!');
      }

      if (result.status === 'cancelled') {
        closePaymentModal();
        alert('❌ ការបញ្ជាទិញនេះត្រូវបានបោះបង់។ សូមទាក់ទង Admin។');
      }
    } catch (error) {
      console.error('Order status check error:', error);
    }
  };

  check();
  orderCheckTimer = setInterval(check, 3000);
}



async function beginPayment() {
  if (!verifiedRobloxUser) {
    alert('សូមបញ្ចូល Roblox Username ជាមុនសិន!');
    document.getElementById('robloxLookup')
      ?.scrollIntoView({ behavior: 'smooth' });
    return;
  }

  if (!selectedRobuxPackage) {
    alert('សូមជ្រើសរើសកញ្ចប់ Robux ជាមុនសិន!');
    return;
  }

  const modal = document.getElementById('khqrModal');
  const qrImage = document.getElementById('khqrImage');

  if (qrImage) {
    qrImage.src =
      'https://res.cloudinary.com/fdvap2mv/image/upload/f_auto,q_auto/2474';

    qrImage.onerror = () => {
      alert('មិនអាចទាញរូប KHQR បានទេ។');
    };
  }

  try {
    const response = await fetch(
      'https://jn-telegram-api.azhary01966.workers.dev/',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          username: verifiedRobloxUser.username,
          userId: String(verifiedRobloxUser.id),
          displayName: verifiedRobloxUser.displayName || '',
          packageName: selectedRobuxPackage.name,
          price: '$' + selectedRobuxPackage.price.toFixed(2)
        })
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success || !result.orderId) {
      throw new Error(result.message || 'Telegram notification failed');
    }

    if (modal) {
      modal.classList.add('active');
      startPaymentCountdown();
      checkOrderStatus(result.orderId);
    }

  } catch (error) {
    console.error('Telegram notification error:', error);
    alert('មិនអាចផ្ញើការជូនដំណឹងទៅ Telegram បានទេ។ សូមសាកល្បងម្ដងទៀត។');
  }
}


function initBanner() {
  const banner = document.getElementById('banner');
  const slider = document.querySelector('.banner-slider');

  if (!banner || !slider) {
    console.warn('Banner element not found');
    return;
  }

  const bannerImages = [
    'https://res.cloudinary.com/fdvap2mv/image/upload/f_auto,q_auto/2465',
    'https://res.cloudinary.com/fdvap2mv/image/upload/f_auto,q_auto/2464',
    'https://res.cloudinary.com/fdvap2mv/image/upload/f_auto,q_auto/2466'
  ];

  const dots = Array.from(document.querySelectorAll('.dot'));
  let current = 0;
  let timer = null;
  let startX = 0;
  let changing = false;

  function updateDots() {
    dots.forEach((dot, i) => {
      dot.classList.toggle('active', i === current);
      dot.setAttribute('aria-current', i === current ? 'true' : 'false');
    });
  }

  function showBanner(index) {
    if (changing) return;

    const next = (index + bannerImages.length) % bannerImages.length;
    if (next === current) return;

    changing = true;
    banner.style.opacity = '0';

    setTimeout(() => {
      current = next;
      banner.src = bannerImages[current];

      updateDots();

      banner.onload = () => {
        banner.style.opacity = '1';
        changing = false;
      };

      banner.onerror = () => {
        console.error('Banner image failed:', banner.src);
        banner.style.opacity = '1';
        changing = false;
      };
    }, 400);
  }

  function restartAuto() {
    clearInterval(timer);
    timer = setInterval(() => {
      showBanner(current + 1);
    }, 5000);
  }

  dots.forEach((dot, i) => {
    dot.addEventListener('click', () => {
      showBanner(i);
      restartAuto();
    });
  });

  slider.addEventListener('touchstart', event => {
    if (event.touches.length) {
      startX = event.touches[0].clientX;
    }
  }, { passive: true });

  slider.addEventListener('touchend', event => {
    if (!event.changedTouches.length) return;

    const dx = event.changedTouches[0].clientX - startX;

    if (Math.abs(dx) > 45) {
      showBanner(current + (dx < 0 ? 1 : -1));
      restartAuto();
    }
  }, { passive: true });

  banner.src = bannerImages[0];
  updateDots();
  restartAuto();
}
document.addEventListener('DOMContentLoaded', () => {
  initBanner();

  document.getElementById('checkPlayerBtn')
    ?.addEventListener('click', lookupRobloxUser);

  document.getElementById('player-id')
    ?.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        lookupRobloxUser();
      }
    });

  document.querySelectorAll('.package-card').forEach(card => {
    card.addEventListener('click', () => selectPackage(card));
  });

  document.getElementById('payNow')
    ?.addEventListener('click', beginPayment);

  document.getElementById('closeKhqr')
    ?.addEventListener('click', closePaymentModal);

  document.getElementById('khqrModal')
    ?.addEventListener('click', event => {
      if (event.target.id === 'khqrModal') {
        closePaymentModal();
      }
    });
});
