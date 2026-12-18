/**
 * app.js
 * Penggerak utama (bootstrap, state, router hash, shell adaptif, sesi, & notifikasi)
 * Portal Kaderisasi PC IPNU IPPNU Kota Surabaya.
 */
(function () {
  'use strict';

  const DEFAULT_TITLES = {
    agenda: 'Agenda Kaderisasi',
    pedoman: 'Pedoman & Contoh Berkas',
    pengaduan: 'Pengaduan Pengkaderan',
    login: 'Masuk Dashboard',
    'pac-dashboard': 'Dashboard PAC',
    'pac-pengajuan': 'Pengajuan Saya',
    'pac-pengajuan-baru': 'Pengajuan Baru',
    'pac-detail': 'Detail Pengajuan',
    'pac-profil': 'Profil & Keamanan Akun',
    'admin-dashboard': 'Dashboard Admin PC',
    'admin-pengajuan': 'Verifikasi Pengajuan',
    'admin-detail': 'Tinjau Pengajuan',
    'admin-agenda': 'Kelola Agenda Publik',
    'admin-pedoman': 'Kelola Pedoman Drive',
    'admin-pengaduan': 'Kotak Pengaduan',
    'admin-users': 'Akun PAC & Admin',
    'admin-settings': 'Pengaturan Portal',
    'admin-audit': 'Log Audit Admin',
  };

  const PUBLIC_ROUTES = ['agenda', 'pedoman', 'pengaduan', 'login'];

  const state = {
    publicData: null,
    publicError: null,
    user: null,
    unreadNotif: 0,
    route: 'agenda',
    routeParams: {},
    pendingRoute: null,
    shellMode: '', // 'public' | 'app'
    shellRole: '', // '' | 'pac' | 'admin_pc'
    notifOpen: false,
    notifTimer: null,
    sidebarOpen: false,
  };

  const appRoot = document.getElementById('app');

  // ── Helper Role & Rute ────────────────────────────────────────────────────
  function isAdmin() {
    return Boolean(state.user && state.user.role === 'admin_pc');
  }

  function defaultDashboardRoute(user) {
    const u = user || state.user;
    if (!u) return 'login';
    return u.role === 'admin_pc' ? 'admin-dashboard' : 'pac-dashboard';
  }

  function isPublicRoute(route) {
    return PUBLIC_ROUTES.indexOf(route) !== -1;
  }

  function canAccessRoute(route, user) {
    if (isPublicRoute(route)) return true;
    if (!user) return false;
    // Halaman profil & ubah password dipakai bersama oleh PAC dan Admin PC
    if (route === 'pac-profil') return true;
    if (route.indexOf('admin-') === 0) return user.role === 'admin_pc';
    if (route.indexOf('pac-') === 0) return user.role !== 'admin_pc';
    return false;
  }

  function routeToHash(route, params) {
    const ref = params && params.ref ? encodeURIComponent(String(params.ref)) : '';
    switch (route) {
      case 'agenda': return '#agenda';
      case 'pedoman': return '#pedoman';
      case 'pengaduan': return '#pengaduan';
      case 'login': return '#login';
      case 'pac-dashboard': return '#pac/dashboard';
      case 'pac-pengajuan': return '#pac/pengajuan';
      case 'pac-pengajuan-baru': return '#pac/pengajuan-baru';
      case 'pac-detail': return ref ? '#pac/pengajuan/' + ref : '#pac/pengajuan';
      case 'pac-profil': return '#pac/profil';
      case 'admin-dashboard': return '#admin/dashboard';
      case 'admin-pengajuan': return '#admin/pengajuan';
      case 'admin-detail': return ref ? '#admin/pengajuan/' + ref : '#admin/pengajuan';
      case 'admin-agenda': return '#admin/agenda';
      case 'admin-pedoman': return '#admin/pedoman';
      case 'admin-pengaduan': return ref ? '#admin/pengaduan/' + ref : '#admin/pengaduan';
      case 'admin-users': return '#admin/users';
      case 'admin-settings': return '#admin/settings';
      case 'admin-audit': return '#admin/audit';
      default: return '#agenda';
    }
  }

  function parseHash(rawHash) {
    const clean = String(rawHash || '').replace(/^#\/?/, '').trim();
    if (!clean) return { route: 'agenda', params: {} };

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

    if (first === 'agenda') return { route: 'agenda', params: {} };
    if (first === 'pedoman') return { route: 'pedoman', params: {} };
    if (first === 'pengaduan') return { route: 'pengaduan', params: {} };
    if (first === 'login' || first === 'masuk') return { route: 'login', params: {} };

    if (first === 'pac') {
      if (second === 'pengajuan' && ref) return { route: 'pac-detail', params: { ref: ref } };
      if (second === 'pengajuan') return { route: 'pac-pengajuan', params: {} };
      if (second === 'pengajuan-baru' || second === 'baru') return { route: 'pac-pengajuan-baru', params: {} };
      if (second === 'profil' || second === 'profile') return { route: 'pac-profil', params: {} };
      return { route: 'pac-dashboard', params: {} };
    }

    if (first === 'admin') {
      if (second === 'pengajuan' && ref) return { route: 'admin-detail', params: { ref: ref } };
      if (second === 'pengajuan') return { route: 'admin-pengajuan', params: {} };
      if (second === 'agenda') return { route: 'admin-agenda', params: {} };
      if (second === 'pedoman') return { route: 'admin-pedoman', params: {} };
      if (second === 'pengaduan') return { route: 'admin-pengaduan', params: ref ? { ref: ref } : {} };
      if (second === 'users' || second === 'akun') return { route: 'admin-users', params: {} };
      if (second === 'settings' || second === 'pengaturan') return { route: 'admin-settings', params: {} };
      if (second === 'audit' || second === 'log') return { route: 'admin-audit', params: {} };
      if (second === 'profil' || second === 'profile') return { route: 'pac-profil', params: {} };
      return { route: 'admin-dashboard', params: {} };
    }

    return { route: 'agenda', params: {} };
  }

  function getNavMatchRoute(route) {
    if (route === 'pac-detail') return 'pac-pengajuan';
    if (route === 'admin-detail') return 'admin-pengajuan';
    return route;
  }

  function getPortalName() {
    return (
      (state.publicData && state.publicData.settings && state.publicData.settings.nama_portal) ||
      window.APP_CONFIG.APP_NAME
    );
  }

  function updateDocumentTitle(route) {
    const label = DEFAULT_TITLES[route] || '';
    const shortName = window.APP_CONFIG.APP_SHORT || 'Kaderisasi Surabaya';
    document.title = label ? label + ' — ' + shortName : getPortalName();
  }

  // ── Data Publik & Sesi ────────────────────────────────────────────────────
  async function refreshPublic() {
    try {
      const data = await API.call('public.init', {}, { noAuth: true, ignoreUnauthorized: true });
      state.publicData = data;
      state.publicError = null;
      return data;
    } catch (err) {
      state.publicError = err;
      throw err;
    }
  }

  function setUser(user) {
    state.user = user || null;
    API.setCachedUser(state.user);
    const nameEl = document.getElementById('sidebar-role-name');
    if (nameEl && state.user) {
      nameEl.textContent = state.user.nama_pac || state.user.email || '';
    }
  }

  function setUnreadNotif(count) {
    state.unreadNotif = Math.max(0, Number(count) || 0);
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
    if (!state.user || !API.getToken() || document.hidden) return;
    try {
      const data = await API.call('notifikasi.list', {});
      setUnreadNotif(data && data.unread_count);
    } catch (e) {
      // Abaikan gangguan jaringan sementara saat polling ringan
    }
  }

  function startNotifPolling() {
    stopNotifPolling();
    state.notifTimer = setInterval(refreshNotifCount, 120000);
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
    startNotifPolling();

    const target = state.pendingRoute;
    state.pendingRoute = null;
    if (target && canAccessRoute(target.route, state.user)) {
      navigate(target.route, target.params);
    } else {
      navigate(defaultDashboardRoute(state.user));
    }
    refreshNotifCount();
  }

  async function performLogout(skipApi) {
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
    state.user = null;
    state.pendingRoute = null;
    setUnreadNotif(0);
    state.shellMode = '';
    state.shellRole = '';

    if (!skipApi) UI.toast('Anda telah keluar dari akun.', 'info', 2500);
    navigate('agenda');
  }

  // ── Sidebar Drawer & Lonceng Notifikasi ───────────────────────────────────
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
        itemBtn.addEventListener('click', async function () {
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
            navigate(isAdmin() ? 'admin-detail' : 'pac-detail', { ref: refId });
          } else if (refType === 'pengaduan' && refId && isAdmin()) {
            navigate('admin-pengaduan', { ref: refId });
          }
        });
      });
    } catch (err) {
      listEl.innerHTML =
        '<div style="padding:18px 16px;" class="text-sm text-muted">' + UI.esc(err.message) + '</div>';
    }
  }

  // ── Shell Builders (Publik vs Dashboard PAC / Admin PC) ───────────────────
  function buildPublicShell() {
    const loggedIn = Boolean(state.user);
    const dashRoute = defaultDashboardRoute();
    const year = new Date().getFullYear();

    appRoot.innerHTML =
      '<div class="pub-shell">' +
        '<header class="pub-header">' +
          '<div class="pub-header-inner">' +
            '<button type="button" class="brand" data-route="agenda" aria-label="Beranda Portal Kaderisasi">' +
              '<div class="brand-mark">' + UI.brandShield(22) + '</div>' +
              '<div class="brand-text">' +
                '<span class="brand-name">Kaderisasi Surabaya</span>' +
                '<span class="brand-sub">PC IPNU IPPNU Kota Surabaya</span>' +
              '</div>' +
            '</button>' +

            '<nav class="pub-nav" aria-label="Navigasi Utama">' +
              '<button type="button" class="pub-nav-link" data-route="agenda">' + UI.icon('calendar', 16) + ' Agenda</button>' +
              '<button type="button" class="pub-nav-link" data-route="pedoman">' + UI.icon('folder', 16) + ' Pedoman</button>' +
              '<button type="button" class="pub-nav-link" data-route="pengaduan">' + UI.icon('alert', 16) + ' Pengaduan</button>' +
            '</nav>' +

            '<div class="pub-header-actions">' +
              '<button type="button" class="btn btn-primary btn-sm" id="pub-auth-cta" data-route="' + (loggedIn ? dashRoute : 'login') + '">' +
                UI.icon(loggedIn ? 'home' : 'login', 15) + ' ' + (loggedIn ? 'Dashboard' : 'Masuk') +
              '</button>' +
            '</div>' +
          '</div>' +
        '</header>' +

        '<main id="view-mount" class="pub-main" tabindex="-1"></main>' +

        '<footer class="pub-footer">' +
          '<div class="pub-footer-inner">' +
            '<div>&copy; ' + year + ' <strong>PC IPNU IPPNU Kota Surabaya</strong> &bull; Bidang Kaderisasi</div>' +
            '<div class="flex flex-wrap gap-3">' +
              '<a href="#agenda" data-route="agenda">Agenda</a>' +
              '<a href="#pedoman" data-route="pedoman">Pedoman</a>' +
              '<a href="#pengaduan" data-route="pengaduan">Pengaduan</a>' +
            '</div>' +
          '</div>' +
        '</footer>' +

        '<nav class="bottom-nav" aria-label="Navigasi Bawah">' +
          '<button type="button" class="bottom-nav-item" data-route="agenda">' + UI.icon('calendar', 20) + '<span>Agenda</span></button>' +
          '<button type="button" class="bottom-nav-item" data-route="pedoman">' + UI.icon('folder', 20) + '<span>Pedoman</span></button>' +
          '<button type="button" class="bottom-nav-item" data-route="pengaduan">' + UI.icon('alert', 20) + '<span>Pengaduan</span></button>' +
          '<button type="button" class="bottom-nav-item" data-route="' + (loggedIn ? dashRoute : 'login') + '">' +
            UI.icon(loggedIn ? 'home' : 'login', 20) + '<span>' + (loggedIn ? 'Dashboard' : 'Masuk') + '</span>' +
          '</button>' +
        '</nav>' +
      '</div>';

    state.shellMode = 'public';
    state.shellRole = loggedIn ? state.user.role : '';

    appRoot.querySelectorAll('[data-route]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.preventDefault();
        navigate(el.dataset.route);
      });
    });
  }

  function buildAppShell() {
    const admin = isAdmin();
    const user = state.user || {};

    const navHtml = admin
      ? '<div class="sidebar-section-lbl">Utama</div>' +
        '<button type="button" class="nav-item" data-route="admin-dashboard">' + UI.icon('home', 17) + '<span>Dashboard</span></button>' +
        '<button type="button" class="nav-item" data-route="admin-pengajuan">' + UI.icon('checkCircle', 17) + '<span>Verifikasi Pengajuan</span></button>' +
        '<button type="button" class="nav-item" data-route="admin-pengaduan">' + UI.icon('alert', 17) + '<span>Kotak Pengaduan</span></button>' +
        '<div class="sidebar-section-lbl">Konten Publik</div>' +
        '<button type="button" class="nav-item" data-route="admin-agenda">' + UI.icon('calendar', 17) + '<span>Kelola Agenda</span></button>' +
        '<button type="button" class="nav-item" data-route="admin-pedoman">' + UI.icon('folder', 17) + '<span>Kelola Pedoman</span></button>' +
        '<div class="sidebar-section-lbl">Sistem</div>' +
        '<button type="button" class="nav-item" data-route="admin-users">' + UI.icon('users', 17) + '<span>Akun PAC &amp; Admin</span></button>' +
        '<button type="button" class="nav-item" data-route="admin-settings">' + UI.icon('settings', 17) + '<span>Pengaturan Portal</span></button>' +
        '<button type="button" class="nav-item" data-route="pac-profil">' + UI.icon('lock', 17) + '<span>Profil &amp; Password</span></button>' +
        '<button type="button" class="nav-item" data-route="admin-audit">' + UI.icon('history', 17) + '<span>Log Audit</span></button>'
      : '<div class="sidebar-section-lbl">Menu PAC</div>' +
        '<button type="button" class="nav-item" data-route="pac-dashboard">' + UI.icon('home', 17) + '<span>Dashboard</span></button>' +
        '<button type="button" class="nav-item" data-route="pac-pengajuan">' + UI.icon('list', 17) + '<span>Pengajuan Saya</span></button>' +
        '<button type="button" class="nav-item" data-route="pac-pengajuan-baru">' + UI.icon('plus', 17) + '<span>Ajukan Kegiatan</span></button>' +
        '<button type="button" class="nav-item" data-route="pac-profil">' + UI.icon('user', 17) + '<span>Profil &amp; Password</span></button>';

    const bottomNavHtml = admin
      ? '<button type="button" class="bottom-nav-item" data-route="admin-dashboard">' + UI.icon('home', 20) + '<span>Beranda</span></button>' +
        '<button type="button" class="bottom-nav-item" data-route="admin-pengajuan">' + UI.icon('checkCircle', 20) + '<span>Verifikasi</span></button>' +
        '<button type="button" class="bottom-nav-item" data-route="admin-pengaduan">' + UI.icon('alert', 20) + '<span>Pengaduan</span></button>' +
        '<button type="button" class="bottom-nav-item" id="bnav-open-menu">' + UI.icon('menu', 20) + '<span>Menu</span></button>'
      : '<button type="button" class="bottom-nav-item" data-route="pac-dashboard">' + UI.icon('home', 20) + '<span>Beranda</span></button>' +
        '<button type="button" class="bottom-nav-item" data-route="pac-pengajuan">' + UI.icon('list', 20) + '<span>Pengajuan</span></button>' +
        '<button type="button" class="bottom-nav-item" data-route="pac-pengajuan-baru">' + UI.icon('plus', 20) + '<span>Ajukan</span></button>' +
        '<button type="button" class="bottom-nav-item" data-route="pac-profil">' + UI.icon('user', 20) + '<span>Profil</span></button>';

    appRoot.innerHTML =
      '<div class="app-shell">' +
        '<aside class="sidebar" id="app-sidebar" aria-label="Menu Navigasi">' +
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
            '<div class="sidebar-role-name" id="sidebar-role-name">' + UI.esc(user.nama_pac || user.email || '') + '</div>' +
          '</div>' +

          '<nav class="sidebar-nav">' + navHtml + '</nav>' +

          '<div class="sidebar-footer">' +
            '<button type="button" class="nav-item" data-route="agenda">' + UI.icon('globe', 17) + '<span>Lihat Halaman Publik</span></button>' +
            '<button type="button" class="nav-item" id="btn-sidebar-logout">' + UI.icon('logout', 17) + '<span>Keluar</span></button>' +
          '</div>' +
        '</aside>' +

        '<div class="sidebar-backdrop" id="sidebar-backdrop"></div>' +

        '<div class="app-main-wrap">' +
          '<header class="app-topbar">' +
            '<div class="topbar-left">' +
              '<button type="button" class="btn btn-outline btn-icon menu-btn" id="topbar-menu-btn" aria-label="Buka menu">' + UI.icon('menu', 18) + '</button>' +
              '<div class="topbar-title" id="app-topbar-title">Dashboard</div>' +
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
            '</div>' +
          '</header>' +

          '<main id="view-mount" class="app-content" tabindex="-1"></main>' +
        '</div>' +

        '<nav class="bottom-nav" aria-label="Navigasi Bawah">' + bottomNavHtml + '</nav>' +
      '</div>';

    state.shellMode = 'app';
    state.shellRole = user.role || 'pac';

    setUnreadNotif(state.unreadNotif);

    appRoot.querySelectorAll('[data-route]').forEach(function (el) {
      el.addEventListener('click', function () {
        closeSidebar();
        navigate(el.dataset.route);
      });
    });

    const menuBtn = document.getElementById('topbar-menu-btn');
    if (menuBtn) menuBtn.addEventListener('click', openSidebar);

    const bnavMenu = document.getElementById('bnav-open-menu');
    if (bnavMenu) bnavMenu.addEventListener('click', openSidebar);

    const sbClose = document.getElementById('sb-close-btn');
    if (sbClose) sbClose.addEventListener('click', closeSidebar);

    const bd = document.getElementById('sidebar-backdrop');
    if (bd) bd.addEventListener('click', closeSidebar);

    const notifBtn = document.getElementById('notif-toggle-btn');
    if (notifBtn) {
      notifBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        toggleNotifPanel();
      });
    }

    const markAllBtn = document.getElementById('notif-mark-all');
    if (markAllBtn) {
      markAllBtn.addEventListener('click', async function () {
        UI.setBtnLoading(markAllBtn, true, '...');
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
          UI.setBtnLoading(markAllBtn, false);
        }
      });
    }

    const confirmLogout = async function () {
      const ok = await UI.confirm({
        title: 'Keluar dari Akun',
        message: 'Yakin ingin mengakhiri sesi Anda pada perangkat ini?',
        confirmText: 'Ya, Keluar',
      });
      if (ok) performLogout(false);
    };
    const sbOut = document.getElementById('btn-sidebar-logout');
    const tbOut = document.getElementById('topbar-logout-btn');
    if (sbOut) sbOut.addEventListener('click', confirmLogout);
    if (tbOut) tbOut.addEventListener('click', confirmLogout);
  }

  function syncActiveNav(route) {
    const match = getNavMatchRoute(route);
    appRoot.querySelectorAll('[data-route]').forEach(function (el) {
      if (
        el.classList.contains('pub-nav-link') ||
        el.classList.contains('nav-item') ||
        el.classList.contains('bottom-nav-item')
      ) {
        el.classList.toggle('active', el.dataset.route === match);
      }
    });
    const topTitle = document.getElementById('app-topbar-title');
    if (topTitle) {
      topTitle.textContent = DEFAULT_TITLES[route] || 'Dashboard';
    }
    updateDocumentTitle(route);
  }

  // ── Rendering & Navigasi ──────────────────────────────────────────────────
  function makeCtx() {
    return {
      state: state,
      routeParams: state.routeParams,
      navigate: navigate,
      refreshPublic: refreshPublic,
      onLoginSuccess: onLoginSuccess,
      setUnreadNotif: setUnreadNotif,
      setUser: setUser,
    };
  }

  function renderConfigError(mount, err) {
    mount.innerHTML =
      '<div class="card" style="max-width:640px;margin:24px auto;">' +
        '<div class="callout callout-danger">' +
          UI.icon('alert', 20) +
          '<div>' +
            '<strong>Koneksi Server Belum Siap</strong>' +
            '<div class="mt-2" style="margin-top:6px;">' + UI.esc((err && err.message) || 'Tidak dapat memuat data portal.') + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="mt-4">' +
          '<button type="button" class="btn btn-primary btn-sm" id="btn-retry-init">' + UI.icon('refresh', 15) + ' Coba Muat Ulang</button>' +
        '</div>' +
      '</div>';
    const retryBtn = mount.querySelector('#btn-retry-init');
    if (retryBtn) {
      retryBtn.addEventListener('click', async function () {
        UI.setBtnLoading(retryBtn, true, 'Menghubungkan...');
        try {
          await refreshPublic();
          renderRoute(state.route, state.routeParams);
        } catch (e) {
          UI.setBtnLoading(retryBtn, false);
          UI.toast(e.message, 'error');
        }
      });
    }
  }

  function renderRoute(route, params) {
    let targetRoute = route || 'agenda';
    const targetParams = params || {};

    // Redirect otomatis dari login jika sesi masih aktif
    if (targetRoute === 'login' && state.user) {
      targetRoute = defaultDashboardRoute(state.user);
    }

    // Proteksi rute berdasarkan login & role
    if (!isPublicRoute(targetRoute) && !state.user) {
      state.pendingRoute = { route: targetRoute, params: targetParams };
      UI.toast('Silakan masuk terlebih dahulu untuk membuka halaman tersebut.', 'info', 3000);
      targetRoute = 'login';
    } else if (!canAccessRoute(targetRoute, state.user)) {
      targetRoute = state.user ? defaultDashboardRoute(state.user) : 'agenda';
    }

    state.route = targetRoute;
    state.routeParams = targetParams;

    const desiredHash = routeToHash(targetRoute, targetParams);
    if (window.location.hash !== desiredHash) {
      window.location.hash = desiredHash;
    }

    const wantPublic = isPublicRoute(targetRoute);
    const wantMode = wantPublic ? 'public' : 'app';
    const wantRole = state.user ? state.user.role : '';

    if (state.shellMode !== wantMode || state.shellRole !== wantRole) {
      if (wantPublic) buildPublicShell();
      else buildAppShell();
    }

    closeSidebar();
    closeNotifPanel();
    syncActiveNav(targetRoute);

    const mount = document.getElementById('view-mount');
    if (!mount) return;

    const ctx = makeCtx();

    // Tampilkan panduan konfigurasi apabila URL API belum diatur
    if (
      state.publicError &&
      state.publicError.code === 'CONFIG_MISSING' &&
      (targetRoute === 'agenda' || targetRoute === 'pedoman')
    ) {
      renderConfigError(mount, state.publicError);
      return;
    }

    switch (targetRoute) {
      case 'agenda':
        window.ViewsPublic.renderAgenda(mount, ctx);
        break;
      case 'pedoman':
        window.ViewsPublic.renderPedoman(mount, ctx);
        break;
      case 'pengaduan':
        window.ViewsPublic.renderPengaduan(mount, ctx);
        break;
      case 'login':
        window.ViewsPublic.renderLogin(mount, ctx);
        break;
      case 'pac-dashboard':
        window.ViewsApp.renderPacDashboard(mount, ctx);
        break;
      case 'pac-pengajuan':
        window.ViewsApp.renderPengajuanList(mount, ctx);
        break;
      case 'pac-pengajuan-baru':
        window.ViewsApp.renderPacPengajuanForm(mount, ctx, null);
        break;
      case 'pac-detail':
        window.ViewsApp.renderPengajuanDetail(mount, ctx);
        break;
      case 'pac-profil':
        window.ViewsApp.renderPacProfil(mount, ctx);
        break;
      case 'admin-dashboard':
        window.ViewsApp.renderAdminDashboard(mount, ctx);
        break;
      case 'admin-pengajuan':
        window.ViewsApp.renderPengajuanList(mount, ctx);
        break;
      case 'admin-detail':
        window.ViewsApp.renderPengajuanDetail(mount, ctx);
        break;
      case 'admin-agenda':
        window.ViewsApp.renderAdminAgenda(mount, ctx);
        break;
      case 'admin-pedoman':
        window.ViewsApp.renderAdminPedoman(mount, ctx);
        break;
      case 'admin-pengaduan':
        window.ViewsApp.renderAdminPengaduan(mount, ctx);
        break;
      case 'admin-users':
        window.ViewsApp.renderAdminUsers(mount, ctx);
        break;
      case 'admin-settings':
        window.ViewsApp.renderAdminSettings(mount, ctx);
        break;
      case 'admin-audit':
        window.ViewsApp.renderAdminAudit(mount, ctx);
        break;
      default:
        window.ViewsPublic.renderAgenda(mount, ctx);
        break;
    }

    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function navigate(route, params) {
    renderRoute(route, params);
  }

  // ── Listener Global ───────────────────────────────────────────────────────
  document.addEventListener('click', function (e) {
    if (!state.notifOpen) return;
    const wrap = document.getElementById('notif-wrap');
    if (wrap && !wrap.contains(e.target)) {
      closeNotifPanel();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (state.notifOpen) closeNotifPanel();
      if (state.sidebarOpen) closeSidebar();
    }
  });

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && state.user) {
      refreshNotifCount();
    }
  });

  window.addEventListener('hashchange', function () {
    const parsed = parseHash(window.location.hash);
    if (routeToHash(state.route, state.routeParams) === routeToHash(parsed.route, parsed.params)) {
      return;
    }
    renderRoute(parsed.route, parsed.params);
  });

  API.onUnauthorized(function () {
    if (!API.getToken() && !state.user) return;
    UI.toast('Sesi Anda telah berakhir. Silakan masuk kembali.', 'warning', 4000);
    performLogout(true);
  });

  // ── Bootstrap Awal ────────────────────────────────────────────────────────
  async function boot() {
    const initial = parseHash(window.location.hash);

    // Tampilkan kerangka publik cepat agar layar tidak tertahan splash loader
    const wantsProtected = !isPublicRoute(initial.route);
    buildPublicShell();
    const mount = document.getElementById('view-mount');
    if (mount) {
      mount.innerHTML = wantsProtected ? UI.skeletonRows(5) : UI.skeletonCards(3);
    }

    const tasks = [refreshPublic().catch(function () { return null; })];

    const hasToken = Boolean(API.getToken());
    if (hasToken) {
      tasks.push(
        API.call('auth.me', {}, { ignoreUnauthorized: true })
          .then(function (data) {
            const u = data && data.user ? data.user : data;
            if (u && u.id && u.role) {
              setUser(u);
              startNotifPolling();
              refreshNotifCount();
            } else {
              API.clearSession();
              state.user = null;
            }
          })
          .catch(function (err) {
            if (err && (err.code === 'UNAUTHORIZED' || err.code === 'FORBIDDEN')) {
              API.clearSession();
              state.user = null;
            } else {
              // Bila jaringan sedang terganggu sementara, gunakan cache profil
              const cached = API.getCachedUser();
              if (cached && cached.id && cached.role) {
                state.user = cached;
                startNotifPolling();
              }
            }
          })
      );
    }

    await Promise.all(tasks);

    // Render halaman awal sesuai hash URL saat ini
    renderRoute(initial.route, initial.params);
  }

  boot();
})();