import LegalPage, { LegalText } from '../../components/ui/LegalPage';
import { TERMS, PRIVACY } from '../../lib/legalText';
export const metadata = { title: '服務條款及私隱政策 · 毛孩紀念島' };

export default function Legal() {
  return (
    <LegalPage title="服務條款及私隱政策" updated="2026年11月15日">
      <nav className="lg-anchors" aria-label="章節"><a href="#terms">服務條款</a><a href="#privacy">私隱政策</a></nav>
      <section id="terms"><h2>服務條款</h2><LegalText text={TERMS} /></section>
      <section id="privacy"><h2>私隱政策</h2><LegalText text={PRIVACY} /></section>
    </LegalPage>
  );
}
