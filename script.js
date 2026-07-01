// ==========================================================================
// JAVASCRIPT — RAKAMAN.ID (Mobile-Optimized)
// ==========================================================================

let databaseBarang = JSON.parse(localStorage.getItem('rakAmanData')) || [];
let kategoriAktif = 'Semua';

document.addEventListener('DOMContentLoaded', () => {
    initSplashScreen();
    initTheme();
    initNotifications();
    tampilkanRak();

    const form = document.getElementById('formBarang');
    if (form) form.addEventListener('submit', tambahBarang);

    const tglInput = document.getElementById('tglExpired');
    if (tglInput) {
        tglInput.min = new Date().toISOString().split('T')[0];
    }

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkAndNotify();
    });
});

// ===== SPLASH SCREEN =====
function initSplashScreen() {
    const splash = document.getElementById('splashScreen');
    const btn = document.getElementById('splashMasukBtn');
    if (!splash) return;

    localStorage.removeItem('rakAmanVisited');

    if (sessionStorage.getItem('rakAmanVisited')) {
        splash.remove();
        return;
    }

    if (btn) {
        btn.addEventListener('click', () => {
            sessionStorage.setItem('rakAmanVisited', '1');
            splash.classList.add('hidden');
            splash.addEventListener('transitionend', () => splash.remove(), { once: true });
        });
    }
}

// ===== TAB NAVIGATION =====
function switchTab(tabId, btnEl) {
    // Hide all tabs
    document.querySelectorAll('.tab-page').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));

    // Show target tab
    const tab = document.getElementById(tabId);
    if (tab) tab.classList.add('active');
    if (btnEl) btnEl.classList.add('active');

    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // If switching to Rak, refresh
    if (tabId === 'tabRak') tampilkanRak();
}

// ===== NOTIFICATIONS =====
async function initNotifications() {
    if ('serviceWorker' in navigator) {
        try {
            await navigator.serviceWorker.register('sw.js');
        } catch (err) {
            console.warn('[RakAman] SW error:', err);
        }
    }

    if (!('Notification' in window)) return;

    const dismissed = localStorage.getItem('rakAmanNotifDismissed');
    if (Notification.permission === 'granted') {
        updateNotifHeaderBadge(true);
        checkAndNotify();
    } else if (Notification.permission === 'denied') {
        if (!dismissed) showNotifBanner('denied');
    } else {
        if (!dismissed) showNotifBanner('default');
    }
}

function showNotifBanner(state) {
    const banner = document.getElementById('notifBanner');
    const title = document.getElementById('notifBannerTitle');
    const desc = document.getElementById('notifBannerDesc');
    const enableBtn = document.getElementById('notifEnableBtn');
    if (!banner) return;

    if (state === 'denied') {
        banner.classList.add('denied');
        if (title) title.textContent = 'Notifikasi Diblokir';
        if (desc) desc.textContent = 'Aktifkan via pengaturan browser';
        if (enableBtn) enableBtn.style.display = 'none';
    } else {
        banner.classList.remove('denied');
        if (title) title.textContent = 'Aktifkan Notifikasi';
        if (desc) desc.textContent = 'Peringatan otomatis saat produk hampir kadaluarsa';
        if (enableBtn) enableBtn.style.display = 'flex';
    }
    banner.style.display = 'flex';
}

async function requestNotificationPermission() {
    if (!('Notification' in window)) {
        showToast('Browser tidak mendukung notifikasi.', 'warning');
        return;
    }
    const result = await Notification.requestPermission();
    if (result === 'granted') {
        dismissNotifBanner();
        updateNotifHeaderBadge(true);
        showToast('🔔 Notifikasi berhasil diaktifkan!', 'success');
        checkAndNotify();
    } else if (result === 'denied') {
        showNotifBanner('denied');
        showToast('Izin notifikasi ditolak.', 'warning');
    }
}

function dismissNotifBanner() {
    const banner = document.getElementById('notifBanner');
    if (banner) {
        banner.style.transition = 'opacity 0.3s ease';
        banner.style.opacity = '0';
        setTimeout(() => banner.remove(), 300);
    }
    localStorage.setItem('rakAmanNotifDismissed', new Date().toDateString());
}

function updateNotifHeaderBadge(active) {
    const btn = document.getElementById('themeToggle');
    if (!btn) return;
    const existing = btn.querySelector('.notif-active-dot');
    if (active && !existing) {
        const dot = document.createElement('span');
        dot.className = 'notif-active-dot';
        btn.appendChild(dot);
    } else if (!active && existing) {
        existing.remove();
    }
}

