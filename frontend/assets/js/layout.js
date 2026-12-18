/**
 * layout.js (Revisi Penuh)
 * Core bersama untuk arsitektur Multi-Page HTML (Flat MPA):
 * shell header/sidebar/bottom-nav, auth guard tahan gangguan jaringan,
 * cache sessionStorage, banner & mode pemeliharaan dinamis dari settings,
 * lonceng notifikasi real-time, redirect hash legacy, registrasi SW,
 * & helper lintas halaman.
 * Portal Kaderisasi PC IPNU IPPNU Kota Surabaya.
 */
(function () {
  'use strict';

  const PUBLIC_CACHE_KEY = 'pk_sby_public_cache_v1';
  const AUTH_CHECK_KEY = 'pk_sby_auth_checked_v1';
  const NOTIF_CACHE_KEY = 'pk_sby_notif_count_v1';

  const PUBLIC_TTL_MS = 3 * 60 * 1000; // 3 menit
  const AUTH_TTL_MS = 2 * 60 * 1000;   // 2 menit
  const NOTIF_POLL_MS = 2 * 60 * 1000; // 2 menit

  const DEFAULT_SETTINGS = {
    site_name: 'Portal Kaderisasi PC IPNU IPPNU Kota Surabaya',
    org_name: 'PC IPNU IPPNU Kota Surabaya',
    tagline: '',
    footer_text: 'PC IPNU IPPNU Kota Surabaya — Bidang Kaderisasi',
    contact_name: '',
    contact_wa: '',
    service_hours: '',
    banner_enabled: false,
    banner_level: 'info',
    banner_text: '',
    allow_submissions: true,
    closed_submission_note: '',
    allow_anonymous_report: true,
    maintenance_mode: false,
    maintenance_message: 'Portal sedang dalam pemeliharaan berkala. Silakan kembali beberapa saat lagi atau hubungi Admin PC.',
  };

  const state = {
    user: null,
    publicData: null,
    publicError: null,
    settings: Object.assign({}, DEFAULT_SETTINGS),
    unreadNotif: 0,
    notifOpen: false,
    notifInFlight: false,
    notifTimer: null,
    sidebarOpen: false,
    shellType: '', // 'public' | 'app'
    activeKey: '',
    pageRole: 'public',
  };

  // ── Utilitas Ringan ───────────────────────────────────────────────────────
  function toBool(val, fallback) {
    if (typeof val === 'boolean') return val;
    if (val === undefined || val === null || val === '') return fallback;
    const low = String(val).trim().toLowerCase();
    if (low === 'true' || low === '1' || low === 'ya' || low === 'aktif' || low === 'on') return true;
    if (low === 'false' || low === '0' || low === 'tidak' || low === 'nonaktif' || low === 'off') return false;
    return fallback;
  }

  function pick(obj, keys, fallback) {
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (obj && obj[k] !== undefined && obj[k] !== null && obj[k] !== '') return obj[k];
    }
    return fallback;
  }

  function normalizeSettingsFromPublic(pubData) {
    const out = Object.assign({}, DEFAULT_SETTINGS);
    if (!pubData || typeof pubData !== 'object') return out;

    let src = pubData.settings || pubData.config || null;
    if (Array.isArray(src)) {
      const map = {};
      src.forEach(function (row) {
        const k = row && (row.key || row.setting_key || row.nama);
        if (k) map[String(k).trim()] = row.value !== undefined ? row.value : row.setting_value;
      });
      src = map;
    }
    if (!src || typeof src !== 'object') src = pubData;

    const rawLevel = String(pick(src, ['banner_level', 'pengumuman_tipe'], 'info')).toLowerCase();
    const bannerLevel = ['info', 'warning', 'danger'].indexOf(rawLevel) !== -1 ? rawLevel : 'info';

    out.site_name = String(pick(src, ['site_name', 'nama_portal', 'portal_name'], DEFAULT_SETTINGS.site_name)).trim();
    out.org_name = String(pick(src, ['org_name', 'nama_organisasi'], DEFAULT_SETTINGS.org_name)).trim();
    out.tagline = String(pick(src, ['tagline', 'subjudul', 'site_tagline'], '')).trim();
    out.footer_text = String(pick(src, ['footer_text', 'teks_footer'], DEFAULT_SETTINGS.footer_text)).trim();
    out.contact_name = String(pick(src, ['contact_name', 'nama_cp', 'admin_name'], '')).trim();
    out.contact_wa = String(pick(src, ['contact_wa', 'kontak_wa', 'admin_wa', 'no_wa'], '')).trim();
    out.service_hours = String(pick(src, ['service_hours', 'jam_layanan'], '')).trim();
    out.banner_enabled = toBool(pick(src, ['banner_enabled', 'pengumuman_aktif'], false), false);
    out.banner_level = bannerLevel;
    out.banner_text = String(pick(src, ['banner_text', 'pengumuman_teks', 'announcement'], '')).trim();
    out.allow_submissions = toBool(pick(src, ['allow_submissions', 'buka_pengajuan', 'submissions_open'], true), true);
    out.closed_submission_note = String(pick(src, ['closed_submission_note', 'pesan_tutup_pengajuan'], '')).trim();
    out.allow_anonymous_report = toBool(pick(src, ['allow_anonymous_report', 'izinkan_anonim'], true), true);
    out.maintenance_mode = toBool(pick(src, ['maintenance_mode', 'mode_pemeliharaan'], false), false);
    out.maintenance_message = String(
      pick(src, ['maintenance_message', 'pesan_pemeliharaan'], DEFAULT_SETTINGS.maintenance_message)
    ).trim();

    return out;
  }

  function getSettings() {
    return Object.assign({}, state.settings);
  }

  function isMaintenanceActive() {
    return Boolean(state.settings && state.settings.maintenance_mode);
  }

  function shortBrandName() {
    const full = (state.settings && state.settings.site_name) || '';
    if (full && full.length <= 28) return full;
    return (window.APP_CONFIG && window.APP_CONFIG.APP_SHORT) || 'Kaderisasi Surabaya';
  }

  function safeWaUrl(phone) {
    let digits = String(phone || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.indexOf('0') === 0) digits = '62' + digits.slice(1);
    if (digits.length < 9) return '';
    return 'https://wa.me/' + digits;
  }

  function userSignature(u) {
    if (!u) return '';
    return [u.id || '', u.role || '', u.nama_pac || u.nama || '', u.email || ''].join('|');
  }

  function ensureDynamicStyles() {
    if (document.getElementById('pk-layout-dynamic-css')) return;
    const style = document.createElement('style');
    style.id = 'pk-layout-dynamic-css';
    style.textContent =
      '.pk-banner{width:100%;padding:10px 16px;font-size:.84rem;line-height:1.45;font-weight:600;border-bottom:1px solid #bfdbfe;background:#eff6ff;color:#1e40af;display:flex;align-items:flex-start;justify-content:center;gap:9px}' +
      '.pk-banner-inner{width:100%;max-width:1180px;display:flex;align-items:flex-start;gap:9px;word-break:break-word}' +
      '.pk-banner.is-app{border:1px solid #bfdbfe;border-radius:12px;margin-bottom:14px;justify-content:flex-start}' +
      '.pk-banner.is-warning{background:#fffbeb;border-color:#fde68a;color:#92400e}' +
      '.pk-banner.is-danger{background:#fef2f2;border-color:#fecaca;color:#991b1b}' +
      '.pk-banner svg{flex-shrink:0;margin-top:2px}' +
      '.pk-maint-admin-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 12px;padding:10px 14px;margin-bottom:14px;border-radius:12px;border:1px solid #fecaca;background:#fef2f2;color:#991b1b;font-size:.83rem;font-weight:600}' +
      '.pk-maint-admin-bar a{color:#991b1b;font-weight:800;text-decoration:underline;white-space:nowrap}' +
      '.pk-maint-screen{max-width:560px;margin:48px auto;padding:30px 24px;text-align:center;background:#fff;border:1px solid #e2e8f0;border-radius:18px;box-shadow:0 12px 32px rgba(15,23,42,.06)}' +
      '.pk-maint-icon{width:56px;height:56px;border-radius:16px;margin:0 auto 14px;background:#fef3c7;border:1px solid #fde68a;color:#92400e;display:grid;place-items:center}' +
      '.pk-maint-screen h1{margin:0 0 8px;font-size:1.3rem;font-weight:800;color:#0f172a}' +
      '.pk-maint-screen p{margin:0 0 18px;font-size:.92rem;line-height:1.6;color:#475569;word-break:break-word}' +
      '.pk-maint-actions{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}' +
      '.pk-maint-hours{margin-top:14px;font-size:.78rem;color:#64748b}';
    document.head.appendChild(style);
  }

  // ── Cache SessionStorage ──────────────────────────────────────────────────
  function readSessionJson(key) {
    try {
      const raw = sessionStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function writeSessionJson(key, value) {
    try {
      if (value === null || value === undefined) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      // Abaikan jika sessionStorage diblokir browser
    }
  }

  function clearCaches() {
    writeSessionJson(PUBLIC_CACHE_KEY, null);
    writeSessionJson(AUTH_CHECK_KEY, null);
    writeSessionJson(NOTIF_CACHE_KEY, null);
  }

  function markAuthChecked() {
    writeSessionJson(AUTH_CHECK_KEY, { ts: Date.now() });
  }

  function isAuthFresh() {
    const rec = readSessionJson(AUTH_CHECK_KEY);
    return Boolean(rec && rec.ts && Date.now() - rec.ts < AUTH_TTL_MS);
  }

  function readCachedNotif() {
    const rec = readSessionJson(NOTIF_CACHE_KEY);
    return rec && typeof rec.count === 'number' ? rec.count : 0;
  }

  // ── URL, Query Params & Redirect Legacy Hash ──────────────────────────────
  function getParam(name) {
    try {
      return new URLSearchParams(window.location.search).get(name) || '';
    } catch (e) {
      return '';
    }
  }

  function getCurrentRelUrl() {
    const file = window.location.pathname.split('/').pop() || 'index.html';
    return file + (window.location.search || '');
  }

  function safeNextUrl(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    // Hanya izinkan halaman HTML relatif di folder yang sama (anti open-redirect)
    if (!/^[a-z0-9_-]+\.html(\?[a-zA-Z0-9_=&%.\-+]*)?$/i.test(s)) return '';
    if (/^login\.html/i.test(s)) return '';
    return s;
  }

  function defaultDashboardUrl(user) {
    const u = user || state.user;
    if (!u) return 'login.html';
    return u.role === 'admin_pc' ? 'admin-dashboard.html' : 'pac-dashboard.html';
  }

  function isAdmin(user) {
    const u = user || state.user;
    return Boolean(u && u.role === 'admin_pc');
  }

  function canAccessRole(pageRole, user) {
    if (!pageRole || pageRole === 'public') return true;
    if (!user) return false;
    if (pageRole === 'auth') return true;
    if (pageRole === 'admin_pc') return user.role === 'admin_pc';
    if (pageRole === 'pac') return user.role !== 'admin_pc';
    return false;
  }

  function resolveLegacyHash(rawHash) {
    const clean = String(rawHash || '').replace(/^#\/?/, '').trim();
    if (!clean) return '';

    const parts = clean.split('/').filter(Boolean);
    const first = (parts[0] || '').toLowerCase();
    const second = (parts[1] || '').toLowerCase();
    let ref = '';
    if (parts[2]) {
      try {
        ref = decodeURIComponent(parts.slice(2).join('/'));
      } catch (e) {
        ref = parts.slice(2).join('/');
      }
    }
    const qRef = ref ? '?ref=' + encodeURIComponent(ref) : '';

    if (first === 'agenda') return 'index.html';
    if (first === 'pedoman') return 'pedoman.html';
    if (first === 'pengaduan') return 'pengaduan.html';
    if (first === 'login' || first === 'masuk') return 'login.html';

    if (first === 'pac') {
      if (second === 'pengajuan' && ref) return 'pac-detail.html' + qRef;
      if (second === 'pengajuan') return 'pac-pengajuan.html';
      if (second === 'pengajuan-baru' || second === 'baru') return 'pac-pengajuan-baru.html';
      if (second === 'profil' || second === 'profile') return 'profil.html';
      return 'pac-dashboard.html';
    }

    if (first === 'admin') {
      if (second === 'pengajuan' && ref) return 'admin-detail.html' + qRef;
      if (second === 'pengajuan') return 'admin-pengajuan.html';
      if (second === 'agenda') return 'admin-agenda.html';
      if (second === 'pedoman') return 'admin-pedoman.html';
      if (second === 'pengaduan') return 'admin-pengaduan.html' + qRef;
      if (second === 'users' || second === 'akun') return 'admin-users.html';
      if (second === 'settings' || second === 'pengaturan') return 'admin-settings.html';
      if (second === 'audit' || second === 'log') return 'admin-audit.html';
      if (second === 'profil' || second === 'profile') return 'profil.html';
      return 'admin-dashboard.html';
    }

    return '';
  }

  function handleLegacyHashRedirect() {
    const hash = window.location.hash;
    if (!hash || hash === '#') return false;
    const target = resolveLegacyHash(hash);
    if (!target) return false;

    const currentFile = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
    if (target.toLowerCase() === currentFile) {
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      return false;
    }

    window.location.replace(target);
    return true;
  }

  function navigate(url) {
    window.location.href = url;
  }

  // ── Data Publik & Settings (dengan cache TTL) ─────────────────────────────
  async function getPublicData(force) {
    if (!force) {
      const cached = readSessionJson(PUBLIC_CACHE_KEY);
      if (cached && cached.ts && cached.data && Date.now() - cached.ts < PUBLIC_TTL_MS) {
        state.publicData = cached.data;
        state.publicError = null;
        state.settings = normalizeSettingsFromPublic(cached.data);
        return cached.data;
      }
    }

    try {
      const data = await API.call('public.init', {}, { noAuth: true, ignoreUnauthorized: true });
      state.publicData = data;
      state.publicError = null;
      state.settings = normalizeSettingsFromPublic(data);
      writeSessionJson(PUBLIC_CACHE_KEY, { ts: Date.now(), data: data });
      return data;
    } catch (err) {
      state.publicError = err;
      throw err;
    }
  }

  function invalidatePublicCache() {
    writeSessionJson(PUBLIC_CACHE_KEY, null);
  }

  async function refreshPublic() {
    return getPublicData(true);
  }

  // ── Banner Pengumuman & Mode Pemeliharaan ─────────────────────────────────
  function removeExistingNotices() {
    const oldBanner = document.getElementById('site-announcement-banner');
    if (oldBanner && oldBanner.parentNode) oldBanner.parentNode.removeChild(oldBanner);
    const oldAdminBar = document.getElementById('site-maint-admin-bar');
    if (oldAdminBar && oldAdminBar.parentNode) oldAdminBar.parentNode.removeChild(oldAdminBar);
  }

  function applyNotices(mode) {
    ensureDynamicStyles();
    removeExistingNotices();

    const s = state.settings;

    // Strip peringatan khusus Admin PC jika mode pemeliharaan sedang ON
    if (mode === 'app' && isAdmin() && s.maintenance_mode && state.activeKey !== 'admin-settings') {
      const mount = document.getElementById('view-mount') || document.querySelector('main.app-content');
      if (mount) {
        const bar = document.createElement('div');
        bar.id = 'site-maint-admin-bar';
        bar.className = 'pk-maint-admin-bar';
        bar.setAttribute('role', 'status');
        bar.innerHTML =
          '<span class="flex items-center gap-2">' + UI.icon('lock', 15) + '<span>Mode pemeliharaan sedang aktif — publik &amp; akun PAC dialihkan sementara.</span></span>' +
          '<a href="admin-settings.html">Kelola Pengaturan</a>';
        mount.insertBefore(bar, mount.firstChild);
      }
      return;
    }

    // Banner informasi pada halaman publik (kecuali login) dan dashboard PAC
    const allowBanner =
      s.banner_enabled &&
      s.banner_text &&
      !s.maintenance_mode &&
      ((mode === 'public' && state.activeKey !== 'login') || (mode === 'app' && !isAdmin()));

    if (!allowBanner) return;

    const levelCls = s.banner_level === 'warning' ? ' is-warning' : (s.banner_level === 'danger' ? ' is-danger' : '');
    const bannerEl = document.createElement('div');
    bannerEl.id = 'site-announcement-banner';
    bannerEl.setAttribute('role', 'status');

    if (mode === 'public') {
      bannerEl.className = 'pk-banner' + levelCls;
      bannerEl.innerHTML =
        '<div class="pk-banner-inner">' + UI.icon('alert', 16) + '<span>' + UI.esc(s.banner_text) + '</span></div>';
      const headerEl = document.getElementById('site-header');
      if (headerEl && headerEl.parentNode) {
        headerEl.insertAdjacentElement('afterend', bannerEl);
      } else {
        const mainEl = document.querySelector('main');
        if (mainEl) mainEl.insertBefore(bannerEl, mainEl.firstChild);
      }
    } else {
      bannerEl.className = 'pk-banner is-app' + levelCls;
      bannerEl.innerHTML = UI.icon('alert', 16) + '<span>' + UI.esc(s.banner_text) + '</span>';
      const mount = document.getElementById('view-mount') || document.querySelector('main.app-content');
      if (mount) mount.insertBefore(bannerEl, mount.firstChild);
    }
  }

  function renderMaintenanceScreen(isPacUser) {
    ensureDynamicStyles();
    removeExistingNotices();
    const target = document.getElementById('view-mount') || document.querySelector('main');
    if (!target) return;

    const s = state.settings;
    const waUrl = safeWaUrl(s.contact_wa);
    const msg = s.maintenance_message || DEFAULT_SETTINGS.maintenance_message;

    target.innerHTML =
      '<div class="pk-maint-screen" role="status" aria-live="polite">' +
        '<div class="pk-maint-icon" aria-hidden="true">' + UI.icon('lock', 26) + '</div>' +
        '<h1>Portal Sedang Pemeliharaan</h1>' +
        '<p>' + UI.esc(msg) + '</p>' +
        '<div class="pk-maint-actions">' +
          '<button type="button" class="btn btn-primary btn-sm" id="pk-maint-reload">' + UI.icon('refresh', 15) + ' Muat Ulang</button>' +
          (waUrl
            ? '<a class="btn btn-outline btn-sm" href="' + UI.esc(waUrl) + '" target="_blank" rel="noopener noreferrer">Hubungi Admin PC</a>'
            : '') +
          (isPacUser
            ? '<button type="button" class="btn btn-outline btn-sm" id="pk-maint-logout">' + UI.icon('logout', 15) + ' Keluar</button>'
            : '<a class="btn btn-ghost btn-sm" href="login.html">' + UI.icon('login', 15) + ' Masuk Admin PC</a>') +
        '</div>' +
        (s.service_hours
          ? '<div class="pk-maint-hours">Jam layanan: ' + UI.esc(s.service_hours) + '</div>'
          : '') +
      '</div>';

    const reloadBtn = document.getElementById('pk-maint-reload');
    if (reloadBtn) {
      reloadBtn.addEventListener('click', function () {
        invalidatePublicCache();
        window.location.reload();
      });
    }
    const logoutBtn = document.getElementById('pk-maint-logout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', function () {
        logout(false, 'index.html');
      });
    }
  }

  // ── User & Notifikasi ─────────────────────────────────────────────────────
  function setUser(user) {
    state.user = user || null;
    API.setCachedUser(state.user);
    if (state.user) markAuthChecked();
    const nameEl = document.getElementById('sidebar-role-name');
    if (nameEl && state.user) {
      nameEl.textContent = state.user.nama_pac || state.user.nama || state.user.email || '';
    }
  }

  function setUnreadNotif(count) {
    state.unreadNotif = Math.max(0, Number(count) || 0);
    writeSessionJson(NOTIF_CACHE_KEY, { count: state.unreadNotif, ts: Date.now() });
    const badgeEl = document.getElementById('notif-badge');
    if (!badgeEl) return;
    if (state.unreadNotif > 0) {
      badgeEl.textContent = state.unreadNotif > 99 ? '99+' : String(state.unreadNotif);
      badgeEl.style.display = 'grid';
    } else {
      badgeEl.style.display = 'none';
    }
  }

  async function refreshNotifCount() {
    if (!state.user || !API.getToken() || document.hidden || state.notifInFlight) return;
    if (state.shellType !== 'app') return;
    state.notifInFlight = true;
    try {
      const data = await API.call('notifikasi.list', {});
      setUnreadNotif(data && data.unread_count);
    } catch (e) {
      // Abaikan gangguan jaringan sementara saat polling ringan
    } finally {
      state.notifInFlight = false;
    }
  }

  function startNotifPolling() {
    stopNotifPolling();
    state.notifTimer = setInterval(refreshNotifCount, NOTIF_POLL_MS);
  }

  function stopNotifPolling() {
    if (state.notifTimer) {
      clearInterval(state.notifTimer);
      state.notifTimer = null;
    }
  }

  function onLoginSuccess(data) {
    if (!data || !data.token || !data.user) {
      UI.toast('Data sesi dari server tidak lengkap.', 'error');
      return;
    }
    API.setToken(data.token);
    setUser(data.user);
    setUnreadNotif(0);

    const next = safeNextUrl(getParam('next'));
    if (next) {
      const isNextAdmin = /^admin-/i.test(next);
      const isNextPac = /^pac-/i.test(next);
      if ((isNextAdmin && isAdmin(data.user)) || (isNextPac && !isAdmin(data.user)) || (!isNextAdmin && !isNextPac)) {
        window.location.replace(next);
        return;
      }
    }
    window.location.replace(defaultDashboardUrl(data.user));
  }

  async function logout(skipApi, redirectUrl) {
    const token = API.getToken();
    stopNotifPolling();
    closeNotifPanel();
    closeSidebar();

    if (!skipApi && token) {
      try {
        await API.call('auth.logout', {}, { ignoreUnauthorized: true });
      } catch (e) {
        // Tetap bersihkan sesi lokal walau jaringan gagal
      }
    }

    API.clearSession();
    clearCaches();
    state.user = null;
    state.unreadNotif = 0;

    if (redirectUrl) {
      window.location.replace(redirectUrl);
    } else {
      window.location.replace('index.html');
    }
  }

  // ── Sidebar & Notifikasi UI ───────────────────────────────────────────────
  function openSidebar() {
    state.sidebarOpen = true;
    const sb = document.getElementById('app-sidebar');
    const bd = document.getElementById('sidebar-backdrop');
    if (sb) sb.classList.add('open');
    if (bd) bd.classList.add('open');
  }

  function closeSidebar() {
    state.sidebarOpen = false;
    const sb = document.getElementById('app-sidebar');
    const bd = document.getElementById('sidebar-backdrop');
    if (sb) sb.classList.remove('open');
    if (bd) bd.classList.remove('open');
  }

  function closeNotifPanel() {
    state.notifOpen = false;
    const panel = document.getElementById('notif-panel');
    const btn = document.getElementById('notif-toggle-btn');
    if (panel) panel.style.display = 'none';
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  async function toggleNotifPanel() {
    const panel = document.getElementById('notif-panel');
    const btn = document.getElementById('notif-toggle-btn');
    if (!panel || !btn) return;

    if (state.notifOpen) {
      closeNotifPanel();
      return;
    }

    state.notifOpen = true;
    panel.style.display = 'flex';
    btn.setAttribute('aria-expanded', 'true');

    const listEl = document.getElementById('notif-list');
    listEl.innerHTML =
      '<div style="padding:18px;text-align:center;" class="text-sm text-subtle">Memuat notifikasi...</div>';

    try {
      const data = await API.call('notifikasi.list', {});
      const items = (data && data.notifikasi) || [];
      setUnreadNotif(data && data.unread_count);

      if (!items.length) {
        listEl.innerHTML =
          '<div style="padding:26px 16px;text-align:center;" class="text-sm text-subtle">Belum ada notifikasi baru.</div>';
        return;
      }

      listEl.innerHTML = items.map(function (n) {
        return (
          '<button type="button" class="notif-item' + (!n.is_read ? ' unread' : '') + '" ' +
            'data-notif-id="' + UI.esc(n.id) + '" ' +
            'data-notif-read="' + (n.is_read ? '1' : '0') + '" ' +
            'data-notif-type="' + UI.esc(n.ref_tipe || '') + '" ' +
            'data-notif-ref="' + UI.esc(n.ref_id || '') + '">' +
            '<div class="notif-item-title">' + UI.esc(n.judul) + '</div>' +
            (n.pesan ? '<div class="notif-item-msg">' + UI.esc(n.pesan) + '</div>' : '') +
            '<div class="notif-item-time">' + UI.esc(UI.formatDateTime(n.created_at)) + '</div>' +
          '</button>'
        );
      }).join('');

      listEl.querySelectorAll('.notif-item').forEach(function (itemBtn) {
        itemBtn.addEventListener('click', function () {
          const id = itemBtn.dataset.notifId;
          const wasRead = itemBtn.dataset.notifRead === '1';
          const refType = itemBtn.dataset.notifType;
          const refId = itemBtn.dataset.notifRef;

          closeNotifPanel();
          if (!wasRead && id) {
            setUnreadNotif(state.unreadNotif - 1);
            API.call('notifikasi.markRead', { id: id }).catch(function () {});
          }

          if (refType === 'pengajuan' && refId) {
            const page = isAdmin() ? 'admin-detail.html' : 'pac-detail.html';
            navigate(page + '?ref=' + encodeURIComponent(refId));
          } else if (refType === 'pengaduan' && refId && isAdmin()) {
            navigate('admin-pengaduan.html?ref=' + encodeURIComponent(refId));
          }
        });
      });
    } catch (err) {
      listEl.innerHTML =
        '<div style="padding:18px 16px;" class="text-sm text-muted">' + UI.esc(err.message) + '</div>';
    }
  }

  // ── Render Shell Publik ───────────────────────────────────────────────────
  function renderPublicShell(activeKey) {
    const loggedIn = Boolean(state.user);
    const dashUrl = defaultDashboardUrl();
    const ctaHref = loggedIn ? dashUrl : 'login.html';
    const ctaLabel = loggedIn ? 'Dashboard' : 'Masuk';
    const ctaIcon = loggedIn ? 'home' : 'login';
    const year = new Date().getFullYear();
    const s = state.settings;
    const brandName = shortBrandName();
    const orgSub = s.org_name || 'PC IPNU IPPNU Kota Surabaya';
    const footerText = s.footer_text || 'PC IPNU IPPNU Kota Surabaya — Bidang Kaderisasi';

    const headerEl = document.getElementById('site-header');
    if (headerEl) {
      headerEl.className = 'pub-header';
      headerEl.innerHTML =
        '<div class="pub-header-inner">' +
          '<a class="brand" href="index.html" aria-label="Beranda ' + UI.esc(s.site_name || brandName) + '" title="' + UI.esc(s.site_name || brandName) + '">' +
            '<div class="brand-mark">' + UI.brandShield(22) + '</div>' +
            '<div class="brand-text">' +
              '<span class="brand-name">' + UI.esc(brandName) + '</span>' +
              '<span class="brand-sub">' + UI.esc(orgSub) + '</span>' +
            '</div>' +
          '</a>' +

          '<nav class="pub-nav" aria-label="Navigasi Utama">' +
            '<a class="pub-nav-link' + (activeKey === 'agenda' ? ' active' : '') + '" href="index.html">' + UI.icon('calendar', 16) + ' Agenda</a>' +
            '<a class="pub-nav-link' + (activeKey === 'pedoman' ? ' active' : '') + '" href="pedoman.html">' + UI.icon('folder', 16) + ' Pedoman</a>' +
            '<a class="pub-nav-link' + (activeKey === 'pengaduan' ? ' active' : '') + '" href="pengaduan.html">' + UI.icon('alert', 16) + ' Pengaduan</a>' +
          '</nav>' +

          '<div class="pub-header-actions">' +
            '<a class="btn btn-primary btn-sm" id="pub-auth-cta" href="' + UI.esc(ctaHref) + '">' +
              UI.icon(ctaIcon, 15) + ' ' + ctaLabel +
            '</a>' +
          '</div>' +
        '</div>';
    }

    const footerEl = document.getElementById('site-footer');
    if (footerEl) {
      footerEl.className = 'pub-footer';
      footerEl.innerHTML =
        '<div class="pub-footer-inner">' +
          '<div>&copy; ' + year + ' ' + UI.esc(footerText) + '</div>' +
          '<div class="flex flex-wrap gap-3">' +
            '<a href="index.html">Agenda</a>' +
            '<a href="pedoman.html">Pedoman</a>' +
            '<a href="pengaduan.html">Pengaduan</a>' +
          '</div>' +
        '</div>';
    }

    const bnavEl = document.getElementById('site-bottom-nav');
    if (bnavEl) {
      bnavEl.className = 'bottom-nav';
      bnavEl.setAttribute('aria-label', 'Navigasi Bawah');
      bnavEl.innerHTML =
        '<a class="bottom-nav-item' + (activeKey === 'agenda' ? ' active' : '') + '" href="index.html">' + UI.icon('calendar', 20) + '<span>Agenda</span></a>' +
        '<a class="bottom-nav-item' + (activeKey === 'pedoman' ? ' active' : '') + '" href="pedoman.html">' + UI.icon('folder', 20) + '<span>Pedoman</span></a>' +
        '<a class="bottom-nav-item' + (activeKey === 'pengaduan' ? ' active' : '') + '" href="pengaduan.html">' + UI.icon('alert', 20) + '<span>Pengaduan</span></a>' +
        '<a class="bottom-nav-item' + (activeKey === 'login' ? ' active' : '') + '" href="' + UI.esc(ctaHref) + '">' + UI.icon(ctaIcon, 20) + '<span>' + ctaLabel + '</span></a>';
    }
  }

  // ── Render Shell Dashboard (PAC / Admin PC) ───────────────────────────────
  function navLink(href, key, activeKey, iconName, label) {
    return (
      '<a class="nav-item' + (activeKey === key ? ' active' : '') + '" href="' + UI.esc(href) + '">' +
        UI.icon(iconName, 17) + '<span>' + UI.esc(label) + '</span>' +
      '</a>'
    );
  }

  function bnavLink(href, key, activeKey, iconName, label) {
    return (
      '<a class="bottom-nav-item' + (activeKey === key ? ' active' : '') + '" href="' + UI.esc(href) + '">' +
        UI.icon(iconName, 20) + '<span>' + UI.esc(label) + '</span>' +
      '</a>'
    );
  }

  function renderAppShell(activeKey, pageTitle) {
    const admin = isAdmin();
    const user = state.user || {};

    const navHtml = admin
      ? '<div class="sidebar-section-lbl">Utama</div>' +
        navLink('admin-dashboard.html', 'admin-dashboard', activeKey, 'home', 'Dashboard') +
        navLink('admin-pengajuan.html', 'admin-pengajuan', activeKey, 'checkCircle', 'Verifikasi Pengajuan') +
        navLink('admin-pengaduan.html', 'admin-pengaduan', activeKey, 'alert', 'Kotak Pengaduan') +
        '<div class="sidebar-section-lbl">Konten Publik</div>' +
        navLink('admin-agenda.html', 'admin-agenda', activeKey, 'calendar', 'Kelola Agenda') +
        navLink('admin-pedoman.html', 'admin-pedoman', activeKey, 'folder', 'Kelola Pedoman') +
        '<div class="sidebar-section-lbl">Sistem</div>' +
        navLink('admin-users.html', 'admin-users', activeKey, 'users', 'Akun PAC & Admin') +
        navLink('admin-settings.html', 'admin-settings', activeKey, 'settings', 'Pengaturan Portal') +
        navLink('profil.html', 'profil', activeKey, 'lock', 'Profil & Password') +
        navLink('admin-audit.html', 'admin-audit', activeKey, 'history', 'Log Audit')
      : '<div class="sidebar-section-lbl">Menu PAC</div>' +
        navLink('pac-dashboard.html', 'pac-dashboard', activeKey, 'home', 'Dashboard') +
        navLink('pac-pengajuan.html', 'pac-pengajuan', activeKey, 'list', 'Pengajuan Saya') +
        navLink('pac-pengajuan-baru.html', 'pac-pengajuan-baru', activeKey, 'plus', 'Ajukan Kegiatan') +
        navLink('profil.html', 'profil', activeKey, 'user', 'Profil & Password');

    const sbEl = document.getElementById('app-sidebar');
    if (sbEl) {
      sbEl.className = 'sidebar';
      sbEl.innerHTML =
        '<div class="sidebar-brand">' +
          '<div class="brand-mark">' + UI.brandShield(22) + '</div>' +
          '<div class="brand-text">' +
            '<span class="brand-name">Kaderisasi SBY</span>' +
            '<span class="brand-sub">PC IPNU IPPNU</span>' +
          '</div>' +
          '<button type="button" class="btn btn-ghost btn-icon menu-btn" id="sb-close-btn" style="margin-left:auto;color:#fff;" aria-label="Tutup menu">' + UI.icon('x', 18) + '</button>' +
        '</div>' +
        '<div class="sidebar-role">' +
          '<div class="sidebar-role-tag">' + (admin ? 'Admin Kaderisasi PC' : 'Akun PAC') + '</div>' +
          '<div class="sidebar-role-name" id="sidebar-role-name">' + UI.esc(user.nama_pac || user.nama || user.email || '') + '</div>' +
        '</div>' +
        '<nav class="sidebar-nav">' + navHtml + '</nav>' +
        '<div class="sidebar-footer">' +
          '<a class="nav-item" href="index.html">' + UI.icon('globe', 17) + '<span>Lihat Halaman Publik</span></a>' +
          '<button type="button" class="nav-item" id="btn-sidebar-logout">' + UI.icon('logout', 17) + '<span>Keluar</span></button>' +
        '</div>';
    }

    const bdEl = document.getElementById('sidebar-backdrop');
    if (bdEl) bdEl.className = 'sidebar-backdrop';

    const tbEl = document.getElementById('app-topbar');
    if (tbEl) {
      tbEl.className = 'app-topbar';
      tbEl.innerHTML =
        '<div class="topbar-left">' +
          '<button type="button" class="btn btn-outline btn-icon menu-btn" id="topbar-menu-btn" aria-label="Buka menu">' + UI.icon('menu', 18) + '</button>' +
          '<div class="topbar-title" id="app-topbar-title">' + UI.esc(pageTitle || 'Dashboard') + '</div>' +
        '</div>' +
        '<div class="topbar-right">' +
          '<div class="notif-wrap" id="notif-wrap">' +
            '<button type="button" class="notif-btn" id="notif-toggle-btn" aria-label="Notifikasi" aria-expanded="false">' +
              UI.icon('bell', 18) +
              '<span class="notif-count" id="notif-badge" style="display:none;">0</span>' +
            '</button>' +
            '<div class="notif-panel" id="notif-panel" style="display:none;" role="region" aria-label="Daftar Notifikasi">' +
              '<div class="notif-panel-head">' +
                '<strong style="font-size:0.88rem;">Notifikasi</strong>' +
                '<button type="button" class="btn btn-ghost btn-sm" id="notif-mark-all" style="padding:4px 8px;font-size:0.75rem;">Tandai dibaca</button>' +
              '</div>' +
              '<div class="notif-list" id="notif-list"></div>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="btn btn-outline btn-sm hide-mobile" id="topbar-logout-btn">' + UI.icon('logout', 15) + ' Keluar</button>' +
        '</div>';
    }

    const bnavEl = document.getElementById('site-bottom-nav');
    if (bnavEl) {
      bnavEl.className = 'bottom-nav';
      bnavEl.setAttribute('aria-label', 'Navigasi Bawah');
      bnavEl.innerHTML = admin
        ? bnavLink('admin-dashboard.html', 'admin-dashboard', activeKey, 'home', 'Beranda') +
          bnavLink('admin-pengajuan.html', 'admin-pengajuan', activeKey, 'checkCircle', 'Verifikasi') +
          bnavLink('admin-pengaduan.html', 'admin-pengaduan', activeKey, 'alert', 'Pengaduan') +
          '<button type="button" class="bottom-nav-item" id="bnav-open-menu">' + UI.icon('menu', 20) + '<span>Menu</span></button>'
        : bnavLink('pac-dashboard.html', 'pac-dashboard', activeKey, 'home', 'Beranda') +
          bnavLink('pac-pengajuan.html', 'pac-pengajuan', activeKey, 'list', 'Pengajuan') +
          bnavLink('pac-pengajuan-baru.html', 'pac-pengajuan-baru', activeKey, 'plus', 'Ajukan') +
          bnavLink('profil.html', 'profil', activeKey, 'user', 'Profil');
    }

    setUnreadNotif(state.unreadNotif);

    const bind = function (id, ev, fn) {
      const el = document.getElementById(id);
      if (el) el.addEventListener(ev, fn);
    };
    bind('topbar-menu-btn', 'click', openSidebar);
    bind('bnav-open-menu', 'click', openSidebar);
    bind('sb-close-btn', 'click', closeSidebar);
    bind('sidebar-backdrop', 'click', closeSidebar);
    bind('notif-toggle-btn', 'click', function (e) {
      e.stopPropagation();
      toggleNotifPanel();
    });

    bind('notif-mark-all', 'click', async function () {
      const btn = document.getElementById('notif-mark-all');
      UI.setBtnLoading(btn, true, '...');
      try {
        await API.call('notifikasi.markRead', { all: true });
        setUnreadNotif(0);
        document.querySelectorAll('#notif-list .notif-item.unread').forEach(function (el) {
          el.classList.remove('unread');
          el.dataset.notifRead = '1';
        });
        UI.toast('Semua notifikasi ditandai dibaca.', 'success', 2200);
      } catch (err) {
        UI.toast(err.message, 'error');
      } finally {
        UI.setBtnLoading(btn, false);
      }
    });

    const confirmLogout = async function () {
      const ok = await UI.confirm({
        title: 'Keluar dari Akun',
        message: 'Yakin ingin mengakhiri sesi Anda pada perangkat ini?',
        confirmText: 'Ya, Keluar',
      });
      if (ok) logout(false, 'index.html');
    };
    bind('btn-sidebar-logout', 'click', confirmLogout);
    bind('topbar-logout-btn', 'click', confirmLogout);
  }

  // ── Bootstrap Halaman (Dipanggil oleh tiap file .html) ────────────────────
  async function init(opts) {
    const o = opts || {};
    if (handleLegacyHashRedirect()) {
      return null;
    }

    const body = document.body;
    const shellType = o.shell || body.dataset.shell || 'public';
    const pageRole = o.role || body.dataset.role || 'public';
    const activeKey = o.active || body.dataset.active || '';
    const pageTitle = o.title || body.dataset.title || '';
    const loadPublic = o.loadPublic !== undefined ? Boolean(o.loadPublic) : (shellType === 'public' && activeKey !== 'login');

    state.shellType = shellType;
    state.activeKey = activeKey;
    state.pageRole = pageRole;
    state.unreadNotif = readCachedNotif();

    // Muat cache settings lebih awal bila tersedia agar judul/header tidak berkedip
    const cachedPub = readSessionJson(PUBLIC_CACHE_KEY);
    if (cachedPub && cachedPub.data) {
      state.publicData = cachedPub.data;
      state.settings = normalizeSettingsFromPublic(cachedPub.data);
    }

    if (pageTitle) {
      const titleBrand = (window.APP_CONFIG && window.APP_CONFIG.APP_SHORT) || shortBrandName();
      document.title = pageTitle + ' — ' + titleBrand;
    }

    // Muat sesi lokal cepat
    const token = API.getToken();
    const cachedUser = API.getCachedUser();
    if (token && cachedUser && cachedUser.id && cachedUser.role) {
      state.user = cachedUser;
    } else {
      state.user = null;
    }

    // Guard sinkron awal untuk halaman privat (tanpa menunggu network)
    if (pageRole !== 'public' && !token) {
      const next = encodeURIComponent(getCurrentRelUrl());
      window.location.replace('login.html?next=' + next);
      return null;
    }

    const prevUserSig = userSignature(state.user);

    // Render kerangka awal agar halaman langsung terlihat
    if (shellType === 'app') {
      renderAppShell(activeKey, pageTitle);
    } else {
      renderPublicShell(activeKey);
    }

    // Verifikasi auth.me bila ada token & cache sudah > 2 menit (atau paksa)
    const tasks = [];
    let authFailedHard = false;
    let authNetworkErr = null;

    if (token && (o.verifyAuth || !state.user || !isAuthFresh())) {
      tasks.push(
        API.call('auth.me', {}, { ignoreUnauthorized: true })
          .then(function (data) {
            const u = data && data.user ? data.user : data;
            if (u && u.id && u.role) {
              setUser(u);
            } else {
              API.clearSession();
              clearCaches();
              state.user = null;
              authFailedHard = true;
            }
          })
          .catch(function (err) {
            if (err && (err.code === 'UNAUTHORIZED' || err.code === 'FORBIDDEN')) {
              API.clearSession();
              clearCaches();
              state.user = null;
              authFailedHard = true;
            } else {
              authNetworkErr = err || new Error('Gagal terhubung ke server.');
            }
          })
      );
    }

    if (loadPublic) {
      tasks.push(getPublicData(false).catch(function () { return null; }));
    }

    if (tasks.length) {
      await Promise.all(tasks);
    }

    // Re-check auth & role setelah verifikasi server selesai
    if (pageRole !== 'public') {
      if (!state.user) {
        if (!authFailedHard && authNetworkErr) {
          // Gangguan jaringan sementara: jangan paksa logout atau hapus token
          const mount = document.getElementById('view-mount') || document.querySelector('main.app-content');
          renderErrorBox(
            mount,
            (authNetworkErr.message || 'Tidak dapat memverifikasi sesi saat ini.') + ' Periksa koneksi internet Anda lalu coba lagi.',
            function () { window.location.reload(); }
          );
          return null;
        }
        const next = encodeURIComponent(getCurrentRelUrl());
        window.location.replace('login.html?expired=1&next=' + next);
        return null;
      }

      if (!canAccessRole(pageRole, state.user)) {
        window.location.replace(defaultDashboardUrl(state.user));
        return null;
      }

      // Render ulang shell hanya jika profil/role berubah agar UI yang terbuka tidak tertutup
      if (userSignature(state.user) !== prevUserSig) {
        renderAppShell(activeKey, pageTitle);
      }

      // Cek settings (non-blocking untuk PAC agar banner & pemeliharaan sinkron)
      if (!isAdmin() && !loadPublic) {
        getPublicData(false)
          .then(function () {
            if (isMaintenanceActive()) renderMaintenanceScreen(true);
            else applyNotices('app');
          })
          .catch(function () {});
      } else {
        applyNotices('app');
      }

      startNotifPolling();
      refreshNotifCount();
    } else {
      // Perbarui header/footer/title sesuai settings terbaru
      if (pageTitle) {
        const titleBrand = shortBrandName();
        document.title = pageTitle + ' — ' + titleBrand;
      }
      renderPublicShell(activeKey);

      if (activeKey !== 'login' && isMaintenanceActive()) {
        renderMaintenanceScreen(false);
        return null;
      }
      applyNotices('public');
    }

    return {
      user: state.user,
      publicData: state.publicData,
      publicError: state.publicError,
      settings: getSettings(),
      isMaintenance: isMaintenanceActive(),
      isAdmin: isAdmin(),
      getParam: getParam,
      todayYmd: todayYmd,
      refreshPublic: refreshPublic,
      setUser: setUser,
      setUnreadNotif: setUnreadNotif,
    };
  }

  // ── Helper Validasi & UI Lintas Halaman ───────────────────────────────────
  function todayYmd() {
    if (state.publicData && state.publicData.server_date) {
      return String(state.publicData.server_date);
    }
    const d = new Date();
    return (
      d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0')
    );
  }

  function isGoogleDriveUrl(url) {
    return /^https:\/\/(drive|docs)\.google\.com\/[^\s]+$/i.test(String(url || '').trim());
  }

  function isGoogleFormUrl(url) {
    return /^https:\/\/(forms\.gle\/[^\s]+|docs\.google\.com\/forms\/[^\s]+)$/i.test(String(url || '').trim());
  }

  function generatePassword(len) {
    const length = Math.max(10, Number(len) || 12);
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghijkmnopqrstuvwxyz';
    const digits = '23456789';
    const sym = '!@#$%&*';
    const all = upper + lower + digits + sym;

    function randIdx(max) {
      if (window.crypto && window.crypto.getRandomValues) {
        const limit = Math.floor(0x100000000 / max) * max;
        const buf = new Uint32Array(1);
        let x;
        do {
          window.crypto.getRandomValues(buf);
          x = buf[0];
        } while (x >= limit);
        return x % max;
      }
      return Math.floor(Math.random() * max);
    }

    const chars = [
      upper.charAt(randIdx(upper.length)),
      lower.charAt(randIdx(lower.length)),
      digits.charAt(randIdx(digits.length)),
      sym.charAt(randIdx(sym.length)),
    ];
    while (chars.length < length) {
      chars.push(all.charAt(randIdx(all.length)));
    }
    for (let i = chars.length - 1; i > 0; i--) {
      const j = randIdx(i + 1);
      const tmp = chars[i];
      chars[i] = chars[j];
      chars[j] = tmp;
    }
    return chars.join('');
  }

  async function verifyPdfSignature(file) {
    if (!file) return false;
    const maxBytes = (window.APP_CONFIG && window.APP_CONFIG.MAX_PDF_BYTES) || 10 * 1024 * 1024;
    if (!/\.pdf$/i.test(file.name || '') && file.type !== 'application/pdf') return false;
    if (file.size <= 0 || file.size > maxBytes) return false;
    if (file.slice && file.slice(0, 5).arrayBuffer) {
      try {
        const buf = await file.slice(0, 5).arrayBuffer();
        const b = new Uint8Array(buf);
        return b.length >= 4 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46;
      } catch (e) {
        return true;
      }
    }
    return true;
  }

  function renderErrorBox(container, message, onRetry) {
    if (!container) return;
    container.innerHTML =
      '<div class="card">' +
        '<div class="callout callout-danger">' +
          UI.icon('alert', 18) +
          '<div><strong>Gagal memuat data</strong><div style="margin-top:4px;">' + UI.esc(message || 'Terjadi kesalahan.') + '</div></div>' +
        '</div>' +
        (onRetry
          ? '<div class="mt-4"><button type="button" class="btn btn-outline btn-sm" id="btn-layout-retry">' + UI.icon('refresh', 15) + ' Coba Lagi</button></div>'
          : '') +
      '</div>';
    if (onRetry) {
      const btn = container.querySelector('#btn-layout-retry');
      if (btn) btn.addEventListener('click', onRetry);
    }
  }

  async function openPdfPreviewModal(pengajuanId, fallbackUrl, kodeTiket, triggerBtn) {
    if (triggerBtn) UI.setBtnLoading(triggerBtn, true, 'Membuka PDF...');
    let blobUrl = '';
    try {
      const data = await API.call('pengajuan.getFile', { id: pengajuanId });
      const driveUrl = UI.safeUrl((data && data.drive_url) || fallbackUrl);
      if (!data || !data.base64) {
        if (driveUrl) {
          window.open(driveUrl, '_blank', 'noopener,noreferrer');
          UI.toast('File dibuka di tab Google Drive.', 'info');
        } else {
          UI.toast('Berkas PDF tidak tersedia.', 'warning');
        }
        return;
      }

      const binStr = atob(data.base64);
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
      const blob = new Blob([bytes], { type: data.mime_type || 'application/pdf' });
      blobUrl = URL.createObjectURL(blob);

      const safeFilename = UI.esc(data.filename || ((kodeTiket || 'surat') + '.pdf'));
      UI.modal({
        title: 'Surat Permohonan — ' + (kodeTiket || 'PDF'),
        size: 'lg',
        bodyHtml:
          '<div class="flex flex-wrap items-center justify-between gap-2 mb-3">' +
            '<div class="text-sm text-muted break-word">' + safeFilename +
              (data.size_bytes ? ' <span class="text-xs text-subtle">(' + UI.esc(UI.formatBytes(data.size_bytes)) + ')</span>' : '') +
            '</div>' +
            '<div class="action-row">' +
              '<a class="btn btn-primary btn-sm" href="' + UI.esc(blobUrl) + '" download="' + safeFilename + '">' + UI.icon('download', 15) + ' Unduh PDF</a>' +
              (driveUrl ? '<a class="btn btn-outline btn-sm" href="' + UI.esc(driveUrl) + '" target="_blank" rel="noopener noreferrer">Drive ' + UI.icon('external', 14) + '</a>' : '') +
            '</div>' +
          '</div>' +
          '<iframe class="pdf-preview-frame" title="Pratinjau PDF Surat Permohonan" src="' + UI.esc(blobUrl) + '"></iframe>' +
          '<p class="hint mt-2">Jika pratinjau tidak tampil di browser HP, gunakan tombol <strong>Unduh PDF</strong> atau <strong>Drive</strong>.</p>',
        footerHtml: '<button type="button" class="btn btn-outline" data-modal-close>Tutup</button>',
        onClose: function () {
          if (blobUrl) {
            URL.revokeObjectURL(blobUrl);
            blobUrl = '';
          }
        },
      });
    } catch (err) {
      UI.toast(err.message, 'error');
    } finally {
      if (triggerBtn) UI.setBtnLoading(triggerBtn, false);
    }
  }

  // ── Listener Global ───────────────────────────────────────────────────────
  document.addEventListener('click', function (e) {
    if (!state.notifOpen) return;
    const wrap = document.getElementById('notif-wrap');
    if (wrap && !wrap.contains(e.target)) closeNotifPanel();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (state.notifOpen) closeNotifPanel();
      if (state.sidebarOpen) closeSidebar();
    }
  });

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && state.user && state.shellType === 'app') {
      refreshNotifCount();
    }
  });

  API.onUnauthorized(function () {
    if (state.pageRole === 'public') {
      API.clearSession();
      clearCaches();
      state.user = null;
      renderPublicShell(state.activeKey);
      return;
    }
    const next = encodeURIComponent(getCurrentRelUrl());
    logout(true, 'login.html?expired=1&next=' + next);
  });

  // Tangani redirect legacy hash secepat mungkin sebelum halaman tampil penuh
  handleLegacyHashRedirect();

  // ── Registrasi Service Worker (PWA) ───────────────────────────────────────
  if (
    'serviceWorker' in navigator &&
    (location.protocol === 'https:' ||
      location.hostname === 'localhost' ||
      location.hostname === '127.0.0.1')
  ) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {});
    });
  }

  window.Layout = {
    state,
    init,
    getParam,
    safeNextUrl,
    defaultDashboardUrl,
    isAdmin,
    navigate,
    getPublicData,
    refreshPublic,
    invalidatePublicCache,
    getSettings,
    isMaintenanceActive,
    setUser,
    setUnreadNotif,
    onLoginSuccess,
    logout,
    todayYmd,
    isGoogleDriveUrl,
    isGoogleFormUrl,
    generatePassword,
    verifyPdfSignature,
    renderErrorBox,
    openPdfPreviewModal,
  };
})();