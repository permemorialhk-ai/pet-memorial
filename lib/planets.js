// 動物星球清單（前後端共用）。species 對應 pets.species 欄位。
export const PLANETS = [
  { id: 'cat',    species: 'cat',    emoji: '🐱', name: '喵星',   desc: '貓薄荷森林、漂浮貓抓板、星光魚池', accent: '#c78bff' },
  { id: 'dog',    species: 'dog',    emoji: '🐶', name: '汪星',   desc: '無盡草原、漂浮骨頭、閃亮水盆池塘', accent: '#ffb347' },
  { id: 'rabbit', species: 'rabbit', emoji: '🐰', name: '兔兔星', desc: '蘿蔔花園、棉花糖雲、月光小池',     accent: '#ff9ec7' },
  { id: 'other',  species: 'other',  emoji: '🐾', name: '萌寵星', desc: '倉鼠、小鳥、龜龜…所有小夥伴嘅樂園', accent: '#7affd1' },
];
export const SPECIES = PLANETS.map((p) => ({ id: p.species, emoji: p.emoji, label: { cat: '貓', dog: '狗', rabbit: '兔', other: '其他' }[p.species] }));
export const planetOf = (id) => PLANETS.find((p) => p.id === id) || PLANETS[0];
export const normSpecies = (s) => (['cat', 'dog', 'rabbit', 'other'].includes(s) ? s : 'cat');
