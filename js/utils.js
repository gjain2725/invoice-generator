/* ============================================================
   utils.js — shared helpers: currency, settings, ids, dates,
   number-to-words (Indian system), toast notifications.
   Exposed on window.Utils so plain <script> pages can use it.
   ============================================================ */
(function () {
  const CURRENCIES = {
    INR: { symbol: '₹', locale: 'en-IN', code: 'INR', word: 'Rupees', sub: 'Paise' },
    USD: { symbol: '$', locale: 'en-US', code: 'USD', word: 'Dollars', sub: 'Cents' },
    EUR: { symbol: '€', locale: 'en-IE', code: 'EUR', word: 'Euros', sub: 'Cents' },
    GBP: { symbol: '£', locale: 'en-GB', code: 'GBP', word: 'Pounds', sub: 'Pence' },
    AED: { symbol: 'د.إ', locale: 'en-AE', code: 'AED', word: 'Dirhams', sub: 'Fils' }
  };

  const DEFAULT_SETTINGS = {
    companyName: 'Your Company Pvt. Ltd.',
    companyAddress: '123 Business Street,\nCity, State - 000000\nIndia',
    gstin: '',
    companyEmail: 'hello@yourcompany.com',
    companyPhone: '+91 90000 00000',
    companyState: 'Maharashtra',
    logo: '', // base64 data URI
    bankName: '',
    bankAccount: '',
    bankIfsc: '',
    bankHolder: '',
    upiId: '',
    paymentLink: '',
    defaultNotes: '',
    defaultTerms: '',
    defaultTaxRate: 18,
    invoicePrefix: 'INV-',
    accentColor: '#0a66ff',
    currency: 'INR'
  };

  const SETTINGS_KEY = 'invoiceapp.settings';
  const SEQ_KEY = 'invoiceapp.lastSeq';

  function getSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      return Object.assign({}, DEFAULT_SETTINGS, raw ? JSON.parse(raw) : {});
    } catch (e) {
      return Object.assign({}, DEFAULT_SETTINGS);
    }
  }
  function saveSettings(s) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  }

  function getNextSeq() {
    const n = parseInt(localStorage.getItem(SEQ_KEY) || '0', 10);
    return n + 1;
  }
  function commitSeq(n) {
    const cur = parseInt(localStorage.getItem(SEQ_KEY) || '0', 10);
    if (n > cur) localStorage.setItem(SEQ_KEY, String(n));
  }
  function pad(n, len) { return String(n).padStart(len, '0'); }

  function formatMoney(amount, currency) {
    const c = CURRENCIES[currency] || CURRENCIES.INR;
    const n = Number(amount || 0).toLocaleString(c.locale, {
      minimumFractionDigits: 2, maximumFractionDigits: 2
    });
    // Symbol-only currencies hug the number (₹1,999.00); the AED glyph reads
    // better with a thin gap.
    const sep = (currency === 'AED') ? ' ' : '';
    return c.symbol + sep + n;
  }
  function formatNumber(amount, currency) {
    const c = CURRENCIES[currency] || CURRENCIES.INR;
    return Number(amount || 0).toLocaleString(c.locale, {
      minimumFractionDigits: 2, maximumFractionDigits: 2
    });
  }

  function round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      const r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  function todayISO() { return new Date().toISOString().slice(0, 10); }
  function addDays(iso, days) {
    const d = new Date(iso + 'T00:00:00');
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }
  function formatDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d)) return iso;
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  // "May 4, 2026" — matches the Stripe invoice template
  function formatDateLong(iso) {
    if (!iso) return '—';
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d)) return iso;
    return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  }

  /* ---- Indian-system number to words (for amount in words) ---- */
  function numberToWords(num, currency) {
    const c = CURRENCIES[currency] || CURRENCIES.INR;
    num = Math.round(Number(num || 0) * 100) / 100;
    const rupees = Math.floor(num);
    const paise = Math.round((num - rupees) * 100);
    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
      'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

    function two(n) {
      if (n < 20) return ones[n];
      return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
    }
    function three(n) {
      const h = Math.floor(n / 100), r = n % 100;
      return (h ? ones[h] + ' Hundred' + (r ? ' ' : '') : '') + (r ? two(r) : '');
    }
    function indian(n) {
      if (n === 0) return 'Zero';
      let words = '';
      const crore = Math.floor(n / 10000000); n %= 10000000;
      const lakh = Math.floor(n / 100000); n %= 100000;
      const thousand = Math.floor(n / 1000); n %= 1000;
      const rest = n;
      if (crore) words += indian(crore) + ' Crore ';
      if (lakh) words += two(lakh) + ' Lakh ';
      if (thousand) words += two(thousand) + ' Thousand ';
      if (rest) words += three(rest);
      return words.trim();
    }
    let out = indian(rupees) + ' ' + c.word;
    if (paise > 0) out += ' and ' + two(paise) + ' ' + c.sub;
    return out + ' Only';
  }

  /* ---- Toast ---- */
  function toast(message, type) {
    let wrap = document.querySelector('.toast-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'toast-wrap';
      document.body.appendChild(wrap);
    }
    const el = document.createElement('div');
    el.className = 'toast' + (type ? ' ' + type : '');
    el.innerHTML = (type === 'success' ? '✓ ' : type === 'error' ? '⚠ ' : '') +
      '<span>' + message + '</span>';
    wrap.appendChild(el);
    setTimeout(function () {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = '.25s';
      setTimeout(function () { el.remove(); }, 260);
    }, 2600);
  }

  function sanitizeFilePart(s) {
    return String(s || '').replace(/[^a-z0-9\-_]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'NA';
  }

  window.Utils = {
    CURRENCIES, DEFAULT_SETTINGS,
    getSettings, saveSettings,
    getNextSeq, commitSeq, pad,
    formatMoney, formatNumber, round2,
    uuid, todayISO, addDays, formatDate, formatDateLong,
    numberToWords, toast, sanitizeFilePart
  };
})();
