/* ============================================================
   form.js — controller for the create/edit page. Wires the
   form to the live preview, manages line items, handles
   Save / Download PDF / Reset / New / Edit-existing.
   ============================================================ */
(function () {
  const U = window.Utils;
  const $ = function (id) { return document.getElementById(id); };

  let currentId = null;          // set when editing an existing invoice
  let currentCreatedAt = null;

  /* ---------------- Line items ---------------- */
  function rowTemplate(item) {
    item = item || {};
    const tr = document.createElement('tr');
    tr.className = 'item-row';
    tr.innerHTML =
      '<td class="col-desc"><input class="it-description" type="text" placeholder="Item / service" value="' + escAttr(item.description) + '">' +
        '<input class="it-hsn" type="text" placeholder="HSN/SAC (optional)" style="margin-top:4px;font-size:12px" value="' + escAttr(item.hsn) + '"></td>' +
      '<td class="num"><input class="it-qty" type="number" min="0" step="any" value="' + (item.qty != null ? item.qty : 1) + '"></td>' +
      '<td class="num"><input class="it-price" type="number" min="0" step="any" value="' + (item.unitPrice != null ? item.unitPrice : 0) + '"></td>' +
      '<td class="num"><input class="it-disc" type="number" min="0" step="any" value="' + (item.discount != null ? item.discount : 0) + '"></td>' +
      '<td class="num"><input class="it-tax" type="number" min="0" step="any" value="' + (item.tax != null ? item.tax : defaultTax()) + '"></td>' +
      '<td class="amount-cell" data-amount>—</td>' +
      '<td><button class="row-del" title="Remove">✕</button></td>';
    tr.querySelector('.row-del').addEventListener('click', function () {
      tr.remove();
      if (!$('itemsBody').children.length) addRow();
      onChange();
    });
    tr.querySelectorAll('input').forEach(function (inp) {
      inp.addEventListener('input', onChange);
    });
    return tr;
  }
  function addRow(item) { $('itemsBody').appendChild(rowTemplate(item)); }
  function defaultTax() { return U.getSettings().defaultTaxRate || 0; }

  function escAttr(s) { return String(s == null ? '' : s).replace(/"/g, '&quot;'); }

  /* ---------------- Collect form data ---------------- */
  function collectItems() {
    return Array.prototype.map.call($('itemsBody').children, function (tr) {
      return {
        description: tr.querySelector('.it-description').value,
        hsn: tr.querySelector('.it-hsn').value,
        qty: tr.querySelector('.it-qty').value,
        unitPrice: tr.querySelector('.it-price').value,
        discount: tr.querySelector('.it-disc').value,
        tax: tr.querySelector('.it-tax').value
      };
    });
  }

  function collectData() {
    return {
      id: currentId,
      invoiceNumber: $('invoiceNumber').value,
      invoiceDate: $('invoiceDate').value,
      dueDate: $('dueDate').value,
      status: $('status').value,
      currency: $('currency').value,
      clientName: $('clientName').value,
      clientCompany: $('clientCompany').value,
      clientGstin: $('clientGstin').value,
      clientAddress: $('clientAddress').value,
      clientEmail: $('clientEmail').value,
      clientPhone: $('clientPhone').value,
      lineItems: collectItems(),
      taxType: $('taxType').value,
      notes: $('notes').value,
      terms: $('terms').value,
      createdAt: currentCreatedAt
    };
  }

  /* Build the full record (with computed totals) for persistence. */
  function buildRecord(data) {
    const t = window.InvoiceRender.computeTotals(data);
    return Object.assign({}, data, {
      subtotal: t.subtotal,
      discount: t.totalDiscount,
      tax: t.totalTax,
      taxableTotal: t.taxableTotal,
      grandTotal: t.grandTotal
    });
  }

  /* ---------------- Live preview ---------------- */
  function onChange() {
    const data = collectData();
    // refresh per-row amount cells
    const totals = window.InvoiceRender.computeTotals(data);
    Array.prototype.forEach.call($('itemsBody').children, function (tr, i) {
      const cell = tr.querySelector('[data-amount]');
      if (cell && totals.items[i]) cell.textContent = U.formatNumber(totals.items[i].lineTotal, data.currency);
    });
    window.Preview.render(data);
  }

  /* ---------------- Populate (new or edit) ---------------- */
  function populate(data) {
    const s = U.getSettings();
    currentId = data.id || null;
    currentCreatedAt = data.createdAt || null;
    $('invoiceNumber').value = data.invoiceNumber || '';
    $('invoiceDate').value = data.invoiceDate || U.todayISO();
    $('dueDate').value = data.dueDate || U.addDays(U.todayISO(), 15);
    $('status').value = data.status || 'draft';
    $('currency').value = data.currency || s.currency || 'INR';
    $('clientName').value = data.clientName || '';
    $('clientCompany').value = data.clientCompany || '';
    $('clientGstin').value = data.clientGstin || '';
    $('clientAddress').value = data.clientAddress || '';
    $('clientEmail').value = data.clientEmail || '';
    $('clientPhone').value = data.clientPhone || '';
    $('taxType').value = data.taxType || 'cgst_sgst';
    $('notes').value = data.notes != null ? data.notes : s.defaultNotes;
    $('terms').value = data.terms != null ? data.terms : s.defaultTerms;
    $('itemsBody').innerHTML = '';
    const items = (data.lineItems && data.lineItems.length) ? data.lineItems : [null];
    items.forEach(addRow);
    onChange();
  }

  function freshInvoice() {
    const s = U.getSettings();
    const seq = U.getNextSeq();
    return {
      invoiceNumber: (s.invoicePrefix || 'INV-') + U.pad(seq, 3),
      invoiceDate: U.todayISO(),
      dueDate: U.addDays(U.todayISO(), 15),
      status: 'draft',
      currency: s.currency || 'INR',
      taxType: 'cgst_sgst',
      notes: s.defaultNotes,
      terms: s.defaultTerms,
      lineItems: [{ description: '', hsn: '', qty: 1, unitPrice: 0, discount: 0, tax: s.defaultTaxRate || 0 }]
    };
  }

  /* If the invoice number matches the prefix + number pattern,
     bump the stored sequence so the next new invoice increments. */
  function maybeCommitSeq(invoiceNumber) {
    const s = U.getSettings();
    const prefix = s.invoicePrefix || 'INV-';
    if (invoiceNumber && invoiceNumber.indexOf(prefix) === 0) {
      const n = parseInt(invoiceNumber.slice(prefix.length), 10);
      if (!isNaN(n)) U.commitSeq(n);
    }
  }

  /* ---------------- Actions ---------------- */
  async function doSave(silent) {
    const data = collectData();
    if (!data.clientName && !data.clientCompany) {
      U.toast('Add a client name before saving', 'error');
      return null;
    }
    const record = buildRecord(data);
    const res = await window.API.save(record);
    if (res && res.id) {
      currentId = res.id;
      currentCreatedAt = currentCreatedAt || new Date().toISOString();
      maybeCommitSeq(record.invoiceNumber);
      if (!silent) {
        U.toast(res.fallback ? 'Saved locally (backend offline)' : 'Invoice saved', 'success');
      }
    } else {
      U.toast('Could not save invoice', 'error');
    }
    return res;
  }

  async function doDownload() {
    const data = collectData();
    U.toast('Generating PDF…');
    try {
      const out = await window.PDF.generate(data, { save: true });
      // Persist the invoice (with the generated PDF) per spec.
      const record = buildRecord(data);
      record.pdfBlob = out.dataUri;
      const res = await window.API.save(record);
      if (res && res.id) { currentId = res.id; maybeCommitSeq(record.invoiceNumber); }
      U.toast('PDF downloaded & invoice saved', 'success');
    } catch (e) {
      console.error(e);
      U.toast('PDF generation failed: ' + e.message, 'error');
    }
  }

  function startNew() {
    history.replaceState(null, '', 'index.html');
    populate(freshInvoice());
    U.toast('New invoice started');
  }

  /* ---------------- Init ---------------- */
  async function init() {
    // wire static controls
    $('addRowBtn').addEventListener('click', function () { addRow(); onChange(); });
    $('downloadBtn').addEventListener('click', doDownload);
    $('saveBtn').addEventListener('click', function () { doSave(false); });
    $('resetBtn').addEventListener('click', startNew);
    $('newBtn').addEventListener('click', startNew);
    $('zoomIn').addEventListener('click', function () { window.Preview.setZoom(0.1); });
    $('zoomOut').addEventListener('click', function () { window.Preview.setZoom(-0.1); });

    // live preview on every input across the form panel
    $('formPanel').addEventListener('input', onChange);
    $('formPanel').addEventListener('change', onChange);

    // edit existing?
    const params = new URLSearchParams(location.search);
    const editId = params.get('id');
    if (editId) {
      const inv = await window.API.get(editId);
      if (inv) { populate(inv); U.toast('Loaded ' + (inv.invoiceNumber || 'invoice')); return; }
      U.toast('Invoice not found, starting new', 'error');
    }
    populate(freshInvoice());
  }

  document.addEventListener('DOMContentLoaded', init);
})();