async function checkAndNotify() {
    if (Notification.permission !== 'granted') return;
    if (databaseBarang.length === 0) return;

    const lastCheck = localStorage.getItem('rakAmanLastNotifCheck');
    const today = new Date().toDateString();
    if (lastCheck === today) return;
    localStorage.setItem('rakAmanLastNotifCheck', today);

    const expired = [], kritisParah = [], kritisNormal = [];
    databaseBarang.forEach(barang => {
        const info = hitungStatusWarna(barang);
        if (info.warna === 'merah') expired.push({ ...barang, sisaHari: info.sisaHariAkhir });
        else if (info.warna === 'kuning') {
            if (info.sisaHariAkhir <= 3) kritisParah.push({ ...barang, sisaHari: info.sisaHariAkhir });
            else kritisNormal.push({ ...barang, sisaHari: info.sisaHariAkhir });
        }
    });

    let delay = 0;
    if (expired.length > 0) {
        setTimeout(() => sendPushNotification(
            `⚠️ ${expired.length} Produk Sudah Kadaluarsa!`,
            `Segera singkirkan: ${expired.map(b => b.nama).join(', ')}`,
            'notif-expired'
        ), delay);
        delay += 1500;
    }
    if (kritisParah.length > 0) {
        setTimeout(() => sendPushNotification(
            `🔴 ${kritisParah.length} Produk Kritis! Segera Habiskan`,
            `Sisa ≤3 hari: ${kritisParah.map(b => `${b.nama} (${b.sisaHari} hr)`).join(', ')}`,
            'notif-kritis-parah'
        ), delay);
        delay += 1500;
    }
    if (kritisNormal.length > 0) {
        setTimeout(() => sendPushNotification(
            `⏳ ${kritisNormal.length} Produk Akan Kadaluarsa`,
            `Pantau: ${kritisNormal.map(b => `${b.nama} (${b.sisaHari} hr)`).join(', ')}`,
            'notif-kritis'
        ), delay);
    }
}

async function sendPushNotification(title, body, tag) {
    try {
        const swReg = await navigator.serviceWorker.ready;
        if (swReg && swReg.active) {
            swReg.active.postMessage({ type: 'SHOW_NOTIFICATION', title, body, tag, icon: 'icon-192.png', badge: 'icon-192.png' });
        }
    } catch (err) {
        console.warn('[RakAman] Push error:', err);
    }
}

// ===== THEME =====
function initTheme() {
    const saved = localStorage.getItem('rakAmanTheme') || 'light';
    document.documentElement.setAttribute('data-theme', saved);
    updateThemeIcon(saved);

    const btn = document.getElementById('themeToggle');
    if (btn) {
        btn.addEventListener('click', () => {
            const cur = document.documentElement.getAttribute('data-theme');
            const next = cur === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', next);
            localStorage.setItem('rakAmanTheme', next);
            updateThemeIcon(next);
            showToast(`Mode ${next === 'dark' ? 'Gelap' : 'Terang'} aktif`, 'info');
        });
    }
}

function updateThemeIcon(theme) {
    const sun = document.querySelector('.sun-icon');
    const moon = document.querySelector('.moon-icon');
    if (sun && moon) {
        sun.style.display = theme === 'dark' ? 'none' : 'block';
        moon.style.display = theme === 'dark' ? 'block' : 'none';
    }
}

// ===== TOAST =====
function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const icons = {
        success: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
        warning: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
        danger:  `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`,
        info:    `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
    };

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<div class="toast-icon">${icons[type] || icons.info}</div><div class="toast-message">${message}</div>`;
    container.appendChild(toast);

    requestAnimationFrame(() => {
        requestAnimationFrame(() => toast.classList.add('show'));
    });

    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 350);
    }, 3000);
}

// ===== CONFIRM MODAL =====
let confirmCallback = null;

function showConfirmModal(title, message, callback) {
    const modal = document.getElementById('confirmModal');
    const titleEl = document.getElementById('confirmTitle');
    const msgEl = document.getElementById('confirmMessage');
    const confirmBtn = document.getElementById('confirmConfirmBtn');
    const cancelBtn = document.getElementById('confirmCancelBtn');
    if (!modal) return;

    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.textContent = message;
    confirmCallback = callback;
    modal.style.display = 'flex';

    confirmBtn.onclick = () => { if (confirmCallback) confirmCallback(); closeConfirmModal(); };
    cancelBtn.onclick = closeConfirmModal;
    modal.onclick = (e) => { if (e.target === modal) closeConfirmModal(); };
}

