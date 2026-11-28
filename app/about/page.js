import LegalPage, { LegalText } from '../../components/ui/LegalPage';
export const metadata = { title: '關於我們 · 毛孩紀念島' };
const ABOUT = `## 毛孩紀念島
這裡是一個安靜的地方，讓我們探望愛過的牠們。
- 每隻毛孩都有一個位置，永遠免費。
- 任何人都可以獻花、點蠟燭或留言。
- 冇廣告，唔會出售你嘅資料。
## 聯絡我們
有任何意見或查詢，請喺遊戲內「服務台」或設定選單入面嘅「聯絡我們」留言。`;
export default function About() {
  return (<LegalPage title="關於我們"><LegalText text={ABOUT} /></LegalPage>);
}
