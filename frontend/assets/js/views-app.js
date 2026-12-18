/**
 * views-app.js
 * Seluruh tampilan terautentikasi (Dashboard PAC & Panel Admin PC)
 * Portal Kaderisasi PC IPNU IPPNU Kota Surabaya.
 */
(function () {
  const STATUS_PENGAJUAN = [
    'Diajukan',
    'Sedang Ditinjau',
    'Perlu Revisi',
    'Disetujui',
    'Ditolak',
  ];

  const STATUS_PENGADUAN = [
    'Baru Masuk',
    'Sedang Ditangani',
    'Selesai',
    'Tidak Valid',
  ];

  const PGJ_FILTER = { q: '', status: '', jenjang: '', banom: '' };
  const ADU_FILTER = { q: '', status: '' };
  const USR_FILTER = { q: '', role: '', status: '' };

  let _renderToken = 0;

  function nextRenderToken() {
    _renderToken += 1;
    return _renderToken;
  }

  function isAlive(container, token) {
    return container && container.isConnected && token === _renderToken;
  }

  function isAdminUser(ctx) {
    return Boolean(ctx && ctx.state && ctx.state.user && ctx.state.user.role === 'admin_pc');
  }

  function getTodayLocal(ctx) {
    if (ctx && ctx.state && ctx.state.publicData && ctx.state.publicData.server_date) {
      return ctx.state.publicData.server_date;
    }
    const d = new Date();
    return (
      d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0')
    );
  }

  function isGoogleDriveUrl(url) {
    const s = String(url || '').trim();
    return /^https:\/\/(drive|docs)\.google\.com\/[^\s]+$/i.test(s);
  }

  function isGoogleFormUrl(url) {
    const s = String(url || '').trim();
    return /^https:\/\/(forms\.gle\/[^\s]+|docs\.google\.com\/forms\/[^\s]+)$/i.test(s);
  }

  function generateClientPassword(len) {
    const length = Math.max(10, len || 12);
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
    const arr = new Uint8Array(length);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < length; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    let out = '';
    for (let i = 0; i < length; i++) out += chars.charAt(arr[i] % chars.length);
    return out;
  }

  async function verifyPdfSignature(file) {
    if (!file) return false;
    if (!/\.pdf$/i.test(file.name || '') && file.type !== 'application/pdf') return false;
    if (file.size <= 0 || file.size > window.APP_CONFIG.MAX_PDF_BYTES) return false;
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
    container.innerHTML =
      '<div class="card">' +
        '<div class="callout callout-danger">' +
          UI.icon('alert', 18) +
          '<div><strong>Gagal memuat data</strong><div class="mt-2" style="margin-top:4px;">' + UI.esc(message) + '</div></div>' +
        '</div>' +
        (onRetry
          ? '<div class="mt-4"><button type="button" class="btn btn-outline btn-sm" id="btn-view-retry">' + UI.icon('refresh', 15) + ' Coba Lagi</button></div>'
          : '') +
      '</div>';
    if (onRetry) {
      const btn = container.querySelector('#btn-view-retry');
      if (btn) btn.addEventListener('click', onRetry);
    }
  }

  function renderStepper(status) {
    if (status === 'Ditolak') {
      return (
        '<div class="stepper" aria-label="Tahapan Status">' +
          '<div class="step-item done"><div class="step-dot">' + UI.icon('check', 13) + '</div><div class="step-lbl">Diajukan</div></div>' +
          '<div class="step-item done"><div class="step-dot">' + UI.icon('check', 13) + '</div><div class="step-lbl">Sedang Ditinjau</div></div>' +
          '<div class="step-item rejected"><div class="step-dot">' + UI.icon('x', 13) + '</div><div class="step-lbl">Ditolak</div></div>' +
        '</div>'
      );
    }
    if (status === 'Perlu Revisi') {
      return (
        '<div class="stepper" aria-label="Tahapan Status">' +
          '<div class="step-item done"><div class="step-dot">' + UI.icon('check', 13) + '</div><div class="step-lbl">Diajukan</div></div>' +
          '<div class="step-item done"><div class="step-dot">' + UI.icon('check', 13) + '</div><div class="step-lbl">Ditinjau</div></div>' +
          '<div class="step-item current"><div class="step-dot">!</div><div class="step-lbl">Perlu Revisi</div></div>' +
          '<div class="step-item"><div class="step-dot">4</div><div class="step-lbl">Disetujui</div></div>' +
        '</div>'
      );
    }
    const idx = status === 'Disetujui' ? 2 : status === 'Sedang Ditinjau' ? 1 : 0;
    const steps = ['Diajukan', 'Sedang Ditinjau', 'Disetujui'];
    return (
      '<div class="stepper" aria-label="Tahapan Status">' +
        steps.map(function (lbl, i) {
          const cls = i < idx ? 'done' : i === idx ? (idx === 2 ? 'done' : 'current') : '';
          const dot = i < idx || (i === 2 && idx === 2) ? UI.icon('check', 13) : String(i + 1);
          return '<div class="step-item ' + cls + '"><div class="step-dot">' + dot + '</div><div class="step-lbl">' + UI.esc(lbl) + '</div></div>';
        }).join('') +
      '</div>'
    );
  }

  function renderPengajuanListItems(rows, isAdmin) {
    const tableHtml =
      '<div class="card card-flush hide-mobile">' +
        '<div class="table-wrap">' +
          '<table class="data-table">' +
            '<thead><tr>' +
              '<th>Kode Tiket</th>' +
              (isAdmin ? '<th>PAC Pengusul</th>' : '') +
              '<th>Jenjang / Banom</th>' +
              '<th>Tanggal Acara</th>' +
              '<th>Status</th>' +
              '<th>Diperbarui</th>' +
              '<th style="text-align:right;">Aksi</th>' +
            '</tr></thead>' +
            '<tbody>' +
              rows.map(function (r) {
                return (
                  '<tr>' +
                    '<td><span class="mono font-bold" style="color:var(--emerald-900);">' + UI.esc(r.kode_tiket) + '</span><div class="text-xs text-subtle">' + UI.esc(r.no_surat) + '</div></td>' +
                    (isAdmin ? '<td><div class="font-semibold">' + UI.esc(r.nama_pac) + '</div><div class="text-xs text-subtle break-word">' + UI.esc(r.lokasi) + '</div></td>' : '') +
                    '<td><div class="flex flex-wrap gap-2">' + UI.jenjangPill(r.jenjang) + UI.banomPill(r.banom) + '</div></td>' +
                    '<td><div class="text-sm">' + UI.esc(UI.formatDateRange(r.tgl_mulai, r.tgl_selesai)) + '</div>' +
                      (!isAdmin ? '<div class="text-xs text-subtle break-word">' + UI.esc(r.lokasi) + '</div>' : '') +
                    '</td>' +
                    '<td>' + UI.statusBadge(r.status) + '</td>' +
                    '<td class="text-xs text-subtle" style="white-space:nowrap;">' + UI.esc(UI.formatDateTime(r.updated_at || r.created_at)) + '</td>' +
                    '<td style="text-align:right;"><button type="button" class="btn btn-outline btn-sm" data-open-pgj="' + UI.esc(r.kode_tiket) + '">' + (isAdmin ? 'Tinjau' : 'Detail') + '</button></td>' +
                  '</tr>'
                );
              }).join('') +
            '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>';

    const mobileHtml =
      '<div class="show-mobile">' +
        '<div style="display:flex;flex-direction:column;gap:10px;">' +
          rows.map(function (r) {
            return (
              '<div class="ticket-card" role="button" tabindex="0" data-open-pgj="' + UI.esc(r.kode_tiket) + '">' +
                '<div class="flex items-center justify-between gap-2">' +
                  '<span class="mono font-bold" style="color:var(--emerald-900);font-size:0.88rem;">' + UI.esc(r.kode_tiket) + '</span>' +
                  UI.statusBadge(r.status) +
                '</div>' +
                '<div class="flex flex-wrap items-center gap-2">' +
                  UI.jenjangPill(r.jenjang) + UI.banomPill(r.banom) +
                  (isAdmin ? '<span class="text-sm font-semibold">' + UI.esc(r.nama_pac) + '</span>' : '') +
                '</div>' +
                '<div class="text-xs text-muted">' + UI.esc(UI.formatDateRange(r.tgl_mulai, r.tgl_selesai)) + ' &bull; ' + UI.esc(r.lokasi) + '</div>' +
                '<div class="text-xs text-subtle">No. Surat: ' + UI.esc(r.no_surat) + '</div>' +
              '</div>'
            );
          }).join('') +
        '</div>' +
      '</div>';

    return tableHtml + mobileHtml;
  }

  function bindOpenPengajuan(container, ctx, isAdmin) {
    const route = isAdmin ? 'admin-detail' : 'pac-detail';
    container.querySelectorAll('[data-open-pgj]').forEach(function (el) {
      const open = function () {
        ctx.navigate(route, { ref: el.dataset.openPgj });
      };
      el.addEventListener('click', open);
      if (el.getAttribute('role') === 'button') {
        el.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            open();
          }
        });
      }
    });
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
      const len = binStr.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) bytes[i] = binStr.charCodeAt(i);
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
              (driveUrl
                ? '<a class="btn btn-outline btn-sm" href="' + UI.esc(driveUrl) + '" target="_blank" rel="noopener noreferrer">Drive ' + UI.icon('external', 14) + '</a>'
                : '') +
            '</div>' +
          '</div>' +
          '<iframe class="pdf-preview-frame" title="Pratinjau PDF Surat Permohonan" src="' + UI.esc(blobUrl) + '"></iframe>' +
          '<p class="hint mt-2">Jika pratinjau PDF tidak muncul di browser HP Anda, gunakan tombol <strong>Unduh PDF</strong> atau <strong>Drive</strong> di atas.</p>',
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

  function showGeneratedPasswordModal(title, email, password, namaPac) {
    UI.modal({
      title: title || 'Kredensial Akun',
      size: 'sm',
      closeOnBackdrop: false,
      bodyHtml:
        '<div class="callout callout-gold mb-3">' +
          UI.icon('lock', 17) +
          '<div>Simpan dan kirimkan kredensial ini secara privat kepada pengurus <strong>' + UI.esc(namaPac || '') + '</strong>. Password hanya ditampilkan <strong>satu kali</strong>.</div>' +
        '</div>' +
        '<div class="detail-grid" style="grid-template-columns:1fr;">' +
          '<div class="detail-kv"><div class="detail-k">Email Login</div><div class="detail-v mono">' + UI.esc(email) + '</div></div>' +
          '<div class="detail-kv"><div class="detail-k">Password Baru</div><div class="detail-v mono" style="font-size:1.15rem;color:var(--emerald-900);letter-spacing:0.04em;">' + UI.esc(password) + '</div></div>' +
        '</div>',
      footerHtml:
        '<button type="button" class="btn btn-primary" id="btn-copy-gen-cred">' + UI.icon('copy', 15) + ' Salin Kredensial</button>' +
        '<button type="button" class="btn btn-outline" data-modal-close>Saya Sudah Simpan</button>',
      onMount: function (el) {
        el.querySelector('#btn-copy-gen-cred').addEventListener('click', function () {
          UI.copyText(
            'Portal Kaderisasi PC IPNU IPPNU Kota Surabaya\n' +
            'Akun: ' + (namaPac || '') + '\n' +
            'Email: ' + email + '\n' +
            'Password: ' + password,
            'Kredensial login'
          );
        });
      },
    });
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 1. DASHBOARD PAC
  // ──────────────────────────────────────────────────────────────────────────
  async function renderPacDashboard(container, ctx) {
    const token = nextRenderToken();
    const user = ctx.state.user || {};

    container.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1>Selamat Datang, ' + UI.esc(user.nama_pac || 'PAC') + '</h1>' +
          '<p class="page-head-sub">Pantau status pengajuan MAKESTA &amp; LAKMUD serta akses cepat pedoman resmi kaderisasi.</p>' +
        '</div>' +
        '<button type="button" class="btn btn-primary" id="pac-dash-new">' + UI.icon('plus', 16) + ' Pengajuan Baru</button>' +
      '</div>' +
      UI.skeletonRows(5);

    container.querySelector('#pac-dash-new').addEventListener('click', function () {
      ctx.navigate('pac-pengajuan-baru');
    });

    try {
      const data = await API.call('dashboard.summary');
      if (!isAlive(container, token)) return;
      ctx.setUnreadNotif(data.unread_notif || 0);

      const c = data.counts || {};
      const recent = data.recent_pengajuan || [];
      const waWasek = data.wa_wasek_nomor
        ? 'https://wa.me/' + encodeURIComponent(data.wa_wasek_nomor)
        : '';
      const waWaka = data.wa_waka_nomor
        ? 'https://wa.me/' + encodeURIComponent(data.wa_waka_nomor)
        : '';

      container.innerHTML =
        '<div class="page-head">' +
          '<div>' +
            '<h1>Selamat Datang, ' + UI.esc(user.nama_pac || 'PAC') + '</h1>' +
            '<p class="page-head-sub">Pantau status pengajuan MAKESTA &amp; LAKMUD serta akses cepat pedoman resmi kaderisasi.</p>' +
          '</div>' +
          '<button type="button" class="btn btn-primary" id="pac-dash-new">' + UI.icon('plus', 16) + ' Pengajuan Baru</button>' +
        '</div>' +

        (data.pengumuman_dashboard
          ? '<div class="callout callout-emerald mb-4">' +
              UI.icon('megaphone', 18) +
              '<div><strong>Informasi PC Kaderisasi</strong><div style="margin-top:3px;white-space:pre-line;">' + UI.esc(data.pengumuman_dashboard) + '</div></div>' +
            '</div>'
          : '') +

        '<div class="grid-5 mb-4">' +
          '<div class="stat-card"><div class="stat-lbl">Total Pengajuan</div><div class="stat-val">' + UI.esc(c.total || 0) + '</div><div class="stat-sub">Semua periode</div></div>' +
          '<div class="stat-card stat-slate"><div class="stat-lbl">Diajukan</div><div class="stat-val">' + UI.esc(c.diajukan || 0) + '</div><div class="stat-sub">Menunggu tinjauan</div></div>' +
          '<div class="stat-card stat-info"><div class="stat-lbl">Sedang Ditinjau</div><div class="stat-val">' + UI.esc(c.ditinjau || 0) + '</div><div class="stat-sub">Verifikasi PC</div></div>' +
          '<div class="stat-card stat-gold"><div class="stat-lbl">Perlu Revisi</div><div class="stat-val">' + UI.esc(c.revisi || 0) + '</div><div class="stat-sub">Segera perbaiki</div></div>' +
          '<div class="stat-card stat-success"><div class="stat-lbl">Disetujui</div><div class="stat-val">' + UI.esc(c.disetujui || 0) + '</div><div class="stat-sub">' + UI.esc(c.ditolak || 0) + ' ditolak</div></div>' +
        '</div>' +

        '<div class="grid-2 mb-4">' +
          '<div class="card card-compact">' +
            '<h3 style="font-size:0.95rem;font-weight:700;margin-bottom:10px;">Pintasan Cepat</h3>' +
            '<div class="action-row">' +
              '<button type="button" class="btn btn-primary btn-sm" data-go="pac-pengajuan-baru">' + UI.icon('send', 15) + ' Ajukan Kegiatan</button>' +
              '<button type="button" class="btn btn-outline btn-sm" data-go="pac-pengajuan">' + UI.icon('list', 15) + ' Semua Pengajuan</button>' +
              '<button type="button" class="btn btn-outline btn-sm" data-go="pedoman">' + UI.icon('folder', 15) + ' Contoh Berkas</button>' +
              '<button type="button" class="btn btn-outline btn-sm" data-go="pac-profil">' + UI.icon('user', 15) + ' Profil PAC</button>' +
            '</div>' +
          '</div>' +
          '<div class="card card-compact">' +
            '<h3 style="font-size:0.95rem;font-weight:700;margin-bottom:6px;">Narahubung Kaderisasi PC</h3>' +
            '<p class="text-xs text-muted mb-3">Gunakan tautan WhatsApp ini untuk koordinasi atau konfirmasi berkas pengajuan.</p>' +
            '<div class="action-row">' +
              (waWasek
                ? '<a class="btn btn-wa btn-sm" href="' + UI.esc(waWasek) + '" target="_blank" rel="noopener noreferrer">' + UI.icon('message', 15) + ' ' + UI.esc(data.wa_wasek_nama || 'Wasek 2 PC') + '</a>'
                : '') +
              (waWaka
                ? '<a class="btn btn-outline btn-sm" href="' + UI.esc(waWaka) + '" target="_blank" rel="noopener noreferrer">' + UI.icon('message', 15) + ' ' + UI.esc(data.wa_waka_nama || 'Waka 2 PC') + '</a>'
                : '') +
              (!waWasek && !waWaka
                ? '<span class="text-xs text-subtle">Nomor WA PC belum diatur oleh Admin.</span>'
                : '') +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="section-title-row">' +
          '<h3>' + UI.icon('history', 17) + ' Pengajuan Terbaru</h3>' +
          (recent.length ? '<button type="button" class="btn btn-ghost btn-sm" data-go="pac-pengajuan">Lihat Semua</button>' : '') +
        '</div>' +
        (recent.length
          ? renderPengajuanListItems(recent, false)
          : UI.emptyState(
              'send',
              'Belum Ada Pengajuan',
              'Siapkan folder Google Drive berkas dan surat permohonan PDF, lalu kirim pengajuan MAKESTA atau LAKMUD pertama Anda.',
              '<button type="button" class="btn btn-primary btn-sm" data-go="pac-pengajuan-baru">' + UI.icon('plus', 15) + ' Buat Pengajuan Baru</button>'
            ));

      container.querySelector('#pac-dash-new').addEventListener('click', function () {
        ctx.navigate('pac-pengajuan-baru');
      });
      container.querySelectorAll('[data-go]').forEach(function (btn) {
        btn.addEventListener('click', function () { ctx.navigate(btn.dataset.go); });
      });
      bindOpenPengajuan(container, ctx, false);
    } catch (err) {
      if (!isAlive(container, token)) return;
      renderErrorBox(container, err.message, function () { renderPacDashboard(container, ctx); });
    }
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 2. DAFTAR PENGAJUAN (DIPAKAI OLEH PAC & ADMIN PC)
  // ──────────────────────────────────────────────────────────────────────────
  async function renderPengajuanList(container, ctx) {
    const token = nextRenderToken();
    const isAdmin = isAdminUser(ctx);

    container.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1>' + (isAdmin ? 'Verifikasi Pengajuan' : 'Pengajuan MAKESTA &amp; LAKMUD') + '</h1>' +
          '<p class="page-head-sub">' +
            (isAdmin
              ? 'Tinjau berkas Google Drive &amp; surat permohonan PDF dari PAC se-Kota Surabaya, perbarui status, dan terbitkan ke Agenda Publik.'
              : 'Daftar seluruh pengajuan pelaksanaan kaderisasi milik PAC Anda beserta status verifikasi dan catatan revisi.') +
          '</p>' +
        '</div>' +
        '<div class="action-row">' +
          '<button type="button" class="btn btn-outline btn-sm" id="pgj-refresh">' + UI.icon('refresh', 15) + ' Segarkan</button>' +
          (!isAdmin
            ? '<button type="button" class="btn btn-primary btn-sm" id="pgj-new-btn">' + UI.icon('plus', 15) + ' Pengajuan Baru</button>'
            : '') +
        '</div>' +
      '</div>' +

      '<div class="filter-bar">' +
        '<div class="search-wrap">' +
          UI.icon('search', 16) +
          '<input type="search" class="input" id="pgj-search" placeholder="' + (isAdmin ? 'Cari tiket, PAC, no. surat, atau lokasi...' : 'Cari kode tiket, no. surat, atau lokasi...') + '" value="' + UI.esc(PGJ_FILTER.q) + '" />' +
        '</div>' +
        '<select class="select" id="pgj-jenjang" style="width:auto;min-width:140px;" aria-label="Filter Jenjang">' +
          '<option value="">Semua Jenjang</option>' +
          '<option value="MAKESTA"' + (PGJ_FILTER.jenjang === 'MAKESTA' ? ' selected' : '') + '>MAKESTA</option>' +
          '<option value="LAKMUD"' + (PGJ_FILTER.jenjang === 'LAKMUD' ? ' selected' : '') + '>LAKMUD</option>' +
        '</select>' +
        '<select class="select" id="pgj-banom" style="width:auto;min-width:140px;" aria-label="Filter Banom">' +
          '<option value="">Semua Banom</option>' +
          '<option value="IPNU"' + (PGJ_FILTER.banom === 'IPNU' ? ' selected' : '') + '>IPNU</option>' +
          '<option value="IPPNU"' + (PGJ_FILTER.banom === 'IPPNU' ? ' selected' : '') + '>IPPNU</option>' +
          '<option value="Bersama"' + (PGJ_FILTER.banom === 'Bersama' ? ' selected' : '') + '>Bersama</option>' +
        '</select>' +
        '<select class="select" id="pgj-status" style="width:auto;min-width:165px;" aria-label="Filter Status">' +
          '<option value="">Semua Status</option>' +
          STATUS_PENGAJUAN.map(function (st) {
            return '<option value="' + UI.esc(st) + '"' + (PGJ_FILTER.status === st ? ' selected' : '') + '>' + UI.esc(st) + '</option>';
          }).join('') +
        '</select>' +
      '</div>' +

      '<div id="pgj-list-mount">' + UI.skeletonRows(5) + '</div>';

    if (!isAdmin) {
      container.querySelector('#pgj-new-btn').addEventListener('click', function () {
        ctx.navigate('pac-pengajuan-baru');
      });
    }
    container.querySelector('#pgj-refresh').addEventListener('click', function () {
      renderPengajuanList(container, ctx);
    });

    try {
      const data = await API.call('pengajuan.list', {});
      if (!isAlive(container, token)) return;
      const allRows = (data && data.pengajuan) || [];

      const draw = function () {
        const mount = container.querySelector('#pgj-list-mount');
        if (!mount) return;
        const q = PGJ_FILTER.q.trim().toLowerCase();
        const filtered = allRows.filter(function (r) {
          if (PGJ_FILTER.status && r.status !== PGJ_FILTER.status) return false;
          if (PGJ_FILTER.jenjang && r.jenjang !== PGJ_FILTER.jenjang) return false;
          if (PGJ_FILTER.banom && r.banom !== PGJ_FILTER.banom) return false;
          if (q) {
            const hay = (r.kode_tiket + ' ' + r.nama_pac + ' ' + r.no_surat + ' ' + r.lokasi + ' ' + r.jenjang + ' ' + r.banom).toLowerCase();
            if (hay.indexOf(q) === -1) return false;
          }
          return true;
        });

        if (!allRows.length) {
          mount.innerHTML = UI.emptyState(
            'inbox',
            isAdmin ? 'Belum Ada Pengajuan Masuk' : 'Belum Ada Pengajuan',
            isAdmin
              ? 'Pengajuan MAKESTA atau LAKMUD dari PAC akan muncul otomatis di daftar ini.'
              : 'Klik tombol "Pengajuan Baru" untuk mulai mengusulkan jadwal kegiatan kaderisasi.',
            !isAdmin
              ? '<button type="button" class="btn btn-primary btn-sm" id="empty-new-pgj">' + UI.icon('plus', 15) + ' Pengajuan Baru</button>'
              : ''
          );
          const emptyBtn = mount.querySelector('#empty-new-pgj');
          if (emptyBtn) emptyBtn.addEventListener('click', function () { ctx.navigate('pac-pengajuan-baru'); });
          return;
        }

        if (!filtered.length) {
          mount.innerHTML = UI.emptyState(
            'search',
            'Tidak Ada Pengajuan yang Cocok',
            'Ubah filter status, jenjang, banom, atau kata kunci pencarian Anda.'
          );
          return;
        }

        mount.innerHTML = renderPengajuanListItems(filtered, isAdmin);
        bindOpenPengajuan(mount, ctx, isAdmin);
      };

      draw();

      container.querySelector('#pgj-search').addEventListener('input', function (e) {
        PGJ_FILTER.q = e.target.value;
        draw();
      });
      container.querySelector('#pgj-jenjang').addEventListener('change', function (e) {
        PGJ_FILTER.jenjang = e.target.value;
        draw();
      });
      container.querySelector('#pgj-banom').addEventListener('change', function (e) {
        PGJ_FILTER.banom = e.target.value;
        draw();
      });
      container.querySelector('#pgj-status').addEventListener('change', function (e) {
        PGJ_FILTER.status = e.target.value;
        draw();
      });
    } catch (err) {
      if (!isAlive(container, token)) return;
      renderErrorBox(container.querySelector('#pgj-list-mount'), err.message, function () {
        renderPengajuanList(container, ctx);
      });
    }
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 3. FORM PENGAJUAN BARU / REVISI MAKESTA & LAKMUD (PAC)
  // ──────────────────────────────────────────────────────────────────────────
  function renderPacPengajuanForm(container, ctx, reviseItem) {
    nextRenderToken();
    const user = ctx.state.user || {};
    const isRevise = Boolean(reviseItem && reviseItem.id);
    const pubSettings = (ctx.state.publicData && ctx.state.publicData.settings) || {};
    const pedomanUrl = UI.safeUrl(pubSettings.drive_pedoman_url);
    const today = getTodayLocal(ctx);

    const defCpNama = isRevise
      ? reviseItem.cp_nama
      : (user.nama_sekretaris || user.nama_ketua || '');
    const defCpWa = isRevise
      ? reviseItem.cp_wa
      : (user.wa_sekretaris || user.wa_ketua || '');

    let selectedFile = null;

    container.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<button type="button" class="btn btn-ghost btn-sm mb-2" id="form-pgj-back" style="padding-left:0;">' +
            UI.icon('arrowLeft', 15) + (isRevise ? ' Kembali ke Detail Tiket' : ' Kembali ke Daftar Pengajuan') +
          '</button>' +
          '<h1>' + (isRevise ? 'Perbaiki &amp; Kirim Ulang — ' + UI.esc(reviseItem.kode_tiket) : 'Pengajuan MAKESTA &amp; LAKMUD') + '</h1>' +
          '<p class="page-head-sub">Lengkapi data kegiatan, tempel tautan folder Google Drive berisi seluruh berkas persyaratan, dan unggah 1 file PDF surat permohonan.</p>' +
        '</div>' +
        (pedomanUrl
          ? '<a href="' + UI.esc(pedomanUrl) + '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">' + UI.icon('folder', 15) + ' Contoh Berkas ' + UI.icon('external', 14) + '</a>'
          : '') +
      '</div>' +

      (isRevise && reviseItem.catatan_terakhir
        ? '<div class="callout callout-gold mb-4">' +
            UI.icon('alert', 18) +
            '<div><strong>Catatan Revisi dari Tim Kaderisasi PC</strong><div style="margin-top:4px;white-space:pre-line;">' + UI.esc(reviseItem.catatan_terakhir) + '</div></div>' +
          '</div>'
        : '') +

      '<div class="card" style="max-width:860px;">' +
        '<form id="form-pengajuan" novalidate>' +
          '<div class="form-grid">' +
            '<div class="field">' +
              '<label class="label" for="pgj-jenjang-in">Jenjang Kaderisasi <span class="required">*</span></label>' +
              '<select class="select" id="pgj-jenjang-in" required>' +
                '<option value="MAKESTA"' + ((isRevise ? reviseItem.jenjang : 'MAKESTA') === 'MAKESTA' ? ' selected' : '') + '>MAKESTA</option>' +
                '<option value="LAKMUD"' + ((isRevise ? reviseItem.jenjang : '') === 'LAKMUD' ? ' selected' : '') + '>LAKMUD</option>' +
              '</select>' +
            '</div>' +
            '<div class="field">' +
              '<label class="label" for="pgj-banom-in">Banom Penyelenggara <span class="required">*</span></label>' +
              '<select class="select" id="pgj-banom-in" required>' +
                '<option value="IPNU"' + ((isRevise ? reviseItem.banom : '') === 'IPNU' ? ' selected' : '') + '>IPNU</option>' +
                '<option value="IPPNU"' + ((isRevise ? reviseItem.banom : '') === 'IPPNU' ? ' selected' : '') + '>IPPNU</option>' +
                '<option value="Bersama"' + ((isRevise ? reviseItem.banom : 'Bersama') === 'Bersama' ? ' selected' : '') + '>Bersama (IPNU &amp; IPPNU)</option>' +
              '</select>' +
            '</div>' +
            '<div class="field">' +
              '<label class="label" for="pgj-no-surat">Nomor Surat Permohonan <span class="required">*</span></label>' +
              '<input type="text" class="input" id="pgj-no-surat" maxlength="100" value="' + UI.esc(isRevise ? reviseItem.no_surat : '') + '" placeholder="Contoh: 012/PAC/A/XVII/XII/2026" required />' +
            '</div>' +
            '<div class="field">' +
              '<label class="label" for="pgj-tgl-surat">Tanggal Surat <span class="required">*</span></label>' +
              '<input type="date" class="input" id="pgj-tgl-surat" value="' + UI.esc(isRevise ? reviseItem.tgl_surat : today) + '" required />' +
            '</div>' +
            '<div class="field">' +
              '<label class="label" for="pgj-tgl-mulai">Tanggal Mulai Acara <span class="required">*</span></label>' +
              '<input type="date" class="input" id="pgj-tgl-mulai" value="' + UI.esc(isRevise ? reviseItem.tgl_mulai : '') + '" required />' +
            '</div>' +
            '<div class="field">' +
              '<label class="label" for="pgj-tgl-selesai">Tanggal Selesai Acara <span class="required">*</span></label>' +
              '<input type="date" class="input" id="pgj-tgl-selesai" value="' + UI.esc(isRevise ? reviseItem.tgl_selesai : '') + '" required />' +
            '</div>' +
            '<div class="field field-full">' +
              '<label class="label" for="pgj-lokasi">Lokasi Pelaksanaan <span class="required">*</span></label>' +
              '<input type="text" class="input" id="pgj-lokasi" maxlength="250" value="' + UI.esc(isRevise ? reviseItem.lokasi : '') + '" placeholder="Nama gedung/sekolah/pondok beserta alamat singkat di Surabaya" required />' +
            '</div>' +
            '<div class="field">' +
              '<label class="label" for="pgj-cp-nama">Nama Narahubung (CP Panitia) <span class="required">*</span></label>' +
              '<input type="text" class="input" id="pgj-cp-nama" maxlength="100" value="' + UI.esc(defCpNama) + '" placeholder="Nama panitia yang dapat dihubungi PC" required />' +
              ((user.nama_sekretaris || user.nama_ketua)
                ? '<div class="action-row mt-2" style="margin-top:4px;">' +
                    (user.nama_sekretaris ? '<button type="button" class="chip" id="fill-cp-sek">Isi Sekretaris</button>' : '') +
                    (user.nama_ketua ? '<button type="button" class="chip" id="fill-cp-ketua">Isi Ketua</button>' : '') +
                  '</div>'
                : '') +
            '</div>' +
            '<div class="field">' +
              '<label class="label" for="pgj-cp-wa">No. WhatsApp CP <span class="required">*</span></label>' +
              '<input type="tel" class="input" id="pgj-cp-wa" maxlength="22" value="' + UI.esc(defCpWa) + '" placeholder="0812xxxxxxxx" required />' +
              '<span class="hint">Dipakai Admin PC untuk mengirim informasi status via tombol WhatsApp.</span>' +
            '</div>' +
            '<div class="field field-full">' +
              '<label class="label" for="pgj-folder-drive">Link Folder Google Drive Berkas Persyaratan <span class="required">*</span></label>' +
              '<input type="url" class="input" id="pgj-folder-drive" maxlength="500" value="' + UI.esc(isRevise ? reviseItem.url_folder_drive : '') + '" placeholder="https://drive.google.com/drive/folders/..." required />' +
              '<span class="hint">Pastikan akses berbagi folder disetel ke <strong>Siapa saja yang memiliki link (Pelihat / Viewer)</strong>.</span>' +
            '</div>' +
            '<div class="field field-full">' +
              '<label class="label" for="pgj-google-form">Link Google Form Pendaftaran Peserta (Opsional)</label>' +
              '<input type="url" class="input" id="pgj-google-form" maxlength="500" value="' + UI.esc(isRevise ? reviseItem.url_google_form : '') + '" placeholder="https://forms.gle/..." />' +
              '<span class="hint">Jika disetujui &amp; diterbitkan ke Agenda Publik, tautan ini menjadi tombol pendaftaran peserta.</span>' +
            '</div>' +
            '<div class="field field-full">' +
              '<label class="label">Upload Surat Permohonan (PDF, maks 10 MB) ' + (isRevise ? '<span class="text-subtle font-semibold">(Opsional bila tidak diganti)</span>' : '<span class="required">*</span>') + '</label>' +
              '<input type="file" id="pgj-pdf-input" accept="application/pdf,.pdf" class="sr-only" />' +
              '<label for="pgj-pdf-input" class="file-drop" id="pgj-dropzone">' +
                UI.icon('upload', 24) +
                '<div class="font-semibold" id="pgj-drop-title">' +
                  (isRevise ? 'Klik untuk mengganti file PDF surat permohonan' : 'Pilih atau seret file PDF surat permohonan ke sini') +
                '</div>' +
                '<div class="hint" id="pgj-drop-sub">Format wajib .PDF asli, ukuran maksimal 10 MB.</div>' +
              '</label>' +
            '</div>' +
            (isRevise
              ? '<div class="field field-full">' +
                  '<label class="label" for="pgj-catatan-revisi">Ringkasan Perbaikan</label>' +
                  '<textarea class="textarea" id="pgj-catatan-revisi" maxlength="1000" style="min-height:88px;" placeholder="Jelaskan bagian berkas atau data yang sudah diperbaiki..."></textarea>' +
                '</div>'
              : '') +
          '</div>' +

          '<div id="pgj-form-err" class="mt-4"></div>' +

          '<div class="flex flex-wrap items-center justify-between gap-3 mt-5">' +
            '<button type="button" class="btn btn-outline" id="pgj-cancel-btn">Batal</button>' +
            '<button type="submit" class="btn btn-primary btn-lg" id="pgj-submit-btn">' +
              UI.icon('send', 16) + (isRevise ? ' Kirim Ulang Revisi' : ' Kirim Pengajuan') +
            '</button>' +
          '</div>' +
        '</form>' +
      '</div>';

    const goBack = function () {
      if (isRevise) ctx.navigate('pac-detail', { ref: reviseItem.kode_tiket });
      else ctx.navigate('pac-pengajuan');
    };
    container.querySelector('#form-pgj-back').addEventListener('click', goBack);
    container.querySelector('#pgj-cancel-btn').addEventListener('click', goBack);

    const fillSek = container.querySelector('#fill-cp-sek');
    if (fillSek) {
      fillSek.addEventListener('click', function () {
        container.querySelector('#pgj-cp-nama').value = user.nama_sekretaris || '';
        container.querySelector('#pgj-cp-wa').value = user.wa_sekretaris || '';
      });
    }
    const fillKetua = container.querySelector('#fill-cp-ketua');
    if (fillKetua) {
      fillKetua.addEventListener('click', function () {
        container.querySelector('#pgj-cp-nama').value = user.nama_ketua || '';
        container.querySelector('#pgj-cp-wa').value = user.wa_ketua || '';
      });
    }

    const tglMulaiEl = container.querySelector('#pgj-tgl-mulai');
    const tglSelesaiEl = container.querySelector('#pgj-tgl-selesai');
    tglMulaiEl.addEventListener('change', function () {
      if (tglMulaiEl.value && (!tglSelesaiEl.value || tglSelesaiEl.value < tglMulaiEl.value)) {
        tglSelesaiEl.value = tglMulaiEl.value;
      }
      tglSelesaiEl.min = tglMulaiEl.value || '';
    });

    const pdfInput = container.querySelector('#pgj-pdf-input');
    const dropzone = container.querySelector('#pgj-dropzone');
    const dropTitle = container.querySelector('#pgj-drop-title');
    const dropSub = container.querySelector('#pgj-drop-sub');

    const handleFileSelect = async function (file) {
      if (!file) return;
      if (file.size > window.APP_CONFIG.MAX_PDF_BYTES) {
        UI.toast('Ukuran PDF melebihi batas 10 MB.', 'error');
        pdfInput.value = '';
        return;
      }
      const okSig = await verifyPdfSignature(file);
      if (!okSig) {
        UI.toast('File harus berupa dokumen PDF asli (.pdf).', 'error');
        pdfInput.value = '';
        return;
      }
      selectedFile = file;
      dropzone.classList.add('has-file');
      dropTitle.textContent = file.name;
      dropSub.textContent = 'Siap diunggah (' + UI.formatBytes(file.size) + ') — klik ulang untuk mengganti.';
    };

    pdfInput.addEventListener('change', function () {
      handleFileSelect(pdfInput.files && pdfInput.files[0]);
    });
    ['dragenter', 'dragover'].forEach(function (ev) {
      dropzone.addEventListener(ev, function (e) {
        e.preventDefault();
        dropzone.classList.add('dragover');
      });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      dropzone.addEventListener(ev, function (e) {
        e.preventDefault();
        dropzone.classList.remove('dragover');
      });
    });
    dropzone.addEventListener('drop', function (e) {
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      handleFileSelect(f);
    });

    container.querySelector('#form-pengajuan').addEventListener('submit', async function (e) {
      e.preventDefault();
      const errBox = container.querySelector('#pgj-form-err');
      errBox.innerHTML = '';

      const showErr = function (msg) {
        errBox.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 17) + '<div>' + UI.esc(msg) + '</div></div>';
      };

      const payload = {
        jenjang: container.querySelector('#pgj-jenjang-in').value,
        banom: container.querySelector('#pgj-banom-in').value,
        no_surat: container.querySelector('#pgj-no-surat').value.trim(),
        tgl_surat: container.querySelector('#pgj-tgl-surat').value,
        tgl_mulai: tglMulaiEl.value,
        tgl_selesai: tglSelesaiEl.value || tglMulaiEl.value,
        lokasi: container.querySelector('#pgj-lokasi').value.trim(),
        cp_nama: container.querySelector('#pgj-cp-nama').value.trim(),
        cp_wa: container.querySelector('#pgj-cp-wa').value.trim(),
        url_folder_drive: container.querySelector('#pgj-folder-drive').value.trim(),
        url_google_form: container.querySelector('#pgj-google-form').value.trim(),
      };

      if (payload.no_surat.length < 3) return showErr('Nomor surat permohonan wajib diisi.');
      if (!payload.tgl_surat) return showErr('Tanggal surat wajib diisi.');
      if (!payload.tgl_mulai || payload.tgl_selesai < payload.tgl_mulai) {
        return showErr('Rentang tanggal pelaksanaan kegiatan tidak valid.');
      }
      if (payload.lokasi.length < 3) return showErr('Lokasi pelaksanaan wajib diisi.');
      if (payload.cp_nama.length < 2 || !payload.cp_wa) {
        return showErr('Nama dan nomor WhatsApp narahubung (CP) wajib diisi.');
      }
      if (!isGoogleDriveUrl(payload.url_folder_drive)) {
        return showErr('Link folder berkas harus berasal dari Google Drive (https://drive.google.com/...).');
      }
      if (payload.url_google_form && !isGoogleFormUrl(payload.url_google_form)) {
        return showErr('Link pendaftaran harus berupa Google Form (https://forms.gle/... atau docs.google.com/forms/...).');
      }
      if (!isRevise && !selectedFile) {
        return showErr('Unggah 1 file PDF surat permohonan terlebih dahulu.');
      }

      const submitBtn = container.querySelector('#pgj-submit-btn');
      UI.setBtnLoading(submitBtn, true, selectedFile ? 'Mengunggah PDF...' : 'Menyimpan...');

      try {
        if (selectedFile) {
          const encoded = await UI.readFileAsBase64(selectedFile);
          payload.file_surat_base64 = encoded.base64;
          payload.file_surat_name = encoded.name;
        }
        if (isRevise) {
          payload.id = reviseItem.id;
          payload.catatan_revisi = (container.querySelector('#pgj-catatan-revisi').value || '').trim();
        }

        const action = isRevise ? 'pengajuan.resubmit' : 'pengajuan.submit';
        const res = await API.call(action, payload, { timeoutMs: window.APP_CONFIG.UPLOAD_TIMEOUT_MS });
        const pgj = res.pengajuan;
        const waPc = (res.wa_links && res.wa_links.to_pc) || [];

        container.innerHTML =
          '<div class="receipt-box" style="max-width:680px;margin:0 auto;">' +
            '<div class="receipt-icon">' + UI.icon('checkCircle', 28) + '</div>' +
            '<h2>' + (isRevise ? 'Revisi Berhasil Dikirim Ulang' : 'Pengajuan Berhasil Dikirim') + '</h2>' +
            '<p class="text-muted mt-2" style="margin-top:8px;">' +
              'Berkas Anda tercatat dengan status <strong>Diajukan</strong>' +
              (res.email_sent ? ' dan email notifikasi sudah dikirim ke Tim Kaderisasi PC.' : '.') +
            '</p>' +
            '<div class="cred-grid" style="grid-template-columns:1fr;max-width:300px;">' +
              '<div class="cred-box">' +
                '<div class="cred-lbl">Kode Tiket</div>' +
                '<div class="cred-val">' + UI.esc(pgj.kode_tiket) + '</div>' +
                '<button type="button" class="btn btn-ghost btn-sm mt-2" id="copy-pgj-kode">' + UI.icon('copy', 14) + ' Salin Kode</button>' +
              '</div>' +
            '</div>' +
            (waPc.length
              ? '<div class="mb-4">' +
                  '<p class="text-sm text-muted mb-2">Konfirmasi cepat ke pengurus Kaderisasi PC melalui WhatsApp:</p>' +
                  '<div class="action-row" style="justify-content:center;">' +
                    waPc.map(function (w, idx) {
                      const safe = UI.safeUrl(w.url);
                      return safe
                        ? '<a href="' + UI.esc(safe) + '" target="_blank" rel="noopener noreferrer" class="btn ' + (idx === 0 ? 'btn-wa' : 'btn-outline') + '">' +
                            UI.icon('message', 16) + ' ' + UI.esc(w.label) +
                          '</a>'
                        : '';
                    }).join('') +
                  '</div>' +
                '</div>'
              : '') +
            '<div class="action-row" style="justify-content:center;">' +
              '<button type="button" class="btn btn-primary" id="btn-open-detail-after">Lihat Detail Tiket</button>' +
              '<button type="button" class="btn btn-outline" id="btn-back-list-after">Daftar Pengajuan</button>' +
            '</div>' +
          '</div>';

        container.querySelector('#copy-pgj-kode').addEventListener('click', function () {
          UI.copyText(pgj.kode_tiket, 'Kode tiket');
        });
        container.querySelector('#btn-open-detail-after').addEventListener('click', function () {
          ctx.navigate('pac-detail', { ref: pgj.kode_tiket });
        });
        container.querySelector('#btn-back-list-after').addEventListener('click', function () {
          ctx.navigate('pac-pengajuan');
        });
        UI.toast(isRevise ? 'Revisi berhasil dikirim.' : 'Pengajuan berhasil dikirim.', 'success');
      } catch (err) {
        showErr(err.message);
        UI.setBtnLoading(submitBtn, false);
      }
    });
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 4. DETAIL PENGAJUAN (PAC & ADMIN PC)
  // ──────────────────────────────────────────────────────────────────────────
  async function renderPengajuanDetail(container, ctx) {
    const token = nextRenderToken();
    const isAdmin = isAdminUser(ctx);
    const ref = (ctx.routeParams && ctx.routeParams.ref) || '';
    const backRoute = isAdmin ? 'admin-pengajuan' : 'pac-pengajuan';

    if (!ref) {
      ctx.navigate(backRoute);
      return;
    }

    container.innerHTML =
      '<div class="mb-3">' +
        '<button type="button" class="btn btn-ghost btn-sm" id="dtl-back" style="padding-left:0;">' +
          UI.icon('arrowLeft', 15) + ' Kembali ke Daftar' +
        '</button>' +
      '</div>' +
      UI.skeletonRows(6);

    container.querySelector('#dtl-back').addEventListener('click', function () {
      ctx.navigate(backRoute);
    });

    try {
      const data = await API.call('pengajuan.detail', { kode_tiket: ref, id: ref });
      if (!isAlive(container, token)) return;

      const p = data.pengajuan;
      const logs = data.logs || [];
      const waLinks = data.wa_links || {};
      const waToPc = waLinks.to_pc || [];
      const waToPac = UI.safeUrl(waLinks.to_pac);
      const folderUrl = UI.safeUrl(p.url_folder_drive);
      const formUrl = UI.safeUrl(p.url_google_form);

      container.innerHTML =
        '<div class="page-head">' +
          '<div>' +
            '<button type="button" class="btn btn-ghost btn-sm mb-2" id="dtl-back" style="padding-left:0;">' +
              UI.icon('arrowLeft', 15) + ' Kembali ke Daftar' +
            '</button>' +
            '<div class="flex flex-wrap items-center gap-2">' +
              '<h1 class="mono" style="font-size:1.35rem;">' + UI.esc(p.kode_tiket) + '</h1>' +
              UI.statusBadge(p.status) +
              UI.jenjangPill(p.jenjang) +
              UI.banomPill(p.banom) +
            '</div>' +
            '<p class="page-head-sub">' + UI.esc(p.nama_pac) + ' &bull; No. Surat: ' + UI.esc(p.no_surat) + '</p>' +
          '</div>' +
          '<div class="action-row">' +
            (!isAdmin && p.status === 'Perlu Revisi'
              ? '<button type="button" class="btn btn-gold" id="btn-pac-revise">' + UI.icon('edit', 16) + ' Perbaiki &amp; Kirim Ulang</button>'
              : '') +
            '<button type="button" class="btn btn-outline btn-sm" id="btn-dtl-refresh">' + UI.icon('refresh', 15) + ' Segarkan</button>' +
          '</div>' +
        '</div>' +

        '<div class="card card-compact mb-4">' + renderStepper(p.status) + '</div>' +

        (p.status === 'Perlu Revisi' && p.catatan_terakhir
          ? '<div class="callout callout-gold mb-4">' +
              UI.icon('alert', 18) +
              '<div><strong>Catatan Revisi PC</strong><div style="margin-top:3px;white-space:pre-line;">' + UI.esc(p.catatan_terakhir) + '</div></div>' +
            '</div>'
          : '') +

        (p.status === 'Ditolak' && p.catatan_terakhir
          ? '<div class="callout callout-danger mb-4">' +
              UI.icon('alert', 18) +
              '<div><strong>Alasan Penolakan</strong><div style="margin-top:3px;white-space:pre-line;">' + UI.esc(p.catatan_terakhir) + '</div></div>' +
            '</div>'
          : '') +

        '<div class="grid-2" style="align-items:start;">' +
          '<div style="display:flex;flex-direction:column;gap:16px;">' +
            '<div class="card">' +
              '<h3 style="font-size:1rem;font-weight:700;margin-bottom:12px;">Rincian Kegiatan &amp; Surat</h3>' +
              '<div class="detail-grid">' +
                '<div class="detail-kv"><div class="detail-k">PAC Pengusul</div><div class="detail-v">' + UI.esc(p.nama_pac) + '</div></div>' +
                '<div class="detail-kv"><div class="detail-k">Tanggal Surat</div><div class="detail-v">' + UI.esc(UI.formatDate(p.tgl_surat)) + '</div></div>' +
                '<div class="detail-kv"><div class="detail-k">Nomor Surat</div><div class="detail-v">' + UI.esc(p.no_surat) + '</div></div>' +
                '<div class="detail-kv"><div class="detail-k">Pelaksanaan</div><div class="detail-v">' + UI.esc(UI.formatDateRange(p.tgl_mulai, p.tgl_selesai)) + '</div></div>' +
                '<div class="detail-kv detail-kv-full"><div class="detail-k">Lokasi</div><div class="detail-v">' + UI.esc(p.lokasi) + '</div></div>' +
                '<div class="detail-kv"><div class="detail-k">Narahubung (CP)</div><div class="detail-v">' + UI.esc(p.cp_nama) + '</div></div>' +
                '<div class="detail-kv"><div class="detail-k">No. WhatsApp CP</div><div class="detail-v mono">' + UI.esc(p.cp_wa || '-') + '</div></div>' +
                '<div class="detail-kv"><div class="detail-k">Dikirim</div><div class="detail-v">' + UI.esc(UI.formatDateTime(p.created_at)) + '</div></div>' +
                '<div class="detail-kv"><div class="detail-k">Terakhir Diperbarui</div><div class="detail-v">' + UI.esc(UI.formatDateTime(p.updated_at)) + '</div></div>' +
              '</div>' +

              '<hr class="divider" />' +
              '<h3 style="font-size:0.95rem;font-weight:700;margin-bottom:10px;">Berkas &amp; Tautan</h3>' +
              '<div class="action-row">' +
                '<button type="button" class="btn btn-primary btn-sm" id="btn-preview-pdf">' + UI.icon('file', 15) + ' Lihat Surat PDF</button>' +
                (folderUrl
                  ? '<a href="' + UI.esc(folderUrl) + '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">' + UI.icon('folder', 15) + ' Folder Berkas Drive ' + UI.icon('external', 14) + '</a>'
                  : '') +
                (formUrl
                  ? '<a href="' + UI.esc(formUrl) + '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">' + UI.icon('globe', 15) + ' Google Form ' + UI.icon('external', 14) + '</a>'
                  : '') +
              '</div>' +

              (!isAdmin && p.status === 'Diajukan' && waToPc.length
                ? '<hr class="divider" />' +
                  '<div class="text-sm font-semibold mb-2">Konfirmasi WhatsApp ke PC Kaderisasi</div>' +
                  '<div class="action-row">' +
                    waToPc.map(function (w, idx) {
                      const s = UI.safeUrl(w.url);
                      return s
                        ? '<a href="' + UI.esc(s) + '" target="_blank" rel="noopener noreferrer" class="btn ' + (idx === 0 ? 'btn-wa' : 'btn-outline') + ' btn-sm">' + UI.icon('message', 15) + ' ' + UI.esc(w.label) + '</a>'
                        : '';
                    }).join('') +
                  '</div>'
                : '') +

              (isAdmin && waToPac
                ? '<hr class="divider" />' +
                  '<div class="text-sm font-semibold mb-2">Kirim Info ke Panitia PAC</div>' +
                  '<a href="' + UI.esc(waToPac) + '" target="_blank" rel="noopener noreferrer" class="btn btn-wa btn-sm">' + UI.icon('message', 15) + ' Kirim Info ke WA Panitia (' + UI.esc(p.cp_nama) + ')</a>'
                : '') +
            '</div>' +
          '</div>' +

          '<div style="display:flex;flex-direction:column;gap:16px;">' +
            (isAdmin
              ? '<div class="card" style="border-top:3px solid var(--gold-500);">' +
                  '<h3 style="font-size:1rem;font-weight:700;margin-bottom:4px;">Panel Verifikasi Admin PC</h3>' +
                  '<p class="text-xs text-muted mb-3">Setiap perubahan status akan tercatat di riwayat audit dan memicu notifikasi email PAC bila diaktifkan.</p>' +
                  '<form id="form-admin-verify" novalidate>' +
                    '<div class="field mb-3">' +
                      '<label class="label" for="ver-status">Ubah Status <span class="required">*</span></label>' +
                      '<select class="select" id="ver-status">' +
                        STATUS_PENGAJUAN.map(function (st) {
                          return '<option value="' + UI.esc(st) + '"' + (p.status === st ? ' selected' : '') + '>' + UI.esc(st) + '</option>';
                        }).join('') +
                      '</select>' +
                    '</div>' +
                    '<div class="field mb-3">' +
                      '<label class="label" for="ver-catatan">Catatan Verifikasi <span id="ver-note-req" class="required" style="display:none;">*</span></label>' +
                      '<textarea class="textarea" id="ver-catatan" maxlength="1500" style="min-height:96px;" placeholder="Tuliskan arahan, bagian yang perlu direvisi, atau alasan penolakan..."></textarea>' +
                      '<span class="hint">Wajib minimal 5 karakter untuk status Perlu Revisi atau Ditolak.</span>' +
                    '</div>' +
                    '<div id="ver-agenda-wrap" style="display:none;">' +
                      '<label class="toggle-card mb-3">' +
                        '<div>' +
                          '<div class="font-bold text-sm">Terbitkan ke Agenda Publik</div>' +
                          '<div class="hint">Otomatis buat/perbarui kartu jadwal pada halaman depan portal.</div>' +
                        '</div>' +
                        '<span class="switch"><input type="checkbox" id="ver-publish-agenda" /><span class="switch-track"></span></span>' +
                      '</label>' +
                      '<div id="ver-agenda-fields" style="display:none;" class="mb-3">' +
                        '<div class="field mb-2">' +
                          '<label class="label" for="ver-agenda-judul">Judul Agenda Publik</label>' +
                          '<input type="text" class="input" id="ver-agenda-judul" maxlength="160" value="' + UI.esc(p.jenjang + ' ' + p.nama_pac) + '" />' +
                        '</div>' +
                        '<div class="field">' +
                          '<label class="label" for="ver-agenda-form">Override Link Google Form (Opsional)</label>' +
                          '<input type="url" class="input" id="ver-agenda-form" maxlength="500" value="' + UI.esc(p.url_google_form || '') + '" placeholder="https://forms.gle/..." />' +
                        '</div>' +
                      '</div>' +
                    '</div>' +
                    '<div id="ver-err" class="mb-3"></div>' +
                    '<button type="submit" class="btn btn-primary btn-block" id="btn-ver-save">' + UI.icon('check', 16) + ' Simpan Perubahan Status</button>' +
                  '</form>' +
                '</div>'
              : '') +

            '<div class="card">' +
              '<h3 style="font-size:1rem;font-weight:700;margin-bottom:14px;">Riwayat Status &amp; Catatan</h3>' +
              (logs.length
                ? '<div class="timeline">' +
                    logs.map(function (l) {
                      return (
                        '<div class="tl-item">' +
                          '<div class="flex flex-wrap items-center gap-2">' +
                            UI.statusBadge(l.status_baru) +
                            (l.status_lama ? '<span class="text-xs text-subtle">dari ' + UI.esc(l.status_lama) + '</span>' : '') +
                          '</div>' +
                          (l.catatan ? '<div class="text-sm mt-2" style="margin-top:6px;white-space:pre-line;color:var(--text);">' + UI.esc(l.catatan) + '</div>' : '') +
                          '<div class="text-xs text-subtle" style="margin-top:5px;">' + UI.esc(l.diubah_oleh_nama || 'Sistem') + ' &bull; ' + UI.esc(UI.formatDateTime(l.created_at)) + '</div>' +
                        '</div>'
                      );
                    }).join('') +
                  '</div>'
                : '<p class="text-sm text-subtle">Belum ada riwayat perubahan.</p>') +
            '</div>' +
          '</div>' +
        '</div>';

      container.querySelector('#dtl-back').addEventListener('click', function () {
        ctx.navigate(backRoute);
      });
      container.querySelector('#btn-dtl-refresh').addEventListener('click', function () {
        renderPengajuanDetail(container, ctx);
      });
      container.querySelector('#btn-preview-pdf').addEventListener('click', function (e) {
        openPdfPreviewModal(p.id, p.file_surat_url, p.kode_tiket, e.currentTarget);
      });

      const reviseBtn = container.querySelector('#btn-pac-revise');
      if (reviseBtn) {
        reviseBtn.addEventListener('click', function () {
          renderPacPengajuanForm(container, ctx, p);
        });
      }

      if (isAdmin) {
        const stEl = container.querySelector('#ver-status');
        const reqEl = container.querySelector('#ver-note-req');
        const agWrap = container.querySelector('#ver-agenda-wrap');
        const agCheck = container.querySelector('#ver-publish-agenda');
        const agFields = container.querySelector('#ver-agenda-fields');

        const syncVerifyUi = function () {
          const val = stEl.value;
          reqEl.style.display = (val === 'Perlu Revisi' || val === 'Ditolak') ? 'inline' : 'none';
          agWrap.style.display = val === 'Disetujui' ? 'block' : 'none';
          agFields.style.display = (val === 'Disetujui' && agCheck.checked) ? 'block' : 'none';
        };
        stEl.addEventListener('change', syncVerifyUi);
        agCheck.addEventListener('change', syncVerifyUi);
        syncVerifyUi();

        container.querySelector('#form-admin-verify').addEventListener('submit', async function (e) {
          e.preventDefault();
          const errBox = container.querySelector('#ver-err');
          errBox.innerHTML = '';

          const statusBaru = stEl.value;
          const catatan = container.querySelector('#ver-catatan').value.trim();
          const pubAg = statusBaru === 'Disetujui' && agCheck.checked;
          const agJudul = container.querySelector('#ver-agenda-judul').value.trim();
          const agForm = container.querySelector('#ver-agenda-form').value.trim();

          if ((statusBaru === 'Perlu Revisi' || statusBaru === 'Ditolak') && catatan.length < 5) {
            errBox.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>Catatan minimal 5 karakter wajib diisi untuk status tersebut.</div></div>';
            return;
          }
          if (pubAg && agForm && !isGoogleFormUrl(agForm)) {
            errBox.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>Tautan Google Form agenda tidak valid.</div></div>';
            return;
          }

          const saveBtn = container.querySelector('#btn-ver-save');
          UI.setBtnLoading(saveBtn, true, 'Menyimpan...');
          try {
            const res = await API.call('admin.pengajuan.updateStatus', {
              id: p.id,
              status: statusBaru,
              catatan: catatan,
              publish_agenda: pubAg,
              agenda_judul: agJudul,
              agenda_url_form: agForm,
            });
            if (res.agenda_published) {
              ctx.refreshPublic().catch(function () {});
            }
            const infoExtra = res.agenda_published ? ' Agenda publik ikut diterbitkan.' : '';
            const mailNote = res.email_sent ? ' Email PAC terkirim.' : '';
            UI.toast('Status diperbarui ke "' + statusBaru + '".' + infoExtra + mailNote, 'success', 4500);
            renderPengajuanDetail(container, ctx);
          } catch (err) {
            errBox.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>' + UI.esc(err.message) + '</div></div>';
            UI.setBtnLoading(saveBtn, false);
          }
        });
      }
    } catch (err) {
      if (!isAlive(container, token)) return;
      renderErrorBox(container, err.message, function () {
        renderPengajuanDetail(container, ctx);
      });
    }
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 5. PROFIL PAC & UBAH PASSWORD (BISA DIPAKAI ADMIN UNTUK UBAH PASSWORD)
  // ──────────────────────────────────────────────────────────────────────────
  function renderPacProfil(container, ctx) {
    nextRenderToken();
    const user = ctx.state.user || {};
    const isAdmin = isAdminUser(ctx);

    container.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1>' + (isAdmin ? 'Profil &amp; Keamanan Akun' : 'Profil PAC') + '</h1>' +
          '<p class="page-head-sub">' +
            (isAdmin
              ? 'Kelola keamanan password akun Admin Kaderisasi PC Anda.'
              : 'Data nama dan WhatsApp Ketua/Sekretaris digunakan untuk auto-fill narahubung pada formulir pengajuan.') +
          '</p>' +
        '</div>' +
      '</div>' +

      '<div class="grid-2" style="align-items:start;">' +
        '<div class="card">' +
          '<h3 style="font-size:1rem;font-weight:700;margin-bottom:12px;">Informasi Akun</h3>' +
          '<div class="detail-grid mb-4">' +
            '<div class="detail-kv"><div class="detail-k">Nama Akun</div><div class="detail-v">' + UI.esc(user.nama_pac || '-') + '</div></div>' +
            '<div class="detail-kv"><div class="detail-k">Status</div><div class="detail-v">' + UI.statusBadge(user.status_aktif || 'Aktif') + '</div></div>' +
            '<div class="detail-kv detail-kv-full"><div class="detail-k">Email Login</div><div class="detail-v mono">' + UI.esc(user.email || '-') + '</div></div>' +
          '</div>' +

          '<form id="form-profil" novalidate>' +
            '<div class="form-grid">' +
              '<div class="field">' +
                '<label class="label" for="prf-ketua">Nama Ketua</label>' +
                '<input type="text" class="input" id="prf-ketua" maxlength="100" value="' + UI.esc(user.nama_ketua || '') + '" placeholder="Nama Ketua" />' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="prf-wa-ketua">No. WA Ketua</label>' +
                '<input type="tel" class="input" id="prf-wa-ketua" maxlength="22" value="' + UI.esc(user.wa_ketua || '') + '" placeholder="0812xxxxxxxx" />' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="prf-sek">Nama Sekretaris</label>' +
                '<input type="text" class="input" id="prf-sek" maxlength="100" value="' + UI.esc(user.nama_sekretaris || '') + '" placeholder="Nama Sekretaris" />' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="prf-wa-sek">No. WA Sekretaris</label>' +
                '<input type="tel" class="input" id="prf-wa-sek" maxlength="22" value="' + UI.esc(user.wa_sekretaris || '') + '" placeholder="0812xxxxxxxx" />' +
              '</div>' +
            '</div>' +
            '<div id="prf-err" class="mt-3"></div>' +
            '<div class="mt-4">' +
              '<button type="submit" class="btn btn-primary" id="btn-prf-save">' + UI.icon('check', 16) + ' Simpan Profil</button>' +
            '</div>' +
          '</form>' +
        '</div>' +

        '<div class="card">' +
          '<h3 style="font-size:1rem;font-weight:700;margin-bottom:4px;">Ubah Password</h3>' +
          '<p class="text-xs text-muted mb-4">Gunakan minimal 8 karakter kombinasi huruf dan angka.</p>' +
          '<form id="form-chg-pw" novalidate>' +
            '<div class="field mb-3">' +
              '<label class="label" for="pw-old">Password Lama <span class="required">*</span></label>' +
              '<div class="input-pw-wrap">' +
                '<input type="password" class="input" id="pw-old" autocomplete="current-password" required />' +
                '<button type="button" class="pw-toggle" data-pw-for="pw-old" aria-label="Tampilkan password">' + UI.icon('eye', 17) + '</button>' +
              '</div>' +
            '</div>' +
            '<div class="field mb-3">' +
              '<label class="label" for="pw-new">Password Baru <span class="required">*</span></label>' +
              '<div class="input-pw-wrap">' +
                '<input type="password" class="input" id="pw-new" minlength="8" autocomplete="new-password" required />' +
                '<button type="button" class="pw-toggle" data-pw-for="pw-new" aria-label="Tampilkan password">' + UI.icon('eye', 17) + '</button>' +
              '</div>' +
            '</div>' +
            '<div class="field mb-4">' +
              '<label class="label" for="pw-conf">Ulangi Password Baru <span class="required">*</span></label>' +
              '<input type="password" class="input" id="pw-conf" minlength="8" autocomplete="new-password" required />' +
            '</div>' +
            '<div id="pw-err" class="mb-3"></div>' +
            '<button type="submit" class="btn btn-outline" id="btn-pw-save">' + UI.icon('lock', 15) + ' Perbarui Password</button>' +
          '</form>' +
        '</div>' +
      '</div>';

    container.querySelectorAll('[data-pw-for]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const input = container.querySelector('#' + btn.dataset.pwFor);
        const showing = input.type === 'text';
        input.type = showing ? 'password' : 'text';
        btn.innerHTML = UI.icon(showing ? 'eye' : 'eyeOff', 17);
      });
    });

    container.querySelector('#form-profil').addEventListener('submit', async function (e) {
      e.preventDefault();
      const errBox = container.querySelector('#prf-err');
      errBox.innerHTML = '';
      const btn = container.querySelector('#btn-prf-save');
      UI.setBtnLoading(btn, true, 'Menyimpan...');
      try {
        const res = await API.call('auth.updateProfile', {
          nama_ketua: container.querySelector('#prf-ketua').value.trim(),
          wa_ketua: container.querySelector('#prf-wa-ketua').value.trim(),
          nama_sekretaris: container.querySelector('#prf-sek').value.trim(),
          wa_sekretaris: container.querySelector('#prf-wa-sek').value.trim(),
        });
        ctx.setUser(res.user);
        UI.toast('Profil berhasil diperbarui.', 'success');
      } catch (err) {
        errBox.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>' + UI.esc(err.message) + '</div></div>';
      } finally {
        UI.setBtnLoading(btn, false);
      }
    });

    container.querySelector('#form-chg-pw').addEventListener('submit', async function (e) {
      e.preventDefault();
      const errBox = container.querySelector('#pw-err');
      errBox.innerHTML = '';

      const pwOld = container.querySelector('#pw-old').value;
      const pwNew = container.querySelector('#pw-new').value;
      const pwConf = container.querySelector('#pw-conf').value;
      if (!pwOld || pwNew.length < 8) {
        errBox.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>Password lama wajib diisi dan password baru minimal 8 karakter.</div></div>';
        return;
      }
      if (pwNew !== pwConf) {
        errBox.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>Konfirmasi password baru tidak cocok.</div></div>';
        return;
      }

      const btn = container.querySelector('#btn-pw-save');
      UI.setBtnLoading(btn, true, 'Memproses...');
      try {
        await API.call('auth.changePassword', { password_lama: pwOld, password_baru: pwNew });
        container.querySelector('#form-chg-pw').reset();
        UI.toast('Password berhasil diubah.', 'success');
      } catch (err) {
        errBox.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>' + UI.esc(err.message) + '</div></div>';
      } finally {
        UI.setBtnLoading(btn, false);
      }
    });
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 6. PANEL ADMIN PC — DASHBOARD
  // ──────────────────────────────────────────────────────────────────────────
  async function renderAdminDashboard(container, ctx) {
    const token = nextRenderToken();

    container.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1>Dashboard Admin Kaderisasi PC</h1>' +
          '<p class="page-head-sub">Ringkasan antrean pengajuan PAC, pengaduan masuk, agenda publik, dan sisa kuota email harian.</p>' +
        '</div>' +
        '<button type="button" class="btn btn-outline btn-sm" id="adm-dash-refresh">' + UI.icon('refresh', 15) + ' Segarkan</button>' +
      '</div>' +
      UI.skeletonRows(6);

    try {
      const data = await API.call('dashboard.summary');
      if (!isAlive(container, token)) return;
      ctx.setUnreadNotif(data.unread_notif || 0);

      const c = data.counts || {};
      const m = data.admin_metrics || {};
      const recent = data.recent_pengajuan || [];
      const quota = m.remaining_mail_quota === undefined ? '-' : Number(m.remaining_mail_quota);

      container.innerHTML =
        '<div class="page-head">' +
          '<div>' +
            '<h1>Dashboard Admin Kaderisasi PC</h1>' +
            '<p class="page-head-sub">Ringkasan antrean pengajuan PAC, pengaduan masuk, agenda publik, dan sisa kuota email harian.</p>' +
          '</div>' +
          '<button type="button" class="btn btn-outline btn-sm" id="adm-dash-refresh">' + UI.icon('refresh', 15) + ' Segarkan</button>' +
        '</div>' +

        '<div class="grid-5 mb-4">' +
          '<div class="stat-card"><div class="stat-lbl">Total Pengajuan</div><div class="stat-val">' + UI.esc(c.total || 0) + '</div><div class="stat-sub">Seluruh PAC</div></div>' +
          '<div class="stat-card stat-slate"><div class="stat-lbl">Diajukan</div><div class="stat-val">' + UI.esc(c.diajukan || 0) + '</div><div class="stat-sub">Perlu ditinjau</div></div>' +
          '<div class="stat-card stat-info"><div class="stat-lbl">Sedang Ditinjau</div><div class="stat-val">' + UI.esc(c.ditinjau || 0) + '</div><div class="stat-sub">Dalam proses</div></div>' +
          '<div class="stat-card stat-gold"><div class="stat-lbl">Perlu Revisi</div><div class="stat-val">' + UI.esc(c.revisi || 0) + '</div><div class="stat-sub">Menunggu PAC</div></div>' +
          '<div class="stat-card stat-success"><div class="stat-lbl">Disetujui</div><div class="stat-val">' + UI.esc(c.disetujui || 0) + '</div><div class="stat-sub">' + UI.esc(c.ditolak || 0) + ' ditolak</div></div>' +
        '</div>' +

        '<div class="grid-4 mb-4">' +
          '<div class="stat-card stat-danger"><div class="stat-lbl">Pengaduan Baru</div><div class="stat-val">' + UI.esc(m.pengaduan_baru || 0) + '</div><div class="stat-sub">Dari ' + UI.esc(m.pengaduan_total || 0) + ' total laporan</div></div>' +
          '<div class="stat-card"><div class="stat-lbl">Agenda Publik Aktif</div><div class="stat-val">' + UI.esc(m.agenda_aktif || 0) + '</div><div class="stat-sub">Tampil di beranda</div></div>' +
          '<div class="stat-card stat-success"><div class="stat-lbl">Akun PAC Aktif</div><div class="stat-val">' + UI.esc(m.pac_aktif || 0) + '</div><div class="stat-sub">Siap mengajukan</div></div>' +
          '<div class="stat-card ' + (quota !== '-' && quota < 20 ? 'stat-danger' : 'stat-gold') + '">' +
            '<div class="stat-lbl">Sisa Kuota Email</div><div class="stat-val">' + UI.esc(quota) + '</div><div class="stat-sub">Penerima hari ini (MailApp)</div>' +
          '</div>' +
        '</div>' +

        '<div class="card card-compact mb-4">' +
          '<div class="action-row">' +
            '<button type="button" class="btn btn-primary btn-sm" data-adm-go="admin-pengajuan">' + UI.icon('checkCircle', 15) + ' Verifikasi Pengajuan</button>' +
            '<button type="button" class="btn btn-outline btn-sm" data-adm-go="admin-pengaduan">' + UI.icon('alert', 15) + ' Kotak Pengaduan' + (m.pengaduan_baru ? ' (' + UI.esc(m.pengaduan_baru) + ')' : '') + '</button>' +
            '<button type="button" class="btn btn-outline btn-sm" data-adm-go="admin-agenda">' + UI.icon('calendar', 15) + ' Kelola Agenda</button>' +
            '<button type="button" class="btn btn-outline btn-sm" data-adm-go="admin-pedoman">' + UI.icon('folder', 15) + ' Kelola Pedoman</button>' +
            '<button type="button" class="btn btn-outline btn-sm" data-adm-go="admin-users">' + UI.icon('users', 15) + ' Akun PAC</button>' +
            '<button type="button" class="btn btn-outline btn-sm" data-adm-go="admin-settings">' + UI.icon('settings', 15) + ' Pengaturan</button>' +
          '</div>' +
        '</div>' +

        '<div class="section-title-row">' +
          '<h3>' + UI.icon('inbox', 17) + ' Antrean Pengajuan Terbaru</h3>' +
          (recent.length ? '<button type="button" class="btn btn-ghost btn-sm" data-adm-go="admin-pengajuan">Lihat Semua</button>' : '') +
        '</div>' +
        (recent.length
          ? renderPengajuanListItems(recent, true)
          : UI.emptyState('inbox', 'Antrean Kosong', 'Belum ada pengajuan masuk dari PAC.'));

      container.querySelector('#adm-dash-refresh').addEventListener('click', function () {
        renderAdminDashboard(container, ctx);
      });
      container.querySelectorAll('[data-adm-go]').forEach(function (btn) {
        btn.addEventListener('click', function () { ctx.navigate(btn.dataset.admGo); });
      });
      bindOpenPengajuan(container, ctx, true);
    } catch (err) {
      if (!isAlive(container, token)) return;
      renderErrorBox(container, err.message, function () { renderAdminDashboard(container, ctx); });
    }
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 7. PANEL ADMIN PC — KELOLA AGENDA PUBLIK (CRUD)
  // ──────────────────────────────────────────────────────────────────────────
  async function renderAdminAgenda(container, ctx) {
    const token = nextRenderToken();

    container.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1>Kelola Agenda Publik</h1>' +
          '<p class="page-head-sub">Tambah, edit, atau sembunyikan jadwal MAKESTA &amp; LAKMUD yang tampil di halaman depan portal.</p>' +
        '</div>' +
        '<div class="action-row">' +
          '<button type="button" class="btn btn-outline btn-sm" id="agd-refresh">' + UI.icon('refresh', 15) + ' Segarkan</button>' +
          '<button type="button" class="btn btn-primary btn-sm" id="agd-add">' + UI.icon('plus', 15) + ' Tambah Agenda</button>' +
        '</div>' +
      '</div>' +
      '<div id="agd-mount">' + UI.skeletonRows(4) + '</div>';

    const openAgendaModal = function (item) {
      const isEdit = Boolean(item && item.id);
      UI.modal({
        title: isEdit ? 'Edit Agenda Publik' : 'Tambah Agenda Publik',
        size: 'lg',
        bodyHtml:
          '<form id="form-agd" novalidate>' +
            '<div class="form-grid">' +
              '<div class="field">' +
                '<label class="label" for="agd-jenjang">Jenjang <span class="required">*</span></label>' +
                '<select class="select" id="agd-jenjang">' +
                  '<option value="MAKESTA"' + ((isEdit ? item.jenjang : 'MAKESTA') === 'MAKESTA' ? ' selected' : '') + '>MAKESTA</option>' +
                  '<option value="LAKMUD"' + ((isEdit ? item.jenjang : '') === 'LAKMUD' ? ' selected' : '') + '>LAKMUD</option>' +
                '</select>' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="agd-banom">Banom <span class="required">*</span></label>' +
                '<select class="select" id="agd-banom">' +
                  '<option value="IPNU"' + ((isEdit ? item.banom : '') === 'IPNU' ? ' selected' : '') + '>IPNU</option>' +
                  '<option value="IPPNU"' + ((isEdit ? item.banom : '') === 'IPPNU' ? ' selected' : '') + '>IPPNU</option>' +
                  '<option value="Bersama"' + ((isEdit ? item.banom : 'Bersama') === 'Bersama' ? ' selected' : '') + '>Bersama</option>' +
                '</select>' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="agd-pac">PAC Penyelenggara <span class="required">*</span></label>' +
                '<input type="text" class="input" id="agd-pac" maxlength="120" value="' + UI.esc(isEdit ? item.nama_pac : '') + '" placeholder="Contoh: PAC Tambaksari" required />' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="agd-judul">Judul Agenda <span class="required">*</span></label>' +
                '<input type="text" class="input" id="agd-judul" maxlength="160" value="' + UI.esc(isEdit ? item.judul : '') + '" placeholder="Contoh: MAKESTA Raya PAC Tambaksari" required />' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="agd-mulai">Tanggal Mulai <span class="required">*</span></label>' +
                '<input type="date" class="input" id="agd-mulai" value="' + UI.esc(isEdit ? item.tgl_mulai : '') + '" required />' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="agd-selesai">Tanggal Selesai <span class="required">*</span></label>' +
                '<input type="date" class="input" id="agd-selesai" value="' + UI.esc(isEdit ? item.tgl_selesai : '') + '" required />' +
              '</div>' +
              '<div class="field field-full">' +
                '<label class="label" for="agd-lokasi">Lokasi <span class="required">*</span></label>' +
                '<input type="text" class="input" id="agd-lokasi" maxlength="250" value="' + UI.esc(isEdit ? item.lokasi : '') + '" required />' +
              '</div>' +
              '<div class="field field-full">' +
                '<label class="label" for="agd-form">Link Google Form Pendaftaran (Opsional)</label>' +
                '<input type="url" class="input" id="agd-form" maxlength="500" value="' + UI.esc(isEdit ? item.url_google_form : '') + '" placeholder="https://forms.gle/..." />' +
              '</div>' +
              '<div class="field field-full">' +
                '<label class="label" for="agd-poster">URL Poster Gambar https:// (Opsional)</label>' +
                '<input type="url" class="input" id="agd-poster" maxlength="500" value="' + UI.esc(isEdit ? item.url_poster : '') + '" placeholder="https://..." />' +
              '</div>' +
              '<div class="field field-full">' +
                '<label class="toggle-card">' +
                  '<div><div class="font-bold text-sm">Tayangkan di Halaman Publik</div><div class="hint">Jika dimatikan, agenda tersimpan sebagai draf.</div></div>' +
                  '<span class="switch"><input type="checkbox" id="agd-pub"' + (!isEdit || item.is_published ? ' checked' : '') + ' /><span class="switch-track"></span></span>' +
                '</label>' +
              '</div>' +
            '</div>' +
            '<div id="agd-modal-err" class="mt-3"></div>' +
          '</form>',
        footerHtml:
          '<button type="button" class="btn btn-outline" data-modal-close>Batal</button>' +
          '<button type="button" class="btn btn-primary" id="btn-agd-save">' + UI.icon('check', 15) + ' Simpan Agenda</button>',
        onMount: function (el, close) {
          const saveBtn = el.querySelector('#btn-agd-save');
          saveBtn.addEventListener('click', async function () {
            const errEl = el.querySelector('#agd-modal-err');
            errEl.innerHTML = '';
            const payload = {
              id: isEdit ? item.id : '',
              pengajuan_id: isEdit ? (item.pengajuan_id || '') : '',
              jenjang: el.querySelector('#agd-jenjang').value,
              banom: el.querySelector('#agd-banom').value,
              nama_pac: el.querySelector('#agd-pac').value.trim(),
              judul: el.querySelector('#agd-judul').value.trim(),
              tgl_mulai: el.querySelector('#agd-mulai').value,
              tgl_selesai: el.querySelector('#agd-selesai').value || el.querySelector('#agd-mulai').value,
              lokasi: el.querySelector('#agd-lokasi').value.trim(),
              url_google_form: el.querySelector('#agd-form').value.trim(),
              url_poster: el.querySelector('#agd-poster').value.trim(),
              is_published: el.querySelector('#agd-pub').checked,
            };
            if (!payload.nama_pac || !payload.judul || !payload.tgl_mulai || !payload.lokasi) {
              errEl.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>PAC, judul, tanggal, dan lokasi wajib diisi.</div></div>';
              return;
            }
            if (payload.url_google_form && !isGoogleFormUrl(payload.url_google_form)) {
              errEl.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>Tautan pendaftaran harus berupa Google Form resmi.</div></div>';
              return;
            }

            UI.setBtnLoading(saveBtn, true, 'Menyimpan...');
            try {
              await API.call('admin.agenda.save', payload);
              ctx.refreshPublic().catch(function () {});
              UI.toast(isEdit ? 'Agenda diperbarui.' : 'Agenda ditambahkan.', 'success');
              close();
              renderAdminAgenda(container, ctx);
            } catch (err) {
              errEl.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>' + UI.esc(err.message) + '</div></div>';
              UI.setBtnLoading(saveBtn, false);
            }
          });
        },
      });
    };

    container.querySelector('#agd-refresh').addEventListener('click', function () {
      renderAdminAgenda(container, ctx);
    });
    container.querySelector('#agd-add').addEventListener('click', function () {
      openAgendaModal(null);
    });

    try {
      const data = await API.call('admin.agenda.list');
      if (!isAlive(container, token)) return;
      const rows = (data && data.agenda) || [];
      const mount = container.querySelector('#agd-mount');

      if (!rows.length) {
        mount.innerHTML = UI.emptyState(
          'calendar',
          'Belum Ada Agenda',
          'Tambahkan jadwal MAKESTA atau LAKMUD secara manual, atau terbitkan otomatis saat menyetujui pengajuan PAC.'
        );
        return;
      }

      mount.innerHTML =
        '<div class="card card-flush">' +
          '<div class="table-wrap">' +
            '<table class="data-table">' +
              '<thead><tr>' +
                '<th>Agenda</th>' +
                '<th>Jenjang / Banom</th>' +
                '<th>Tanggal</th>' +
                '<th>Tayang</th>' +
                '<th style="text-align:right;">Aksi</th>' +
              '</tr></thead>' +
              '<tbody>' +
                rows.map(function (a) {
                  return (
                    '<tr>' +
                      '<td><div class="font-bold">' + UI.esc(a.judul) + '</div><div class="text-xs text-subtle">' + UI.esc(a.nama_pac) + ' &bull; ' + UI.esc(a.lokasi) + '</div></td>' +
                      '<td><div class="flex flex-wrap gap-2">' + UI.jenjangPill(a.jenjang) + UI.banomPill(a.banom) + '</div></td>' +
                      '<td class="text-sm" style="white-space:nowrap;">' + UI.esc(UI.formatDateRange(a.tgl_mulai, a.tgl_selesai)) + '</td>' +
                      '<td>' + (a.is_published ? '<span class="badge pill-live">Publik</span>' : '<span class="badge pill-past">Draf</span>') + '</td>' +
                      '<td style="text-align:right;white-space:nowrap;">' +
                        '<button type="button" class="btn btn-outline btn-sm" data-agd-edit="' + UI.esc(a.id) + '">' + UI.icon('edit', 14) + ' Edit</button> ' +
                        '<button type="button" class="btn btn-danger-outline btn-sm" data-agd-del="' + UI.esc(a.id) + '" aria-label="Hapus agenda">' + UI.icon('trash', 14) + '</button>' +
                      '</td>' +
                    '</tr>'
                  );
                }).join('') +
              '</tbody>' +
            '</table>' +
          '</div>' +
        '</div>';

      const byId = {};
      rows.forEach(function (r) { byId[r.id] = r; });

      mount.querySelectorAll('[data-agd-edit]').forEach(function (btn) {
        btn.addEventListener('click', function () { openAgendaModal(byId[btn.dataset.agdEdit]); });
      });
      mount.querySelectorAll('[data-agd-del]').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          const item = byId[btn.dataset.agdDel];
          const ok = await UI.confirm({
            title: 'Hapus Agenda',
            message: 'Yakin ingin menghapus agenda "' + (item ? item.judul : '') + '"?',
            confirmText: 'Ya, Hapus',
            danger: true,
          });
          if (!ok) return;
          try {
            await API.call('admin.agenda.delete', { id: btn.dataset.agdDel });
            ctx.refreshPublic().catch(function () {});
            UI.toast('Agenda dihapus.', 'success');
            renderAdminAgenda(container, ctx);
          } catch (err) {
            UI.toast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      if (!isAlive(container, token)) return;
      renderErrorBox(container.querySelector('#agd-mount'), err.message, function () {
        renderAdminAgenda(container, ctx);
      });
    }
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 8. PANEL ADMIN PC — KELOLA PEDOMAN & CONTOH BERKAS (CRUD)
  // ──────────────────────────────────────────────────────────────────────────
  async function renderAdminPedoman(container, ctx) {
    const token = nextRenderToken();

    container.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1>Kelola Pedoman &amp; Contoh Berkas</h1>' +
          '<p class="page-head-sub">Atur katalog tautan Google Drive (View-Only) tanpa mengubah kode program.</p>' +
        '</div>' +
        '<div class="action-row">' +
          '<button type="button" class="btn btn-outline btn-sm" id="pdm-refresh">' + UI.icon('refresh', 15) + ' Segarkan</button>' +
          '<button type="button" class="btn btn-primary btn-sm" id="pdm-add">' + UI.icon('plus', 15) + ' Tambah Berkas</button>' +
        '</div>' +
      '</div>' +
      '<div id="pdm-mount">' + UI.skeletonRows(4) + '</div>';

    const openPedomanModal = function (item) {
      const isEdit = Boolean(item && item.id);
      UI.modal({
        title: isEdit ? 'Edit Item Pedoman' : 'Tambah Item Pedoman',
        bodyHtml:
          '<form id="form-pdm" novalidate>' +
            '<div class="form-grid">' +
              '<div class="field">' +
                '<label class="label" for="pdm-kat">Kategori <span class="required">*</span></label>' +
                '<input type="text" class="input" id="pdm-kat" maxlength="80" value="' + UI.esc(isEdit ? item.kategori : '') + '" placeholder="Contoh: Template MAKESTA" required />' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="pdm-urutan">Urutan Tampil</label>' +
                '<input type="number" class="input" id="pdm-urutan" min="1" max="999" value="' + UI.esc(isEdit ? item.urutan : 1) + '" />' +
              '</div>' +
              '<div class="field field-full">' +
                '<label class="label" for="pdm-judul">Judul Dokumen / Folder <span class="required">*</span></label>' +
                '<input type="text" class="input" id="pdm-judul" maxlength="140" value="' + UI.esc(isEdit ? item.judul : '') + '" required />' +
              '</div>' +
              '<div class="field field-full">' +
                '<label class="label" for="pdm-desc">Deskripsi Singkat</label>' +
                '<textarea class="textarea" id="pdm-desc" maxlength="350" style="min-height:80px;">' + UI.esc(isEdit ? item.deskripsi : '') + '</textarea>' +
              '</div>' +
              '<div class="field field-full">' +
                '<label class="label" for="pdm-url">Link Google Drive / Google Docs <span class="required">*</span></label>' +
                '<input type="url" class="input" id="pdm-url" maxlength="500" value="' + UI.esc(isEdit ? item.url_drive : '') + '" placeholder="https://drive.google.com/..." required />' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="pdm-ikon">Jenis Ikon</label>' +
                '<select class="select" id="pdm-ikon">' +
                  '<option value="folder"' + ((isEdit ? item.tipe_ikon : 'folder') === 'folder' ? ' selected' : '') + '>Folder Drive</option>' +
                  '<option value="pdf"' + ((isEdit ? item.tipe_ikon : '') === 'pdf' ? ' selected' : '') + '>File PDF</option>' +
                  '<option value="doc"' + ((isEdit ? item.tipe_ikon : '') === 'doc' ? ' selected' : '') + '>Dokumen</option>' +
                '</select>' +
              '</div>' +
              '<div class="field" style="justify-content:flex-end;">' +
                '<label class="toggle-card" style="padding:10px 12px;">' +
                  '<span class="font-semibold text-sm">Aktif (Publik)</span>' +
                  '<span class="switch"><input type="checkbox" id="pdm-aktif"' + (!isEdit || item.is_active ? ' checked' : '') + ' /><span class="switch-track"></span></span>' +
                '</label>' +
              '</div>' +
            '</div>' +
            '<div id="pdm-modal-err" class="mt-3"></div>' +
          '</form>',
        footerHtml:
          '<button type="button" class="btn btn-outline" data-modal-close>Batal</button>' +
          '<button type="button" class="btn btn-primary" id="btn-pdm-save">' + UI.icon('check', 15) + ' Simpan</button>',
        onMount: function (el, close) {
          const saveBtn = el.querySelector('#btn-pdm-save');
          saveBtn.addEventListener('click', async function () {
            const errEl = el.querySelector('#pdm-modal-err');
            errEl.innerHTML = '';
            const payload = {
              id: isEdit ? item.id : '',
              kategori: el.querySelector('#pdm-kat').value.trim(),
              urutan: parseInt(el.querySelector('#pdm-urutan').value, 10) || 1,
              judul: el.querySelector('#pdm-judul').value.trim(),
              deskripsi: el.querySelector('#pdm-desc').value.trim(),
              url_drive: el.querySelector('#pdm-url').value.trim(),
              tipe_ikon: el.querySelector('#pdm-ikon').value,
              is_active: el.querySelector('#pdm-aktif').checked,
            };
            if (!payload.kategori || !payload.judul) {
              errEl.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>Kategori dan judul wajib diisi.</div></div>';
              return;
            }
            if (!isGoogleDriveUrl(payload.url_drive)) {
              errEl.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>Tautan harus berupa URL Google Drive / Google Docs resmi.</div></div>';
              return;
            }

            UI.setBtnLoading(saveBtn, true, 'Menyimpan...');
            try {
              await API.call('admin.pedoman.save', payload);
              ctx.refreshPublic().catch(function () {});
              UI.toast(isEdit ? 'Pedoman diperbarui.' : 'Pedoman ditambahkan.', 'success');
              close();
              renderAdminPedoman(container, ctx);
            } catch (err) {
              errEl.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>' + UI.esc(err.message) + '</div></div>';
              UI.setBtnLoading(saveBtn, false);
            }
          });
        },
      });
    };

    container.querySelector('#pdm-refresh').addEventListener('click', function () {
      renderAdminPedoman(container, ctx);
    });
    container.querySelector('#pdm-add').addEventListener('click', function () {
      openPedomanModal(null);
    });

    try {
      const data = await API.call('admin.pedoman.list');
      if (!isAlive(container, token)) return;
      const rows = (data && data.pedoman) || [];
      const mount = container.querySelector('#pdm-mount');

      if (!rows.length) {
        mount.innerHTML = UI.emptyState('folder', 'Belum Ada Item Pedoman', 'Klik "Tambah Berkas" untuk menautkan folder atau dokumen Google Drive.');
        return;
      }

      mount.innerHTML =
        '<div class="card card-flush">' +
          '<div class="table-wrap">' +
            '<table class="data-table">' +
              '<thead><tr>' +
                '<th>Urut</th>' +
                '<th>Judul &amp; Kategori</th>' +
                '<th>Tipe</th>' +
                '<th>Status</th>' +
                '<th style="text-align:right;">Aksi</th>' +
              '</tr></thead>' +
              '<tbody>' +
                rows.map(function (p) {
                  const safeLink = UI.safeUrl(p.url_drive);
                  return (
                    '<tr>' +
                      '<td class="mono text-subtle">' + UI.esc(p.urutan) + '</td>' +
                      '<td>' +
                        '<div class="font-bold">' + UI.esc(p.judul) + '</div>' +
                        '<div class="text-xs text-subtle">' + UI.esc(p.kategori) + (p.deskripsi ? ' &bull; ' + UI.esc(p.deskripsi) : '') + '</div>' +
                      '</td>' +
                      '<td><span class="badge pill-banom">' + UI.esc(p.tipe_ikon) + '</span></td>' +
                      '<td>' + (p.is_active ? UI.statusBadge('Aktif') : UI.statusBadge('Nonaktif')) + '</td>' +
                      '<td style="text-align:right;white-space:nowrap;">' +
                        (safeLink ? '<a href="' + UI.esc(safeLink) + '" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm" aria-label="Buka Drive">' + UI.icon('external', 14) + '</a> ' : '') +
                        '<button type="button" class="btn btn-outline btn-sm" data-pdm-edit="' + UI.esc(p.id) + '">' + UI.icon('edit', 14) + ' Edit</button> ' +
                        '<button type="button" class="btn btn-danger-outline btn-sm" data-pdm-del="' + UI.esc(p.id) + '" aria-label="Hapus pedoman">' + UI.icon('trash', 14) + '</button>' +
                      '</td>' +
                    '</tr>'
                  );
                }).join('') +
              '</tbody>' +
            '</table>' +
          '</div>' +
        '</div>';

      const byId = {};
      rows.forEach(function (r) { byId[r.id] = r; });

      mount.querySelectorAll('[data-pdm-edit]').forEach(function (btn) {
        btn.addEventListener('click', function () { openPedomanModal(byId[btn.dataset.pdmEdit]); });
      });
      mount.querySelectorAll('[data-pdm-del]').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          const item = byId[btn.dataset.pdmDel];
          const ok = await UI.confirm({
            title: 'Hapus Item Pedoman',
            message: 'Hapus "' + (item ? item.judul : '') + '" dari katalog portal? (File asli di Google Drive tidak ikut terhapus.)',
            confirmText: 'Ya, Hapus',
            danger: true,
          });
          if (!ok) return;
          try {
            await API.call('admin.pedoman.delete', { id: btn.dataset.pdmDel });
            ctx.refreshPublic().catch(function () {});
            UI.toast('Item pedoman dihapus.', 'success');
            renderAdminPedoman(container, ctx);
          } catch (err) {
            UI.toast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      if (!isAlive(container, token)) return;
      renderErrorBox(container.querySelector('#pdm-mount'), err.message, function () {
        renderAdminPedoman(container, ctx);
      });
    }
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 9. PANEL ADMIN PC — KOTAK PENGADUAN PENGKADERAN
  // ──────────────────────────────────────────────────────────────────────────
  async function renderAdminPengaduan(container, ctx) {
    const token = nextRenderToken();
    const deepRef = (ctx.routeParams && ctx.routeParams.ref) || '';

    container.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1>Kotak Pengaduan Pengkaderan</h1>' +
          '<p class="page-head-sub">Laporan internal tertutup khusus Admin PC. Tanggapan Anda akan tampil ketika pelapor melacak menggunakan Kode Tiket + PIN.</p>' +
        '</div>' +
        '<button type="button" class="btn btn-outline btn-sm" id="adu-adm-refresh">' + UI.icon('refresh', 15) + ' Segarkan</button>' +
      '</div>' +

      '<div class="filter-bar">' +
        '<div class="search-wrap">' +
          UI.icon('search', 16) +
          '<input type="search" class="input" id="adu-adm-q" placeholder="Cari kode tiket, kategori, PAC/lokasi..." value="' + UI.esc(ADU_FILTER.q) + '" />' +
        '</div>' +
        '<select class="select" id="adu-adm-status" style="width:auto;min-width:170px;" aria-label="Filter Status Pengaduan">' +
          '<option value="">Semua Status</option>' +
          STATUS_PENGADUAN.map(function (st) {
            return '<option value="' + UI.esc(st) + '"' + (ADU_FILTER.status === st ? ' selected' : '') + '>' + UI.esc(st) + '</option>';
          }).join('') +
        '</select>' +
      '</div>' +

      '<div id="adu-adm-mount">' + UI.skeletonRows(4) + '</div>';

    const openAduanModal = function (item) {
      if (!item) return;
      const buktiUrl = UI.safeUrl(item.url_bukti);
      UI.modal({
        title: 'Detail Pengaduan — ' + item.kode_tiket,
        size: 'lg',
        bodyHtml:
          '<div class="flex flex-wrap items-center gap-2 mb-3">' +
            UI.statusBadge(item.status) +
            '<span class="badge pill-banom">' + UI.esc(item.kategori) + '</span>' +
            '<span class="badge pill-makesta">' + UI.esc(item.kegiatan_terkait) + '</span>' +
          '</div>' +
          '<div class="detail-grid mb-3">' +
            '<div class="detail-kv"><div class="detail-k">Pelapor</div><div class="detail-v">' + UI.esc(item.is_anonim ? 'Anonim' : item.nama_pelapor) + '</div></div>' +
            '<div class="detail-kv"><div class="detail-k">Kontak WA</div><div class="detail-v mono">' + UI.esc(item.is_anonim ? '-' : (item.kontak_wa || '-')) + '</div></div>' +
            '<div class="detail-kv"><div class="detail-k">PAC / Lokasi</div><div class="detail-v">' + UI.esc(item.lokasi_pac || '-') + '</div></div>' +
            '<div class="detail-kv"><div class="detail-k">Tanggal Kejadian</div><div class="detail-v">' + UI.esc(UI.formatDate(item.tanggal_kejadian)) + '</div></div>' +
            '<div class="detail-kv detail-kv-full"><div class="detail-k">Kronologi</div><div class="detail-v" style="font-weight:400;white-space:pre-line;line-height:1.55;">' + UI.esc(item.kronologi) + '</div></div>' +
          '</div>' +
          (buktiUrl
            ? '<div class="mb-3"><a href="' + UI.esc(buktiUrl) + '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">' + UI.icon('folder', 15) + ' Buka Bukti Drive ' + UI.icon('external', 14) + '</a></div>'
            : '') +
          '<hr class="divider" />' +
          '<div class="field mb-3">' +
            '<label class="label" for="adu-upd-status">Perbarui Status</label>' +
            '<select class="select" id="adu-upd-status">' +
              STATUS_PENGADUAN.map(function (st) {
                return '<option value="' + UI.esc(st) + '"' + (item.status === st ? ' selected' : '') + '>' + UI.esc(st) + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
          '<div class="field">' +
            '<label class="label" for="adu-upd-note">Tanggapan untuk Pelapor</label>' +
            '<textarea class="textarea" id="adu-upd-note" maxlength="1500" style="min-height:105px;" placeholder="Catatan ini tampil saat pelapor mengecek status menggunakan Kode Tiket + PIN.">' + UI.esc(item.catatan_pc || '') + '</textarea>' +
            '<span class="hint">Wajib minimal 5 karakter untuk status Selesai atau Tidak Valid.</span>' +
          '</div>' +
          '<div id="adu-upd-err" class="mt-3"></div>',
        footerHtml:
          '<button type="button" class="btn btn-outline" data-modal-close>Tutup</button>' +
          '<button type="button" class="btn btn-primary" id="btn-adu-save">' + UI.icon('check', 15) + ' Simpan Tindak Lanjut</button>',
        onMount: function (el, close) {
          const saveBtn = el.querySelector('#btn-adu-save');
          saveBtn.addEventListener('click', async function () {
            const errEl = el.querySelector('#adu-upd-err');
            errEl.innerHTML = '';
            const statusBaru = el.querySelector('#adu-upd-status').value;
            const note = el.querySelector('#adu-upd-note').value.trim();
            if ((statusBaru === 'Selesai' || statusBaru === 'Tidak Valid') && note.length < 5) {
              errEl.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>Tuliskan catatan tindak lanjut (minimal 5 karakter).</div></div>';
              return;
            }
            UI.setBtnLoading(saveBtn, true, 'Menyimpan...');
            try {
              await API.call('admin.pengaduan.updateStatus', {
                id: item.id,
                status: statusBaru,
                catatan_pc: note,
              });
              UI.toast('Status pengaduan ' + item.kode_tiket + ' diperbarui.', 'success');
              close();
              ctx.navigate('admin-pengaduan');
            } catch (err) {
              errEl.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>' + UI.esc(err.message) + '</div></div>';
              UI.setBtnLoading(saveBtn, false);
            }
          });
        },
      });
    };

    container.querySelector('#adu-adm-refresh').addEventListener('click', function () {
      renderAdminPengaduan(container, ctx);
    });

    try {
      const data = await API.call('admin.pengaduan.list', {});
      if (!isAlive(container, token)) return;
      const allRows = (data && data.pengaduan) || [];
      const byId = {};
      allRows.forEach(function (r) { byId[r.id] = r; });

      const draw = function () {
        const mount = container.querySelector('#adu-adm-mount');
        if (!mount) return;
        const q = ADU_FILTER.q.trim().toLowerCase();
        const filtered = allRows.filter(function (r) {
          if (ADU_FILTER.status && r.status !== ADU_FILTER.status) return false;
          if (q) {
            const hay = (r.kode_tiket + ' ' + r.kategori + ' ' + r.kegiatan_terkait + ' ' + r.lokasi_pac + ' ' + r.nama_pelapor).toLowerCase();
            if (hay.indexOf(q) === -1) return false;
          }
          return true;
        });

        if (!allRows.length) {
          mount.innerHTML = UI.emptyState('inbox', 'Belum Ada Pengaduan Masuk', 'Laporan dari formulir publik akan masuk ke kotak ini.');
          return;
        }
        if (!filtered.length) {
          mount.innerHTML = UI.emptyState('search', 'Tidak Ditemukan', 'Ubah kata kunci atau filter status pengaduan.');
          return;
        }

        mount.innerHTML =
          '<div class="card card-flush hide-mobile">' +
            '<div class="table-wrap">' +
              '<table class="data-table">' +
                '<thead><tr><th>Tiket</th><th>Pelapor</th><th>Kategori / Kegiatan</th><th>Tanggal Kejadian</th><th>Status</th><th style="text-align:right;">Aksi</th></tr></thead>' +
                '<tbody>' +
                  filtered.map(function (a) {
                    return (
                      '<tr>' +
                        '<td><span class="mono font-bold" style="color:var(--emerald-900);">' + UI.esc(a.kode_tiket) + '</span><div class="text-xs text-subtle">' + UI.esc(UI.formatDateTime(a.created_at)) + '</div></td>' +
                        '<td>' + (a.is_anonim ? '<span class="badge pill-banom">Anonim</span>' : '<span class="font-semibold">' + UI.esc(a.nama_pelapor) + '</span>') + '</td>' +
                        '<td><div class="font-semibold text-sm">' + UI.esc(a.kategori) + '</div><div class="text-xs text-subtle">' + UI.esc(a.kegiatan_terkait) + (a.lokasi_pac ? ' &bull; ' + UI.esc(a.lokasi_pac) : '') + '</div></td>' +
                        '<td class="text-sm">' + UI.esc(UI.formatDate(a.tanggal_kejadian)) + '</td>' +
                        '<td>' + UI.statusBadge(a.status) + '</td>' +
                        '<td style="text-align:right;"><button type="button" class="btn btn-outline btn-sm" data-adu-open="' + UI.esc(a.id) + '">Tindak Lanjut</button></td>' +
                      '</tr>'
                    );
                  }).join('') +
                '</tbody>' +
              '</table>' +
            '</div>' +
          '</div>' +
          '<div class="show-mobile"><div style="display:flex;flex-direction:column;gap:10px;">' +
            filtered.map(function (a) {
              return (
                '<div class="ticket-card" data-adu-open="' + UI.esc(a.id) + '">' +
                  '<div class="flex items-center justify-between gap-2">' +
                    '<span class="mono font-bold" style="color:var(--emerald-900);">' + UI.esc(a.kode_tiket) + '</span>' +
                    UI.statusBadge(a.status) +
                  '</div>' +
                  '<div class="font-semibold text-sm">' + UI.esc(a.kategori) + ' — ' + UI.esc(a.kegiatan_terkait) + '</div>' +
                  '<div class="text-xs text-muted">Pelapor: ' + UI.esc(a.is_anonim ? 'Anonim' : a.nama_pelapor) + ' &bull; ' + UI.esc(UI.formatDate(a.tanggal_kejadian)) + '</div>' +
                '</div>'
              );
            }).join('') +
          '</div></div>';

        mount.querySelectorAll('[data-adu-open]').forEach(function (el) {
          el.addEventListener('click', function () { openAduanModal(byId[el.dataset.aduOpen]); });
        });
      };

      draw();

      container.querySelector('#adu-adm-q').addEventListener('input', function (e) {
        ADU_FILTER.q = e.target.value;
        draw();
      });
      container.querySelector('#adu-adm-status').addEventListener('change', function (e) {
        ADU_FILTER.status = e.target.value;
        draw();
      });

      if (deepRef) {
        const match = allRows.find(function (r) {
          return String(r.kode_tiket || '').toUpperCase() === deepRef.toUpperCase() || r.id === deepRef;
        });
        if (match) openAduanModal(match);
      }
    } catch (err) {
      if (!isAlive(container, token)) return;
      renderErrorBox(container.querySelector('#adu-adm-mount'), err.message, function () {
        renderAdminPengaduan(container, ctx);
      });
    }
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 10. PANEL ADMIN PC — KELOLA AKUN PAC & ADMIN
  // ──────────────────────────────────────────────────────────────────────────
  async function renderAdminUsers(container, ctx) {
    const token = nextRenderToken();

    container.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1>Akun PAC &amp; Admin PC</h1>' +
          '<p class="page-head-sub">Kelola akun ~31 PAC dan multi-admin PC dengan pemisahan kolom Role serta Status Aktif.</p>' +
        '</div>' +
        '<div class="action-row">' +
          '<button type="button" class="btn btn-outline btn-sm" id="usr-refresh">' + UI.icon('refresh', 15) + ' Segarkan</button>' +
          '<button type="button" class="btn btn-primary btn-sm" id="usr-add">' + UI.icon('plus', 15) + ' Tambah Akun</button>' +
        '</div>' +
      '</div>' +

      '<div class="filter-bar">' +
        '<div class="search-wrap">' +
          UI.icon('search', 16) +
          '<input type="search" class="input" id="usr-q" placeholder="Cari nama PAC, email, ketua, atau sekretaris..." value="' + UI.esc(USR_FILTER.q) + '" />' +
        '</div>' +
        '<select class="select" id="usr-role" style="width:auto;min-width:140px;" aria-label="Filter Role">' +
          '<option value="">Semua Role</option>' +
          '<option value="pac"' + (USR_FILTER.role === 'pac' ? ' selected' : '') + '>PAC</option>' +
          '<option value="admin_pc"' + (USR_FILTER.role === 'admin_pc' ? ' selected' : '') + '>Admin PC</option>' +
        '</select>' +
        '<select class="select" id="usr-status" style="width:auto;min-width:145px;" aria-label="Filter Status">' +
          '<option value="">Semua Status</option>' +
          '<option value="Aktif"' + (USR_FILTER.status === 'Aktif' ? ' selected' : '') + '>Aktif</option>' +
          '<option value="Nonaktif"' + (USR_FILTER.status === 'Nonaktif' ? ' selected' : '') + '>Nonaktif</option>' +
        '</select>' +
      '</div>' +

      '<div id="usr-mount">' + UI.skeletonRows(5) + '</div>';

    const openUserModal = function (u) {
      const isEdit = Boolean(u && u.id);
      UI.modal({
        title: isEdit ? 'Edit Akun — ' + u.nama_pac : 'Tambah Akun Baru',
        size: 'lg',
        bodyHtml:
          '<form id="form-usr" novalidate>' +
            '<div class="form-grid">' +
              '<div class="field">' +
                '<label class="label" for="usr-nama">Nama PAC / Admin <span class="required">*</span></label>' +
                '<input type="text" class="input" id="usr-nama" maxlength="120" value="' + UI.esc(isEdit ? u.nama_pac : '') + '" placeholder="Contoh: PAC Tambaksari" required />' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="usr-email">Email Login <span class="required">*</span></label>' +
                '<input type="email" class="input" id="usr-email" maxlength="120" value="' + UI.esc(isEdit ? u.email : '') + '" placeholder="pac@email.com" required />' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="usr-role-in">Role</label>' +
                '<select class="select" id="usr-role-in">' +
                  '<option value="pac"' + ((!isEdit || u.role === 'pac') ? ' selected' : '') + '>PAC</option>' +
                  '<option value="admin_pc"' + ((isEdit && u.role === 'admin_pc') ? ' selected' : '') + '>Admin PC</option>' +
                '</select>' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="usr-status-in">Status Akun</label>' +
                '<select class="select" id="usr-status-in">' +
                  '<option value="Aktif"' + ((!isEdit || u.status_aktif === 'Aktif') ? ' selected' : '') + '>Aktif</option>' +
                  '<option value="Nonaktif"' + ((isEdit && u.status_aktif === 'Nonaktif') ? ' selected' : '') + '>Nonaktif</option>' +
                '</select>' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="usr-ketua">Nama Ketua</label>' +
                '<input type="text" class="input" id="usr-ketua" maxlength="100" value="' + UI.esc(isEdit ? u.nama_ketua : '') + '" />' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="usr-wa-ketua">WA Ketua</label>' +
                '<input type="tel" class="input" id="usr-wa-ketua" maxlength="22" value="' + UI.esc(isEdit ? u.wa_ketua : '') + '" placeholder="0812xxxxxxxx" />' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="usr-sek">Nama Sekretaris</label>' +
                '<input type="text" class="input" id="usr-sek" maxlength="100" value="' + UI.esc(isEdit ? u.nama_sekretaris : '') + '" />' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="usr-wa-sek">WA Sekretaris</label>' +
                '<input type="tel" class="input" id="usr-wa-sek" maxlength="22" value="' + UI.esc(isEdit ? u.wa_sekretaris : '') + '" placeholder="0812xxxxxxxx" />' +
              '</div>' +
              '<div class="field field-full">' +
                '<label class="label" for="usr-pw">' + (isEdit ? 'Password Baru (Kosongkan jika tidak diganti)' : 'Password (Kosongkan untuk generate otomatis)') + '</label>' +
                '<div class="flex gap-2">' +
                  '<input type="text" class="input mono" id="usr-pw" autocomplete="off" placeholder="' + (isEdit ? 'Biarkan kosong bila tetap' : 'Minimal 8 karakter atau klik Acak') + '" />' +
                  '<button type="button" class="btn btn-outline btn-sm" id="btn-gen-pw">Acak</button>' +
                '</div>' +
              '</div>' +
              (isEdit
                ? '<div class="field field-full">' +
                    '<label class="flex items-center gap-2 text-sm text-muted" style="cursor:pointer;">' +
                      '<input type="checkbox" id="usr-reset-pw" />' +
                      '<span>Reset &amp; buat password acak baru di server (tampil satu kali)</span>' +
                    '</label>' +
                  '</div>'
                : '') +
            '</div>' +
            '<div id="usr-modal-err" class="mt-3"></div>' +
          '</form>',
        footerHtml:
          '<button type="button" class="btn btn-outline" data-modal-close>Batal</button>' +
          '<button type="button" class="btn btn-primary" id="btn-usr-save">' + UI.icon('check', 15) + ' Simpan Akun</button>',
        onMount: function (el, close) {
          el.querySelector('#btn-gen-pw').addEventListener('click', function () {
            el.querySelector('#usr-pw').value = generateClientPassword(12);
          });
          const saveBtn = el.querySelector('#btn-usr-save');
          saveBtn.addEventListener('click', async function () {
            const errEl = el.querySelector('#usr-modal-err');
            errEl.innerHTML = '';
            const resetEl = el.querySelector('#usr-reset-pw');
            const payload = {
              id: isEdit ? u.id : '',
              nama_pac: el.querySelector('#usr-nama').value.trim(),
              email: el.querySelector('#usr-email').value.trim().toLowerCase(),
              role: el.querySelector('#usr-role-in').value,
              status_aktif: el.querySelector('#usr-status-in').value,
              nama_ketua: el.querySelector('#usr-ketua').value.trim(),
              wa_ketua: el.querySelector('#usr-wa-ketua').value.trim(),
              nama_sekretaris: el.querySelector('#usr-sek').value.trim(),
              wa_sekretaris: el.querySelector('#usr-wa-sek').value.trim(),
              password: el.querySelector('#usr-pw').value,
              reset_password: resetEl ? resetEl.checked : false,
            };
            if (!payload.nama_pac || !payload.email) {
              errEl.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>Nama akun/PAC dan email wajib diisi.</div></div>';
              return;
            }
            if (payload.password && payload.password.length < 8) {
              errEl.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>Password minimal 8 karakter.</div></div>';
              return;
            }

            UI.setBtnLoading(saveBtn, true, 'Menyimpan...');
            try {
              const res = await API.call('admin.users.save', payload);
              UI.toast(isEdit ? 'Akun diperbarui.' : 'Akun baru berhasil dibuat.', 'success');
              close();
              if (res.generated_password) {
                showGeneratedPasswordModal(
                  isEdit ? 'Password Baru Dibuat' : 'Akun Berhasil Dibuat',
                  res.user.email,
                  res.generated_password,
                  res.user.nama_pac
                );
              }
              renderAdminUsers(container, ctx);
            } catch (err) {
              errEl.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>' + UI.esc(err.message) + '</div></div>';
              UI.setBtnLoading(saveBtn, false);
            }
          });
        },
      });
    };

    container.querySelector('#usr-refresh').addEventListener('click', function () {
      renderAdminUsers(container, ctx);
    });
    container.querySelector('#usr-add').addEventListener('click', function () {
      openUserModal(null);
    });

    try {
      const data = await API.call('admin.users.list');
      if (!isAlive(container, token)) return;
      const allRows = (data && data.users) || [];
      const byId = {};
      allRows.forEach(function (r) { byId[r.id] = r; });

      const draw = function () {
        const mount = container.querySelector('#usr-mount');
        if (!mount) return;
        const q = USR_FILTER.q.trim().toLowerCase();
        const filtered = allRows.filter(function (u) {
          if (USR_FILTER.role && u.role !== USR_FILTER.role) return false;
          if (USR_FILTER.status && u.status_aktif !== USR_FILTER.status) return false;
          if (q) {
            const hay = (u.nama_pac + ' ' + u.email + ' ' + u.nama_ketua + ' ' + u.nama_sekretaris).toLowerCase();
            if (hay.indexOf(q) === -1) return false;
          }
          return true;
        });

        if (!filtered.length) {
          mount.innerHTML = UI.emptyState('users', 'Akun Tidak Ditemukan', 'Tidak ada akun yang cocok dengan filter pencarian Anda.');
          return;
        }

        mount.innerHTML =
          '<div class="card card-flush">' +
            '<div class="table-wrap">' +
              '<table class="data-table">' +
                '<thead><tr><th>Nama PAC / Admin</th><th>Role</th><th>Status</th><th>Kontak</th><th>Login Terakhir</th><th style="text-align:right;">Aksi</th></tr></thead>' +
                '<tbody>' +
                  filtered.map(function (u) {
                    return (
                      '<tr>' +
                        '<td><div class="font-bold">' + UI.esc(u.nama_pac) + '</div><div class="text-xs text-subtle mono">' + UI.esc(u.email) + '</div></td>' +
                        '<td><span class="badge ' + (u.role === 'admin_pc' ? 'pill-lakmud' : 'pill-makesta') + '">' + (u.role === 'admin_pc' ? 'Admin PC' : 'PAC') + '</span></td>' +
                        '<td>' + UI.statusBadge(u.status_aktif) + '</td>' +
                        '<td class="text-xs text-muted">' +
                          (u.nama_ketua ? '<div>Ketua: ' + UI.esc(u.nama_ketua) + '</div>' : '') +
                          (u.nama_sekretaris ? '<div>Sekr.: ' + UI.esc(u.nama_sekretaris) + '</div>' : '') +
                          (!u.nama_ketua && !u.nama_sekretaris ? '-' : '') +
                        '</td>' +
                        '<td class="text-xs text-subtle" style="white-space:nowrap;">' + (u.last_login ? UI.esc(UI.formatDateTime(u.last_login)) : 'Belum pernah') + '</td>' +
                        '<td style="text-align:right;"><button type="button" class="btn btn-outline btn-sm" data-usr-edit="' + UI.esc(u.id) + '">' + UI.icon('edit', 14) + ' Kelola</button></td>' +
                      '</tr>'
                    );
                  }).join('') +
                '</tbody>' +
              '</table>' +
            '</div>' +
          '</div>';

        mount.querySelectorAll('[data-usr-edit]').forEach(function (btn) {
          btn.addEventListener('click', function () { openUserModal(byId[btn.dataset.usrEdit]); });
        });
      };

      draw();

      container.querySelector('#usr-q').addEventListener('input', function (e) {
        USR_FILTER.q = e.target.value;
        draw();
      });
      container.querySelector('#usr-role').addEventListener('change', function (e) {
        USR_FILTER.role = e.target.value;
        draw();
      });
      container.querySelector('#usr-status').addEventListener('change', function (e) {
        USR_FILTER.status = e.target.value;
        draw();
      });
    } catch (err) {
      if (!isAlive(container, token)) return;
      renderErrorBox(container.querySelector('#usr-mount'), err.message, function () {
        renderAdminUsers(container, ctx);
      });
    }
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 11. PANEL ADMIN PC — PENGATURAN PORTAL & NOTIFIKASI
  // ──────────────────────────────────────────────────────────────────────────
  async function renderAdminSettings(container, ctx) {
    const token = nextRenderToken();

    container.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1>Pengaturan Portal</h1>' +
          '<p class="page-head-sub">Atur email penerima notifikasi, kontak WA Waka 2 / Wasek 2, URL portal, serta pengumuman dashboard tanpa menyentuh kode.</p>' +
        '</div>' +
      '</div>' +
      UI.skeletonRows(6);

    try {
      const data = await API.call('admin.settings.get');
      if (!isAlive(container, token)) return;
      const s = (data && data.settings) || {};
      const quota = data.remaining_mail_quota === undefined ? '-' : data.remaining_mail_quota;
      const pedomanUrl = UI.safeUrl(data.drive_pedoman_url);

      container.innerHTML =
        '<div class="page-head">' +
          '<div>' +
            '<h1>Pengaturan Portal</h1>' +
            '<p class="page-head-sub">Perubahan langsung aktif di seluruh halaman dan mudah diserahterimakan saat pergantian periode kepengurusan.</p>' +
          '</div>' +
          '<div class="action-row">' +
            (pedomanUrl
              ? '<a href="' + UI.esc(pedomanUrl) + '" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">' + UI.icon('folder', 15) + ' Folder Pedoman ' + UI.icon('external', 14) + '</a>'
              : '') +
            '<button type="button" class="btn btn-outline btn-sm" id="btn-go-my-pw">' + UI.icon('lock', 15) + ' Ubah Password Saya</button>' +
          '</div>' +
        '</div>' +

        '<div class="callout callout-info mb-4">' +
          UI.icon('mail', 18) +
          '<div>Sisa kuota pengiriman email otomatis (<code>MailApp</code>) hari ini: <strong>' + UI.esc(quota) + ' penerima</strong>.</div>' +
        '</div>' +

        '<div class="card" style="max-width:860px;">' +
          '<form id="form-settings" novalidate>' +
            '<div class="form-grid">' +
              '<div class="field">' +
                '<label class="label" for="set-nama">Nama Portal</label>' +
                '<input type="text" class="input" id="set-nama" maxlength="120" value="' + UI.esc(s.nama_portal || '') + '" />' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="set-url">URL Frontend Portal (https://)</label>' +
                '<input type="url" class="input" id="set-url" maxlength="250" value="' + UI.esc(s.portal_url || '') + '" placeholder="https://nama-proyek.pages.dev" />' +
                '<span class="hint">Dipakai untuk tombol tautan tiket di dalam email otomatis.</span>' +
              '</div>' +
              '<div class="field field-full">' +
                '<label class="label" for="set-email-pc">Email Notifikasi Pengajuan PC</label>' +
                '<input type="text" class="input" id="set-email-pc" value="' + UI.esc(s.email_notif_pc || '') + '" placeholder="kaderisasi@gmail.com, sekre@gmail.com" />' +
                '<span class="hint">Bisa 1 email bersama atau beberapa email dipisah tanda koma.</span>' +
              '</div>' +
              '<div class="field field-full">' +
                '<label class="label" for="set-email-adu">Email Notifikasi Pengaduan (Opsional)</label>' +
                '<input type="text" class="input" id="set-email-adu" value="' + UI.esc(s.email_notif_pengaduan || '') + '" placeholder="Kosongkan agar otomatis ikut Email Pengajuan PC" />' +
              '</div>' +
              '<div class="field field-full">' +
                '<label class="toggle-card">' +
                  '<div><div class="font-bold text-sm">Kirim Email Status ke Akun PAC</div><div class="hint">Matikan sementara jika kuota MailApp harian hampir habis.</div></div>' +
                  '<span class="switch"><input type="checkbox" id="set-email-pac"' + (s.email_notif_pac_aktif ? ' checked' : '') + ' /><span class="switch-track"></span></span>' +
                '</label>' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="set-wasek-nama">Label Wasek 2 PC</label>' +
                '<input type="text" class="input" id="set-wasek-nama" maxlength="60" value="' + UI.esc(s.wa_wasek_nama || 'Wasek 2 PC') + '" />' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="set-wasek-no">Nomor WA Wasek 2 PC</label>' +
                '<input type="tel" class="input" id="set-wasek-no" maxlength="22" value="' + UI.esc(s.wa_wasek_nomor || '') + '" placeholder="0812xxxxxxxx" />' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="set-waka-nama">Label Waka 2 PC</label>' +
                '<input type="text" class="input" id="set-waka-nama" maxlength="60" value="' + UI.esc(s.wa_waka_nama || 'Waka 2 PC') + '" />' +
              '</div>' +
              '<div class="field">' +
                '<label class="label" for="set-waka-no">Nomor WA Waka 2 PC</label>' +
                '<input type="tel" class="input" id="set-waka-no" maxlength="22" value="' + UI.esc(s.wa_waka_nomor || '') + '" placeholder="0812xxxxxxxx" />' +
              '</div>' +
              '<div class="field field-full">' +
                '<label class="label" for="set-pengumuman">Papan Pengumuman Dashboard PAC</label>' +
                '<textarea class="textarea" id="set-pengumuman" maxlength="600" style="min-height:95px;">' + UI.esc(s.pengumuman_dashboard || '') + '</textarea>' +
              '</div>' +
            '</div>' +
            '<div id="set-err" class="mt-4"></div>' +
            '<div class="mt-5">' +
              '<button type="submit" class="btn btn-primary btn-lg" id="btn-set-save">' + UI.icon('check', 16) + ' Simpan Pengaturan</button>' +
            '</div>' +
          '</form>' +
        '</div>';

      container.querySelector('#btn-go-my-pw').addEventListener('click', function () {
        ctx.navigate('pac-profil');
      });

      container.querySelector('#form-settings').addEventListener('submit', async function (e) {
        e.preventDefault();
        const errBox = container.querySelector('#set-err');
        errBox.innerHTML = '';
        const btn = container.querySelector('#btn-set-save');
        UI.setBtnLoading(btn, true, 'Menyimpan...');
        try {
          await API.call('admin.settings.save', {
            nama_portal: container.querySelector('#set-nama').value.trim(),
            portal_url: container.querySelector('#set-url').value.trim(),
            email_notif_pc: container.querySelector('#set-email-pc').value.trim(),
            email_notif_pengaduan: container.querySelector('#set-email-adu').value.trim(),
            email_notif_pac_aktif: container.querySelector('#set-email-pac').checked,
            wa_wasek_nama: container.querySelector('#set-wasek-nama').value.trim(),
            wa_wasek_nomor: container.querySelector('#set-wasek-no').value.trim(),
            wa_waka_nama: container.querySelector('#set-waka-nama').value.trim(),
            wa_waka_nomor: container.querySelector('#set-waka-no').value.trim(),
            pengumuman_dashboard: container.querySelector('#set-pengumuman').value.trim(),
          });
          await ctx.refreshPublic().catch(function () {});
          UI.toast('Pengaturan portal berhasil disimpan.', 'success');
        } catch (err) {
          errBox.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>' + UI.esc(err.message) + '</div></div>';
        } finally {
          UI.setBtnLoading(btn, false);
        }
      });
    } catch (err) {
      if (!isAlive(container, token)) return;
      renderErrorBox(container, err.message, function () { renderAdminSettings(container, ctx); });
    }
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 12. PANEL ADMIN PC — LOG AUDIT AKTIVITAS
  // ──────────────────────────────────────────────────────────────────────────
  async function renderAdminAudit(container, ctx) {
    const token = nextRenderToken();

    container.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1>Log Audit Admin</h1>' +
          '<p class="page-head-sub">Rekam jejak otomatis perubahan status, akun, agenda, pedoman, dan pengaturan oleh Admin PC.</p>' +
        '</div>' +
        '<div class="action-row">' +
          '<select class="select" id="aud-limit" style="width:auto;min-width:120px;" aria-label="Jumlah Data">' +
            '<option value="50">50 terbaru</option>' +
            '<option value="100">100 terbaru</option>' +
            '<option value="200">200 terbaru</option>' +
          '</select>' +
          '<button type="button" class="btn btn-outline btn-sm" id="aud-refresh">' + UI.icon('refresh', 15) + ' Segarkan</button>' +
        '</div>' +
      '</div>' +
      '<div id="aud-mount">' + UI.skeletonRows(5) + '</div>';

    const load = async function () {
      const mount = container.querySelector('#aud-mount');
      if (!mount) return;
      mount.innerHTML = UI.skeletonRows(5);
      const limit = Number(container.querySelector('#aud-limit').value) || 50;
      try {
        const data = await API.call('admin.audit.list', { limit: limit });
        if (!isAlive(container, token)) return;
        const rows = (data && data.audit) || [];
        if (!rows.length) {
          mount.innerHTML = UI.emptyState('history', 'Belum Ada Catatan Audit', 'Aktivitas administratif akan muncul di halaman ini.');
          return;
        }
        mount.innerHTML =
          '<div class="card card-flush">' +
            '<div class="table-wrap">' +
              '<table class="data-table">' +
                '<thead><tr><th>Waktu</th><th>Admin</th><th>Aksi</th><th>Target</th><th>Ringkasan</th></tr></thead>' +
                '<tbody>' +
                  rows.map(function (r) {
                    return (
                      '<tr>' +
                        '<td class="text-xs text-subtle" style="white-space:nowrap;">' + UI.esc(UI.formatDateTime(r.created_at)) + '</td>' +
                        '<td class="text-sm font-semibold">' + UI.esc(r.admin_nama) + '</td>' +
                        '<td><span class="badge pill-banom mono">' + UI.esc(r.aksi) + '</span></td>' +
                        '<td class="text-xs text-muted mono">' + UI.esc(r.target_tabel) + (r.target_id ? ' / ' + UI.esc(r.target_id) : '') + '</td>' +
                        '<td class="text-sm">' + UI.esc(r.ringkasan) + '</td>' +
                      '</tr>'
                    );
                  }).join('') +
                '</tbody>' +
              '</table>' +
            '</div>' +
          '</div>';
      } catch (err) {
        if (!isAlive(container, token)) return;
        renderErrorBox(mount, err.message, load);
      }
    };

    container.querySelector('#aud-limit').addEventListener('change', load);
    container.querySelector('#aud-refresh').addEventListener('click', load);
    load();
  }

  window.ViewsApp = {
    renderPacDashboard,
    renderPengajuanList,
    renderPacPengajuanForm,
    renderPengajuanDetail,
    renderPacProfil,
    renderAdminDashboard,
    renderAdminAgenda,
    renderAdminPedoman,
    renderAdminPengaduan,
    renderAdminUsers,
    renderAdminSettings,
    renderAdminAudit,
  };
})();