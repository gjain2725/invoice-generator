/* ============================================================
   pdf.js — exports the invoice sheet to a high-quality A4 PDF
   using html2pdf.js (jsPDF + html2canvas). Because the PDF is
   generated from the very same #invoiceSheet element shown in
   the preview, the output matches the preview exactly.
   Returns { filename, dataUri } so the caller can also persist
   the PDF as base64. Exposed on window.PDF.
   ============================================================ */
(function () {
  const U = window.Utils;

  function buildFilename(data) {
    const parts = [
      data.invoiceNumber || 'INV',
      U.sanitizeFilePart(data.clientName || data.clientCompany || 'Client'),
      (data.invoiceDate || U.todayISO())
    ];
    return parts.join('-') + '.pdf';
  }

  /* Generate the PDF. If `save` is true the browser downloads it.
     Always resolves with { filename, dataUri }. */
  async function generate(data, opts) {
    opts = opts || {};
    const sheet = document.getElementById('invoiceSheet');
    const scale = document.getElementById('previewScale');
    if (!sheet) throw new Error('Invoice sheet not found');

    // Capture at natural size: temporarily remove the preview scaling.
    const prevTransform = scale ? scale.style.transform : '';
    const prevHeight = scale ? scale.style.height : '';
    if (scale) { scale.style.transform = 'none'; scale.style.height = 'auto'; }

    const filename = buildFilename(data);
    const settings = {
      margin: 0,
      filename: filename,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait', compress: true },
      pagebreak: { mode: ['css', 'legacy'] }
    };

    try {
      const worker = html2pdf().set(settings).from(sheet).toPdf();
      const pdf = await worker.get('pdf');
      const dataUri = pdf.output('datauristring'); // data:application/pdf;base64,...
      if (opts.save !== false) pdf.save(filename);
      return { filename: filename, dataUri: dataUri };
    } finally {
      if (scale) { scale.style.transform = prevTransform; scale.style.height = prevHeight; }
    }
  }

  window.PDF = { generate: generate, buildFilename: buildFilename };
})();
