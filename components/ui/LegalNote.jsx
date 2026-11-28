// 一行細字聲明（網站底部、付款頁、法律頁共用）。服務條款／私隱政策用新分頁打開，唔會打斷正在進行嘅付款。
import { LEGAL_LINES } from '../../lib/legal';

export default function LegalNote({ className = 'legal-note' }) {
  return (
    <p className={className}>
      {LEGAL_LINES.join(' ')} 使用本島即表示同意<a href="/legal" target="_blank" rel="noopener">《服務條款及私隱政策》</a>。
    </p>
  );
}
