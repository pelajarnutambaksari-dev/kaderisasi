/* assets/js/ui.js — Utilitas UI, Sanitasi, Validasi PDF & Format Tanggal */
(function (global) {
  'use strict';

  var _toastTimer = null;

  function toBool(val) {
    if (val === true || val === 1) return true;
    if (typeof val === 'string') {
      var s = val.trim().toLowerCase();
      return s === 'true' || s === '1' || s === 'ya' || s === 'yes';
    }
    return false;
  }

  function esc(val) {
    return String(val === undefined || val === null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(url, allowHttp) {
    var raw = String(url || '').trim();
    if (!raw) return '';
    try {
      var parsed = new URL(raw, global.location.href);
      if (parsed.protocol === 'https:') return parsed.href;
      if (allowHttp && parsed.protocol === 'http:') return parsed.href;
      return '';
    } catch (_err) {
      return '';
    }
  }

  function sanitizeNextPage(raw, fallback) {
    var fb = fallback || global.APP_CONFIG.PAGES.HOME;
    var s = String(raw || '').trim();
    if (!s) return fb;
    // Hanya terima nama file .html relatif tanpa skema, host, atau path traversal
    if (!/^[a-zA-Z0-9_-]+\.html(\?[a-zA-Z0-9_=&%-]*)?$/.test(s)) return fb;
    return s;
  }

  function normalizeWa(raw) {
    var digits = String(raw || '').replace(/[^\d]/g, '');
    if (!digits) return '';
    if (digits.indexOf('00') === 0) digits = digits.slice(2);
    if (digits.indexOf('620') === 0) digits = '62' + digits.slice(3);
    if (digits.indexOf('0') === 0) digits = '62' + digits.slice(1);
    else if (digits.indexOf('8') === 0) digits = '62' + digits;
    if (digits.length < 10 || digits.length > 15) return '';
    return digits;
  }

  function buildWaUrl(rawNomor, text) {
    var num = normalizeWa(rawNomor);
    if (!num) return '';
    return 'https://wa.me/' + num + '?text=' + encodeURIComponent(String(text || ''));
  }

  function formatDateIndo(input) {
    if (!input) return '-';
    var s = String(input).trim();
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) return m[3] + '/' + m[2] + '/' + m[1];
    var d = new Date(s);
    if (isNaN(d.getTime())) return s;
    try {
      return new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(d);
    } catch (_err) {
      return s;
    }
  }

  function formatDateTimeIndo(input) {
    if (!input) return '-';
    var d = new Date(String(input).trim());
    if (isNaN(d.getTime())) return String(input);
    try {
      return new Intl.DateTimeFormat('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(d) + ' WIB';
    } catch (_err) {
      return String(input);
    }
  }

  function formatBytes(bytes) {
    var n = Number(bytes || 0);
    if (!n || n < 0) return '0 B';
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function getQueryParam(name) {
    try {
      return new URLSearchParams(global.location.search).get(name) || '';
    } catch (_err) {
      return '';
    }
  }

  function statusBadgeStyle(status) {
    var s = String(status || '').trim();
    var map = {
      'Disetujui': { bg: '#dcfce7', color: '#166534', border: '#86efac' },
      'Selesai': { bg: '#dcfce7', color: '#166534', border: '#86efac' },
      'Aktif': { bg: '#dcfce7', color: '#166534', border: '#86efac' },
      'Perlu Revisi': { bg: '#fef3c7', color: '#92400e', border: '#fcd34d' },
      'Sedang Ditangani': { bg: '#fef3c7', color: '#92400e', border: '#fcd34d' },
      'Ditolak': { bg: '#fee2e2', color: '#991b1b', border: '#fca5a5' },
      'Tidak Valid': { bg: '#fee2e2', color: '#991b1b', border: '#fca5a5' },
      'Nonaktif': { bg: '#fee2e2', color: '#991b1b', border: '#fca5a5' },
      'Sedang Ditinjau': { bg: '#dbeafe', color: '#1e40af', border: '#93c5fd' },
      'Diajukan': { bg: '#f1f5f9', color: '#334155', border: '#cbd5e1' },
      'Baru Masuk': { bg: '#ede9fe', color: '#5b21b6', border: '#c4b5fd' },
    };
    return map[s] || { bg: '#f1f5f9', color: '#334155', border: '#cbd5e1' };
  }

  function badgeHtml(status) {
    var st = statusBadgeStyle(status);
    return (
      '<span class="kad-badge" style="display:inline-flex;align-items:center;padding:3px 10px;' +
      'border-radius:999px;font-size:.75rem;font-weight:700;line-height:1.2;' +
      'background:' + st.bg + ';color:' + st.color + ';border:1px solid ' + st.border + ';">' +
      esc(status || '-') +
      '</span>'
    );
  }

  function ensureToastEl() {
    var el = document.getElementById('kad-toast');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'kad-toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.style.cssText =
      'position:fixed;right:16px;bottom:16px;z-index:9999;max-width:360px;' +
      'padding:12px 16px;border-radius:10px;font-size:.875rem;font-weight:600;' +
      'color:#fff;box-shadow:0 10px 25px rgba(15,23,42,.22);display:none;line-height:1.4;';
    document.body.appendChild(el);
    return el;
  }

  function toast(message, type, durationMs) {
    var el = ensureToastEl();
    var colors = {
      success: '#065f46',
      error: '#991b1b',
      warning: '#92400e',
      info: '#1e293b',
    };
    el.style.background = colors[type] || colors.info;
    el.textContent = String(message || '');
    el.style.display = 'block';
    if (_toastTimer) clearTimeout(_toastTimer);
    _toastTimer = setTimeout(function () {
      el.style.display = 'none';
    }, durationMs || 3800);
  }

  function confirmModal(opts) {
    var o = typeof opts === 'string' ? { message: opts } : (opts || {});
    return new Promise(function (resolve) {
      var overlay = document.createElement('div');
      overlay.style.cssText =
        'position:fixed;inset:0;z-index:10000;background:rgba(15,23,42,.48);' +
        'display:grid;place-items:center;padding:16px;';

      var box = document.createElement('div');
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.style.cssText =
        'width:100%;max-width:420px;background:#fff;border-radius:14px;' +
        'padding:20px 22px;box-shadow:0 20px 45px rgba(15,23,42,.25);color:#0f172a;';

      var danger = Boolean(o.danger);
      box.innerHTML =
        '<h3 style="margin:0 0 8px;font-size:1.05rem;font-weight:800;">' + esc(o.title || 'Konfirmasi') + '</h3>' +
        '<p style="margin:0 0 18px;font-size:.9rem;line-height:1.5;color:#475569;">' + esc(o.message || 'Lanjutkan tindakan ini?') + '</p>' +
        '<div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;">' +
          '<button type="button" data-role="cancel" style="padding:8px 14px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;font-weight:600;cursor:pointer;">' + esc(o.cancelText || 'Batal') + '</button>' +
          '<button type="button" data-role="ok" style="padding:8px 14px;border-radius:8px;border:none;background:' + (danger ? '#991b1b' : '#065f46') + ';color:#fff;font-weight:700;cursor:pointer;">' + esc(o.confirmText || 'Ya, Lanjutkan') + '</button>' +
        '</div>';

      overlay.appendChild(box);
      document.body.appendChild(overlay);

      function cleanup(val) {
        document.removeEventListener('keydown', onKey);
        overlay.remove();
        resolve(val);
      }

      function onKey(e) {
        if (e.key === 'Escape') cleanup(false);
      }

      document.addEventListener('keydown', onKey);
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay) cleanup(false);
      });
      box.querySelector('[data-role="cancel"]').addEventListener('click', function () { cleanup(false); });
      box.querySelector('[data-role="ok"]').addEventListener('click', function () { cleanup(true); });
      box.querySelector('[data-role="ok"]').focus();
    });
  }

  function setButtonLoading(btn, isLoading, loadingText) {
    if (!btn) return;
    if (isLoading) {
      if (!btn.dataset.origHtml) btn.dataset.origHtml = btn.innerHTML;
      btn.disabled = true;
      btn.setAttribute('aria-busy', 'true');
      btn.textContent = loadingText || 'Memproses...';
    } else {
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
      if (btn.dataset.origHtml) {
        btn.innerHTML = btn.dataset.origHtml;
        delete btn.dataset.origHtml;
      }
    }
  }

  function copyText(text, successMsg) {
    var val = String(text || '');
    if (!val) return Promise.resolve(false);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(val).then(function () {
        if (successMsg !== false) toast(successMsg || 'Berhasil disalin.', 'success', 2200);
        return true;
      }).catch(function () {
        return fallbackCopy(val, successMsg);
      });
    }
    return Promise.resolve(fallbackCopy(val, successMsg));
  }

  function fallbackCopy(val, successMsg) {
    try {
      var ta = document.createElement('textarea');
      ta.value = val;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      if (ok && successMsg !== false) toast(successMsg || 'Berhasil disalin.', 'success', 2200);
      return ok;
    } catch (_err) {
      return false;
    }
  }

  /**
   * Memvalidasi ukuran & magic bytes "%PDF" sebelum mengirim base64 ke backend GAS.
   */
  function readPdfAsBase64(file) {
    var maxBytes = global.APP_CONFIG.MAX_PDF_BYTES;
    return new Promise(function (resolve, reject) {
      if (!file) {
        reject(new Error('Pilih file PDF terlebih dahulu.'));
        return;
      }
      if (file.size < 5) {
        reject(new Error('File PDF terlalu kecil atau kosong.'));
        return;
      }
      if (file.size > maxBytes) {
        reject(new Error('Ukuran file PDF maksimal ' + formatBytes(maxBytes) + '.'));
        return;
      }

      var headerReader = new FileReader();
      headerReader.onerror = function () { reject(new Error('Gagal membaca file PDF.')); };
      headerReader.onload = function () {
        var view = new Uint8Array(headerReader.result || new ArrayBuffer(0));
        var isPdf = view.length >= 4 &&
          view[0] === 0x25 && view[1] === 0x50 && view[2] === 0x44 && view[3] === 0x46;
        if (!isPdf) {
          reject(new Error('Berkas yang dipilih bukan file PDF asli.'));
          return;
        }

        var dataReader = new FileReader();
        dataReader.onerror = function () { reject(new Error('Gagal mengonversi file PDF.')); };
        dataReader.onload = function () {
          var raw = String(dataReader.result || '');
          var idx = raw.indexOf('base64,');
          resolve({
            filename: file.name || 'surat_permohonan.pdf',
            size_bytes: file.size,
            base64: idx !== -1 ? raw.slice(idx + 7) : raw,
          });
        };
        dataReader.readAsDataURL(file);
      };
      headerReader.readAsArrayBuffer(file.slice(0, 8));
    });
  }

  function base64ToBlob(base64, mimeType) {
    var clean = String(base64 || '').replace(/\s+/g, '');
    var idx = clean.indexOf('base64,');
    if (idx !== -1) clean = clean.slice(idx + 7);
    var binary = atob(clean);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeType || 'application/pdf' });
  }

  function openBase64Preview(base64, mimeType) {
    var blob = base64ToBlob(base64, mimeType || 'application/pdf');
    var url = URL.createObjectURL(blob);
    var win = global.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(function () {
      try { URL.revokeObjectURL(url); } catch (_err) {}
    }, 60000);
    return { url: url, blocked: !win };
  }

  global.UI = {
    toBool: toBool,
    esc: esc,
    safeUrl: safeUrl,
    sanitizeNextPage: sanitizeNextPage,
    normalizeWa: normalizeWa,
    buildWaUrl: buildWaUrl,
    formatDateIndo: formatDateIndo,
    formatDateTimeIndo: formatDateTimeIndo,
    formatBytes: formatBytes,
    getQueryParam: getQueryParam,
    statusBadgeStyle: statusBadgeStyle,
    badgeHtml: badgeHtml,
    toast: toast,
    confirm: confirmModal,
    setButtonLoading: setButtonLoading,
    copyText: copyText,
    readPdfAsBase64: readPdfAsBase64,
    base64ToBlob: base64ToBlob,
    openBase64Preview: openBase64Preview,
  };
})(window);