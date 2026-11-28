// 手機操控手感參數（全部集中喺度，方便調校）
export const TOUCH = {
  lookRadPerPx: 0.0032,      // 右半屏單指拖動：每像素轉幾多弧度（舊版約 0.0055 + 無緩衝）
  lookPitchScale: 0.7,       // 上下視角比左右再細少少，避免畫面狂跳
  lookSlopPx: 5,             // 移動少於呢個像素數當係點擊，唔轉視角
  lookFollow: 20,            // 輸入平滑（越大越跟手；越細越綿）
  lookFriction: 6,         // 放手後水平慣性衰減（越大越快煞停）
  lookFrictionPitch: 6.5,
  lookMaxVel: 3.2,           // 慣性最大角速度 rad/s
  pinchFollow: 14,
  tapMs: 250, tapMovePx: 10, // 輕撳：按住少過 250ms 且移動少過 10px 先算（否則係轉鏡頭）
  splitX: 0.5,               // 螢幕左右分界（0.5 = 正中）；左邊只准用搖桿，右邊先可以轉視角／雙指縮放
};
export const MOVE = {
  deadZone: 0.12,            // 搖桿死區
  curve: 1.5,                // 響應曲線：輕推＝慢行，推盡＝全速
  inputIn: 11, inputOut: 15, // 搖桿輸入平滑（推開／放手）
  accel: 9, brake: 13,       // 角色速度加速／煞停（越大越即時）
};
export const SENS_LEVELS = [['低', 0.6], ['中', 1], ['高', 1.5]];
