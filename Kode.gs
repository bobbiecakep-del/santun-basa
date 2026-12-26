/**
 * BACKEND GOOGLE APPS SCRIPT - SANTUN BASA
 * Spreadsheet ID: GANTI_DENGAN_ID_SPREADSHEET_ANDA
 */

const SPREADSHEET_ID = 'GANTI_DENGAN_ID_SPREADSHEET_ANDA';

/**
 * Mendapatkan referensi Spreadsheet (baik terikat/bound maupun standalone)
 */
function getSpreadsheet() {
  try {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) return active;
  } catch (err) {}
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

/**
 * Endpoint Utama GET: Terjemahan, Ambil Leaderboard, dan Submit Skor
 */
function doGet(e) {
  const output = ContentService.createTextOutput();
  output.setMimeType(ContentService.MimeType.JSON);

  try {
    const params = e ? e.parameter || {} : {};

    // 1. ROUTING UNTUK AMBIL LEADERBOARD (TOP 10)
    if (params.action === 'getLeaderboard') {
      const ss = getSpreadsheet();
      let sheet = ss.getSheetByName('Leaderboard');
      if (!sheet || sheet.getLastRow() <= 1) {
        return output.setContent(JSON.stringify([]));
      }

      const numRows = Math.min(10, sheet.getLastRow() - 1);
      const data = sheet.getRange(2, 1, numRows, 2).getValues();
      const leaderboard = data.map(row => ({ nama: row[0], skor: row[1] }));

      return output.setContent(JSON.stringify(leaderboard));
    }

    // 2. ROUTING UNTUK SIMPAN SKOR MINI GAME (VIA GET - ANTI KENDALA CORS)
    if (params.action === 'submitScore') {
      const nama = params.nama ? params.nama.toString().trim() : 'Anonim';
      const skor = parseInt(params.skor, 10) || 0;

      const ss = getSpreadsheet();
      let sheet = ss.getSheetByName('Leaderboard');
      if (!sheet) {
        sheet = ss.insertSheet('Leaderboard');
        sheet.appendRow(['Nama', 'Skor', 'Tanggal']);
      }

      sheet.appendRow([nama, skor, new Date()]);

      const lastRow = sheet.getLastRow();
      if (lastRow > 2) {
        const range = sheet.getRange(2, 1, lastRow - 1, 3);
        range.sort({ column: 2, ascending: false });
      }

      return output.setContent(JSON.stringify({ 
        status: 'success', 
        message: 'Skor ' + skor + ' atas nama ' + nama + ' berhasil dicatat!' 
      }));
    }

    // 3. ROUTING UNTUK FITUR TERJEMAHAN
    const text = params.text ? params.text.toString().trim() : '';
    const sourceLang = (params.source || 'id').toLowerCase();
    const targetLang = (params.target || 'ngoko').toLowerCase();

    if (!text) {
      return output.setContent(JSON.stringify({ status: 'error', message: 'Teks kosong' }));
    }

    // Jika bahasa sumber dan target sama, kembalikan langsung teks aslinya
    if (sourceLang === targetLang) {
      return output.setContent(JSON.stringify({
        status: 'success',
        original: text,
        translation: text
      }));
    }

    // === IMPLEMENTASI CACHE SERVICE OPTIMAL (< 100 KB) ===
    const cache = CacheService.getScriptCache();
    const cacheKey = 'dict_v2_' + sourceLang + '_' + targetLang;
    let cachedDict = cache.get(cacheKey);
    let dictMap;

    if (cachedDict) {
      dictMap = JSON.parse(cachedDict);
    } else {
      const ss = getSpreadsheet();
      const sheet = ss.getSheetByName('Kamus');
      if (!sheet) {
        return output.setContent(JSON.stringify({ status: 'error', message: "Sheet 'Kamus' tidak ditemukan" }));
      }

      const data = sheet.getDataRange().getValues();
      const headers = data[0].map(h => h.toString().toLowerCase().trim());
      const sourceIndex = headers.indexOf(sourceLang);
      const targetIndex = headers.indexOf(targetLang);

      if (sourceIndex === -1 || targetIndex === -1) {
        return output.setContent(JSON.stringify({ status: 'error', message: 'Parameter bahasa tidak valid' }));
      }

      dictMap = {};
      for (let i = 1; i < data.length; i++) {
        let key = data[i][sourceIndex] ? data[i][sourceIndex].toString().toLowerCase().trim() : '';
        let val = data[i][targetIndex] ? data[i][targetIndex].toString().trim() : '';
        if (key && val) {
          dictMap[key] = val;
        }
      }

      try {
        // Simpan pemetaan bahasa terkompresi ke RAM cache selama 6 jam (21600 detik)
        cache.put(cacheKey, JSON.stringify(dictMap), 21600);
      } catch (cacheErr) {
        // Abaikan jika melebihi batas cache
      }
    }
    // === AKHIR CACHE SERVICE ===

    // Eksekusi Mesin Terjemahan Cerdas (Mendukung Frasa Majemuk & Mempertahankan Tanda Baca)
    const translation = translateEngine(text, dictMap);

    return output.setContent(JSON.stringify({
      status: 'success',
      original: text,
      translation: translation
    }));

  } catch (error) {
    return output.setContent(JSON.stringify({ status: 'error', message: error.toString() }));
  }
}

