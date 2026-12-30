// Every text on the page. "from" and "to" are scroll positions between 0 (top) and 1 (end).
export const SECTIONS = [
  { title: ['Hear the Room', 'Come Alive'], titleAt: [-1, 0.06], words: ['Quiet craft for the', 'voices you love.'], wordsAt: [-1, 0.05] },
  { title: ['Polished to', 'Disappear'], titleAt: [0.22, 0.4], words: ['Auvane fits', 'effortlessly into', 'your life.'], wordsAt: [0.23, 0.39] },
  { title: ['Adjust With', 'a Fingertip'], titleAt: [0.47, 0.66], words: ['Simple, intuitive', 'control for', 'every setting.'], wordsAt: [0.48, 0.65] },
  { title: ['Clarity at', 'the Centre'], titleAt: [0.72, 0.91], words: ['A precision core', 'that keeps', 'every detail real.'], wordsAt: [0.73, 0.9] },
];

export const MENU = [
  { name: 'Home', at: 0 },
  { name: 'Craft', at: 0.3 },
  { name: 'Controls', at: 0.56 },
  { name: 'Core', at: 0.82 },
];

// Labels with a "control" are buttons that also have a touch point on the hearing aid.
export const CALLOUTS = [
  { id: 'shell', text: 'PEARL CERAMIC' },
  { id: 'wire', text: 'LIGHT SOUND WIRE' },
  { id: 'volume', text: 'VOLUME', control: 'Change the volume' },
  { id: 'mode', text: 'ROOM MODE', control: 'Change the room mode' },
  { id: 'link', text: 'PHONE LINK', control: 'Link a phone' },
  { id: 'core', text: 'CLARITY CORE' },
  { id: 'chip', text: 'SOUND CHIP' },
];

export const SPECS = [
  ['Shell', 'Pearl ceramic'],
  ['Seam', 'Champagne steel'],
  ['Weight', '2.4 g each'],
  ['Battery', '26 h, 4 more in the case'],
  ['Water', 'Rain and sweat proof'],
  ['Phone', 'iOS and Android'],
];

export const QUESTIONS = [
  { ask: 'Will people notice them?', answer: 'Very little. The ceramic body sits behind the ear and the slim wire takes on the colour of your skin.' },
  { ask: 'How long does a charge last?', answer: 'About 26 hours. The case holds four more full charges, so a week away needs no cable.' },
  { ask: 'Can I take calls with them?', answer: 'Yes. Tap the lower touch point once and calls and music go straight to both ears.' },
];
