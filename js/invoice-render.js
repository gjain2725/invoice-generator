/* ============================================================
   invoice-render.js — pure functions to compute totals and
   render the invoice document in the Stripe-style minimal
   layout. Used by the live preview AND the history "view"
   so they look identical. Exposed on window.InvoiceRender.
   ============================================================ */
(function () {
  const U = window.Utils;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* Compute every derived number from raw invoice data. */
  function computeTotals(data) {
    const items = (data.lineItems || []).map(function (it) {
      const qty = Number(it.qty) || 0;
      const price = Number(it.unitPrice) || 0;
      const taxPct = Number(it.tax) || 0;
      const discPct = Number(it.discount) || 0;
      const amount = qty * price;
      const discountAmt = amount * discPct / 100;
      const taxable = amount - discountAmt;
      const taxAmt = taxable * taxPct / 100;
      return {
        description: it.description || '',
        hsn: it.hsn || '',
        qty: qty, unitPrice: price, tax: taxPct, discount: discPct,
        amount: U.round2(amount),
        discountAmt: U.round2(discountAmt),
        taxable: U.round2(taxable),
        taxAmt: U.round2(taxAmt),
        lineTotal: U.round2(taxable)
      };
    });

    const subtotal = U.round2(items.reduce(function (s, i) { return s + i.amount; }, 0));
    const totalDiscount = U.round2(items.reduce(function (s, i) { return s + i.discountAmt; }, 0));
    const taxableTotal = U.round2(items.reduce(function (s, i) { return s + i.taxable; }, 0));
    const totalTax = U.round2(items.reduce(function (s, i) { return s + i.taxAmt; }, 0));
    const grandTotal = U.round2(taxableTotal + totalTax);

    // Detect a single uniform tax rate (for the descriptive tax line).
    const rates = items.filter(function (i) { return i.tax > 0; }).map(function (i) { return i.tax; });
    const uniformRate = (rates.length && rates.every(function (r) { return r === rates[0]; })) ? rates[0] : null;

    const taxType = data.taxType || 'cgst_sgst';
    const half = U.round2(totalTax / 2);

    return {
      items: items,
      subtotal: subtotal,
      totalDiscount: totalDiscount,
      taxableTotal: taxableTotal,
      totalTax: totalTax,
      grandTotal: grandTotal,
      uniformRate: uniformRate,
      taxType: taxType,
      cgst: half,
      sgst: U.round2(totalTax - half),
      igst: totalTax
    };
  }

  /* Build the inner HTML of .invoice-sheet from data + settings. */
  function renderInvoice(data, settings) {
    const s = settings || U.getSettings();
    const cur = data.currency || s.currency || 'INR';
    const t = computeTotals(data);
    const accent = s.accentColor || '#0a66ff';

    /* ---- header ---- */
    const logoHtml = s.logo ? '<img class="inv-logo" src="' + s.logo + '" alt="logo">' : '';

    /* ---- seller (From) block, no label, like the template ---- */
    const sellerLines = [
      s.companyName,
      s.companyAddress,
      s.companyEmail,
      s.companyPhone,
      s.gstin ? 'GSTIN ' + s.gstin : ''
    ].filter(Boolean).map(esc).join('\n');

    /* ---- bill-to block ---- */
    const billLines = [
      data.clientCompany,
      data.clientAddress,
      data.clientGstin ? 'GSTIN ' + data.clientGstin : '',
      data.clientEmail,
      data.clientPhone
    ].filter(Boolean).map(esc).join('\n');

    /* ---- due headline ---- */
    const isPaid = (data.status || '').toLowerCase() === 'paid';
    const dueLine = isPaid
      ? U.formatMoney(t.grandTotal, cur) + ' paid'
      : U.formatMoney(t.grandTotal, cur) + ' due ' + U.formatDateLong(data.dueDate);
    const payHtml = (!isPaid && s.paymentLink)
      ? '<div class="inv-pay"><a href="' + esc(s.paymentLink) + '">Pay online</a></div>'
      : '';

    /* ---- item rows ---- */
    const rows = (t.items.length ? t.items : [{ description: '', qty: 0, unitPrice: 0, tax: 0, lineTotal: 0 }])
      .map(function (i) {
        const sub = [];
        if (i.hsn) sub.push('HSN/SAC: ' + esc(i.hsn));
        return '<tr>' +
          '<td class="l"><div class="it-desc">' + (esc(i.description) || '&nbsp;') + '</div>' +
          (sub.length ? '<div class="it-sub">' + sub.join(' · ') + '</div>' : '') + '</td>' +
          '<td class="col-qty">' + (i.qty || 0) + '</td>' +
          '<td class="col-price">' + U.formatMoney(i.unitPrice, cur) + '</td>' +
          '<td class="col-tax">' + (i.tax || 0) + '%</td>' +
          '<td class="col-amt">' + U.formatMoney(i.lineTotal, cur) + '</td>' +
          '</tr>';
      }).join('');

    /* ---- tax line(s) with descriptive text ---- */
    const base = U.formatMoney(t.taxableTotal, cur);
    let taxRows = '';
    if (t.totalTax > 0) {
      if (t.taxType === 'igst') {
        const r = t.uniformRate != null ? ' - ' + t.uniformRate + '%' : '';
        taxRows = sumRow('IGST - India' + r + ' on ' + base, U.formatMoney(t.igst, cur), 'muted');
      } else {
        const r = t.uniformRate != null ? ' - ' + (t.uniformRate / 2) + '%' : '';
        taxRows =
          sumRow('CGST' + r + ' on ' + base, U.formatMoney(t.cgst, cur), 'muted') +
          sumRow('SGST' + r + ' on ' + base, U.formatMoney(t.sgst, cur), 'muted');
      }
    }
    const discountRow = t.totalDiscount > 0
      ? sumRow('Discount', '− ' + U.formatMoney(t.totalDiscount, cur), 'muted') : '';

    /* ---- footer (only if the user filled any of these) ---- */
    const footerBlocks = [];
    if (data.notes) footerBlocks.push('<div class="blk"><b>Notes</b>' + esc(data.notes) + '</div>');
    if (data.terms) footerBlocks.push('<div class="blk"><b>Terms &amp; Conditions</b>' + esc(data.terms) + '</div>');
    const bank = [];
    if (s.bankHolder) bank.push('A/C Holder: ' + s.bankHolder);
    if (s.bankName) bank.push('Bank: ' + s.bankName);
    if (s.bankAccount) bank.push('A/C No.: ' + s.bankAccount);
    if (s.bankIfsc) bank.push('IFSC: ' + s.bankIfsc);
    if (s.upiId) bank.push('UPI: ' + s.upiId);
    if (bank.length) footerBlocks.push('<div class="blk"><b>Payment details</b>' + esc(bank.join('\n')) + '</div>');
    const footerHtml = footerBlocks.length
      ? '<div class="inv-footer">' + footerBlocks.join('') + '</div>' : '';

    return '' +
      '<style>.invoice-sheet{--inv-accent:' + esc(accent) + ';}</style>' +
      '<div class="inv-body">' +
        '<div class="inv-top">' +
          '<div>' + logoHtml + '<h1 class="inv-title">Invoice</h1></div>' +
          '<div class="inv-page">Page 1 of 1</div>' +
        '</div>' +

        '<div class="inv-meta">' +
          '<span class="k">Invoice number</span><span class="v">' + esc(data.invoiceNumber || '—') + '</span>' +
          '<span class="k">Date of issue</span><span class="v">' + U.formatDateLong(data.invoiceDate) + '</span>' +
          '<span class="k">Date due</span><span class="v">' + U.formatDateLong(data.dueDate) + '</span>' +
        '</div>' +

        '<div class="inv-parties">' +
          '<div class="party-lines">' + sellerLines + '</div>' +
          '<div><div class="party-label">Bill to</div>' +
            '<div class="party-lines">' +
              (esc(data.clientName) || '') + (billLines ? '\n' + billLines : '') +
            '</div></div>' +
        '</div>' +

        '<div class="inv-due">' + dueLine + '</div>' +
        payHtml +

        '<table class="inv-items">' +
          '<thead><tr>' +
            '<th class="l">Description</th><th class="col-qty">Qty</th>' +
            '<th class="col-price">Unit price</th><th class="col-tax">Tax</th><th class="col-amt">Amount</th>' +
          '</tr></thead>' +
          '<tbody>' + rows + '</tbody>' +
        '</table>' +

        '<div class="inv-summary">' +
          sumRow('Subtotal', U.formatMoney(t.subtotal, cur)) +
          discountRow +
          sumRow('Total excluding tax', U.formatMoney(t.taxableTotal, cur)) +
          taxRows +
          '<div class="sum-sep"></div>' +
          sumRow('Total', U.formatMoney(t.grandTotal, cur)) +
          sumRow('Amount due', U.formatMoney(isPaid ? 0 : t.grandTotal, cur), 'bold') +
        '</div>' +

        footerHtml +
      '</div>';
  }

  function sumRow(k, v, cls) {
    return '<div class="sum-row ' + (cls || '') + '"><span class="k">' + k + '</span><span class="v">' + v + '</span></div>';
  }

  window.InvoiceRender = { computeTotals: computeTotals, renderInvoice: renderInvoice };
})();
