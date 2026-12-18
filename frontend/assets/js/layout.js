/* assets/js/layout.js — Shell MPA, Settings Banner, Maintenance Mode & Service Worker */
(function (global) {
  'use strict';

  var CFG = global.APP_CONFIG;
  var UI = global.UI;
  var API = global.API;

  function applyText(selector, value) {
    if (value === undefined || value === null || value === '') return;
    document.querySelectorAll(selector).forEach(function (el) {
      el.textContent = String(value);
    });
  }

  function applySettings(settings) {
    var s = Object.assign({}, CFG.DEFAULT_PUBLIC_SETTINGS, settings || {});
    var siteName = s.site_name || s.nama_portal || CFG.APP_NAME;

    applyText('[data-site-name]', siteName);
    applyText('[data-org-name]', s.org_name || CFG.ORG_NAME);
    applyText('[data-tagline]', s.tagline);
    applyText('[data-footer-text]', s.footer_text || s.org_name || CFG.ORG_NAME);
    applyText('[data-contact-name]', s.contact_name);
    applyText('[data-service-hours]', s.service_hours);

    var waNum = UI.normalizeWa(s.contact_wa || s.wa_wasek_nomor);
    document.querySelectorAll('[data-contact-wa]').forEach(function (el) {
      if (!waNum) {
        el.style.display = 'none';
        return;
      }
      var href = UI.buildWaUrl(waNum, el.dataset.waText || 'Assalamu\'alaikum Wr. Wb. Izin bertanya terkait layanan kaderisasi.');
      if (el.tagName === 'A') el.setAttribute('href', href);
      if (el.dataset.fillWaText === 'true') el.textContent = '+' + waNum;
    });

    var pedomanUrl = UI.safeUrl(s.drive_pedoman_url);
    document.querySelectorAll('[data-drive-pedoman]').forEach(function (el) {
      if (!pedomanUrl) {
        el.style.display = 'none';
        return;
      }
      if (el.tagName === 'A') el.setAttribute('href', pedomanUrl);
    });

    renderBanner(s);
    return s;
  }

  function renderBanner(settings) {
    var existing = document.getElementById('kad-global-banner');
    if (existing) existing.remove();

    var enabled = UI.toBool(settings.banner_enabled);
    var text = String(settings.banner_text || '').trim();
    if (!enabled || !text) return;

    var level = String(settings.banner_level || 'info').toLowerCase();
    var dismissKey = level + '|' + text;
    try {
      if (global.sessionStorage.getItem(CFG.STORAGE_KEYS.DISMISSED_BANNER) === dismissKey) {
        return;
      }
    } catch (_err) {}

    var styles = {
      info: { bg: '#ecfdf5', color: '#065f46', border: '#6ee7b7' },
      warning: { bg: '#fffbeb', color: '#92400e', border: '#fcd34d' },
      danger: { bg: '#fef2f2', color: '#991b1b', border: '#fca5a5' },
    };
    var st = styles[level] || styles.info;

    var bar = document.createElement('div');
    bar.id = 'kad-global-banner';
    bar.setAttribute('role', 'status');
    bar.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:12px;' +
      'padding:10px 16px;font-size:.875rem;line-height:1.45;font-weight:600;' +
      'background:' + st.bg + ';color:' + st.color + ';border-bottom:1px solid ' + st.border + ';';

    var msg = document.createElement('div');
    msg.textContent = text;

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Tutup pengumuman');
    closeBtn.textContent = '×';
    closeBtn.style.cssText =
      'border:none;background:transparent;color:inherit;font-size:1.25rem;' +
      'line-height:1;padding:0 4px;cursor:pointer;flex-shrink:0;';
    closeBtn.addEventListener('click', function () {
      try {
        global.sessionStorage.setItem(CFG.STORAGE_KEYS.DISMISSED_BANNER, dismissKey);
      } catch (_err) {}
      bar.remove();
    });

    bar.appendChild(msg);
    bar.appendChild(closeBtn);

    var slot = document.querySelector('[data-banner-slot]');
    if (slot) {
      slot.appendChild(bar);
    } else if (document.body.firstChild) {
      document.body.insertBefore(bar, document.body.firstChild);
    } else {
      document.body.appendChild(bar);
    }
  }

  function showMaintenanceScreen(message, area) {
    if (document.getElementById('kad-maintenance-overlay')) return;
    var overlay = document.createElement('div');
    overlay.id = 'kad-maintenance-overlay';
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:9500;background:#f8fafc;display:grid;' +
      'place-items:center;padding:24px;text-align:center;color:#0f172a;';

    var showLoginLink = area === 'public';
    overlay.innerHTML =
      '<div style="width:100%;max-width:440px;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:28px 24px;box-shadow:0 12px 32px rgba(15,23,42,.08);">' +
        '<h1 style="margin:0 0 10px;font-size:1.2rem;font-weight:800;color:#065f46;">Portal Sedang Pemeliharaan</h1>' +
        '<p style="margin:0 0 20px;font-size:.9rem;line-height:1.6;color:#475569;">' +
          UI.esc(message || CFG.DEFAULT_PUBLIC_SETTINGS.maintenance_message) +
        '</p>' +
        (showLoginLink
          ? '<a href="' + UI.esc(CFG.PAGES.LOGIN) + '" style="display:inline-block;padding:9px 16px;border-radius:8px;border:1px solid #cbd5e1;color:#334155;text-decoration:none;font-size:.82rem;font-weight:700;">Masuk Admin PC</a>'
          : '<button type="button" onclick="location.reload()" style="padding:9px 16px;border-radius:8px;border:none;background:#065f46;color:#fff;font-size:.85rem;font-weight:700;cursor:pointer;">Muat Ulang</button>') +
      '</div>';
    document.body.appendChild(overlay);
  }

  function highlightActiveNav(activePage) {
    var current = activePage || ((global.location.pathname || '').split('/').pop() || CFG.PAGES.HOME);
    document.querySelectorAll('a[href], [data-nav]').forEach(function (el) {
      var target = el.dataset.nav || (el.getAttribute('href') || '').split('?')[0].split('/').pop();
      if (target && target === current) {
        el.classList.add('active');
        el.setAttribute('aria-current', 'page');
      }
    });
  }

  function bindCommonActions() {
    document.querySelectorAll('[data-action="logout"]').forEach(function (btn) {
      if (btn.dataset.logoutBound === 'true') return;
      btn.dataset.logoutBound = 'true';
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        UI.confirm({
          title: 'Keluar dari Portal?',
          message: 'Sesi aktif Anda pada perangkat ini akan ditutup dan cache lokal dibersihkan.',
          confirmText: 'Keluar',
          danger: true,
        }).then(function (ok) {
          if (ok) API.logout(CFG.PAGES.LOGIN);
        });
      });
    });

    var toggle = document.querySelector('[data-menu-toggle]');
    var drawer = document.querySelector('[data-nav-drawer]');
    if (toggle && drawer && toggle.dataset.bound !== 'true') {
      toggle.dataset.bound = 'true';
      toggle.addEventListener('click', function () {
        var open = drawer.classList.toggle('is-open');
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && drawer.classList.contains('is-open')) {
          drawer.classList.remove('is-open');
          toggle.setAttribute('aria-expanded', 'false');
        }
      });
    }
  }

  function bindOfflineIndicator() {
    var bar = null;
    function update() {
      if (!navigator.onLine) {
        if (!bar) {
          bar = document.createElement('div');
          bar.id = 'kad-offline-strip';
          bar.textContent = 'Anda sedang offline. Beberapa fitur membutuhkan koneksi internet.';
          bar.style.cssText =
            'position:fixed;left:0;right:0;bottom:0;z-index:9400;padding:8px 14px;' +
            'text-align:center;font-size:.8rem;font-weight:700;color:#fff;background:#b45309;';
          document.body.appendChild(bar);
        }
      } else if (bar) {
        bar.remove();
        bar = null;
      }
    }
    global.addEventListener('online', update);
    global.addEventListener('offline', update);
    update();
  }

  function updateNotifBadges() {
    var badges = document.querySelectorAll('[data-notif-badge]');
    if (!badges.length || !API.getToken()) return;
    API.notifList().then(function (data) {
      var count = Number((data && data.unread_count) || 0);
      badges.forEach(function (el) {
        el.textContent = count > 99 ? '99+' : String(count);
        el.style.display = count > 0 ? 'inline-flex' : 'none';
      });
    }).catch(function () {});
  }

  function showSwUpdateToast(worker) {
    if (!worker || document.getElementById('kad-sw-update')) return;
    var wrap = document.createElement('div');
    wrap.id = 'kad-sw-update';
    wrap.style.cssText =
      'position:fixed;left:16px;bottom:16px;z-index:9600;display:flex;align-items:center;gap:10px;' +
      'padding:10px 14px;border-radius:10px;background:#0f172a;color:#fff;font-size:.82rem;' +
      'font-weight:600;box-shadow:0 10px 25px rgba(15,23,42,.25);';
    wrap.innerHTML =
      '<span>Pembaruan portal tersedia.</span>' +
      '<button type="button" style="border:none;border-radius:6px;padding:5px 10px;background:#10b981;color:#052e16;font-weight:800;cursor:pointer;">Muat Ulang</button>';
    wrap.querySelector('button').addEventListener('click', function () {
      worker.postMessage({ type: 'SKIP_WAITING' });
    });
    document.body.appendChild(wrap);
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    var isSecure = global.location.protocol === 'https:' ||
      global.location.hostname === 'localhost' ||
      global.location.hostname === '127.0.0.1';
    if (!isSecure) return;

    var hadController = Boolean(navigator.serviceWorker.controller);
    var reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController || reloading) return;
      reloading = true;
      global.location.reload();
    });

    global.addEventListener('load', function () {
      navigator.serviceWorker.register(CFG.SW_PATH).then(function (reg) {
        if (reg.waiting && hadController) showSwUpdateToast(reg.waiting);
        reg.addEventListener('updatefound', function () {
          var installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', function () {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              showSwUpdateToast(installing);
            }
          });
        });
      }).catch(function () {});
    });
  }

  function init(opts) {
    var options = opts || {};
    var area = options.area || 'public';
    var user = null;

    if (options.requireRole || area === 'pac' || area === 'admin') {
      var role = options.requireRole || (area === 'admin' ? CFG.ROLES.ADMIN : undefined);
      user = API.requireAuth(role);
      if (!user) return Promise.resolve(null);
      applyText('[data-user-name]', user.nama_pac || user.email || '');
      applyText('[data-user-email]', user.email || '');
    } else {
      user = API.getUser();
    }

    highlightActiveNav(options.activePage);
    bindCommonActions();
    bindOfflineIndicator();
    registerServiceWorker();

    if (area === 'pac' || area === 'admin') {
      updateNotifBadges();
    }

    var initPromise = API.isConfigured()
      ? API.publicInit().catch(function () { return null; })
      : Promise.resolve(null);

    return initPromise.then(function (pubData) {
      var settings = applySettings(pubData && pubData.settings);

      if (
        settings.maintenance_mode &&
        area !== 'auth' &&
        area !== 'admin' &&
        (!user || user.role !== CFG.ROLES.ADMIN)
      ) {
        showMaintenanceScreen(settings.maintenance_message, area);
      }

      var ctx = { user: user, settings: settings, publicData: pubData };
      if (typeof options.onReady === 'function') {
        options.onReady(ctx);
      }
      return ctx;
    });
  }

  global.Layout = {
    init: init,
    applySettings: applySettings,
    renderBanner: renderBanner,
    updateNotifBadges: updateNotifBadges,
    registerServiceWorker: registerServiceWorker,
    getTiketParam: function () {
      return UI.getQueryParam('tiket') || UI.getQueryParam('id') || '';
    },
  };
})(window);