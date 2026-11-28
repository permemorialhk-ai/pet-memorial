import LegalPage, { LegalText } from '../../components/ui/LegalPage';
import { PRIVACY } from '../../lib/legalText';
export const metadata = { title: '私隱政策 · 毛孩紀念島' };

export default function Privacy() {
  return (
    <LegalPage title="私隱政策">
      <LegalText text={PRIVACY} />
    </LegalPage>
  );
}
