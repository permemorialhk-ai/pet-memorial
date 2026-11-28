'use client';
import { useEffect, useMemo, useState } from 'react';
import { Icon } from './Shop';
import { createPortal } from 'react-dom';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, ExpressCheckoutElement, PaymentElement, AddressElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { giftById, isReligious, money, slotLabel } from '../../lib/gifts';
import PawImg from './PawImg';

const PK = (process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '').trim();
let stripePromise = null;
const getStripe = () => (PK ? (stripePromise ||= loadStripe(PK)) : null);

const APPEARANCE = {
  theme: 'stripe',
  variables: { colorPrimary: '#b8741a', colorText: '#4a2e14', colorBackground: '#ffffff', borderRadius: '12px', fontFamily: '"Noto Sans TC","PingFang HK",system-ui,sans-serif' },
};
const SHIP_RATES = [{ id: 'free', displayName: '免運費', amount: 0 }];

function Form({ info, onPaid, onClose }) {
  const stripe = useStripe(), elements = useElements();
  useEffect(() => {                                   // 診斷（只寫 console，唔影響付款）：Apple Pay 要 https 主網域＋Live 公開金鑰
    const h = location.hostname, live = PK.startsWith('pk_live_');
    if (!live || location.protocol !== 'https:' || /vercel\.app$/.test(h) || window.top !== window.self) console.warn('[pay] Apple Pay 可能唔顯示：', { key: PK.slice(0, 8), host: h, https: location.protocol === 'https:', iframe: window.top !== window.self });
  }, []);
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [ready, setReady] = useState(false), [wallet, setWallet] = useState(null), [complete, setComplete] = useState(false);   // wallet: null=檢查中 / true=有 Apple Pay·Google Pay / false=冇
  useEffect(() => { const t = setTimeout(() => setWallet((w) => (w === null ? false : w)), 3500); return () => clearTimeout(t); }, []);   // 快捷按鈕載入太耐／失敗就收埋快捷區
  const returnUrl = typeof location !== 'undefined' ? (info.slot != null && info.gift && info.gift !== 'spotlight' && !info.wc ? `${location.origin}/${String(info.slot + 1).padStart(4, '0')}?gift=success&gid=${encodeURIComponent(info.gift)}&paid=1` : `${location.origin}/hall?paid=1`) : undefined;   // R65：付款完成返回嗰個靈位（/0006?gift=success）

  async function pay(extra = {}) {
    if (!stripe || !elements || busy) return;
    setBusy(true); setMsg('');
    const sub = await elements.submit();
    if (sub.error) { setMsg(sub.error.message || '請檢查付款資料'); setBusy(false); return; }
    const { error, paymentIntent } = await stripe.confirmPayment({
      elements, clientSecret: info.clientSecret, redirect: 'if_required',
      confirmParams: { return_url: returnUrl, ...extra },
    });
    if (error) { setMsg(error.message || '付款失敗，請再試'); setBusy(false); return; }
    if (paymentIntent?.status === 'succeeded' || paymentIntent?.status === 'processing') onPaid(paymentIntent);
    else { setMsg('付款未完成（' + (paymentIntent?.status || '?') + '）'); setBusy(false); }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); pay(); }}>
      <div style={wallet === false ? { height: 0, overflow: 'hidden', visibility: 'hidden' } : undefined}>
      <div className="pay-ex">
        <ExpressCheckoutElement
          options={{ buttonHeight: 50, buttonType: { applePay: 'buy', googlePay: 'buy' }, layout: { maxColumns: 1, maxRows: 2, overflow: 'never' } }}
          onReady={({ availablePaymentMethods }) => setWallet(!!availablePaymentMethods && Object.values(availablePaymentMethods).some(Boolean))}
          onLoadError={() => setWallet(false)}
          onClick={(ev) => { ev.resolve(info.ship ? { shippingAddressRequired: true, phoneNumberRequired: true, shippingRates: SHIP_RATES } : {}); }}
          onShippingAddressChange={(ev) => ev.resolve({ shippingRates: SHIP_RATES })}
          onConfirm={(ev) => pay(info.ship && ev.shippingAddress ? { shipping: { name: ev.shippingAddress.name, address: ev.shippingAddress.address, phone: ev.billingDetails?.phone } } : {})}
        />
      </div>
      </div>
      <div className="pay-card-sec">
        {wallet === true && <div className="pay-or"><span>或選擇其他付款方式</span></div>}
        {info.ship && (<><h4 className="pay-h">收件地址</h4><AddressElement options={{ mode: 'shipping', allowedCountries: ['HK', 'MO', 'CN', 'TW', 'SG', 'MY', 'GB', 'US', 'CA', 'AU'], fields: { phone: 'always' }, validation: { phone: { required: 'always' } } }} /></>)}
        <h4 className="pay-h">付款方式</h4>
        {/* defaultCollapsed:true → 一開只見各付款方式一行行（銀行卡／微信支付），揀咗先展開，無需額外撳掣。宗教服務嘅支付寶已喺伺服器端建立 PaymentIntent 時明確排除 */}
        {info.noAlipay && isReligious(giftById(info.gift)) && <p className="pay-noali">⚠️ 宗教服務（禮拜堂／廟宇）不支援支付寶（Alipay）</p>}
        <PaymentElement onReady={() => setReady(true)} onChange={(e) => setComplete(!!e.complete)} options={{ layout: { type: 'accordion', defaultCollapsed: true, radios: 'auto', spacedAccordionItems: true } }} />
      </div>
      {msg && <div className="pay-err" role="alert">{msg}</div>}
      <PayTerms />
      <button className="pay-go" disabled={!stripe || !ready || !complete || busy}>{busy ? '處理中…' : `確認付款 ${money(info.amount)}`}</button>
      <button type="button" className="pay-cancel" onClick={onClose} disabled={busy}>取消</button>
      <div className="foot">🔒 付款資料由 Stripe 加密處理，本站不會接觸你的卡號 · 支援 Apple Pay / Google Pay{isReligious(giftById(info.gift)) ? ' / 微信支付' : ' / 微信支付 / 支付寶'}</div>
    </form>
  );
}

