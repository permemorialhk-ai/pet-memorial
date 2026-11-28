import LegalPage, { LegalText } from '../../components/ui/LegalPage';
import { TERMS } from '../../lib/legalText';
export const metadata = { title: '服務條款 · 毛孩紀念島' };

export default function Terms() {
  return (
    <LegalPage title="服務條款">
      <LegalText text={TERMS} />
    </LegalPage>
  );
}
