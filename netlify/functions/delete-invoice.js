// DELETE /.netlify/functions/delete-invoice?id=<uuid>
// Removes an invoice from the "invoices" Netlify Blobs store.
import { getStore } from '@netlify/blobs';

export default async (req) => {
  if (req.method !== 'DELETE' && req.method !== 'POST') {
    return Response.json({ ok: false, error: 'Method not allowed' }, { status: 405 });
  }
  try {
    const id = new URL(req.url).searchParams.get('id');
    if (!id) return Response.json({ ok: false, error: 'Missing id' }, { status: 400 });

    const store = getStore('invoices');
    await store.delete(id);
    return Response.json({ ok: true });
  } catch (err) {
    return Response.json({ ok: false, error: String(err) }, { status: 500 });
  }
};
