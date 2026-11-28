// R49 診斷開關（只用網址參數，平時唔影響任何人）：
//  ?dbg=1   畫面左上角顯示診斷（WebGL 限制、shader 錯誤、context lost、JS 錯誤）
//  ?nobld=1 唔掛載廟宇／教堂（R47）   ?nopre=1 唔做預載（R47）   ?nomusic=1 唔播音樂（R46）
export const dbgFlag = (k) => { try { return new URLSearchParams(location.search).get(k) === '1'; } catch { return false; } };
