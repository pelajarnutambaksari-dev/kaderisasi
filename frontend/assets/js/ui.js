/**
 * ui.js
 * Komponen UI, ikon SVG, formatter, modal, toast, dan helper aman (anti-XSS)
 * Portal Kaderisasi PC IPNU IPPNU Kota Surabaya.
 */
(function () {
  'use strict';

  const ICONS = {
    alert: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    arrowLeft: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
    bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    checkCircle: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
    external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
    globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    history: '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>',
    home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    mail: '<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>',
    mapPin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    megaphone: '<path d="M3 11l18-5v12L3 13v-2z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    menu: '<line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>',
    message: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  };

  function esc(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(url) {
    const s = String(url || '').trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s) || /^blob:/i.test(s)) return s;
    return '';
  }

  function icon(name, size) {
    const sz = size || 18;
    const body = ICONS[name] || ICONS.file;
    return (
      '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ' +
      'aria-hidden="true">' + body + '</svg>'
    );
  }

  function brandShield(size) {
    const sz = size || 24;
    return (
      '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 64 64" fill="none" aria-hidden="true">' +
      '<path d="M32 10L50 20V37C50 47 42 54 32 58C22 54 14 47 14 37V20L32 10Z" ' +
      'stroke="#FDE68A" stroke-width="3.6" stroke-linejoin="round" fill="rgba(16,185,129,0.22)"/>' +
      '<path d="M24 33L30 39L41 26" stroke="#A7F3D0" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg>'
    );
  }

  // ── Formatter Tanggal & Ukuran File ───────────────────────────────────────
  const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  function parseYmd(str) {
    const m = String(str || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
  }

  function formatDate(str) {
    if (!str) return '-';
    const p = parseYmd(str);
    if (p) {
      return p.d + ' ' + (MONTHS_ID[p.m - 1] || '') + ' ' + p.y;
    }
    const dt = new Date(str);
    if (isNaN(dt.getTime())) return String(str);
    return dt.getDate() + ' ' + MONTHS_ID[dt.getMonth()] + ' ' + dt.getFullYear();
  }

  function formatDateRange(start, end) {
    if (!start) return '-';
    if (!end || start === end) return formatDate(start);
    const a = parseYmd(start);
    const b = parseYmd(end);
    if (a && b && a.y === b.y && a.m === b.m) {
      return a.d + '–' + b.d + ' ' + (MONTHS_ID[a.m - 1] || '') + ' ' + a.y;
    }
    return formatDate(start) + ' – ' + formatDate(end);
  }

  function formatDateTime(str) {
    if (!str) return '-';
    const dt = new Date(str);
    if (isNaN(dt.getTime())) return String(str);
    const hh = String(dt.getHours()).padStart(2, '0');
    const mm = String(dt.getMinutes()).padStart(2, '0');
    return dt.getDate() + ' ' + MONTHS_ID[dt.getMonth()] + ' ' + dt.getFullYear() + ', ' + hh + ':' + mm;
  }

  function formatBytes(bytes) {
    const n = Number(bytes) || 0;
    if (n <= 0) return '0 B';
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / (1024 * 1024)).toFixed(2) + ' MB';
  }

  // ── Badges & Pills ────────────────────────────────────────────────────────
  function statusBadge(status) {
    const s = String(status || '').trim();
    const map = {
      'Diajukan': 'badge-diajukan',
      'Sedang Ditinjau': 'badge-ditinjau',
      'Perlu Revisi': 'badge-revisi',
      'Disetujui': 'badge-disetujui',
      'Ditolak': 'badge-ditolak',
      'Baru Masuk': 'badge-baru',
      'Sedang Ditangani': 'badge-ditangani',
      'Selesai': 'badge-selesai',
      'Tidak Valid': 'badge-invalid',
      'Aktif': 'badge-aktif',
      'Nonaktif': 'badge-nonaktif',
    };
    const cls = map[s] || 'badge-diajukan';
    return '<span class="badge ' + cls + '"><span class="badge-dot" aria-hidden="true"></span>' + esc(s || '-') + '</span>';
  }

  function jenjangPill(jenjang) {
    const j = String(jenjang || '').toUpperCase();
    const cls = j === 'LAKMUD' ? 'pill-lakmud' : 'pill-makesta';
    return '<span class="badge ' + cls + '">' + esc(j || '-') + '</span>';
  }

  function banomPill(banom) {
    return '<span class="badge pill-banom">' + esc(banom || '-') + '</span>';
  }

  // ── Button Loading Helper ─────────────────────────────────────────────────
  function setBtnLoading(btn, loading, loadingText) {
    if (!btn) return;
    if (loading) {
      if (!btn.dataset.origHtml) btn.dataset.origHtml = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner" aria-hidden="true"></span> ' + esc(loadingText || 'Memproses...');
    } else {
      btn.disabled = false;
      if (btn.dataset.origHtml) {
        btn.innerHTML = btn.dataset.origHtml;
        delete btn.dataset.origHtml;
      }
    }
  }

  // ── Toast Notification ────────────────────────────────────────────────────
  function toast(message, type, duration) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const kind = type || 'info';
    const ms = typeof duration === 'number' ? duration : 3500;

    const el = document.createElement('div');
    el.className = 'toast toast-' + kind;
    el.setAttribute('role', 'status');
    el.innerHTML =
      '<span>' + esc(message) + '</span>' +
      '<button type="button" class="toast-close" aria-label="Tutup">' + icon('x', 15) + '</button>';

    const remove = function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    };
    el.querySelector('.toast-close').addEventListener('click', remove);
    root.appendChild(el);

    if (ms > 0) setTimeout(remove, ms);
  }

  // ── Modal Dialog ──────────────────────────────────────────────────────────
  function modal(opts) {
    const root = document.getElementById('modal-root');
    if (!root) return null;

    const o = opts || {};
    const sizeCls = o.size === 'lg' ? ' modal-lg' : o.size === 'sm' ? ' modal-sm' : '';
    const closeOnBackdrop = o.closeOnBackdrop !== false;

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.innerHTML =
      '<div class="modal-dialog' + sizeCls + '">' +
        '<div class="modal-header">' +
          '<h3>' + esc(o.title || '') + '</h3>' +
          '<button type="button" class="btn btn-ghost btn-icon" data-modal-close aria-label="Tutup dialog">' + icon('x', 18) + '</button>' +
        '</div>' +
        '<div class="modal-body">' + (o.bodyHtml || '') + '</div>' +
        (o.footerHtml ? '<div class="modal-footer">' + o.footerHtml + '</div>' : '') +
      '</div>';

    let closed = false;
    const close = function () {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey);
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
      if (typeof o.onClose === 'function') o.onClose();
    };

    const onKey = function (e) {
      if (e.key === 'Escape' && closeOnBackdrop) close();
    };

    backdrop.querySelectorAll('[data-modal-close]').forEach(function (btn) {
      btn.addEventListener('click', close);
    });
    if (closeOnBackdrop) {
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) close();
      });
    }
    document.addEventListener('keydown', onKey);

    root.appendChild(backdrop);
    if (typeof o.onMount === 'function') o.onMount(backdrop, close);
    return { el: backdrop, close: close };
  }

  function confirm(opts) {
    const o = opts || {};
    return new Promise(function (resolve) {
      let settled = false;
      const done = function (val) {
        if (settled) return;
        settled = true;
        resolve(val);
      };

      modal({
        title: o.title || 'Konfirmasi',
        size: 'sm',
        bodyHtml: '<p class="text-sm text-muted" style="line-height:1.6;">' + esc(o.message || 'Apakah Anda yakin?') + '</p>',
        footerHtml:
          '<button type="button" class="btn btn-outline" data-modal-close>' + esc(o.cancelText || 'Batal') + '</button>' +
          '<button type="button" class="btn ' + (o.danger ? 'btn-danger' : 'btn-primary') + '" id="btn-confirm-ok">' + esc(o.confirmText || 'Ya') + '</button>',
        onMount: function (el, close) {
          el.querySelector('#btn-confirm-ok').addEventListener('click', function () {
            done(true);
            close();
          });
        },
        onClose: function () {
          done(false);
        },
      });
    });
  }

  // ── Clipboard & File Helper ───────────────────────────────────────────────
  async function copyText(text, label) {
    const val = String(text || '');
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(val);
      } else {
        const ta = document.createElement('textarea');
        ta.value = val;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      toast((label || 'Teks') + ' berhasil disalin.', 'success', 2400);
    } catch (e) {
      toast('Gagal menyalin otomatis. Silakan salin manual.', 'warning', 3000);
    }
  }

  function readFileAsBase64(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () {
        const result = String(reader.result || '');
        const idx = result.indexOf(',');
        const base64 = idx >= 0 ? result.slice(idx + 1) : result;
        resolve({
          base64: base64,
          name: file.name || 'surat.pdf',
          size: file.size || 0,
          type: file.type || 'application/pdf',
        });
      };
      reader.onerror = function () {
        reject(new Error('Gagal membaca file dari perangkat.'));
      };
      reader.readAsDataURL(file);
    });
  }

  // ── Skeleton & Empty State ────────────────────────────────────────────────
  function skeletonRows(count) {
    const n = count || 4;
    let html = '<div class="card">';
    for (let i = 0; i < n; i++) {
      const w = i % 2 === 0 ? '92%' : '74%';
      html += '<div class="skeleton skeleton-line" style="width:' + w + ';' + (i === n - 1 ? 'margin-bottom:0;' : '') + '"></div>';
    }
    html += '</div>';
    return html;
  }

  function skeletonCards(count) {
    const n = count || 3;
    let html = '<div class="grid-3">';
    for (let i = 0; i < n; i++) {
      html += '<div class="skeleton skeleton-card"></div>';
    }
    html += '</div>';
    return html;
  }

  function emptyState(iconName, title, desc, actionHtml) {
    return (
      '<div class="empty-state">' +
        '<div class="empty-icon">' + icon(iconName || 'inbox', 24) + '</div>' +
        '<h3>' + esc(title || 'Belum Ada Data') + '</h3>' +
        (desc ? '<p>' + esc(desc) + '</p>' : '') +
        (actionHtml ? '<div class="mt-4">' + actionHtml + '</div>' : '') +
      '</div>'
    );
  }

  window.UI = {
    esc,
    safeUrl,
    icon,
    brandShield,
    formatDate,
    formatDateRange,
    formatDateTime,
    formatBytes,
    statusBadge,
    jenjangPill,
    banomPill,
    setBtnLoading,
    toast,
    modal,
    confirm,
    copyText,
    readFileAsBase64,
    skeletonRows,
    skeletonCards,
    emptyState,
  };
})();