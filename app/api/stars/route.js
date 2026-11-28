import { admin } from '../../../lib/supabase';
import { mode } from '../../../lib/config';
import { store } from '../../../lib/demoStore';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// 毛孩星空：GET → { stars:[{slot,name}] }（全部樓層，只回編號同名字；相片喺撳落去先用 /api/pet?slot= 攞）
export async function GET() {
  const m = mode(['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']);
  if (m.demo) return Response.json({ demo: true, stars: store.pets.map((p) => ({ slot: p.slot, name: p.name })) });
  if (m.missing.length) return Response.json({ stars: [], error: 'missing env' }, { status: 500 });
  const { data, error } = await admin().from('pets').select('slot,name').limit(5000);
  if (error) return Response.json({ stars: [], error: error.message }, { status: 500 });
  return Response.json({ stars: data.map((x) => ({ slot: x.slot, name: x.name })) });
}
