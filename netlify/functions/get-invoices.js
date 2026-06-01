// GET /.netlify/functions/get-invoices
// Returns a lightweight list of all invoices (summary fields only,
// the heavy pdfBlob is stripped) sorted newest-first.
import { getStore } from '@netlify/blobs';

export default async () => {
  try {
    const store = getStore('invoices');
    const { blobs } = await store.list();

    const invoices = await Promise.all(
      blobs.map(async (b) => {
        const inv = await store.get(b.key, { type: 'json' });
        if (!inv) return null;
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
      })
    );

    const list = invoices
      .filter(Boolean)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    return Response.json({ ok: true, invoices: list });
  } catch (err) {
    return Response.json({ ok: false, error: String(err), invoices: [] }, { status: 500 });
  }
};
