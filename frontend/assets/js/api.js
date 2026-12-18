/**
 * api.js (Revisi)
 * Klien HTTP untuk Google Apps Script Web App (/exec) & manajemen sesi lokal
 * Portal Kaderisasi PC IPNU IPPNU Kota Surabaya.
 */
(function () {
  'use strict';

  const unauthorizedListeners = [];

  function getCfg() {
    return window.APP_CONFIG || {};
  }

  function isApiConfigured() {
    const url = String(getCfg().API_URL || '').trim();
    return /^https:\/\/script\.google\.com\/macros\/s\/[^/\s]+\/exec$/i.test(url) &&
      url.indexOf('GANTI_DENGAN_DEPLOYMENT_ID') === -1;
  }

  function getToken() {
    const key = getCfg().TOKEN_STORAGE_KEY || 'pk_sby_session_token';
    try {
      return localStorage.getItem(key) || '';
    } catch (e) {
      return '';
    }
  }

  function setToken(token) {
    const key = getCfg().TOKEN_STORAGE_KEY || 'pk_sby_session_token';
    try {
      if (token) localStorage.setItem(key, String(token));
      else localStorage.removeItem(key);
    } catch (e) {
      // Abaikan jika storage diblokir
    }
  }

  function getCachedUser() {
    const key = getCfg().USER_STORAGE_KEY || 'pk_sby_user_cache';
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function setCachedUser(user) {
    const key = getCfg().USER_STORAGE_KEY || 'pk_sby_user_cache';
    try {
      if (user) localStorage.setItem(key, JSON.stringify(user));
      else localStorage.removeItem(key);
    } catch (e) {
      // Abaikan jika storage diblokir
    }
  }

  function clearSession() {
    setToken('');
    setCachedUser(null);
  }

  function onUnauthorized(fn) {
    if (typeof fn === 'function') unauthorizedListeners.push(fn);
  }

  function notifyUnauthorized(err) {
    unauthorizedListeners.forEach(function (fn) {
      try {
        fn(err);
      } catch (e) {
        // Abaikan error listener
      }
    });
  }

  function extractMessage(val, fallback) {
    if (!val) return fallback || 'Permintaan ditolak oleh server.';
    if (typeof val === 'string') return val.trim() || fallback || 'Permintaan ditolak oleh server.';
    if (typeof val === 'object') {
      if (typeof val.message === 'string' && val.message.trim()) return val.message.trim();
      if (typeof val.msg === 'string' && val.msg.trim()) return val.msg.trim();
      if (typeof val.error === 'string' && val.error.trim()) return val.error.trim();
      if (val.error && typeof val.error === 'object') {
        return extractMessage(val.error, fallback);
      }
      try {
        return JSON.stringify(val);
      } catch (e) {
        return fallback || 'Permintaan ditolak oleh server.';
      }
    }
    return String(val);
  }

  function makeError(message, code, status) {
    const err = new Error(extractMessage(message, 'Terjadi kesalahan pada server.'));
    err.code = code || 'API_ERROR';
    err.status = status || 0;
    return err;
  }

  async function call(action, payload, opts) {
    const options = opts || {};
    const cfg = getCfg();

    if (!isApiConfigured()) {
      throw makeError(
        'URL API Google Apps Script belum dikonfigurasi. Isi API_URL pada frontend/assets/js/config.js lalu muat ulang.',
        'CONFIG_MISSING',
        0
      );
    }

    const bodyObj = {
      action: String(action || ''),
      payload: payload || {},
    };

    if (!options.noAuth) {
      const token = getToken();
      if (token) bodyObj.token = token;
    }

    const timeoutMs = Number(options.timeoutMs) || Number(cfg.REQUEST_TIMEOUT_MS) || 25000;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller
      ? setTimeout(function () {
          controller.abort();
        }, timeoutMs)
      : null;

    let response;
    try {
      response = await fetch(cfg.API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(bodyObj),
        redirect: 'follow',
        signal: controller ? controller.signal : undefined,
      });
    } catch (e) {
      if (timer) clearTimeout(timer);
      if (e && e.name === 'AbortError') {
        throw makeError('Permintaan melebihi batas waktu. Coba lagi beberapa saat.', 'TIMEOUT', 0);
      }
      throw makeError('Gagal terhubung ke server. Periksa koneksi internet Anda.', 'NETWORK_ERROR', 0);
    } finally {
      if (timer) clearTimeout(timer);
    }

    let json = null;
    const rawText = await response.text();
    try {
      json = JSON.parse(rawText);
    } catch (e) {
      if (!response.ok) {
        throw makeError('Server mengembalikan respons tidak valid (HTTP ' + response.status + ').', 'BAD_RESPONSE', response.status);
      }
      throw makeError('Format respons server tidak valid.', 'PARSE_ERROR', response.status);
    }

    if (!json || json.ok !== true) {
      const rawErr = json && (json.message || json.error);
      const msg = extractMessage(rawErr, 'Permintaan ditolak oleh server.');
      const code =
        (json && json.code) ||
        (json && json.error && typeof json.error === 'object' && json.error.code) ||
        (response.status === 401 ? 'UNAUTHORIZED' : 'API_ERROR');
      const err = makeError(msg, code, response.status);

      if ((code === 'UNAUTHORIZED' || response.status === 401) && !options.ignoreUnauthorized) {
        notifyUnauthorized(err);
      }
      throw err;
    }

    return json.data !== undefined ? json.data : json;
  }

  window.API = {
    isApiConfigured,
    getToken,
    setToken,
    getCachedUser,
    setCachedUser,
    clearSession,
    onUnauthorized,
    call,
  };
})();
