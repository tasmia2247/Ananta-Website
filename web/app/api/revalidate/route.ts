import { revalidateTag } from 'next/cache';
import crypto from 'node:crypto';

// Called by the CMS after anything is published, unpublished, reordered or edited.
export async function POST(req: Request) {
  const secret = process.env.REVALIDATE_SECRET || '';
  const got = req.headers.get('x-revalidate-secret') || '';
  if (!secret || got.length !== secret.length || !crypto.timingSafeEqual(Buffer.from(got), Buffer.from(secret))) {
    return Response.json({ ok: false }, { status: 401 });
  }
  revalidateTag('cms');
  return Response.json({ ok: true, at: Date.now() });
}
