import { findPets } from '../../../lib/community';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
// GET /api/find?q=名字或編號 → { items:[{slot,name,photo,no,floor}] }
export async function GET(req) { try { return Response.json({ items: await findPets(new URL(req.url).searchParams.get('q') || '') }); } catch (e) { return Response.json({ items: [], error: String(e?.message || e) }); } }