function closeConfirmModal() {
    const modal = document.getElementById('confirmModal');
    if (modal) modal.style.display = 'none';
    confirmCallback = null;
}

// ===== STATUS LOGIC =====
function hitungStatusWarna(barang) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const tglExpPabrik = new Date(barang.tglExpiredPabrik);
    let sisaHariPabrik = Math.ceil((tglExpPabrik - today) / (1000 * 60 * 60 * 24));
    let sisaHariAkhir = sisaHariPabrik;
    let alasanTeks = `Sisa masa simpan pabrik: ${sisaHariPabrik} hari`;
    let persenSisa = 100;

    if (barang.statusBuka === 'Sudah' && barang.masaPaoBulan > 0) {
        const tglBuka = new Date(barang.tglDibuka);
        const tglMaksPao = new Date(tglBuka);
        tglMaksPao.setMonth(tglMaksPao.getMonth() + barang.masaPaoBulan);
        const sisaHariPao = Math.ceil((tglMaksPao - today) / (1000 * 60 * 60 * 24));

        if (sisaHariPao < sisaHariPabrik) {
            sisaHariAkhir = sisaHariPao;
            alasanTeks = `PAO ${barang.masaPaoBulan}M: sisa ${sisaHariPao} hari`;
            const totalMilis = tglMaksPao - tglBuka;
            const sisaMilis = tglMaksPao - today;
            persenSisa = (sisaMilis / totalMilis) * 100;
        } else {
            persenSisa = (sisaHariPabrik / 365) * 100;
        }
    } else {
        persenSisa = (sisaHariPabrik / 365) * 100;
    }

    persenSisa = Math.max(0, Math.min(100, persenSisa));

    let warna = 'hijau';
    let statusTeks = 'Aman Digunakan';

    if (sisaHariAkhir <= 0) {
        warna = 'merah';
        statusTeks = '⚠️ Sudah Expired!';
        persenSisa = 0;
    } else if (sisaHariAkhir <= 30) {
        warna = 'kuning';
        statusTeks = `⏳ Kritis! ${alasanTeks}`;
    } else {
        statusTeks = `✅ ${alasanTeks}`;
    }

    return { warna, statusTeks, persenSisa, sisaHariAkhir };
}

// ===== ADD PRODUCT =====
function tambahBarang(e) {
    e.preventDefault();

    const nama = document.getElementById('namaBarang').value.trim();
    const kategori = document.getElementById('kategori').value;
    const tglExpired = document.getElementById('tglExpired').value;
    const masaPao = parseInt(document.getElementById('masaPao').value) || 0;

    if (!nama) { showToast('Nama barang tidak boleh kosong!', 'danger'); return; }
    if (!tglExpired) { showToast('Tanggal expired harus diisi!', 'danger'); return; }

    const barangBaru = {
        id: Date.now(),
        nama, kategori,
        tglExpiredPabrik: tglExpired,
        masaPaoBulan: masaPao,
        statusBuka: 'Belum',
        tglDibuka: null
    };

    databaseBarang.push(barangBaru);
    simpanKeLocalStorage();

    // Reset form
    document.getElementById('formBarang').reset();
    const tglInput = document.getElementById('tglExpired');
    if (tglInput) tglInput.min = new Date().toISOString().split('T')[0];

    showToast(`"${nama}" berhasil disimpan ke Rak!`, 'success');

    // Switch to Rak tab to show new item
    const rakBtn = document.querySelector('.nav-item[data-tab="tabRak"]');
    switchTab('tabRak', rakBtn);

    // Haptic feedback (Android)
    if (navigator.vibrate) navigator.vibrate(50);
}

// ===== UPDATE STATS =====
function updateStatistik() {
    let total = databaseBarang.length, aman = 0, kritis = 0, expired = 0;
    databaseBarang.forEach(b => {
        const { warna } = hitungStatusWarna(b);
        if (warna === 'hijau') aman++;
        else if (warna === 'kuning') kritis++;
        else expired++;
    });
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('statTotal', total);
    set('statAman', aman);
    set('statKritis', kritis);
    set('statExpired', expired);
}

