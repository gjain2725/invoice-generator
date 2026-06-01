/* ============================================================
   history.js — lists saved invoices and provides per-row
   actions: View, Download PDF, Edit, Delete.
   ============================================================ */
(function () {
  const U = window.Utils;
  const $ = function (id) { return document.getElementById(id); };
  let all = [];

  function statusPill(status) {
    const s = (status || 'draft').toLowerCase();
    const label = s === 'sent' ? 'Unpaid' : s.charAt(0).toUpperCase() + s.slice(1);
    return '<span class="status-pill status-' + s + '">' + label + '</span>';
  }

  function render(list) {
    const body = $('historyBody');
    body.innerHTML = '';
    if (!list.length) {
      $('emptyState').style.display = 'block';
      $('countLabel').textContent = '';
      return;
    }
    $('emptyState').style.display = 'none';
    $('countLabel').textContent = list.length + ' invoice' + (list.length === 1 ? '' : 's');

    list.forEach(function (inv) {
      const tr = document.createElement('tr');
      tr.innerHTML =
        '<td><strong>' + (inv.invoiceNumber || '—') + '</strong></td>' +
        '<td>' + (inv.clientName || inv.clientCompany || '—') +
          (inv.clientCompany && inv.clientName ? '<div class="sub">' + inv.clientCompany + '</div>' : '') + '</td>' +
        '<td>' + U.formatDate(inv.invoiceDate || (inv.createdAt || '').slice(0, 10)) + '</td>' +
        '<td class="right">' + U.formatMoney(inv.grandTotal, inv.currency) + '</td>' +
        '<td>' + statusPill(inv.status) + '</td>' +
        '<td><div class="row-actions">' +
          '<button class="icon-btn" data-act="view" title="View / Open">👁</button>' +
          '<button class="icon-btn" data-act="download" title="Download PDF">⬇</button>' +
          '<button class="icon-btn" data-act="edit" title="Edit">✏</button>' +
          '<button class="icon-btn danger" data-act="delete" title="Delete">🗑</button>' +
        '</div></td>';

      tr.querySelector('[data-act="view"]').addEventListener('click', function () { open(inv.id); });
      tr.querySelector('[data-act="edit"]').addEventListener('click', function () { open(inv.id); });
      tr.querySelector('[data-act="download"]').addEventListener('click', function () { download(inv.id); });
      tr.querySelector('[data-act="delete"]').addEventListener('click', function () { del(inv); });
      body.appendChild(tr);
    });
  }

  function open(id) { location.href = 'index.html?id=' + encodeURIComponent(id); }

  async function download(id) {
    U.toast('Preparing PDF…');
    const inv = await window.API.get(id);
    if (!inv) { U.toast('Invoice not found', 'error'); return; }
    // If we stored the rendered PDF, just download that.
    if (inv.pdfBlob) {
      const a = document.createElement('a');
      a.href = inv.pdfBlob;
      a.download = window.PDF.buildFilename(inv);
      document.body.appendChild(a); a.click(); a.remove();
      U.toast('PDF downloaded', 'success');
      return;
    }
    // Otherwise re-render into the hidden sheet and generate fresh.
    document.getElementById('invoiceSheet').innerHTML =
      window.InvoiceRender.renderInvoice(inv, U.getSettings());
    try {
      await window.PDF.generate(inv, { save: true });
      U.toast('PDF downloaded', 'success');
    } catch (e) {
      U.toast('PDF failed: ' + e.message, 'error');
    }
  }

  async function del(inv) {
    if (!confirm('Delete invoice ' + (inv.invoiceNumber || '') + '? This cannot be undone.')) return;
    const res = await window.API.remove(inv.id);
    if (res && res.ok) {
      all = all.filter(function (x) { return x.id !== inv.id; });
      applyFilter();
      U.toast('Invoice deleted', 'success');
    } else {
      U.toast('Delete failed', 'error');
    }
  }

  function applyFilter() {
    const q = ($('searchBox').value || '').toLowerCase().trim();
    if (!q) { render(all); return; }
    render(all.filter(function (inv) {
      return (inv.invoiceNumber || '').toLowerCase().includes(q) ||
        (inv.clientName || '').toLowerCase().includes(q) ||
        (inv.clientCompany || '').toLowerCase().includes(q);
    }));
  }

  async function init() {
    $('searchBox').addEventListener('input', applyFilter);
    all = await window.API.list();
    render(all);
    if (window.API.usingFallback) {
      U.toast('Showing locally-saved invoices (backend offline)');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
