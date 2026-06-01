/* ============================================================
   settings.js — load/save company settings to localStorage.
   ============================================================ */
(function () {
  const U = window.Utils;
  const $ = function (id) { return document.getElementById(id); };

  const FIELDS = ['companyName', 'companyAddress', 'gstin', 'companyState',
    'companyEmail', 'companyPhone', 'bankHolder', 'bankName', 'bankAccount',
    'bankIfsc', 'upiId', 'paymentLink', 'invoicePrefix', 'defaultTaxRate', 'currency',
    'accentColor', 'defaultNotes', 'defaultTerms'];

  let logoData = '';

  function load() {
    const s = U.getSettings();
    FIELDS.forEach(function (k) { if ($(k) != null) $(k).value = s[k] != null ? s[k] : ''; });
    $('accentColorText').value = s.accentColor || '#1d4ed8';
    logoData = s.logo || '';
    showLogo();
  }

  function showLogo() {
    const img = $('logoPreview');
    if (logoData) { img.src = logoData; img.style.display = 'block'; }
    else { img.style.display = 'none'; img.removeAttribute('src'); }
  }

  function save() {
    const s = U.getSettings();
    FIELDS.forEach(function (k) {
      if ($(k) == null) return;
      s[k] = ($(k).type === 'number') ? Number($(k).value || 0) : $(k).value;
    });
    s.logo = logoData;
    U.saveSettings(s);
    U.toast('Settings saved', 'success');
  }

  function onLogo(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) { U.toast('Logo too large (max 1.5MB)', 'error'); return; }
    const reader = new FileReader();
    reader.onload = function () { logoData = reader.result; showLogo(); };
    reader.readAsDataURL(file);
  }

  function init() {
    load();
    $('logoInput').addEventListener('change', onLogo);
    $('removeLogo').addEventListener('click', function () { logoData = ''; $('logoInput').value = ''; showLogo(); });
    $('accentColor').addEventListener('input', function () { $('accentColorText').value = $('accentColor').value; });
    $('accentColorText').addEventListener('input', function () {
      const v = $('accentColorText').value.trim();
      if (/^#[0-9a-fA-F]{6}$/.test(v)) $('accentColor').value = v;
    });
    $('saveSettings').addEventListener('click', save);
    $('resetSettings').addEventListener('click', function () {
      if (!confirm('Reset all settings to defaults?')) return;
      U.saveSettings(Object.assign({}, U.DEFAULT_SETTINGS));
      logoData = '';
      load();
      U.toast('Settings reset', 'success');
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
