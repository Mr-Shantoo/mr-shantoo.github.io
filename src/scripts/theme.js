const root = document.documentElement;
const toggle = document.querySelector('.theme-toggle');
const auto = document.querySelector('.theme-auto');
let mode = root.dataset.themeMode || 'auto';
let busy = false;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
function localTheme() {
  const hour = new Date().getHours();
  return hour >= 6 && hour < 18 ? 'day' : 'night';
}
function syncControls() {
  toggle.setAttribute('aria-pressed', String(root.dataset.theme === 'night'));
  const current = toggle.querySelector(root.dataset.theme === 'night' ? '.l-night' : '.l-day').textContent.trim();
  toggle.setAttribute('aria-label', `${current}: ${root.dataset.theme === 'night' ? toggle.dataset.switchDay : toggle.dataset.switchNight}`);
  auto.setAttribute('aria-pressed', String(mode === 'auto'));
}
const artwork = new Map();
function prepareArtwork(theme, priority = 'low') {
  if (!document.querySelector('.hero-art')) return Promise.resolve();
  if (!artwork.has(theme)) {
    const image = new Image();
    image.fetchPriority = priority;
    image.src = `/hero/${theme}.webp`;
    artwork.set(theme, image.decode().then(() => {
      const layer = document.querySelector(`.art-${theme}`);
      if (layer) layer.style.backgroundImage = `url("/hero/${theme}.webp")`;
    }).catch(() => {}));
  }
  return artwork.get(theme);
}
async function applyTheme(next, animate = false) {
  if (busy || root.dataset.theme === next) return;
  const update = () => { root.dataset.theme = next; syncControls(); };
  if (!animate || reducedMotion.matches) { update(); void prepareArtwork(next); return; }
  busy = true;
  try {
    await prepareArtwork(next, 'high');
    if (document.startViewTransition) {
      const rect = toggle.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      const transition = document.startViewTransition(update);
      await transition.ready;
      await root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 700, easing: 'cubic-bezier(.2,.6,.2,1)', pseudoElement: '::view-transition-new(root)' },
      ).finished;
      await transition.finished;
    } else {
      root.classList.add('theme-fading');
      update();
      await new Promise(resolve => setTimeout(resolve, 300));
    }
  } catch { update(); }
  finally { root.classList.remove('theme-fading'); busy = false; }
}
function choose(nextMode) {
  if (busy) return;
  mode = nextMode;
  root.dataset.themeMode = mode;
  try { localStorage.setItem('theme-mode', mode); } catch {}
  syncControls();
  void applyTheme(mode === 'auto' ? localTheme() : mode, true);
}
toggle.disabled = false;
auto.disabled = false;
syncControls();
toggle.addEventListener('click', () => choose(root.dataset.theme === 'night' ? 'day' : 'night'));
auto.addEventListener('click', () => choose('auto'));
const refreshAuto = () => { if (mode === 'auto') void applyTheme(localTheme()); };
window.addEventListener('pageshow', refreshAuto);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshAuto(); });
// Warm the alternate image only after the initial page has loaded, at low priority.
const warmArtwork = () => {
  const warm = () => void prepareArtwork(root.dataset.theme).then(() => prepareArtwork(root.dataset.theme === 'day' ? 'night' : 'day'));
  if ('requestIdleCallback' in window) window.requestIdleCallback(warm, { timeout: 2000 });
  else setTimeout(warm, 1000);
};
if (document.readyState === 'complete') warmArtwork();
else window.addEventListener('load', warmArtwork, { once: true });
