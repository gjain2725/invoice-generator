/* ============================================================
   api.js — thin client for the Netlify Functions backend.
   If the functions are unreachable (e.g. the static files are
   opened directly with file://, or you are offline), it
   transparently falls back to a localStorage store so the app
   keeps working. On Netlify it uses Netlify Blobs via functions.
   Exposed on window.API.
   ============================================================ */
(function () {
  const BASE = '/.netlify/functions';
  const LS_KEY = 'invoiceapp.invoices'; // fallback store

  function lsGetAll() {
    try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}'); }
    catch (e) { return {}; }
  }
  function lsSetAll(obj) { localStorage.setItem(LS_KEY, JSON.stringify(obj)); }

  function summary(inv) {
    return {
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      clientName: inv.clientName,
      clientCompany: inv.clientCompany,
      createdAt: inv.createdAt,
      invoiceDate: inv.invoiceDate,
      grandTotal: inv.grandTotal,
      currency: inv.currency,
      status: inv.status
    };
  }

  async function tryFetch(url, opts) {
    const res = await fetch(url, opts);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  const API = {
    usingFallback: false,

    async save(invoice) {
      try {
        return await tryFetch(BASE + '/save-invoice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(invoice)
        });
      } catch (e) {
        API.usingFallback = true;
        const all = lsGetAll();
        if (!invoice.id) invoice.id = window.Utils.uuid();
        invoice.updatedAt = new Date().toISOString();
        if (!invoice.createdAt) invoice.createdAt = invoice.updatedAt;
        all[invoice.id] = invoice;
        lsSetAll(all);
        return { ok: true, id: invoice.id, fallback: true };
      }
    },

    async list() {
      try {
        const data = await tryFetch(BASE + '/get-invoices');
        return data.invoices || [];
      } catch (e) {
        API.usingFallback = true;
        const all = lsGetAll();
        return Object.values(all)
          .map(summary)
          .sort(function (a, b) { return (b.createdAt || '').localeCompare(a.createdAt || ''); });
      }
    },

    async get(id) {
      try {
        const data = await tryFetch(BASE + '/get-invoice?id=' + encodeURIComponent(id));
        return data.invoice;
      } catch (e) {
        API.usingFallback = true;
        return lsGetAll()[id] || null;
      }
    },

    async remove(id) {
      try {
        return await tryFetch(BASE + '/delete-invoice?id=' + encodeURIComponent(id), { method: 'DELETE' });
      } catch (e) {
        API.usingFallback = true;
        const all = lsGetAll();
        delete all[id];
        lsSetAll(all);
        return { ok: true, fallback: true };
      }
    }
  };

  window.API = API;
})();
