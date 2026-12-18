/**
 * config.js
 * Konfigurasi utama frontend Portal Kaderisasi PC IPNU IPPNU Kota Surabaya.
 */
(function () {
  'use strict';

  window.APP_CONFIG = {
    APP_NAME: 'Portal Kaderisasi PC IPNU IPPNU Kota Surabaya',
    APP_SHORT: 'Kaderisasi Surabaya',
    VERSION: '1.0.0',

    // WAJIB DIGANTI dengan URL Web App Google Apps Script (berakhiran /exec)
    API_URL: 'https://script.google.com/macros/s/AKfycbzydzyVzjb_GwfsAxIkUh7TxHfGIWcCTi8qgZ9yW5DqpmKgZtNA3093aFr1rSdMIp0/exec',

    // Penyimpanan sesi lokal
    TOKEN_STORAGE_KEY: 'pk_sby_session_token',
    USER_STORAGE_KEY: 'pk_sby_user_cache',

    // Batas waktu request API (milidetik)
    REQUEST_TIMEOUT_MS: 25000,
    UPLOAD_TIMEOUT_MS: 60000,

    // Batas ukuran file surat permohonan PDF (10 MB)
    MAX_PDF_BYTES: 10 * 1024 * 1024,
  };
})();