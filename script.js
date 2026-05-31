/* ==========================================================================
   DooZlee - Premium Smart Savings Calculator
   Interactivity & State Management (LocalStorage Integration)
   Design Year: 2026
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  // ===== DOM ELEMENTS =====
  const calcForm = document.getElementById('calcForm');
  const targetAmountInput = document.getElementById('targetAmount');
  const currentAmountInput = document.getElementById('currentAmount');
  const targetDateInput = document.getElementById('targetDate');
  
  const dashboard = document.getElementById('dashboard');
  const dashTarget = document.getElementById('dashTarget');
  const dashCurrent = document.getElementById('dashCurrent');
  const dashRemaining = document.getElementById('dashRemaining');
  const dashDays = document.getElementById('dashDays');
  const dashDaily = document.getElementById('dashDaily');
  const dashDate = document.getElementById('dashDate');

  const progressSection = document.getElementById('progressSection');
  const motivationText = document.getElementById('motivationText');
  const progressPct = document.getElementById('progressPct');
  const progressAmountLabel = document.getElementById('progressAmountLabel');
  const progressBarFill = document.getElementById('progressBarFill');
  const progCollected = document.getElementById('progCollected');
  const progShortfall = document.getElementById('progShortfall');

  const todaySavingInput = document.getElementById('todaySaving');
  const addProgressBtn = document.getElementById('addProgressBtn');
  const historyList = document.getElementById('historyList');

  const resetArea = document.getElementById('resetArea');
  const resetBtn = document.getElementById('resetBtn');
  
  const confirmModal = document.getElementById('confirmModal');
  const confirmCancel = document.getElementById('confirmCancel');
  const confirmOk = document.getElementById('confirmOk');

  const darkModeToggle = document.getElementById('darkModeToggle');
  const darkModeIcon = document.getElementById('darkModeIcon');
  const toast = document.getElementById('toast');

  // ===== CONSTANTS & STATE =====
  const STORAGE_KEY = 'doozlee_savings_data';
  const THEME_KEY = 'doozlee_theme';
  
  let appState = {
    targetAmount: 0,
    currentAmount: 0,
    targetDate: '',
    history: [] // { id, amount, date }
  };

  // ===== INITIALIZATION & LOCAL STORAGE LOAD =====
  function init() {
    setupDateLimits();
    loadTheme();
    loadSavedData();
  }

  // Set Tomorrow as Minimum Date for Target
  function setupDateLimits() {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    // Format YYYY-MM-DD (Aman terhadap zona waktu lokal)
    const year = tomorrow.getFullYear();
    const month = String(tomorrow.getMonth() + 1).padStart(2, '0');
    const day = String(tomorrow.getDate()).padStart(2, '0');
    const tomorrowStr = `${year}-${month}-${day}`;
    
    targetDateInput.min = tomorrowStr;
  }

  // Load Saved Financial Target Data
  function loadSavedData() {
    const rawData = localStorage.getItem(STORAGE_KEY);
    if (rawData) {
      try {
        appState = JSON.parse(rawData);
        // Hitung ulang sisa hari dinamis berdasarkan tanggal hari ini
        updateDashboardAndProgress(false); // Jangan pemicu toast loading
        
        // Tampilkan visual yang disembunyikan
        dashboard.classList.remove('hidden');
        progressSection.classList.remove('hidden');
        resetArea.classList.remove('hidden');
      } catch (e) {
        console.error('Gagal memuat data dari LocalStorage:', e);
      }
    }
  }

  // ===== RUPIAH FORMATTER HELPER FUNCTIONS =====
  function formatRupiah(value) {
    if (!value) return '';
    // Hapus selain angka
    const cleanNumber = value.toString().replace(/[^0-9]/g, '');
    if (!cleanNumber) return '';
    
    // Ubah ke format rupiah dengan separator titik
    return new Intl.NumberFormat('id-ID').format(parseInt(cleanNumber, 10));
  }

  function parseRupiah(rupiahStr) {
    if (!rupiahStr) return 0;
    const cleanNumber = rupiahStr.replace(/[^0-9]/g, '');
    return cleanNumber ? parseInt(cleanNumber, 10) : 0;
  }

  // Set Event Listener for Real-time Money Formatting
  [targetAmountInput, currentAmountInput, todaySavingInput].forEach(input => {
    input.addEventListener('input', (e) => {
      const selectionStart = e.target.selectionStart;
      const originalLength = e.target.value.length;
      
      const formatted = formatRupiah(e.target.value);
      e.target.value = formatted;
      
      // Mengembalikan posisi kursor agar nyaman saat mengetik
      const newLength = formatted.length;
      const diff = newLength - originalLength;
      e.target.setSelectionRange(selectionStart + diff, selectionStart + diff);
      
      // Hapus status eror saat mengetik ulang
      const errorSpan = document.getElementById(`${e.target.id}-error`);
      if (errorSpan) {
        errorSpan.textContent = '';
        e.target.classList.remove('is-invalid');
      }
    });
  });

  targetDateInput.addEventListener('change', () => {
    targetDateInput.classList.remove('is-invalid');
    document.getElementById('targetDate-error').textContent = '';
  });

  // ===== TOAST NOTIFICATION UTILITY =====
  let toastTimeout;
  function showToast(message, type = 'success') {
    clearTimeout(toastTimeout);
    toast.className = 'toast show';
    
    if (type === 'success') {
      toast.classList.add('toast--success');
      toast.innerHTML = `✨ ${message}`;
    } else {
      toast.classList.add('toast--danger');
      toast.innerHTML = `⚠️ ${message}`;
    }
    
    toastTimeout = setTimeout(() => {
      toast.classList.remove('show');
    }, 3000);
  }

  // ===== CALCULATION MATH FUNCTIONS =====
  function getDaysRemaining(targetDateStr) {
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Nolkan jam agar hitungan sisa hari murni tanggal saja
    
    const parts = targetDateStr.split('-');
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1; // 0-indexed
    const day = parseInt(parts[2], 10);
    
    const targetDate = new Date(year, month, day);
    targetDate.setHours(0, 0, 0, 0);
    
    const timeDiff = targetDate.getTime() - today.getTime();
    const days = Math.ceil(timeDiff / (1000 * 3600 * 24));
    
    return Math.max(1, days); // Minimal 1 hari agar tidak terjadi pembagian dengan nol
  }

  // ===== CORE STATE & RENDER ENGINE =====
  function updateDashboardAndProgress(triggerToast = true, toastMsg = "Data berhasil diperbarui!") {
    const { targetAmount, currentAmount, targetDate, history } = appState;

    // Perhitungan
    const daysRemaining = getDaysRemaining(targetDate);
    const shortfall = Math.max(0, targetAmount - currentAmount);
    
    // Perhitungan tabungan per hari (jika target tercapai, tabungan per hari = Rp 0)
    const dailySavingNeeded = shortfall > 0 ? Math.ceil(shortfall / daysRemaining) : 0;
    
    // Hitung persentase target tabungan
    const rawPct = targetAmount > 0 ? (currentAmount / targetAmount) * 100 : 0;
    const progressPercent = Math.min(100, Math.round(rawPct));

    // Render Dashboard Cards
    dashTarget.textContent = `Rp ${formatRupiah(targetAmount)}`;
    dashCurrent.textContent = `Rp ${formatRupiah(currentAmount)}`;
    dashRemaining.textContent = `Rp ${formatRupiah(shortfall)}`;
    dashDays.textContent = `${daysRemaining} Hari`;
    dashDaily.textContent = `Rp ${formatRupiah(dailySavingNeeded)}`;
    
    // Format Tanggal Target yang Bagus
    const options = { day: 'numeric', month: 'long', year: 'numeric' };
    const dateFormatted = new Date(targetDate).toLocaleDateString('id-ID', options);
    dashDate.textContent = dateFormatted;

    // Render Progress Section
    progressPct.textContent = `${progressPercent}%`;
    progressAmountLabel.textContent = `Rp ${formatRupiah(currentAmount)} dari Rp ${formatRupiah(targetAmount)}`;
    
    // Update progress bar fill & glow
    progressBarFill.style.width = `${progressPercent}%`;
    
    // Update progress stats
    progCollected.textContent = `Rp ${formatRupiah(currentAmount)}`;
    progShortfall.textContent = `Rp ${formatRupiah(shortfall)}`;

    // Update Motivation Banner
    updateMotivation(progressPercent);

    // Render Riwayat Tabungan
    renderHistoryList(history);

    // Simpan ke LocalStorage
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));

    if (triggerToast) {
      showToast(toastMsg, 'success');
    }
  }

  // Update Teks Motivasi Berdasarkan Progres
  function updateMotivation(pct) {
    let message = "";
    if (pct >= 100) {
      message = "Selamat! Target tercapai 🏆";
      motivationText.parentElement.style.borderLeftColor = 'var(--color-success)';
      motivationText.parentElement.style.background = 'var(--color-success-light)';
    } else if (pct >= 76) {
      message = "Sedikit lagi berhasil 🎉";
      motivationText.parentElement.style.borderLeftColor = 'var(--color-success)';
      motivationText.parentElement.style.background = 'var(--color-success-light)';
    } else if (pct >= 51) {
      message = "Target semakin dekat 🔥";
      motivationText.parentElement.style.borderLeftColor = 'var(--color-warning)';
      motivationText.parentElement.style.background = 'var(--color-warning-light)';
    } else if (pct >= 26) {
      message = "Konsisten, kamu di jalur yang tepat 💪";
      motivationText.parentElement.style.borderLeftColor = 'var(--color-primary)';
      motivationText.parentElement.style.background = 'var(--color-primary-light)';
    } else {
      message = "Perjalanan baru dimulai 🚀";
      motivationText.parentElement.style.borderLeftColor = 'var(--color-primary)';
      motivationText.parentElement.style.background = 'var(--color-primary-light)';
    }
    motivationText.textContent = message;
  }

  // Render Riwayat List
  function renderHistoryList(history) {
    historyList.innerHTML = '';
    
    if (history.length === 0) {
      historyList.innerHTML = `<li class="history-item" style="justify-content: center; font-size: 0.8rem; color: var(--color-text-muted);">Belum ada riwayat tabungan harian</li>`;
      return;
    }

    // Urutkan riwayat berdasarkan ID (semakin baru di atas)
    const sortedHistory = [...history].sort((a, b) => b.id - a.id);

    sortedHistory.forEach(item => {
      const li = document.createElement('li');
      li.className = 'history-item';
      li.innerHTML = `
        <div class="history-info">
          <span class="history-amount">+Rp ${formatRupiah(item.amount)}</span>
          <span class="history-date">${item.date}</span>
        </div>
        <button class="delete-hist-btn" data-id="${item.id}" aria-label="Hapus riwayat tabungan ini" title="Hapus">
          🗑️
        </button>
      `;
      historyList.appendChild(li);
    });
  }

  // ===== ACTION HANDLERS =====

  // 1. FORM SUBMIT - HITUNG TARGET SEKARANG
  calcForm.addEventListener('submit', (e) => {
    e.preventDefault();

    // Hapus eror sebelumnya
    let hasError = false;
    document.querySelectorAll('.field-error').forEach(span => span.textContent = '');
    document.querySelectorAll('.form-input').forEach(input => input.classList.remove('is-invalid'));

    // Ambil Data
    const targetVal = parseRupiah(targetAmountInput.value);
    const currentVal = parseRupiah(currentAmountInput.value);
    const dateVal = targetDateInput.value;

    // Validasi
    if (targetVal <= 0) {
      document.getElementById('targetAmount-error').textContent = 'Masukkan target uang yang valid (> 0)';
      targetAmountInput.classList.add('is-invalid');
      hasError = true;
    }
    
    if (currentVal < 0) {
      document.getElementById('currentAmount-error').textContent = 'Uang saat ini tidak boleh negatif';
      currentAmountInput.classList.add('is-invalid');
      hasError = true;
    }

    if (currentVal >= targetVal && targetVal > 0) {
      document.getElementById('currentAmount-error').textContent = 'Tabungan awal harus lebih kecil dari target uang';
      currentAmountInput.classList.add('is-invalid');
      hasError = true;
    }

    if (!dateVal) {
      document.getElementById('targetDate-error').textContent = 'Silakan pilih tanggal target target';
      targetDateInput.classList.add('is-invalid');
      hasError = true;
    } else {
      const days = getDaysRemaining(dateVal);
      if (days <= 0) {
        document.getElementById('targetDate-error').textContent = 'Tanggal target minimal harus esok hari';
        targetDateInput.classList.add('is-invalid');
        hasError = true;
      }
    }

    if (hasError) {
      showToast('Mohon lengkapi data dengan benar', 'danger');
      return;
    }

    // Update State
    appState = {
      targetAmount: targetVal,
      currentAmount: currentVal,
      targetDate: dateVal,
      history: appState.history || []
    };

    // Tampilkan Card & Skenario Animasi
    dashboard.classList.remove('hidden');
    progressSection.classList.remove('hidden');
    resetArea.classList.remove('hidden');

    updateDashboardAndProgress(true, 'Target tabungan berhasil dihitung & disimpan! 🎯');

    // Scroll otomatis secara anggun ke Dashboard
    dashboard.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // 2. TAMBAH PROGRES HARIAN
  addProgressBtn.addEventListener('click', () => {
    // Hapus eror sebelumnya
    const errorSpan = document.getElementById('todaySaving-error');
    errorSpan.textContent = '';
    todaySavingInput.classList.remove('is-invalid');

    const savingToday = parseRupiah(todaySavingInput.value);

    // Validasi
    if (savingToday <= 0) {
      errorSpan.textContent = 'Masukkan nominal tabungan harian yang valid (> 0)';
      todaySavingInput.classList.add('is-invalid');
      showToast('Masukkan nominal tabungan yang valid', 'danger');
      return;
    }

    // Tambahkan progres ke state
    appState.currentAmount += savingToday;
    
    // Masukkan ke riwayat
    const now = new Date();
    const dateFormatted = now.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    appState.history.push({
      id: Date.now().toString(),
      amount: savingToday,
      date: dateFormatted
    });

    // Reset input form harian
    todaySavingInput.value = '';

    // Render ulang UI
    updateDashboardAndProgress(true, 'Progres tabungan berhasil ditambahkan! 🎉');
  });

  // 3. HAPUS DATA RIWAYAT TABUNGAN
  historyList.addEventListener('click', (e) => {
    if (e.target.classList.contains('delete-hist-btn')) {
      const historyId = e.target.getAttribute('data-id');
      const itemIndex = appState.history.findIndex(item => item.id === historyId);
      
      if (itemIndex !== -1) {
        const deletedAmount = appState.history[itemIndex].amount;
        
        // Hapus item dari riwayat array
        appState.history.splice(itemIndex, 1);
        
        // Kurangi total tabungan saat ini
        appState.currentAmount = Math.max(0, appState.currentAmount - deletedAmount);
        
        // Perbarui UI dan LocalStorage
        updateDashboardAndProgress(true, 'Riwayat tabungan berhasil dihapus.');
      }
    }
  });

  // ===== CUSTOM MODAL SYSTEM (RESET ALL DATA) =====
  resetBtn.addEventListener('click', () => {
    confirmModal.classList.remove('hidden');
    // Lock background scroll
    document.body.style.overflow = 'hidden';
  });

  confirmCancel.addEventListener('click', () => {
    confirmModal.classList.add('hidden');
    document.body.style.overflow = '';
  });

  confirmOk.addEventListener('click', () => {
    // Bersihkan LocalStorage
    localStorage.removeItem(STORAGE_KEY);
    
    // Reset internal state
    appState = {
      targetAmount: 0,
      currentAmount: 0,
      targetDate: '',
      history: []
    };

    // Bersihkan semua input form
    targetAmountInput.value = '';
    currentAmountInput.value = '';
    targetDateInput.value = '';
    todaySavingInput.value = '';

    // Sembunyikan bagian dashboard & progres
    dashboard.classList.add('hidden');
    progressSection.classList.add('hidden');
    resetArea.classList.add('hidden');

    // Close Modal & Unlock scroll
    confirmModal.classList.add('hidden');
    document.body.style.overflow = '';

    showToast('Seluruh data berhasil di-reset ke awal 🗑️', 'success');
  });

  // Close Modal on Click Outside Overlay
  confirmModal.addEventListener('click', (e) => {
    if (e.target === confirmModal) {
      confirmModal.classList.add('hidden');
      document.body.style.overflow = '';
    }
  });

  // ===== DARK / LIGHT MODE CONTROLLER =====
  function loadTheme() {
    const savedTheme = localStorage.getItem(THEME_KEY) || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeUI(savedTheme);
  }

  function updateThemeUI(theme) {
    if (theme === 'dark') {
      darkModeIcon.textContent = '☀️';
      darkModeToggle.setAttribute('aria-label', 'Switch to Light Mode');
      darkModeToggle.setAttribute('title', 'Switch to Light Mode');
    } else {
      darkModeIcon.textContent = '🌙';
      darkModeToggle.setAttribute('aria-label', 'Switch to Dark Mode');
      darkModeToggle.setAttribute('title', 'Switch to Dark Mode');
    }
  }

  darkModeToggle.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem(THEME_KEY, newTheme);
    updateThemeUI(newTheme);
    
    showToast(`Mode ${newTheme === 'dark' ? 'Gelap' : 'Terang'} diaktifkan`, 'success');
  });

  // ===== CALL INITIALIZER =====
  init();
});