// ===== RENDER RAK =====
function tampilkanRak() {
    updateStatistik();
    const kontainer = document.getElementById('daftarBarang');
    if (!kontainer) return;
    kontainer.innerHTML = '';

    const filtered = databaseBarang.filter(b => kategoriAktif === 'Semua' || b.kategori === kategoriAktif);

    if (filtered.length === 0) {
        kontainer.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-emoji">📭</div>
                <h4>${kategoriAktif === 'Semua' ? 'Rak Masih Kosong' : 'Tidak Ada di Kategori Ini'}</h4>
                <p>${kategoriAktif === 'Semua' ? 'Tambah produk pertamamu via tab Tambah' : 'Coba pilih kategori lain atau tambah produk baru'}</p>
            </div>`;
        return;
    }

    // Sort: merah -> kuning -> hijau, then by sisa hari
    const bobot = { merah: 1, kuning: 2, hijau: 3 };
    filtered.sort((a, b) => {
        const sa = hitungStatusWarna(a), sb = hitungStatusWarna(b);
        if (bobot[sa.warna] !== bobot[sb.warna]) return bobot[sa.warna] - bobot[sb.warna];
        return sa.sisaHariAkhir - sb.sisaHariAkhir;
    });

    filtered.forEach(barang => {
        const info = hitungStatusWarna(barang);
        const tagEmoji = { Skincare: '✨', Kosmetik: '💄', Sembako: '🥫', Obat: '💊' }[barang.kategori] || '📦';

        let tombolBukaSegel = '';
        if (barang.statusBuka === 'Belum' && barang.masaPaoBulan > 0) {
            tombolBukaSegel = `
                <button class="btn-card-action btn-buka" onclick="bukaSegel(${barang.id})">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>
                    <span>Buka Segel</span>
                </button>`;
        } else if (barang.statusBuka === 'Sudah') {
            tombolBukaSegel = `
                <button class="btn-card-action btn-buka" style="opacity:0.5;cursor:not-allowed;" disabled>
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                    <span>Dibuka ${barang.tglDibuka}</span>
                </button>`;
        }

        const card = document.createElement('div');
        card.className = `card ${info.warna}`;
        card.innerHTML = `
            <div class="card-info">
                <span class="tag-kategori">${tagEmoji} ${barang.kategori}</span>
                <h3>${barang.nama}</h3>
                <div class="expiry-date">
                    <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                    <span>Exp: ${barang.tglExpiredPabrik}</span>
                </div>
                <div class="status-badge"><span>${info.statusTeks}</span></div>
                <div class="progress-container">
                    <div class="progress-header"><span>Masa Simpan</span><span>${Math.round(info.persenSisa)}%</span></div>
                    <div class="progress-bar"><div class="progress-fill" style="width:${info.persenSisa}%"></div></div>
                </div>
            </div>
            <div class="card-actions">
                ${tombolBukaSegel}
                <button class="btn-card-action btn-hapus" onclick="hapusBarang(${barang.id})" aria-label="Hapus">
                    <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                </button>
            </div>`;
        kontainer.appendChild(card);
    });
}

// ===== BUKA SEGEL =====
function bukaSegel(id) {
    const today = new Date().toISOString().split('T')[0];
    databaseBarang = databaseBarang.map(b => {
        if (b.id === id) {
            b.statusBuka = 'Sudah';
            b.tglDibuka = today;
            showToast(`Segel "${b.nama}" dibuka! PAO mulai berjalan.`, 'warning');
            if (navigator.vibrate) navigator.vibrate([30, 20, 30]);
        }
        return b;
    });
    simpanKeLocalStorage();
    tampilkanRak();
}

// ===== HAPUS BARANG =====
function hapusBarang(id) {
    const barang = databaseBarang.find(b => b.id === id);
    if (!barang) return;
    showConfirmModal(
        'Hapus Produk?',
        `Yakin ingin menghapus "${barang.nama}" dari rak? Tindakan ini tidak dapat dibatalkan.`,
        () => {
            databaseBarang = databaseBarang.filter(b => b.id !== id);
            simpanKeLocalStorage();
            tampilkanRak();
            showToast(`"${barang.nama}" dihapus dari Rak.`, 'danger');
            if (navigator.vibrate) navigator.vibrate(60);
        }
    );
}

// ===== FILTER =====
function filterKategori(kat, btnEl) {
    kategoriAktif = kat;
    document.querySelectorAll('.btn-filter').forEach(b => b.classList.remove('active'));
    if (btnEl) btnEl.classList.add('active');
    tampilkanRak();
}

// ===== SAVE =====
function simpanKeLocalStorage() {
    localStorage.setItem('rakAmanData', JSON.stringify(databaseBarang));
}
