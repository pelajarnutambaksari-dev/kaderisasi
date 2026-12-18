/* assets/js/config.js — Konfigurasi Frontend Flat MPA */
(function (global) {
  'use strict';

  var APP_CONFIG = {
    // Ganti dengan URL Web App Google Apps Script terbaru (.../exec)
    API_URL: 'https://script.google.com/macros/s/GANTI_DENGAN_DEPLOYMENT_ID/exec',

    APP_NAME: 'Portal Kaderisasi PC IPNU IPPNU Kota Surabaya',
    ORG_NAME: 'PC IPNU IPPNU Kota Surabaya',
    TIMEZONE: 'Asia/Jakarta',
    SW_PATH: './sw.js',

    MAX_PDF_BYTES: 10 * 1024 * 1024, // 10 MB (sama dengan Config.gs)
    REQUEST_TIMEOUT_MS: 25000,
    UPLOAD_TIMEOUT_MS: 60000,
    SESSION_TTL_MS: 21600 * 1000,    // 6 jam (batas CacheService GAS)
    PUBLIC_CACHE_TTL_MS: 180 * 1000, // 3 menit cache sisi klien

    STORAGE_KEYS: {
      TOKEN: 'kad_auth_token',
      USER: 'kad_auth_user',
      EXPIRES_AT: 'kad_auth_expires_at',
      CLIENT_ID: 'kad_client_id',
      PUBLIC_INIT: 'kad_public_init_v2',
      DISMISSED_BANNER: 'kad_dismissed_banner_v2',
    },

    ROLES: {
      ADMIN: 'admin_pc',
      PAC: 'pac',
    },

    // Sesuaikan bila ada nama file HTML yang berbeda (sinkronkan juga dengan MAIL_ROUTES di Mailer.gs)
    PAGES: {
      HOME: 'index.html',
      PEDOMAN: 'pedoman.html',
      PENGADUAN: 'pengaduan.html',
      LOGIN: 'login.html',
      PAC_DASHBOARD: 'pac-dashboard.html',
      PAC_PENGAJUAN: 'pac-pengajuan.html',
      PAC_PROFIL: 'pac-profil.html',
      ADMIN_DASHBOARD: 'admin-dashboard.html',
      ADMIN_PENGAJUAN: 'admin-pengajuan.html',
      ADMIN_AGENDA: 'admin-agenda.html',
      ADMIN_PEDOMAN: 'admin-pedoman.html',
      ADMIN_PENGADUAN: 'admin-pengaduan.html',
      ADMIN_USERS: 'admin-users.html',
      ADMIN_SETTINGS: 'admin-settings.html',
      ADMIN_AUDIT: 'admin-audit.html',
    },

    STATUS_PENGAJUAN: {
      DIAJUKAN: 'Diajukan',
      DITINJAU: 'Sedang Ditinjau',
      REVISI: 'Perlu Revisi',
      DITOLAK: 'Ditolak',
      DISETUJUI: 'Disetujui',
    },

    STATUS_PENGADUAN: {
      BARU: 'Baru Masuk',
      DITANGANI: 'Sedang Ditangani',
      SELESAI: 'Selesai',
      TIDAK_VALID: 'Tidak Valid',
    },

    JENJANG: ['MAKESTA', 'LAKMUD'],
    BANOM: ['IPNU', 'IPPNU', 'Bersama'],
    KATEGORI_PENGADUAN: [
      'Administrasi/Prosedur',
      'Etika/Disiplin',
      'Instruktur/Materi',
      'Lainnya',
    ],

    DEFAULT_PUBLIC_SETTINGS: {
      nama_portal: 'Portal Kaderisasi PC IPNU IPPNU Kota Surabaya',
      site_name: 'Portal Kaderisasi PC IPNU IPPNU Kota Surabaya',
      org_name: 'PC IPNU IPPNU Kota Surabaya',
      tagline: 'Sistem Administrasi & Layanan Kaderisasi',
      footer_text: 'PC IPNU IPPNU Kota Surabaya',
      portal_url: '',
      contact_name: 'Wasek 2 PC',
      contact_wa: '',
      service_hours: '',
      wa_wasek_nama: 'Wasek 2 PC',
      wa_wasek_nomor: '',
      wa_waka_nama: 'Waka 2 PC',
      wa_waka_nomor: '',
      pengumuman_dashboard: '',
      banner_enabled: false,
      banner_level: 'info',
      banner_text: '',
      allow_submissions: true,
      closed_submission_note: 'Pengajuan kegiatan sementara ditutup oleh Admin PC.',
      allow_anonymous_report: true,
      maintenance_mode: false,
      maintenance_message: 'Portal sedang dalam pemeliharaan berkala. Silakan coba kembali beberapa saat lagi.',
      drive_pedoman_url: '',
    },
  };

  global.APP_CONFIG = APP_CONFIG;
})(window);