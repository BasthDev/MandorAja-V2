const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3777;
const STATE_FILE = path.join(__dirname, '..', 'checklist-state.json');

const ITEMS = [
  'App terbuka normal, tidak force close',
  'Background -> buka lagi, app tetap hidup',
  'Tidak ada popup izin saat app baru dibuka',
  'Form Ajukan Survei -> Tambah Foto -> popup Kamera/Galeri/Batal muncul',
  'Pilih Kamera -> izin diminta -> foto masuk form',
  'Pilih Galeri -> multi foto masuk (maks 5)',
  'Hapus thumbnail foto jalan',
  'Submit survei dengan foto berhasil',
  'Izin kamera hanya saat dipilih, bukan saat buka app',
  'Izin lokasi hanya saat "Lokasi Saya" di peta',
  'Peta tetap tampil tanpa izin lokasi',
  'Upload bukti transfer DP (popup kamera/galeri jalan)',
  'Mandor: klaim survei + RAB + log foto progres',
  'Mandor: pengajuan pengeluaran + foto struk',
  'Ganti foto profil',
  'Chat proyek mandor <-> client',
  'RAB & pembayaran termin tampil benar',
];

const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Checklist Test MandorAja</title>
<style>
  body { font-family: system-ui, sans-serif; max-width: 640px; margin: 24px auto; padding: 0 16px; background: #f8fafc; color: #0f172a; }
  h1 { font-size: 20px; }
  .item { display: flex; gap: 10px; align-items: flex-start; background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; margin-bottom: 8px; cursor: pointer; }
  .item.done { background: #ecfdf5; border-color: #a7f3d0; }
  .item.fail { background: #fef2f2; border-color: #fecaca; }
  .item.fail span::after { content: ' — GAGAL'; color: #dc2626; font-weight: 700; }
  .item input { width: 20px; height: 20px; margin-top: 2px; accent-color: #059669; }
  .status { margin: 16px 0; font-weight: 600; color: #475569; }
  .fail { color: #dc2626; }
</style>
</head>
<body>
<h1>Checklist Test MandorAja</h1>
<p class="status" id="status">Loading...</p>
<div id="list"></div>
<script>
const ITEMS = ${JSON.stringify(ITEMS)};
let state = {};
const list = document.getElementById('list');
const statusEl = document.getElementById('status');

function render() {
  list.innerHTML = '';
  ITEMS.forEach((text, i) => {
    const label = document.createElement('label');
    label.className = 'item' + (state[i] === 'fail' ? ' fail' : state[i] ? ' done' : '');
    label.innerHTML = '<input type="checkbox" ' + (state[i] ? 'checked' : '') + '> <span>' + (i + 1) + '. ' + text + '</span>';
    label.querySelector('input').addEventListener('change', (e) => {
      state[i] = e.target.checked;
      save();
    });
    list.appendChild(label);
  });
  const done = Object.values(state).filter(v => v === true).length;
  const failed = Object.keys(state).filter(k => state[k] === 'fail').length;
  statusEl.textContent = done + '/' + ITEMS.length + ' selesai' + (failed ? ' - ' + failed + ' ditandai GAGAL' : '');
}

async function save() {
  try {
    await fetch('/save', { method: 'POST', body: JSON.stringify(state) });
  } catch (e) { console.warn('save failed', e); }
  render();
}

// Klik kanan / tahan untuk tandai GAGAL (opsional): double-click = fail
list.addEventListener('dblclick', (e) => {
  const idx = ITEMS.findIndex((_, i) => e.target.closest('.item') === list.children[i]);
  if (idx >= 0) { state[idx] = state[idx] === 'fail' ? false : 'fail'; save(); }
});

fetch('/state').then(r => r.json()).then(s => { state = s; render(); }).catch(() => { state = {}; render(); });
</script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }
  if (req.method === 'GET' && req.url === '/state') {
    let state = {};
    try { state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch {}
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(state));
    return;
  }
  if (req.method === 'POST' && req.url === '/save') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      try {
        fs.writeFileSync(STATE_FILE, body);
        res.writeHead(200);
        res.end('ok');
      } catch (e) {
        res.writeHead(500);
        res.end(String(e));
      }
    });
    return;
  }
  res.writeHead(404);
  res.end('not found');
});

server.listen(PORT, () => {
  console.log(`Checklist server running: http://localhost:${PORT}`);
});
