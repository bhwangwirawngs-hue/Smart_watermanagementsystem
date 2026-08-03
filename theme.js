/* ==========================================================================
   theme.js — สลับโหมด Light / Dark + Mobile Navigation Drawer (ทุกหน้า)
   ========================================================================== */

const THEME_STORAGE_KEY = 'wpm_theme';

function getSavedTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved ? saved : 'dark';
  } catch (e) {
    return 'dark';
  }
}

function applyTheme(theme) {
  const currentTheme = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', currentTheme);
}

function updateThemeButtons() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const buttons = document.querySelectorAll('#btnThemeToggle, .btn-theme-toggle');

  const lightLabel = typeof t === 'function' ? t('nav_light') : 'Light Mode';
  const darkLabel = typeof t === 'function' ? t('nav_dark') : 'Dark Mode';

  buttons.forEach((btn) => {
    if (isDark) {
      btn.innerHTML = `<i class="bi bi-sun-fill theme-floating-icon"></i><span class="theme-floating-text">${lightLabel}</span>`;
      btn.title = 'สลับเป็น Light Mode';
    } else {
      btn.innerHTML = `<i class="bi bi-moon-stars-fill theme-floating-icon"></i><span class="theme-floating-text">${darkLabel}</span>`;
      btn.title = 'สลับเป็น Dark Mode';
    }
  });
}

function toggleTheme() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const next = isDark ? 'light' : 'dark';
  applyTheme(next);

  try {
    localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch (e) { /* ignore */ }

  updateThemeButtons();

  if (typeof refreshChartsTheme === 'function') {
    try { refreshChartsTheme(); } catch (err) { console.warn('refreshChartsTheme error:', err); }
  }
}

function setupThemeToggle(buttonId) {
  const btn = document.getElementById(buttonId) || document.querySelector('#btnThemeToggle');
  if (btn && !btn.dataset.themeBound) {
    btn.dataset.themeBound = 'true';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleTheme();
    });
  }
  updateThemeButtons();
}

/* ---------- Mobile Drawer Helper Function ---------- */
function setupMobileDrawer() {
  const toggleBtn = document.getElementById('btnMobileNavToggle');
  const closeBtn = document.getElementById('btnMobileDrawerClose');
  const drawer = document.getElementById('mobileNavDrawer');
  const backdrop = document.getElementById('mobileNavBackdrop');

  if (!drawer || !backdrop) return;

  function openDrawer() {
    drawer.classList.add('is-open');
    backdrop.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  function closeDrawer() {
    drawer.classList.remove('is-open');
    backdrop.classList.remove('is-open');
    document.body.style.overflow = '';
  }

  toggleBtn?.addEventListener('click', openDrawer);
  closeBtn?.addEventListener('click', closeDrawer);
  backdrop?.addEventListener('click', closeDrawer);

  drawer.querySelectorAll('.mobile-nav-link').forEach(link => {
    link.addEventListener('click', () => {
      closeDrawer();
      if (link.id === 'btnMobileCredit') {
        const creditBtn = document.getElementById('btnCredit');
        if (creditBtn) creditBtn.click();
      }
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer.classList.contains('is-open')) {
      closeDrawer();
    }
  });
}

// Auto init on DOMReady
document.addEventListener('DOMContentLoaded', () => {
  const saved = getSavedTheme();
  applyTheme(saved);
  setupThemeToggle('btnThemeToggle');
  setupMobileDrawer();
});

window.toggleTheme = toggleTheme;
window.setupThemeToggle = setupThemeToggle;
window.updateThemeButtons = updateThemeButtons;
window.setupMobileDrawer = setupMobileDrawer;
