// 立體靈位（放大版）尺寸：靈位後牆貼住展示櫃前面，鏡頭距離按螢幕比例計
import { BACK, CASE } from '../hall/layout';
export const SHR = { W: 1.9, H: 1.2, D: 0.56, ZB: BACK + CASE.d + 0.03 };
export const TAN_HALF = Math.tan((58 / 2) * Math.PI / 180);
// 靈位（連外框 2.14×1.37）約佔畫面 78%：按實際鏡頭 FOV 計距離
// hk = 全高／可用高度（頂部資訊區同底部操作列佔咗位，靈位要縮入剩低嘅空間）
export const shrineDist = (aspect, tanHalf = TAN_HALF, hk = 1) => SHR.D + Math.max((0.878 * hk) / tanHalf, 1.372 / (tanHalf * Math.max(0.35, aspect)));
