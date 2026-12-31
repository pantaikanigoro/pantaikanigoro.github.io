/* ==================== KONFIGURASI GOOGLE SHEET ==================== */
const SHEET_ID = '1x8aR236Ml0bMj7fXQHRWcfK1C1lpw0uu5J7Kvhk6Bug';

/**
 * Mengambil data dari tab tertentu di Google Sheet menggunakan endpoint gviz JSON.
 * Mengembalikan array berisi baris-baris data (array of arrays).
 */
async function ambilDataSheet(namaTab) {
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&headers=1&sheet=${encodeURIComponent(namaTab)}`;
  const respon = await fetch(url);
  if (!respon.ok) throw new Error('Gagal terhubung ke Google Sheet');

  const teks = await respon.text();
  const jsonTeks = teks.substring(teks.indexOf('{'), teks.lastIndexOf('}') + 1);
  const data = JSON.parse(jsonTeks);

  if (data.status === 'error') throw new Error(`Tab "${namaTab}" tidak ditemukan atau error di Sheet`);

  const hasil = [];
  if (data.table.cols && data.table.cols.some(kol => kol.label)) {
    hasil.push(data.table.cols.map(kol => (kol.label || '').trim()));
  }

  data.table.rows.forEach(baris => {
    const selBaris = (baris.c || []).map(sel => {
      if (!sel || sel.v === null || sel.v === undefined) return '';
      return sel.f !== undefined ? sel.f : sel.v;
    });
    if (selBaris.some(isi => String(isi).trim() !== '')) {
      hasil.push(selBaris);
    }
  });

  return hasil;
}

/**
 * Mengambil daftar seluruh pantai yang dicentang (Tampilkan = TRUE) dari tab "Daftar Pantai".
 * Urutan kolom: A=Tampilkan, B=ID_Pantai, C=Nama_Pantai, D=Tagline, E=Jam_Buka, F=Tiket_Masuk,
 * G=Parkir, H=Fasilitas, I=Waktu_Terbaik, J=WA_Pengelola, K=Instagram, L=Maps_Link,
 * M=Maps_Embed, N=Foto_Utama, O=Narasi
 */
async function ambilDaftarPantai() {
  const baris = await ambilDataSheet('Daftar Pantai');
  const daftar = [];

  baris.forEach(kol => {
    const tampil = String(kol[0] || '').trim().toUpperCase();
    const id = String(kol[1] || '').trim().toLowerCase().replace(/\s+/g, '-');
    const nama = String(kol[2] || '').trim();

    if (tampil === 'TRUE' && id && nama) {
      daftar.push({
        id: id,
        nama: nama,
        tagline: String(kol[3] || '').trim(),
        jamBuka: String(kol[4] || '').trim(),
        tiketMasuk: String(kol[5] || '').trim(),
        parkir: String(kol[6] || '').trim(),
        fasilitas: String(kol[7] || '').trim(),
        waktuTerbaik: String(kol[8] || '').trim(),
        waPengelola: String(kol[9] || '').trim(),
        instagram: String(kol[10] || '').trim(),
        mapsLink: String(kol[11] || '').trim(),
        mapsEmbed: String(kol[12] || '').trim(),
        fotoUtama: ubahLinkFotoDrive(kol[13]),
        narasi: String(kol[14] || '').trim()
      });
    }
  });

  return daftar;
}

/**
 * Mengambil foto dari tab "Galeri" yang dicentang (Tampilkan = TRUE).
 * Urutan kolom: A=Tampilkan, B=Nama_Pantai, C=Link_Foto, D=Keterangan
 */
async function ambilGaleriPantai() {
  const baris = await ambilDataSheet('Galeri');
  const daftar = [];

  baris.forEach(kol => {
    const tampil = String(kol[0] || '').trim().toUpperCase();
    const pantai = String(kol[1] || '').trim();
    const foto = ubahLinkFotoDrive(kol[2]);
    const ket = String(kol[3] || '').trim();

    if (tampil === 'TRUE' && foto) {
      daftar.push({
        pantai: pantai || 'Kanigoro',
        url: foto,
        ket: ket || pantai || 'Wisata Pantai Kanigoro'
      });
    }
  });

  return daftar;
}

/**
 * Mengambil data UMKM dari tab "Publik".
 * Urutan kolom: A=Nama_Usaha, B=Kategori, C=Menu, D=WA, E=Foto, F=Lokasi_Pantai
 * Mengembalikan foto (utama/pertama) dan fotos (array seluruh foto tanpa terpotong).
 */
async function ambilDaftarUMKM() {
  const baris = await ambilDataSheet('Publik');
  return baris
    .filter(kol => {
      const nama = String(kol[0] || '').trim().toLowerCase();
      return nama && !nama.includes('nama usaha') && nama !== '#n/a';
    })
    .map(kol => {
      const semuaFoto = ubahBanyakLinkFotoDrive(kol[4]);
      return {
        nama: String(kol[0] || '').trim(),
        kategori: String(kol[1] || 'UMKM').trim(),
        menu: String(kol[2] || '').trim(),
        wa: String(kol[3] || '').trim(),
        foto: semuaFoto[0] || '',      // Foto pertama sebagai sampul utama
        fotos: semuaFoto,              // Semua foto (usaha/menu/fasilitas) dalam bentuk array
        pantai: String(kol[5] || '').trim()
      };
    });
}

/**
 * Mengubah satu link berbagi Google Drive menjadi link gambar langsung agar tampil di tag <img>.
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
 * Memecah banyak link foto dari satu sel (dipisah koma, titik koma, atau baris baru)
 * lalu mengubah masing-masing link Google Drive menjadi URL gambar langsung tanpa duplikat.
 */
function ubahBanyakLinkFotoDrive(raw) {
  if (!raw) return [];
  const hasil = String(raw)
    .split(/[\n,;]+/)
    .map(bagian => bagian.trim())
    .filter(bagian => bagian && bagian !== '-')
    .map(ubahLinkFotoDrive)
    .filter(Boolean);
  return [...new Set(hasil)];
}

/**
 * Merapikan format nomor WhatsApp (mengubah awalan 0 menjadi 62).
 */
function rapikanNomorWA(nomor) {
  let bersih = String(nomor || '').replace(/[^0-9]/g, '');
  if (bersih.startsWith('0')) bersih = '62' + bersih.slice(1);
  return bersih;
}

/**
 * Mengamankan teks dari Sheet sebelum dipasang ke HTML.
 */
function amanHTML(teks) {
  const div = document.createElement('div');
  div.textContent = teks || '';
  return div.innerHTML;
}

/**
 * Mengambil data homestay dari tab "Homestay" di Google Sheets.
 * Urutan kolom: A=Tampilkan, B=Nama Homestay, C=Pantai Terdekat,
 * D=Jarak ke Pantai, E=Tipe & Kapasitas, F=Harga per Malam,
 * G=Fasilitas, H=Check-in/out, I=No. WA, J=Maps, K=Foto, L=Catatan
 */
async function ambilDaftarHomestay() {
  const namaTab = 'Homestay';
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(namaTab)}`;
  const res = await fetch(url);
  const text = await res.text();
  const json = JSON.parse(text.substring(47).slice(0, -2));
  const rows = json.table.rows || [];

  return rows
    .map(r => {
      const c = r.c || [];
      const val = i => (c[i] && c[i].v !== null && c[i].v !== undefined) ? String(c[i].v).trim() : '';
      return {
        tampil: val(0).toUpperCase() === 'TRUE' || val(0) === '1' || val(0).toLowerCase() === 'ya',
        nama: val(1),
        pantai: val(2),
        jarak: val(3),
        tipe: val(4),
        harga: val(5),
        fasilitas: val(6),
        jam: val(7),
        wa: val(8),
        maps: val(9),
        foto: val(10),
        catatan: val(11)
      };
    })
    .filter(item => item.tampil && item.nama);
}