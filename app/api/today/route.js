import { todayList } from '../../../lib/community';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
// GET → { items:[{slot,name,photo,kind:'birthday'|'anniv',year}] }：今日（香港時間）同月生日／離開週年
export async function GET() { try { return Response.json({ items: await todayList() }); } catch (e) { return Response.json({ items: [], error: String(e?.message || e) }); } }