/**
 * Mesin Penerjemah Cerdas:
 * 1. Mengganti frasa majemuk (2+ kata) terlebih dahulu
 * 2. Mengganti kata tunggal dengan mempertahankan tanda baca (, . ! ?) dan huruf kapital awal
 */
function translateEngine(text, dictMap) {
  if (!text || !dictMap) return text;

  // Kamus Inti Tambahan (Grammar & Modalitas Utama)
  const coreOverrides = {
    'akan': 'badhe',
    'mau': 'badhe',
    'ingin': 'kepingin',
    'bisa': 'saged',
    'dapat': 'pikantuk',
    'lagi': 'saweg',
    'sedang': 'nembe',
    'telah': 'sampun',
    'sudah': 'sampun',
    'belum': 'dereng',
    'saya': 'kula',
    'aku': 'kula',
    'anda': 'panjenengan',
    'tolong': 'tulung',
    'permisi': 'nyuwun sewu'
  };

  // Suntikkan jika belum ada di dictMap
  for (let k in coreOverrides) {
    if (!dictMap[k]) {
      dictMap[k] = coreOverrides[k];
    }
  }
  // Khusus 'saya', pastikan 'kula' bukan 'kawula'
  if (dictMap['saya'] === 'kawula') {
    dictMap['saya'] = 'kula';
  }

  // 1. Ekstraksi frasa majemuk dan urutkan berdasarkan panjang karakter terpanjang
  const phrases = Object.keys(dictMap)
    .filter(k => k.indexOf(' ') !== -1)
    .sort((a, b) => b.length - a.length);

  let result = text;

  // Terjemahkan frasa majemuk lebih dulu
  for (let i = 0; i < phrases.length; i++) {
    const phrase = phrases[i];
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp('\\b' + escaped + '\\b', 'gi');
    if (regex.test(result)) {
      result = result.replace(regex, function(match) {
        const trans = dictMap[phrase];
        if (match[0] === match[0].toUpperCase() && match[0] !== match[0].toLowerCase()) {
          return trans.charAt(0).toUpperCase() + trans.slice(1);
        }
        return trans;
      });
    }
  }

  // 2. Terjemahkan kata tunggal, tanda baca seperti koma dan titik dipertahankan
  result = result.replace(/\b[a-zA-Z0-9\'-]+\b/g, function(word) {
    const lower = word.toLowerCase();
    if (dictMap[lower]) {
      const trans = dictMap[lower];
      if (word[0] === word[0].toUpperCase() && word[0] !== word[0].toLowerCase()) {
        return trans.charAt(0).toUpperCase() + trans.slice(1);
      }
      return trans;
    }
    return word;
  });

  return result;
}

/**
 * Endpoint POST: Menerima Skor Mini Game Tebak Aksara (Leaderboard) via POST
 */
function doPost(e) {
  const output = ContentService.createTextOutput();
  output.setMimeType(ContentService.MimeType.JSON);

  try {
    const ss = getSpreadsheet();
    let sheet = ss.getSheetByName('Leaderboard');

    if (!sheet) {
      sheet = ss.insertSheet('Leaderboard');
      sheet.appendRow(['Nama', 'Skor', 'Tanggal']);
    }

    let payload;
    if (e && e.postData && e.postData.contents) {
      payload = JSON.parse(e.postData.contents);
    } else if (e && e.parameter) {
      payload = e.parameter;
    } else {
      payload = {};
    }

    const nama = payload.nama || 'Anonim';
    const skor = parseInt(payload.skor, 10) || 0;

    sheet.appendRow([nama, skor, new Date()]);

    const lastRow = sheet.getLastRow();
    if (lastRow > 2) {
      const range = sheet.getRange(2, 1, lastRow - 1, 3);
      range.sort({ column: 2, ascending: false });
    }

    return output.setContent(JSON.stringify({ status: 'success' }));
  } catch (error) {
    return output.setContent(JSON.stringify({ status: 'error', message: error.toString() }));
  }
}

/**
 * Fungsi utilitas untuk membersihkan cache jika Anda baru saja mengubah isi Spreadsheet
 */
function clearTranslationCache() {
  const cache = CacheService.getScriptCache();
  const langs = ['id', 'ngoko', 'krama', 'inggil'];
  const keys = [];
  for (let s of langs) {
    for (let t of langs) {
      keys.push('dict_v2_' + s + '_' + t);
    }
  }
  cache.removeAll(keys);
  Logger.log('Semua cache kamus terjemahan berhasil dibersihkan!');
}
