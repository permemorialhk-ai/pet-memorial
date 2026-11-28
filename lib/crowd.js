// 角色登記處（只喺瀏覽器用）：真人玩家同 NPC 都登記喺度，令「擁抱」掣可以用同一套邏輯搵到附近嘅任何角色。
// chars: Map<key, { kind:'npc'|'peer', id, name, x, z }>；npcs：NPC 狀態；hugNpc(id)：叫某個 NPC 行過嚟同玩家擁抱（Visitors 處理）。
const listeners = new Set();
export const crowd = {
  chars: new Map(), npcs: new Map(),
  // 頭頂說話氣泡：key = 'self' | 'peer'+id | 'npc'+id；純顯示，唔會影響任何角色嘅行動
  say(key, text, ms = 4200) { const b = { k: Math.random(), key, text, until: Date.now() + ms }; listeners.forEach((f) => f(b)); },
  onSay(f) { listeners.add(f); return () => listeners.delete(f); },
};
export const HUG_RANGE = 2.2;
export function nearestChar(x, z, range = HUG_RANGE) {
  let best = null, bd = range * range;
  for (const c of crowd.chars.values()) { const d = (c.x - x) ** 2 + (c.z - z) ** 2; if (d < bd) { bd = d; best = c; } }
  return best;
}
