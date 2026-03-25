// =================================================
// IP Calculator — Pure JavaScript (Bitwise Logic)
// =================================================

// ── Utility: konversi IP string → 32-bit integer ──
function ipToInt(ip) {
  const parts = ip.split('.').map(Number);
  // Gunakan unsigned right-shift (>>> 0) agar hasilnya unsigned 32-bit
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

// ── Utility: konversi 32-bit integer → IP string ──
function intToIp(num) {
  return [
    (num >>> 24) & 255,
    (num >>> 16) & 255,
    (num >>> 8) & 255,
    num & 255
  ].join('.');
}

// ── Validasi format IP Address ──
function isValidIp(ip) {
  const regex = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
  const match = ip.match(regex);
  if (!match) return false;
  // Setiap oktet harus 0–255
  return match.slice(1).every(octet => {
    const n = Number(octet);
    return n >= 0 && n <= 255;
  });
}

// ── Validasi subnet mask (harus berupa bit 1 kontinu lalu bit 0 kontinu) ──
function isValidSubnetMask(mask) {
  const num = ipToInt(mask);
  if (num === 0) return false; // /0 tidak valid di sini
  // Invert lalu tambah 1 → harus power of 2
  const inverted = (~num) >>> 0;
  return (inverted & (inverted + 1)) === 0;
}

// ── Konversi CIDR prefix → subnet mask string ──
function cidrToMask(prefix) {
  if (prefix === 0) return '0.0.0.0';
  const num = (0xFFFFFFFF << (32 - prefix)) >>> 0;
  return intToIp(num);
}

// ── Konversi subnet mask string → CIDR prefix ──
function maskToCidr(mask) {
  const num = ipToInt(mask);
  let count = 0;
  let n = num;
  while (n) {
    count += n & 1;
    n >>>= 1;
  }
  return count;
}

// ── Konversi integer → binary string (8-bit per oktet, dipisah titik) ──
function intToBinary(num) {
  return [
    ((num >>> 24) & 255).toString(2).padStart(8, '0'),
    ((num >>> 16) & 255).toString(2).padStart(8, '0'),
    ((num >>> 8) & 255).toString(2).padStart(8, '0'),
    (num & 255).toString(2).padStart(8, '0')
  ].join('.');
}

// ── Tentukan IP Class (berdasarkan oktet pertama) ──
function getIpClass(firstOctet) {
  if (firstOctet >= 1 && firstOctet <= 126) return 'A';
  if (firstOctet === 127) return 'Loopback';
  if (firstOctet >= 128 && firstOctet <= 191) return 'B';
  if (firstOctet >= 192 && firstOctet <= 223) return 'C';
  if (firstOctet >= 224 && firstOctet <= 239) return 'D (Multicast)';
  if (firstOctet >= 240 && firstOctet <= 255) return 'E (Reserved)';
  return 'Unknown';
}

// ── Tentukan Private atau Public ──
function getIpType(ipInt) {
  const a = (ipInt >>> 24) & 255;
  const b = (ipInt >>> 16) & 255;

  // 10.0.0.0 – 10.255.255.255
  if (a === 10) return 'Private';
  // 172.16.0.0 – 172.31.255.255
  if (a === 172 && b >= 16 && b <= 31) return 'Private';
  // 192.168.0.0 – 192.168.255.255
  if (a === 192 && b === 168) return 'Private';
  // 127.x.x.x — Loopback
  if (a === 127) return 'Loopback';
  // 169.254.x.x — Link-local
  if (a === 169 && b === 254) return 'Link-Local';
  return 'Public';
}

// ── Parse input subnet (bisa "255.255.255.0" atau "/24" atau "24") ──
function parseSubnet(input) {
  input = input.trim();

  // Format CIDR: /24 atau 24
  if (/^\/?\d{1,2}$/.test(input)) {
    const prefix = parseInt(input.replace('/', ''), 10);
    if (prefix < 1 || prefix > 32) return null;
    return { mask: cidrToMask(prefix), prefix };
  }

  // Format dotted: 255.255.255.0
  if (isValidIp(input) && isValidSubnetMask(input)) {
    return { mask: input, prefix: maskToCidr(input) };
  }

  return null;
}

// ══════════════════════════════════════
//   Auto-convert saat user mengetik
// ══════════════════════════════════════
const subnetInput = document.getElementById('subnetMask');
const autoConvertEl = document.getElementById('autoConvert');

subnetInput.addEventListener('input', function () {
  const val = this.value.trim();
  if (!val) { autoConvertEl.textContent = ''; return; }

  const parsed = parseSubnet(val);
  if (!parsed) { autoConvertEl.textContent = ''; return; }

  // Jika user ketik CIDR, tampilkan dotted mask
  if (/^\/?\d{1,2}$/.test(val)) {
    autoConvertEl.textContent = `↔ Subnet Mask: ${parsed.mask}`;
  } else {
    autoConvertEl.textContent = `↔ CIDR: /${parsed.prefix}`;
  }
});

// ══════════════════════════════════════
//   Calculate
// ══════════════════════════════════════
function calculate() {
  clearErrors();

  const ipRaw = document.getElementById('ipAddress').value.trim();
  const subnetRaw = document.getElementById('subnetMask').value.trim();

  let hasError = false;

  // Validasi IP
  if (!ipRaw) {
    showError('ipError', 'IP Address tidak boleh kosong.', 'ipAddress');
    hasError = true;
  } else if (!isValidIp(ipRaw)) {
    showError('ipError', 'Format IP tidak valid. Contoh: 192.168.1.10', 'ipAddress');
    hasError = true;
  }

  // Validasi Subnet
  if (!subnetRaw) {
    showError('subnetError', 'Subnet Mask / CIDR tidak boleh kosong.', 'subnetMask');
    hasError = true;
  } else if (!parseSubnet(subnetRaw)) {
    showError('subnetError', 'Subnet tidak valid. Contoh: 255.255.255.0 atau /24', 'subnetMask');
    hasError = true;
  }

  if (hasError) return;

  // ── Perhitungan bitwise ──
  const { mask, prefix } = parseSubnet(subnetRaw);
  const ipInt = ipToInt(ipRaw);
  const maskInt = ipToInt(mask);
  const wildcardInt = (~maskInt) >>> 0;

  const networkInt = (ipInt & maskInt) >>> 0;
  const broadcastInt = (networkInt | wildcardInt) >>> 0;
  const firstHostInt = (networkInt + 1) >>> 0;
  const lastHostInt = (broadcastInt - 1) >>> 0;
  const totalHosts = Math.pow(2, 32 - prefix) - 2;

  const firstOctet = (ipInt >>> 24) & 255;

  // ── Tampilkan hasil ──
  setText('networkAddress', intToIp(networkInt));
  setText('broadcastAddress', intToIp(broadcastInt));
  setText('firstHost', totalHosts > 0 ? intToIp(firstHostInt) : 'N/A');
  setText('lastHost', totalHosts > 0 ? intToIp(lastHostInt) : 'N/A');
  setText('totalHost', totalHosts > 0 ? totalHosts.toLocaleString('id-ID') : '0');
  setText('subnetResult', mask);
  setText('cidrResult', '/' + prefix);
  setText('ipClass', 'Class ' + getIpClass(firstOctet));
  setText('wildcardMask', intToIp(wildcardInt));
  setText('binarySubnet', intToBinary(maskInt));

  // IP Type — pakai badge
  const ipType = getIpType(ipInt);
  const typeEl = document.getElementById('ipType');
  const isPrivate = ipType === 'Private' || ipType === 'Loopback' || ipType === 'Link-Local';
  typeEl.innerHTML = `<span class="badge ${isPrivate ? 'badge-private' : 'badge-public'}">${ipType}</span>`;

  // Tampilkan section hasil
  const section = document.getElementById('resultsSection');
  section.classList.remove('hidden');

  // Re-trigger animasi card
  const cards = section.querySelectorAll('.result-card');
  cards.forEach(card => {
    card.style.animation = 'none';
    // eslint-disable-next-line no-unused-expressions
    card.offsetHeight; // reflow
    card.style.animation = '';
  });

  // Scroll ke hasil
  section.scrollIntoView({ behavior: 'smooth', block: 'start' });

  // Highlight baris di tabel cheat sheet
  highlightTableRow(prefix);
}

// ══════════════════════════════════════
//   Reset
// ══════════════════════════════════════
function resetForm() {
  document.getElementById('ipAddress').value = '';
  document.getElementById('subnetMask').value = '';
  clearErrors();
  autoConvertEl.textContent = '';
  document.getElementById('resultsSection').classList.add('hidden');
  document.getElementById('ipAddress').focus();
}

// ══════════════════════════════════════
//   Helper UI
// ══════════════════════════════════════
function showError(elementId, message, inputId) {
  document.getElementById(elementId).textContent = message;
  if (inputId) document.getElementById(inputId).classList.add('invalid');
}

function clearErrors() {
  document.getElementById('ipError').textContent = '';
  document.getElementById('subnetError').textContent = '';
  document.getElementById('ipAddress').classList.remove('invalid');
  document.getElementById('subnetMask').classList.remove('invalid');
}

function setText(id, value) {
  document.getElementById(id).textContent = value;
}

// ── Enter key → Calculate ──
document.addEventListener('keydown', function (e) {
  if (e.key === 'Enter') calculate();
});

// ══════════════════════════════════════
//   Cheat Sheet Table
// ══════════════════════════════════════

// Isi tabel referensi subnet saat halaman dimuat
(function buildCheatsheetTable() {
  const tbody = document.getElementById('subnetTableBody');
  const rows = [];

  for (let prefix = 32; prefix >= 1; prefix--) {
    const maskInt = prefix === 0 ? 0 : (0xFFFFFFFF << (32 - prefix)) >>> 0;
    const mask = intToIp(maskInt);
    const wildcard = intToIp((~maskInt) >>> 0);
    const totalAddresses = Math.pow(2, 32 - prefix);
    const usableHosts = totalAddresses > 2 ? totalAddresses - 2 : totalAddresses === 2 ? 0 : 1;

    // Tentukan class berdasarkan CIDR
    let cls = '';
    if (prefix >= 24)      cls = 'C';
    else if (prefix >= 16) cls = 'B';
    else if (prefix >= 8)  cls = 'A';
    else                   cls = '-';

    rows.push(
      `<tr data-prefix="${prefix}">` +
        `<td>/${prefix}</td>` +
        `<td>${mask}</td>` +
        `<td>${wildcard}</td>` +
        `<td>${totalAddresses.toLocaleString('id-ID')}</td>` +
        `<td>${usableHosts.toLocaleString('id-ID')}</td>` +
        `<td>${cls}</td>` +
      `</tr>`
    );
  }

  tbody.innerHTML = rows.join('');
})();

// Toggle buka/tutup tabel cheat sheet
function toggleCheatsheet() {
  const body = document.getElementById('cheatsheetBody');
  const chevron = document.getElementById('chevronIcon');
  body.classList.toggle('open');
  chevron.classList.toggle('open');
}

// Highlight baris tabel yang sesuai dengan prefix yang sedang dihitung
function highlightTableRow(prefix) {
  // Hapus highlight lama
  const oldRow = document.querySelector('.subnet-table tbody tr.active-row');
  if (oldRow) oldRow.classList.remove('active-row');

  // Highlight baris baru
  const newRow = document.querySelector(`.subnet-table tbody tr[data-prefix="${prefix}"]`);
  if (newRow) {
    newRow.classList.add('active-row');

    // Buka tabel jika belum terbuka
    const body = document.getElementById('cheatsheetBody');
    const chevron = document.getElementById('chevronIcon');
    if (!body.classList.contains('open')) {
      body.classList.add('open');
      chevron.classList.add('open');
    }

    // Scroll baris ke view dalam tabel
    setTimeout(() => {
      newRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 350);
  }
}
