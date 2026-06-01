/* ============================================================
   preview.js — renders the live invoice document and handles
   zoom + auto-fit scaling of the A4 sheet inside its panel.
   Exposed on window.Preview.
   ============================================================ */
(function () {
  let userZoom = null; // null = auto-fit; otherwise a fixed factor

  function sheet() { return document.getElementById('invoiceSheet'); }
  function scaleEl() { return document.getElementById('previewScale'); }
  function viewport() { return document.getElementById('previewViewport'); }

  function render(data) {
    const el = sheet();
    if (!el) return;
    el.innerHTML = window.InvoiceRender.renderInvoice(data, window.Utils.getSettings());
    applyScale();
  }

  function applyScale() {
    const vp = viewport(), sc = scaleEl();
    if (!vp || !sc) return;
    const SHEET_W = 794;
    let factor;
    if (userZoom != null) {
      factor = userZoom;
    } else {
      const avail = vp.clientWidth - 36; // minus padding
      factor = Math.min(1, avail / SHEET_W);
    }
    sc.style.transform = 'scale(' + factor + ')';
    // reserve correct height so the scaled element doesn't overflow oddly
    const sh = sheet();
    if (sh) sc.style.height = (sh.offsetHeight * factor) + 'px';
    const label = document.getElementById('zoomLabel');
    if (label) label.textContent = Math.round(factor * 100) + '%';
  }

  function setZoom(delta) {
    const cur = userZoom != null ? userZoom : currentAutoFactor();
    userZoom = Math.max(0.4, Math.min(1.6, cur + delta));
    applyScale();
  }
  function currentAutoFactor() {
    const vp = viewport();
    return vp ? Math.min(1, (vp.clientWidth - 36) / 794) : 1;
  }
  function resetZoom() { userZoom = null; applyScale(); }

  window.addEventListener('resize', function () { if (userZoom == null) applyScale(); });

  window.Preview = { render: render, applyScale: applyScale, setZoom: setZoom, resetZoom: resetZoom };
})();
