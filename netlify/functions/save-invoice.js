// POST /.netlify/functions/save-invoice
// Stores an invoice (JSON, optionally including a base64 pdfBlob) in
// the "invoices" Netlify Blobs store. Returns { ok, id }.
import { getStore } from '@netlify/blobs';

export default async (req) => {
  if (req.method !== 'POST') {
    return Response.json({ ok: false, error: 'Method not allowed' }, { status: 405 });
  }
  try {
    const store = getStore('invoices');
    const data = await req.json();

    const id = data.id || (globalThis.crypto?.randomUUID ? crypto.randomUUID() : String(Date.now()));
    const now = new Date().toISOString();
    data.id = id;
    data.updatedAt = now;
    if (!data.createdAt) data.createdAt = now;

    await store.setJSON(id, data);
    return Response.json({ ok: true, id });
  } catch (err) {
    return Response.json({ ok: false, error: String(err) }, { status: 500 });
  }
};
