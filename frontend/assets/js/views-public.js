/**
 * views-public.js
 * Tampilan publik & autentikasi (Agenda, Pedoman, Pengaduan, Login)
 * Portal Kaderisasi PC IPNU IPPNU Kota Surabaya.
 */
(function () {
  'use strict';

  const AGENDA_FILTER = { q: '', jenjang: '', timing: 'upcoming' };
  const PEDOMAN_FILTER = { q: '', kategori: '' };
  const ADUAN_STATE = { tab: 'submit', lastCode: '', lastPin: '' };

  let _pubToken = 0;
  function nextPubToken() {
    _pubToken += 1;
    return _pubToken;
  }

  function isGoogleDriveUrl(url) {
    const s = String(url || '').trim();
    return /^https:\/\/(drive|docs)\.google\.com\/[^\s]+$/i.test(s);
  }

  function isGoogleFormUrl(url) {
    const s = String(url || '').trim();
    return /^https:\/\/(forms\.gle\/[^\s]+|docs\.google\.com\/forms\/[^\s]+)$/i.test(s);
  }

  function getTodayYmd(ctx) {
    const d = ctx && ctx.state && ctx.state.publicData && ctx.state.publicData.server_date;
    if (d) return String(d);
    const now = new Date();
    return (
      now.getFullYear() + '-' +
      String(now.getMonth() + 1).padStart(2, '0') + '-' +
      String(now.getDate()).padStart(2, '0')
    );
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 1. AGENDA KADERISASI (BERANDA PUBLIK)
  // ──────────────────────────────────────────────────────────────────────────
  function renderAgenda(container, ctx) {
    const token = nextPubToken();
    const pub = (ctx.state && ctx.state.publicData) || {};
    const settings = pub.settings || {};
    const agendaAll = Array.isArray(pub.agenda) ? pub.agenda : [];
    const today = getTodayYmd(ctx);

    const upcomingAll = agendaAll.filter(function (a) {
      return (a.tgl_selesai || a.tgl_mulai || '') >= today;
    });
    const makestaCount = upcomingAll.filter(function (a) {
      return String(a.jenjang || '').toUpperCase() === 'MAKESTA';
    }).length;
    const lakmudCount = upcomingAll.filter(function (a) {
      return String(a.jenjang || '').toUpperCase() === 'LAKMUD';
    }).length;

    const loggedIn = Boolean(ctx.state && ctx.state.user);
    const dashRoute = loggedIn
      ? (ctx.state.user.role === 'admin_pc' ? 'admin-dashboard' : 'pac-dashboard')
      : 'login';

    container.innerHTML =
      '<section class="hero" aria-label="Pengantar Portal Kaderisasi">' +
        '<div class="hero-grid">' +
          '<div>' +
            '<div class="hero-eyebrow">' + UI.icon('shield', 14) + ' Portal Resmi Bidang Kaderisasi</div>' +
            '<h1>' + UI.esc(settings.nama_portal || window.APP_CONFIG.APP_NAME) + '</h1>' +
            '<p class="hero-desc">Jadwal terverifikasi MAKESTA &amp; LAKMUD se-Kota Surabaya, pedoman berkas resmi, jalur pengajuan PAC, serta kanal pengaduan pengkaderan.</p>' +
            '<div class="hero-actions">' +
              '<button type="button" class="btn btn-gold btn-lg" id="hero-cta-portal">' +
                UI.icon(loggedIn ? 'home' : 'login', 17) + ' ' + (loggedIn ? 'Buka Dashboard' : 'Masuk Portal PAC / PC') +
              '</button>' +
              '<button type="button" class="btn btn-hero-ghost btn-lg" data-pub-go="pedoman">' +
                UI.icon('folder', 17) + ' Pedoman &amp; Berkas' +
              '</button>' +
              '<button type="button" class="btn btn-hero-ghost btn-lg" data-pub-go="pengaduan">' +
                UI.icon('alert', 17) + ' Pengaduan' +
              '</button>' +
            '</div>' +
          '</div>' +
          '<div class="hero-stats">' +
            '<div class="hero-stat"><div class="hero-stat-val">' + upcomingAll.length + '</div><div class="hero-stat-lbl">Agenda Mendatang</div></div>' +
            '<div class="hero-stat"><div class="hero-stat-val">' + makestaCount + '</div><div class="hero-stat-lbl">MAKESTA Aktif</div></div>' +
            '<div class="hero-stat"><div class="hero-stat-val">' + lakmudCount + '</div><div class="hero-stat-lbl">LAKMUD Aktif</div></div>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<div class="page-head">' +
        '<div>' +
          '<h2>Agenda Kaderisasi</h2>' +
          '<p class="page-head-sub">Kegiatan yang telah disetujui dan diterbitkan oleh PC IPNU IPPNU Kota Surabaya.</p>' +
        '</div>' +
        '<button type="button" class="btn btn-outline btn-sm" id="pub-agenda-refresh">' + UI.icon('refresh', 15) + ' Segarkan</button>' +
      '</div>' +

      '<div class="filter-bar">' +
        '<div class="search-wrap">' +
          UI.icon('search', 16) +
          '<input type="search" class="input" id="pub-ag-q" placeholder="Cari PAC, judul kegiatan, atau lokasi..." value="' + UI.esc(AGENDA_FILTER.q) + '" />' +
        '</div>' +
        '<div class="chip-group" role="group" aria-label="Filter Jenjang">' +
          '<button type="button" class="chip' + (AGENDA_FILTER.jenjang === '' ? ' active' : '') + '" data-ag-jenjang="">Semua</button>' +
          '<button type="button" class="chip' + (AGENDA_FILTER.jenjang === 'MAKESTA' ? ' active' : '') + '" data-ag-jenjang="MAKESTA">MAKESTA</button>' +
          '<button type="button" class="chip' + (AGENDA_FILTER.jenjang === 'LAKMUD' ? ' active' : '') + '" data-ag-jenjang="LAKMUD">LAKMUD</button>' +
        '</div>' +
        '<select class="select" id="pub-ag-timing" style="width:auto;min-width:155px;" aria-label="Filter Waktu">' +
          '<option value="upcoming"' + (AGENDA_FILTER.timing === 'upcoming' ? ' selected' : '') + '>Mendatang &amp; Aktif</option>' +
          '<option value="past"' + (AGENDA_FILTER.timing === 'past' ? ' selected' : '') + '>Sudah Selesai</option>' +
          '<option value="all"' + (AGENDA_FILTER.timing === 'all' ? ' selected' : '') + '>Semua Jadwal</option>' +
        '</select>' +
      '</div>' +

      '<div id="pub-ag-mount"></div>';

    container.querySelector('#hero-cta-portal').addEventListener('click', function () {
      ctx.navigate(dashRoute);
    });
    container.querySelectorAll('[data-pub-go]').forEach(function (btn) {
      btn.addEventListener('click', function () { ctx.navigate(btn.dataset.pubGo); });
    });

    const refreshBtn = container.querySelector('#pub-agenda-refresh');
    refreshBtn.addEventListener('click', async function () {
      UI.setBtnLoading(refreshBtn, true, 'Memuat...');
      try {
        await ctx.refreshPublic();
        if (token === _pubToken) renderAgenda(container, ctx);
      } catch (err) {
        UI.toast(err.message, 'error');
        UI.setBtnLoading(refreshBtn, false);
      }
    });

    const drawList = function () {
      const mount = container.querySelector('#pub-ag-mount');
      if (!mount) return;
      const q = AGENDA_FILTER.q.trim().toLowerCase();

      const filtered = agendaAll.filter(function (a) {
        const endDate = a.tgl_selesai || a.tgl_mulai || '';
        const isPast = endDate && endDate < today;
        if (AGENDA_FILTER.timing === 'upcoming' && isPast) return false;
        if (AGENDA_FILTER.timing === 'past' && !isPast) return false;
        if (AGENDA_FILTER.jenjang && String(a.jenjang || '').toUpperCase() !== AGENDA_FILTER.jenjang) return false;
        if (q) {
          const hay = (a.judul + ' ' + a.nama_pac + ' ' + a.lokasi + ' ' + a.jenjang + ' ' + a.banom).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      if (!filtered.length) {
        mount.innerHTML = UI.emptyState(
          'calendar',
          'Belum Ada Agenda yang Sesuai',
          'Coba ubah filter jenjang, rentang waktu, atau kata kunci pencarian Anda.'
        );
        return;
      }

      mount.innerHTML =
        '<div class="grid-3">' +
          filtered.map(function (a) {
            const endDate = a.tgl_selesai || a.tgl_mulai || '';
            const isPast = endDate && endDate < today;
            const isLakmud = String(a.jenjang || '').toUpperCase() === 'LAKMUD';
            const posterUrl = UI.safeUrl(a.url_poster);
            const formUrl = UI.safeUrl(a.url_google_form);

            return (
              '<article class="agenda-card">' +
                (posterUrl
                  ? '<img class="agenda-poster" src="' + UI.esc(posterUrl) + '" alt="Poster ' + UI.esc(a.judul) + '" loading="lazy" />'
                  : '<div class="agenda-strip' + (isLakmud ? ' is-lakmud' : '') + '"></div>') +
                '<div class="agenda-body">' +
                  '<div class="flex flex-wrap items-center justify-between gap-2">' +
                    '<div class="flex flex-wrap gap-2">' + UI.jenjangPill(a.jenjang) + UI.banomPill(a.banom) + '</div>' +
                    '<span class="badge ' + (isPast ? 'pill-past' : 'pill-live') + '">' + (isPast ? 'Selesai' : 'Terbuka') + '</span>' +
                  '</div>' +
                  '<div class="agenda-pac">' + UI.esc(a.nama_pac) + '</div>' +
                  '<h3 class="agenda-title">' + UI.esc(a.judul) + '</h3>' +
                  '<div class="meta-list">' +
                    '<div class="meta-row">' + UI.icon('calendar', 15) + '<span>' + UI.esc(UI.formatDateRange(a.tgl_mulai, a.tgl_selesai)) + '</span></div>' +
                    '<div class="meta-row">' + UI.icon('mapPin', 15) + '<span class="break-word">' + UI.esc(a.lokasi) + '</span></div>' +
                  '</div>' +
                '</div>' +
                '<div class="agenda-footer">' +
                  '<span class="text-xs text-subtle">Terverifikasi PC</span>' +
                  (formUrl && !isPast
                    ? '<a href="' + UI.esc(formUrl) + '" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">Daftar ' + UI.icon('external', 13) + '</a>'
                    : '<span class="text-xs text-subtle">' + (isPast ? 'Arsip kegiatan' : 'Info panitia') + '</span>') +
                '</div>' +
              '</article>'
            );
          }).join('') +
        '</div>';
    };

    drawList();

    container.querySelector('#pub-ag-q').addEventListener('input', function (e) {
      AGENDA_FILTER.q = e.target.value;
      drawList();
    });
    container.querySelectorAll('[data-ag-jenjang]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        AGENDA_FILTER.jenjang = btn.dataset.agJenjang;
        container.querySelectorAll('[data-ag-jenjang]').forEach(function (b) {
          b.classList.toggle('active', b === btn);
        });
        drawList();
      });
    });
    container.querySelector('#pub-ag-timing').addEventListener('change', function (e) {
      AGENDA_FILTER.timing = e.target.value;
      drawList();
    });
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 2. PEDOMAN & CONTOH BERKAS (KATALOG VIEW-ONLY)
  // ──────────────────────────────────────────────────────────────────────────
  function renderPedoman(container, ctx) {
    const token = nextPubToken();
    const pub = (ctx.state && ctx.state.publicData) || {};
    const items = Array.isArray(pub.pedoman) ? pub.pedoman : [];

    const categories = [];
    const seen = {};
    items.forEach(function (it) {
      const k = String(it.kategori || 'Umum').trim();
      if (!seen[k]) {
        seen[k] = true;
        categories.push(k);
      }
    });

    container.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1>Pedoman &amp; Contoh Berkas</h1>' +
          '<p class="page-head-sub">Dokumen dan folder Google Drive resmi (akses lihat saja) untuk persiapan MAKESTA &amp; LAKMUD.</p>' +
        '</div>' +
        '<button type="button" class="btn btn-outline btn-sm" id="pub-pdm-refresh">' + UI.icon('refresh', 15) + ' Segarkan</button>' +
      '</div>' +

      '<div class="filter-bar">' +
        '<div class="search-wrap">' +
          UI.icon('search', 16) +
          '<input type="search" class="input" id="pub-pdm-q" placeholder="Cari judul pedoman, template, atau kategori..." value="' + UI.esc(PEDOMAN_FILTER.q) + '" />' +
        '</div>' +
        '<select class="select" id="pub-pdm-kat" style="width:auto;min-width:180px;" aria-label="Filter Kategori">' +
          '<option value="">Semua Kategori</option>' +
          categories.map(function (k) {
            return '<option value="' + UI.esc(k) + '"' + (PEDOMAN_FILTER.kategori === k ? ' selected' : '') + '>' + UI.esc(k) + '</option>';
          }).join('') +
        '</select>' +
      '</div>' +

      '<div id="pub-pdm-mount"></div>';

    const refreshBtn = container.querySelector('#pub-pdm-refresh');
    refreshBtn.addEventListener('click', async function () {
      UI.setBtnLoading(refreshBtn, true, 'Memuat...');
      try {
        await ctx.refreshPublic();
        if (token === _pubToken) renderPedoman(container, ctx);
      } catch (err) {
        UI.toast(err.message, 'error');
        UI.setBtnLoading(refreshBtn, false);
      }
    });

    const draw = function () {
      const mount = container.querySelector('#pub-pdm-mount');
      if (!mount) return;
      const q = PEDOMAN_FILTER.q.trim().toLowerCase();

      const filtered = items.filter(function (it) {
        if (PEDOMAN_FILTER.kategori && String(it.kategori || '') !== PEDOMAN_FILTER.kategori) return false;
        if (q) {
          const hay = (it.judul + ' ' + it.kategori + ' ' + it.deskripsi).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      if (!filtered.length) {
        mount.innerHTML = UI.emptyState('folder', 'Belum Ada Berkas Pedoman', 'Dokumen pedoman akan tampil di sini setelah ditambahkan oleh Admin PC.');
        return;
      }

      const grouped = {};
      const order = [];
      filtered.forEach(function (it) {
        const kat = String(it.kategori || 'Umum').trim();
        if (!grouped[kat]) {
          grouped[kat] = [];
          order.push(kat);
        }
        grouped[kat].push(it);
      });

      mount.innerHTML = order.map(function (kat) {
        const list = grouped[kat];
        return (
          '<div class="section-title-row"><h3>' + UI.icon('folder', 17) + ' ' + UI.esc(kat) + '</h3></div>' +
          '<div class="grid-2">' +
            list.map(function (it) {
              const tipe = String(it.tipe_ikon || 'folder').toLowerCase();
              const iconName = tipe === 'pdf' ? 'file' : tipe === 'doc' ? 'file' : 'folder';
              const iconCls = tipe === 'pdf' ? 'is-pdf' : tipe === 'doc' ? 'is-doc' : 'is-folder';
              const safeDrive = UI.safeUrl(it.url_drive);

              return (
                '<a class="pedoman-card" href="' + UI.esc(safeDrive || '#pedoman') + '"' +
                  (safeDrive ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' +
                  '<div class="pedoman-icon ' + iconCls + '">' + UI.icon(iconName, 22) + '</div>' +
                  '<div class="pedoman-info">' +
                    '<div class="pedoman-title">' + UI.esc(it.judul) + '</div>' +
                    (it.deskripsi ? '<div class="pedoman-desc">' + UI.esc(it.deskripsi) + '</div>' : '') +
                    '<div class="pedoman-cta">' + (safeDrive ? 'Buka di Google Drive ' + UI.icon('external', 14) : 'Tautan belum tersedia') + '</div>' +
                  '</div>' +
                '</a>'
              );
            }).join('') +
          '</div>'
        );
      }).join('');
    };

    draw();

    container.querySelector('#pub-pdm-q').addEventListener('input', function (e) {
      PEDOMAN_FILTER.q = e.target.value;
      draw();
    });
    container.querySelector('#pub-pdm-kat').addEventListener('change', function (e) {
      PEDOMAN_FILTER.kategori = e.target.value;
      draw();
    });
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 3. PENGADUAN PENGKADERAN (KIRIM LAPORAN & CEK STATUS)
  // ──────────────────────────────────────────────────────────────────────────
  function renderPengaduan(container, ctx) {
    nextPubToken();
    const today = getTodayYmd(ctx);

    container.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1>Pengaduan Pengkaderan</h1>' +
          '<p class="page-head-sub">Kanal pelaporan tertutup khusus Admin PC. Simpan Kode Tiket &amp; PIN untuk memantau tindak lanjut.</p>' +
        '</div>' +
      '</div>' +

      '<div class="tabs" role="tablist">' +
        '<button type="button" class="tab-btn' + (ADUAN_STATE.tab === 'submit' ? ' active' : '') + '" data-adu-tab="submit">' +
          UI.icon('send', 15) + ' Kirim Laporan' +
        '</button>' +
        '<button type="button" class="tab-btn' + (ADUAN_STATE.tab === 'track' ? ' active' : '') + '" data-adu-tab="track">' +
          UI.icon('search', 15) + ' Cek Status Tiket' +
        '</button>' +
      '</div>' +

      '<div id="adu-pane"></div>';

    const drawPane = function () {
      const pane = container.querySelector('#adu-pane');
      if (!pane) return;
      container.querySelectorAll('[data-adu-tab]').forEach(function (btn) {
        btn.classList.toggle('active', btn.dataset.aduTab === ADUAN_STATE.tab);
      });

      if (ADUAN_STATE.tab === 'track') {
        drawTrackPane(pane);
      } else {
        drawSubmitPane(pane, today);
      }
    };

    container.querySelectorAll('[data-adu-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ADUAN_STATE.tab = btn.dataset.aduTab;
        drawPane();
      });
    });

    drawPane();
  }

  function drawSubmitPane(pane, today) {
    pane.innerHTML =
      '<div class="card" style="max-width:780px;">' +
        '<form id="form-aduan" novalidate>' +
          '<div class="honeypot-field" aria-hidden="true">' +
            '<label for="adu-hp">Website</label>' +
            '<input type="text" id="adu-hp" name="website" tabindex="-1" autocomplete="off" />' +
          '</div>' +

          '<label class="toggle-card mb-4">' +
            '<div>' +
              '<div class="font-bold text-sm">Kirim Sebagai Anonim</div>' +
              '<div class="hint">Identitas dan nomor WhatsApp tidak diwajibkan bila Anda memilih anonim.</div>' +
            '</div>' +
            '<span class="switch"><input type="checkbox" id="adu-anonim" checked /><span class="switch-track"></span></span>' +
          '</label>' +

          '<div class="form-grid">' +
            '<div class="field" id="adu-nama-wrap" style="display:none;">' +
              '<label class="label" for="adu-nama">Nama Pelapor <span class="required">*</span></label>' +
              '<input type="text" class="input" id="adu-nama" maxlength="100" placeholder="Nama lengkap Anda" />' +
            '</div>' +
            '<div class="field" id="adu-wa-wrap" style="display:none;">' +
              '<label class="label" for="adu-wa">No. WhatsApp (Opsional)</label>' +
              '<input type="tel" class="input" id="adu-wa" maxlength="22" placeholder="0812xxxxxxxx" />' +
            '</div>' +

            '<div class="field">' +
              '<label class="label" for="adu-kategori">Kategori Pengaduan <span class="required">*</span></label>' +
              '<select class="select" id="adu-kategori">' +
                '<option value="Pelanggaran Prosedur Kaderisasi">Pelanggaran Prosedur Kaderisasi</option>' +
                '<option value="Pungutan / Administrasi Tidak Wajar">Pungutan / Administrasi Tidak Wajar</option>' +
                '<option value="Kekerasan / Perundungan / Etika">Kekerasan / Perundungan / Etika</option>' +
                '<option value="Penyalahgunaan Atribut / Identitas">Penyalahgunaan Atribut / Identitas</option>' +
                '<option value="Lainnya">Lainnya</option>' +
              '</select>' +
            '</div>' +
            '<div class="field">' +
              '<label class="label" for="adu-kegiatan">Kegiatan Terkait <span class="required">*</span></label>' +
              '<select class="select" id="adu-kegiatan">' +
                '<option value="MAKESTA">MAKESTA</option>' +
                '<option value="LAKMUD">LAKMUD</option>' +
                '<option value="Pra-Kaderisasi / Lainnya">Pra-Kaderisasi / Lainnya</option>' +
              '</select>' +
            '</div>' +
            '<div class="field">' +
              '<label class="label" for="adu-lokasi">PAC / Lokasi Kejadian</label>' +
              '<input type="text" class="input" id="adu-lokasi" maxlength="150" placeholder="Contoh: PAC Tambaksari / Gedung X" />' +
            '</div>' +
            '<div class="field">' +
              '<label class="label" for="adu-tgl">Tanggal Kejadian <span class="required">*</span></label>' +
              '<input type="date" class="input" id="adu-tgl" max="' + UI.esc(today) + '" value="' + UI.esc(today) + '" required />' +
            '</div>' +
            '<div class="field field-full">' +
              '<label class="label" for="adu-kronologi">Kronologi Singkat &amp; Jelas <span class="required">*</span></label>' +
              '<textarea class="textarea" id="adu-kronologi" maxlength="3000" placeholder="Ceritakan waktu, tempat, pihak terkait, serta dampak yang terjadi (minimal 20 karakter)." required></textarea>' +
            '</div>' +
            '<div class="field field-full">' +
              '<label class="label" for="adu-bukti">Link Bukti Google Drive (Opsional)</label>' +
              '<input type="url" class="input" id="adu-bukti" maxlength="500" placeholder="https://drive.google.com/..." />' +
              '<span class="hint">Jika melampirkan foto/dokumen, pastikan tautan berasal dari Google Drive.</span>' +
            '</div>' +
          '</div>' +

          '<div id="adu-err" class="mt-4"></div>' +

          '<div class="mt-5">' +
            '<button type="submit" class="btn btn-primary btn-lg" id="btn-adu-submit">' +
              UI.icon('send', 16) + ' Kirim Pengaduan' +
            '</button>' +
          '</div>' +
        '</form>' +
      '</div>';

    const anonCheck = pane.querySelector('#adu-anonim');
    const namaWrap = pane.querySelector('#adu-nama-wrap');
    const waWrap = pane.querySelector('#adu-wa-wrap');
    const syncAnon = function () {
      const show = !anonCheck.checked;
      namaWrap.style.display = show ? 'flex' : 'none';
      waWrap.style.display = show ? 'flex' : 'none';
    };
    anonCheck.addEventListener('change', syncAnon);
    syncAnon();

    pane.querySelector('#form-aduan').addEventListener('submit', async function (e) {
      e.preventDefault();
      const errBox = pane.querySelector('#adu-err');
      errBox.innerHTML = '';

      const isAnon = anonCheck.checked;
      const nama = (pane.querySelector('#adu-nama').value || '').trim();
      const wa = (pane.querySelector('#adu-wa').value || '').trim();
      const kategori = pane.querySelector('#adu-kategori').value;
      const kegiatan = pane.querySelector('#adu-kegiatan').value;
      const lokasi = (pane.querySelector('#adu-lokasi').value || '').trim();
      const tgl = pane.querySelector('#adu-tgl').value;
      const kronologi = (pane.querySelector('#adu-kronologi').value || '').trim();
      const bukti = (pane.querySelector('#adu-bukti').value || '').trim();
      const hp = (pane.querySelector('#adu-hp').value || '').trim();

      if (!isAnon && nama.length < 2) {
        errBox.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>Nama pelapor wajib diisi jika tidak memilih Anonim.</div></div>';
        return;
      }
      if (!tgl) {
        errBox.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>Tanggal kejadian wajib diisi.</div></div>';
        return;
      }
      if (kronologi.length < 20) {
        errBox.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>Kronologi minimal 20 karakter.</div></div>';
        return;
      }
      if (bukti && !isGoogleDriveUrl(bukti)) {
        errBox.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>Tautan bukti harus berasal dari Google Drive (https://drive.google.com/...).</div></div>';
        return;
      }

      const btn = pane.querySelector('#btn-adu-submit');
      UI.setBtnLoading(btn, true, 'Mengirim...');

      try {
        const res = await API.call(
          'pengaduan.submit',
          {
            is_anonim: isAnon,
            nama_pelapor: isAnon ? '' : nama,
            kontak_wa: isAnon ? '' : wa,
            kategori: kategori,
            kegiatan_terkait: kegiatan,
            lokasi_pac: lokasi,
            tanggal_kejadian: tgl,
            kronologi: kronologi,
            url_bukti: bukti,
            website: hp,
          },
          { noAuth: true }
        );

        ADUAN_STATE.lastCode = res.kode_tiket || '';
        ADUAN_STATE.lastPin = res.pin || '';

        pane.innerHTML =
          '<div class="receipt-box" style="max-width:640px;">' +
            '<div class="receipt-icon">' + UI.icon('checkCircle', 28) + '</div>' +
            '<h2>Laporan Berhasil Diterima</h2>' +
            '<p class="text-muted mt-2" style="margin-top:8px;">Simpan Kode Tiket dan PIN di bawah ini. PIN hanya ditampilkan <strong>satu kali</strong>.</p>' +
            '<div class="cred-grid">' +
              '<div class="cred-box">' +
                '<div class="cred-lbl">Kode Tiket</div>' +
                '<div class="cred-val">' + UI.esc(res.kode_tiket) + '</div>' +
              '</div>' +
              '<div class="cred-box">' +
                '<div class="cred-lbl">PIN Rahasia</div>' +
                '<div class="cred-val">' + UI.esc(res.pin) + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="action-row" style="justify-content:center;">' +
              '<button type="button" class="btn btn-outline" id="btn-copy-adu-cred">' + UI.icon('copy', 15) + ' Salin Tiket &amp; PIN</button>' +
              '<button type="button" class="btn btn-primary" id="btn-go-track-adu">Cek Status Sekarang</button>' +
            '</div>' +
          '</div>';

        pane.querySelector('#btn-copy-adu-cred').addEventListener('click', function () {
          UI.copyText('Kode Tiket: ' + res.kode_tiket + ' | PIN: ' + res.pin, 'Tiket & PIN');
        });
        pane.querySelector('#btn-go-track-adu').addEventListener('click', function () {
          ADUAN_STATE.tab = 'track';
          drawTrackPane(pane);
        });
        UI.toast('Pengaduan tercatat. Simpan Kode Tiket & PIN Anda.', 'success', 4500);
      } catch (err) {
        errBox.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>' + UI.esc(err.message) + '</div></div>';
        UI.setBtnLoading(btn, false);
      }
    });
  }

  function drawTrackPane(pane) {
    pane.innerHTML =
      '<div class="card" style="max-width:620px;">' +
        '<h3 style="font-size:1rem;font-weight:700;margin-bottom:6px;">Lacak Status Pengaduan</h3>' +
        '<p class="text-sm text-muted mb-4">Masukkan Kode Tiket dan PIN 6 digit yang Anda terima saat mengirim laporan.</p>' +
        '<form id="form-track-adu" novalidate>' +
          '<div class="form-grid">' +
            '<div class="field">' +
              '<label class="label" for="trk-kode">Kode Tiket <span class="required">*</span></label>' +
              '<input type="text" class="input mono" id="trk-kode" value="' + UI.esc(ADUAN_STATE.lastCode) + '" placeholder="ADU-2026-001" required />' +
            '</div>' +
            '<div class="field">' +
              '<label class="label" for="trk-pin">PIN 6 Digit <span class="required">*</span></label>' +
              '<input type="password" class="input mono" id="trk-pin" maxlength="10" inputmode="numeric" value="' + UI.esc(ADUAN_STATE.lastPin) + '" placeholder="123456" required />' +
            '</div>' +
          '</div>' +
          '<div id="trk-err" class="mt-3"></div>' +
          '<div class="mt-4">' +
            '<button type="submit" class="btn btn-primary" id="btn-trk-submit">' + UI.icon('search', 15) + ' Cek Status</button>' +
          '</div>' +
        '</form>' +
        '<div id="trk-result" class="mt-4"></div>' +
      '</div>';

    pane.querySelector('#form-track-adu').addEventListener('submit', async function (e) {
      e.preventDefault();
      const errBox = pane.querySelector('#trk-err');
      const resBox = pane.querySelector('#trk-result');
      errBox.innerHTML = '';
      resBox.innerHTML = '';

      const kode = (pane.querySelector('#trk-kode').value || '').trim().toUpperCase();
      const pin = (pane.querySelector('#trk-pin').value || '').trim();
      if (!kode || !pin) {
        errBox.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>Kode Tiket dan PIN wajib diisi.</div></div>';
        return;
      }

      const btn = pane.querySelector('#btn-trk-submit');
      UI.setBtnLoading(btn, true, 'Mengecek...');
      try {
        const res = await API.call('pengaduan.track', { kode_tiket: kode, pin: pin }, { noAuth: true });
        const d = res.pengaduan || {};
        resBox.innerHTML =
          '<div class="detail-grid">' +
            '<div class="detail-kv"><div class="detail-k">Kode Tiket</div><div class="detail-v mono">' + UI.esc(d.kode_tiket) + '</div></div>' +
            '<div class="detail-kv"><div class="detail-k">Status</div><div class="detail-v">' + UI.statusBadge(d.status) + '</div></div>' +
            '<div class="detail-kv"><div class="detail-k">Kategori</div><div class="detail-v">' + UI.esc(d.kategori) + '</div></div>' +
            '<div class="detail-kv"><div class="detail-k">Tanggal Kejadian</div><div class="detail-v">' + UI.esc(UI.formatDate(d.tanggal_kejadian)) + '</div></div>' +
            '<div class="detail-kv detail-kv-full"><div class="detail-k">Tanggapan Admin PC</div><div class="detail-v" style="font-weight:400;white-space:pre-line;">' + UI.esc(d.catatan_pc || 'Belum ada tanggapan tertulis dari Admin PC.') + '</div></div>' +
          '</div>';
      } catch (err) {
        errBox.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>' + UI.esc(err.message) + '</div></div>';
      } finally {
        UI.setBtnLoading(btn, false);
      }
    });
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 4. HALAMAN MASUK (LOGIN PAC & ADMIN PC)
  // ──────────────────────────────────────────────────────────────────────────
  function renderLogin(container, ctx) {
    nextPubToken();

    container.innerHTML =
      '<div class="auth-wrap">' +
        '<div class="auth-card">' +
          '<div class="auth-header">' +
            '<div class="auth-mark">' + UI.brandShield(28) + '</div>' +
            '<h1>Masuk Portal Kaderisasi</h1>' +
            '<p>Gunakan akun PAC atau Admin PC IPNU IPPNU Kota Surabaya.</p>' +
          '</div>' +

          '<form id="form-login" novalidate>' +
            '<div class="field mb-3">' +
              '<label class="label" for="login-email">Email Akun <span class="required">*</span></label>' +
              '<input type="email" class="input" id="login-email" autocomplete="email" placeholder="pac@email.com" required />' +
            '</div>' +
            '<div class="field mb-4">' +
              '<label class="label" for="login-pw">Password <span class="required">*</span></label>' +
              '<div class="input-pw-wrap">' +
                '<input type="password" class="input" id="login-pw" autocomplete="current-password" placeholder="Masukkan password" required />' +
                '<button type="button" class="pw-toggle" id="login-pw-toggle" aria-label="Tampilkan password">' + UI.icon('eye', 17) + '</button>' +
              '</div>' +
            '</div>' +

            '<div id="login-err" class="mb-3"></div>' +

            '<button type="submit" class="btn btn-primary btn-lg btn-block" id="btn-login-submit">' +
              UI.icon('login', 17) + ' Masuk Dashboard' +
            '</button>' +
          '</form>' +

          '<div class="text-center mt-4" style="text-align:center;">' +
            '<button type="button" class="btn btn-ghost btn-sm" id="login-back-pub">' + UI.icon('arrowLeft', 14) + ' Kembali ke Agenda Publik</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    const pwInput = container.querySelector('#login-pw');
    const pwToggle = container.querySelector('#login-pw-toggle');
    pwToggle.addEventListener('click', function () {
      const show = pwInput.type === 'password';
      pwInput.type = show ? 'text' : 'password';
      pwToggle.innerHTML = UI.icon(show ? 'eyeOff' : 'eye', 17);
    });

    container.querySelector('#login-back-pub').addEventListener('click', function () {
      ctx.navigate('agenda');
    });

    container.querySelector('#form-login').addEventListener('submit', async function (e) {
      e.preventDefault();
      const errBox = container.querySelector('#login-err');
      errBox.innerHTML = '';

      const email = (container.querySelector('#login-email').value || '').trim().toLowerCase();
      const password = pwInput.value || '';

      if (!email || !password) {
        errBox.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>Email dan password wajib diisi.</div></div>';
        return;
      }

      const btn = container.querySelector('#btn-login-submit');
      UI.setBtnLoading(btn, true, 'Memverifikasi...');
      try {
        const res = await API.call('auth.login', { email: email, password: password }, { noAuth: true, ignoreUnauthorized: true });
        UI.toast('Selamat datang, ' + ((res.user && res.user.nama_pac) || email) + '.', 'success', 2800);
        ctx.onLoginSuccess(res);
      } catch (err) {
        errBox.innerHTML = '<div class="callout callout-danger">' + UI.icon('alert', 16) + '<div>' + UI.esc(err.message) + '</div></div>';
        UI.setBtnLoading(btn, false);
      }
    });
  }

  window.ViewsPublic = {
    renderAgenda,
    renderPedoman,
    renderPengaduan,
    renderLogin,
  };
})();