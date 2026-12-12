/* ==================== KONFIGURASI GOOGLE SHEET ==================== */
const SHEET_ID = '1x8aR236Ml0bMj7fXQHRWcfK1C1lpw0uu5J7Kvhk6Bug';

/**
 * Mengambil data dari tab tertentu di Google Sheet menggunakan endpoint gviz JSON.
 * Mengembalikan array berisi baris-baris data (array of arrays).
 */
async function ambilDataSheet(namaTab) {
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(namaTab)}`;
  const respon = await fetch(url);
  if (!respon.ok) throw new Error('Gagal terhubung ke Google Sheet');

  const teks = await respon.text();
  // Bersihkan pembungkus "google.visualization.Query.setResponse(...)" agar jadi JSON murni
  const jsonTeks = teks.substring(teks.indexOf('{'), teks.lastIndexOf('}') + 1);
  const data = JSON.parse(jsonTeks);

  if (data.status === 'error') throw new Error('Tab tidak ditemukan atau error di Sheet');

  const hasil = [];
  // Jika Google Sheet mengirim label header terpisah, masukkan sebagai baris pertama
  if (data.table.cols && data.table.cols.some(kol => kol.label)) {
    hasil.push(data.table.cols.map(kol => (kol.label || '').trim()));
  }

  // Ambil seluruh isi baris
  data.table.rows.forEach(baris => {
    const selBaris = (baris.c || []).map(sel => {
      if (!sel || sel.v === null || sel.v === undefined) return '';
      // Gunakan nilai terformat (f) jika ada, atau nilai asli (v)
      return sel.f !== undefined ? sel.f : sel.v;
    });
    // Abaikan baris yang kosong melompong
    if (selBaris.some(isi => String(isi).trim() !== '')) {
      hasil.push(selBaris);
    }
  });

  return hasil;
}

/**
 * Mengambil data tab "Info pantai" dan mengubahnya menjadi objek { kunci: isi }
 * Contoh pemakaian: info.jam_buka, info.tiket_masuk, dll.
 */
async function ambilInfoPantai() {
  const baris = await ambilDataSheet('Info pantai');
  const info = {};
  baris.forEach(kol => {
    const kunci = String(kol[0] || '').trim().toLowerCase();
    const isi = String(kol[1] || '').trim();
    if (kunci && kunci !== 'kunci' && isi) {
      info[kunci] = isi;
    }
  });
  return info;
}

/**
 * Mengubah link berbagi Google Drive menjadi link gambar langsung agar bisa tampil di tag <img>.
 * Mendukung format "/file/d/ID/view" maupun "?id=ID".
 */
function ubahLinkFotoDrive(url) {
  if (!url) return '';
  const teksUrl = String(url).trim();
  const cocok = teksUrl.match(/\/d\/([a-zA-Z0-9_-]+)/) || teksUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (cocok && cocok[1]) {
    return `https://lh3.googleusercontent.com/d/${cocok[1]}=w1000`;
  }
  return teksUrl;
}

/**
 * Mengubah link YouTube biasa (watch?v=... atau youtu.be/...) menjadi link embed iframe.
 */
function ubahLinkYoutubeEmbed(url) {
  if (!url) return '';
  const cocok = String(url).match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/);
  return cocok ? `https://www.youtube.com/embed/${cocok[1]}` : '';
}

/**
 * Mengamankan teks dari Sheet sebelum dipasang ke HTML (mencegah karakter aneh merusak tampilan).
 */
function amanHTML(teks) {
  const div = document.createElement('div');
  div.textContent = teks || '';
  return div.innerHTML;
}