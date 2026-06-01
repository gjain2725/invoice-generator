// GET /.netlify/functions/get-invoice?id=<uuid>
// Returns the full invoice record (including pdfBlob if present).
import { getStore } from '@netlify/blobs';

export default async (req) => {
  try {
    const id = new URL(req.url).searchParams.get('id');
    if (!id) return Response.json({ ok: false, error: 'Missing id' }, { status: 400 });

    const store = getStore('invoices');
    const invoice = await store.get(id, { type: 'json' });
    if (!invoice) return Response.json({ ok: false, error: 'Not found' }, { status: 404 });

    return Response.json({ ok: true, invoice });
  } catch (err) {
    return Response.json({ ok: false, error: String(err) }, { status: 500 });
  }
};
