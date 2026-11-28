// 3D 靈位 ↔ 介面面板 之間嘅簡單事件（撳「+X」、撳相片）
export const shrineBus = typeof EventTarget !== 'undefined' ? new EventTarget() : { addEventListener() {}, removeEventListener() {}, dispatchEvent() {} };
export const emitShrine = (type, detail) => shrineBus.dispatchEvent(new CustomEvent(type, { detail }));
// 放大靈位嘅相片列表（PetPanel 向伺服器攞完之後放呢度，3D 相框輪播同全螢幕相片檢視用）
export const zvPhotos = { slot: null, urls: [] };
export const setZvPhotos = (slot, urls) => { zvPhotos.slot = slot; zvPhotos.urls = urls; emitShrine('photos'); };

// R65：新禮物通知（送出／試用／付款成功）。先記低，靈位 3D 稍後先掛載都接得到（例如付款完成跳返嚟）
export const emitNewGift = (slot, gift) => { try { window.__pmNewGift = { slot, gift, t: Date.now() }; } catch {} emitShrine('newgift', { slot, gift }); };
export const takeNewGift = (slot) => { try { const g = window.__pmNewGift; if (g && g.slot === slot && Date.now() - g.t < 30000) { window.__pmNewGift = null; return g; } } catch {} return null; };
