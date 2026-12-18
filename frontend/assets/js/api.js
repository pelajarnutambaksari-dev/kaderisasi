/* assets/js/api.js — Klien API GAS, Manajemen Sesi & Sinkronisasi Cache SW */
(function (global) {
  'use strict';

  var CFG = global.APP_CONFIG;
  var KEYS = CFG.STORAGE_KEYS;

  function storageGet(key) {
    try { return global.localStorage.getItem(key); } catch (_err) { return null; }
  }

  function storageSet(key, val) {
    try { global.localStorage.setItem(key, val); } catch (_err) {}
  }

  function storageRemove(key) {
    try { global.localStorage.removeItem(key); } catch (_err) {}
  }

  function sessionGet(key) {
    try { return global.sessionStorage.getItem(key); } catch (_err) { return null; }
  }

  function sessionSet(key, val) {
    try { global.sessionStorage.setItem(key, val); } catch (_err) {}
  }

  function sessionRemove(key) {
    try { global.sessionStorage.removeItem(key); } catch (_err) {}
  }

  function ApiError(code, message) {
    var err = new Error(message || 'Terjadi kesalahan pada server.');
    err.name = 'ApiError';
    err.code = code || 'API_ERROR';
    err.isApiError = true;
    return err;
  }

  function isConfigured() {
    var url = String(CFG.API_URL || '').trim();
    return /^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec/i.test(url) &&
      url.indexOf('GANTI_DENGAN_DEPLOYMENT_ID') === -1;
  }

  function getToken() {
    var token = storageGet(KEYS.TOKEN) || '';
    var exp = Number(storageGet(KEYS.EXPIRES_AT) || '0');
    if (token && exp && Date.now() >= exp) {
      clearSession();
      return '';
    }
    return token;
  }

  function getUser() {
    var token = getToken();
    if (!token) return null;
    try {
      var raw = storageGet(KEYS.USER);
      return raw ? JSON.parse(raw) : null;
    } catch (_err) {
      return null;
    }
  }

  function setSession(data) {
    if (!data || !data.token) return;
    var ttlMs = data.expires_in ? Number(data.expires_in) * 1000 : CFG.SESSION_TTL_MS;
    storageSet(KEYS.TOKEN, String(data.token));
    storageSet(KEYS.EXPIRES_AT, String(Date.now() + ttlMs));
    if (data.user) {
      storageSet(KEYS.USER, JSON.stringify(data.user));
    }
  }

  function updateCachedUser(user) {
    if (user) {
      storageSet(KEYS.USER, JSON.stringify(user));
    }
  }

  function clearSession() {
    storageRemove(KEYS.TOKEN);
    storageRemove(KEYS.USER);
    storageRemove(KEYS.EXPIRES_AT);
    sessionRemove(KEYS.PUBLIC_INIT);
  }

  function getClientId() {
    var existing = storageGet(KEYS.CLIENT_ID);
    if (existing) return existing;
    var rand = (global.crypto && global.crypto.randomUUID)
      ? global.crypto.randomUUID().replace(/-/g, '')
      : (Date.now().toString(36) + Math.random().toString(36).slice(2, 12));
    var id = 'cli_' + rand.slice(0, 24);
    storageSet(KEYS.CLIENT_ID, id);
    return id;
  }

  function invalidatePublicCache() {
    sessionRemove(KEYS.PUBLIC_INIT);
  }

  function getCachedPublicInit() {
    try {
      var raw = sessionGet(KEYS.PUBLIC_INIT);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !parsed.ts || (Date.now() - parsed.ts) > CFG.PUBLIC_CACHE_TTL_MS) {
        sessionRemove(KEYS.PUBLIC_INIT);
        return null;
      }
      return parsed.data;
    } catch (_err) {
      return null;
    }
  }

  function setCachedPublicInit(data) {
    try {
      sessionSet(KEYS.PUBLIC_INIT, JSON.stringify({ ts: Date.now(), data: data }));
    } catch (_err) {}
  }

  /**
   * Meminta Service Worker menghapus seluruh cache (dipanggil saat logout).
   * Menggunakan timeout pendek agar logout tidak pernah macet bila SW tidak aktif.
   */
  function clearSwCache() {
    return new Promise(function (resolve) {
      if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) {
        resolve(false);
        return;
      }
      var settled = false;
      function done(ok) {
        if (!settled) {
          settled = true;
          resolve(ok);
        }
      }
      var timer = setTimeout(function () { done(false); }, 1200);
      try {
        var channel = new MessageChannel();
        channel.port1.onmessage = function (event) {
          clearTimeout(timer);
          done(Boolean(event.data && event.data.ok));
        };
        navigator.serviceWorker.controller.postMessage(
          { type: 'CLEAR_CACHE' },
          [channel.port2]
        );
      } catch (_err) {
        clearTimeout(timer);
        done(false);
      }
    });
  }

  function currentPageWithQuery() {
    var path = global.location.pathname || '';
    var file = path.slice(path.lastIndexOf('/') + 1) || CFG.PAGES.HOME;
    var qs = global.location.search || '';
    return global.UI ? global.UI.sanitizeNextPage(file + qs, CFG.PAGES.HOME) : file;
  }

  function handleUnauthorized() {
    clearSession();
    var file = (global.location.pathname || '').split('/').pop() || '';
    if (file === CFG.PAGES.LOGIN) return;
    var next = encodeURIComponent(currentPageWithQuery());
    global.location.replace(CFG.PAGES.LOGIN + '?expired=1&next=' + next);
  }

  function call(action, payload, opts) {
    var options = opts || {};
    if (!isConfigured()) {
      return Promise.reject(ApiError(
        'CONFIG_ERROR',
        'API_URL di assets/js/config.js belum diisi URL Web App Apps Script yang valid.'
      ));
    }

    var token = options.auth === false ? '' : getToken();
    var body = JSON.stringify({
      action: String(action || ''),
      token: token,
      payload: (payload && typeof payload === 'object' && !Array.isArray(payload)) ? payload : {},
    });

    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timeoutMs = options.timeoutMs || CFG.REQUEST_TIMEOUT_MS;
    var timer = controller ? setTimeout(function () { controller.abort(); }, timeoutMs) : null;

    // Gunakan text/plain agar browser tidak mengirim preflight OPTIONS ke Google Apps Script
    return fetch(CFG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: body,
      redirect: 'follow',
      signal: controller ? controller.signal : undefined,
    }).then(function (res) {
      if (timer) clearTimeout(timer);
      return res.text().then(function (txt) {
        var json;
        try {
          json = JSON.parse(txt);
        } catch (_err) {
          throw ApiError('INVALID_RESPONSE', 'Respons server tidak valid (HTTP ' + res.status + ').');
        }
        if (!json || typeof json !== 'object') {
          throw ApiError('INVALID_RESPONSE', 'Respons server kosong atau rusak.');
        }
        if (!json.ok) {
          var errObj = json.error || {};
          var code = errObj.code || 'API_ERROR';
          var message = errObj.message || 'Permintaan gagal diproses.';
          if (code === 'UNAUTHORIZED' && !options.skipAuthRedirect) {
            handleUnauthorized();
          }
          throw ApiError(code, message);
        }
        return json.data;
      });
    }).catch(function (err) {
      if (timer) clearTimeout(timer);
      if (err && err.isApiError) throw err;
      if (err && err.name === 'AbortError') {
        throw ApiError('REQUEST_TIMEOUT', 'Waktu tunggu habis. Periksa koneksi internet Anda lalu coba lagi.');
      }
      throw ApiError('NETWORK_ERROR', 'Gagal terhubung ke server. Pastikan koneksi internet aktif.');
    });
  }

  function publicInit(opts) {
    var force = Boolean(opts && opts.force);
    if (!force) {
      var cached = getCachedPublicInit();
      if (cached) return Promise.resolve(cached);
    }
    return call('public.init', {}, { auth: false, skipAuthRedirect: true }).then(function (data) {
      setCachedPublicInit(data);
      return data;
    });
  }

  function login(email, password) {
    return call('auth.login', { email: email, password: password }, {
      auth: false,
      skipAuthRedirect: true,
    }).then(function (data) {
      setSession(data);
      return data;
    });
  }

  function logout(redirectTo) {
    var token = getToken();
    var remote = token
      ? call('auth.logout', {}, { skipAuthRedirect: true, timeoutMs: 4000 }).catch(function () { return null; })
      : Promise.resolve(null);

    return remote.then(function () {
      clearSession();
      return clearSwCache();
    }).then(function () {
      if (redirectTo !== false) {
        global.location.replace(redirectTo || CFG.PAGES.LOGIN);
      }
    });
  }

  function refreshMe() {
    return call('auth.me', {}).then(function (data) {
      if (data && data.user) updateCachedUser(data.user);
      return data;
    });
  }

  function requireAuth(requiredRole) {
    var token = getToken();
    var user = getUser();
    if (!token || !user) {
      var next = encodeURIComponent(currentPageWithQuery());
      global.location.replace(CFG.PAGES.LOGIN + '?next=' + next);
      return null;
    }
    if (requiredRole && user.role !== requiredRole) {
      var home = user.role === CFG.ROLES.ADMIN
        ? CFG.PAGES.ADMIN_DASHBOARD
        : CFG.PAGES.PAC_DASHBOARD;
      global.location.replace(home);
      return null;
    }
    return user;
  }

  global.API = {
    isConfigured: isConfigured,
    getToken: getToken,
    getUser: getUser,
    getClientId: getClientId,
    setSession: setSession,
    clearSession: clearSession,
    invalidatePublicCache: invalidatePublicCache,
    clearSwCache: clearSwCache,
    requireAuth: requireAuth,
    call: call,

    // Endpoint publik & auth
    publicInit: publicInit,
    publicAgenda: function () { return call('public.agenda.list', {}, { auth: false, skipAuthRedirect: true }); },
    publicPedoman: function () { return call('public.pedoman.list', {}, { auth: false, skipAuthRedirect: true }); },
    submitPengaduan: function (payload) {
      var body = Object.assign({ website: '', client_id: getClientId() }, payload || {});
      return call('public.pengaduan.submit', body, { auth: false, skipAuthRedirect: true });
    },
    trackPengaduan: function (kodeTiket, pin) {
      return call('public.pengaduan.track', { kode_tiket: kodeTiket, pin: pin }, { auth: false, skipAuthRedirect: true });
    },

    login: login,
    logout: logout,
    refreshMe: refreshMe,
    updateProfile: function (payload) {
      return call('auth.updateProfile', payload).then(function (data) {
        if (data && data.user) updateCachedUser(data.user);
        return data;
      });
    },
    changePassword: function (passwordLama, passwordBaru) {
      return call('auth.changePassword', {
        password_lama: passwordLama,
        password_baru: passwordBaru,
      });
    },

    // Dashboard & notifikasi
    dashboardSummary: function () { return call('dashboard.summary', {}); },
    notifList: function () { return call('notifikasi.list', {}); },
    notifMarkRead: function (id) { return call('notifikasi.markRead', { id: id }); },
    notifMarkAllRead: function () { return call('notifikasi.markAllRead', { all: true }); },

    // Pengajuan (PAC & Admin)
    pengajuanList: function (filter) { return call('pengajuan.list', filter || {}); },
    pengajuanDetail: function (ref) { return call('pengajuan.detail', { id: ref }); },
    pengajuanGetFile: function (ref) {
      return call('pengajuan.getFile', { id: ref }, { timeoutMs: CFG.UPLOAD_TIMEOUT_MS });
    },
    pengajuanSubmit: function (payload) {
      return call('pengajuan.submit', payload, { timeoutMs: CFG.UPLOAD_TIMEOUT_MS });
    },
    pengajuanResubmit: function (payload) {
      return call('pengajuan.resubmit', payload, { timeoutMs: CFG.UPLOAD_TIMEOUT_MS });
    },
    adminPengajuanUpdateStatus: function (payload) {
      return call('admin.pengajuan.updateStatus', payload).then(function (data) {
        if (data && (data.agenda_published || data.agenda_unpublished)) {
          invalidatePublicCache();
        }
        return data;
      });
    },

    // Admin master data & pengaduan
    adminAgendaList: function () { return call('admin.agenda.list', {}); },
    adminAgendaSave: function (payload) {
      return call('admin.agenda.save', payload).then(function (data) {
        invalidatePublicCache();
        return data;
      });
    },
    adminAgendaDelete: function (id) {
      return call('admin.agenda.delete', { id: id }).then(function (data) {
        invalidatePublicCache();
        return data;
      });
    },

    adminPedomanList: function () { return call('admin.pedoman.list', {}); },
    adminPedomanSave: function (payload) {
      return call('admin.pedoman.save', payload).then(function (data) {
        invalidatePublicCache();
        return data;
      });
    },
    adminPedomanDelete: function (id) {
      return call('admin.pedoman.delete', { id: id }).then(function (data) {
        invalidatePublicCache();
        return data;
      });
    },

    adminPengaduanList: function (status) { return call('admin.pengaduan.list', status ? { status: status } : {}); },
    adminPengaduanGetFile: function (ref) {
      return call('admin.pengaduan.getFile', { id: ref }, { timeoutMs: CFG.UPLOAD_TIMEOUT_MS });
    },
    adminPengaduanUpdate: function (payload) { return call('admin.pengaduan.updateStatus', payload); },

    adminUsersList: function () { return call('admin.users.list', {}); },
    adminUsersSave: function (payload) { return call('admin.users.save', payload); },
    adminUsersResetPassword: function (id, newPassword) {
      return call('admin.users.resetPassword', {
        id: id,
        new_password: newPassword || '',
      });
    },

    adminSettingsGet: function () { return call('admin.settings.get', {}); },
    adminSettingsSave: function (payload) {
      return call('admin.settings.save', payload).then(function (data) {
        invalidatePublicCache();
        return data;
      });
    },
    adminAuditList: function (limit) { return call('admin.audit.list', { limit: limit || 50 }); },
  };
})(window);