function PayTerms() {
  return (
    <p className="pay-terms">按下付款，即表示你已閱讀並同意<a href="/legal" target="_blank" rel="noopener noreferrer">《服務條款及私隱政策》</a>。</p>
  );
}

export default function PayModal({ info, onPaid, onClose }) {
  const sp = useMemo(getStripe, []);
  const options = useMemo(() => {
    const phone = typeof window !== 'undefined' && !!window.matchMedia?.('(max-width:820px),(pointer:coarse)').matches;   // iOS：輸入框字體 <16px 會自動放大畫面
    return { clientSecret: info.clientSecret, appearance: phone ? { ...APPEARANCE, variables: { ...APPEARANCE.variables, fontSizeBase: '16px' } } : APPEARANCE, locale: 'zh-HK' };
  }, [info.clientSecret]);
  const g = giftById(info.gift);
  useEffect(() => {                                     // Esc 關閉
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  // 用 Portal 掛到 <body>：避免被大廳 UI 層（z-index 5）或禮物商店視窗（同樣掛喺 body）壓住，
  // 否則要先關掉商店視窗先見到付款窗（即係「要撳交叉先彈出」嗰個問題）
  if (typeof document === 'undefined') return null;       // 伺服器渲染時不輸出
  return createPortal(
    <div className="pay-ov" role="dialog" aria-modal="true" aria-label="送上付款">
      <button className="pz-x" onClick={onClose} aria-label="關閉">×</button>
      <div className="pz">
        {/* 左：放大嘅靈位 —— 相框、名字、編號、所供奉嘅禮物 */}
        <section className="pz-shrine">
          <div className="pz-glow" />
          <div className="pz-frame">
            <div className="pz-photo">{info.photo ? <img src={info.photo} alt={info.pet} /> : <PawImg />}</div>
          </div>
          <div className="pz-meta">
            <div className="pz-name">{info.pet}</div>
            <div className="pz-id">編號 #{slotLabel(info.slot ?? 0)}</div>
            <div className="pz-offer"><span className="pz-gift"><Icon id={g?.id || 'candle'} size={44} /></span><span>{info.name}</span></div>
          </div>
        </section>
        {/* 右：付款（Apple Pay / Google Pay 最頂，其他方式排喺下面） */}
        <section className="pz-sheet">
          <h2>{info.wc ? info.name : '送上 · ' + info.name}</h2>
          {info.wish && <p className="pz-wish">🙏 祈福內容：「{info.wish}」</p>}
          <small>{info.wc ? '訂單 ' + info.order_no : '為 ' + info.pet} · <b>{money(info.amount)}</b>{info.ship ? ' · 實體寄送（免運費）' : ''}</small>
          {sp ? (<Elements stripe={sp} options={options}><Form info={info} onPaid={onPaid} onClose={onClose} /></Elements>)
            : <div className="pay-err">未設定 NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY（Stripe 公開金鑰 pk_…），暫時無法付款。</div>}
        </section>
      </div>
    </div>,
    document.body,
  );
}
