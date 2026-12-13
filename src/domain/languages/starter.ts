export const LOCALES = [
  { id: 'es', name: 'Spanish', locale: 'es-ES', icon: '☀️' },
  { id: 'de', name: 'German', locale: 'de-DE', icon: '🦉' },
  { id: 'zh', name: 'Mandarin Chinese', locale: 'zh-CN', icon: '🏮' },
  { id: 'fr', name: 'French', locale: 'fr-FR', icon: '🌷' },
] as const;

export type Language = (typeof LOCALES)[number]['id'];
type Meaning = 'Hello' | 'Thank you' | 'Goodbye' | 'Please';
type Phrase = { written: string; reading?: string; meaning: Meaning };
export const PHRASES: Record<Language, readonly Phrase[]> = {
  es: [
    { written: 'Hola', meaning: 'Hello' },
    { written: 'Gracias', meaning: 'Thank you' },
    { written: 'Adiós', meaning: 'Goodbye' },
    { written: 'Por favor', meaning: 'Please' },
  ],
  de: [
    { written: 'Hallo', meaning: 'Hello' },
    { written: 'Danke', meaning: 'Thank you' },
    { written: 'Auf Wiedersehen', meaning: 'Goodbye' },
    { written: 'Bitte', meaning: 'Please' },
  ],
  zh: [
    { written: '你好', reading: 'nǐ hǎo', meaning: 'Hello' },
    { written: '谢谢', reading: 'xièxie', meaning: 'Thank you' },
    { written: '再见', reading: 'zàijiàn', meaning: 'Goodbye' },
    { written: '请', reading: 'qǐng', meaning: 'Please' },
  ],
  fr: [
    { written: 'Bonjour', meaning: 'Hello' },
    { written: 'Merci', meaning: 'Thank you' },
    { written: 'Au revoir', meaning: 'Goodbye' },
    { written: 'S’il vous plaît', meaning: 'Please' },
  ],
};
export const ASL_LETTERS = [
  { id: 'L', description: 'Face your palm outward. Point your index finger up, extend your thumb out to the side, and fold the other three fingers.' },
  { id: 'I', description: 'Face your palm outward. Point your pinky up, fold the other fingers, and rest your thumb across them.' },
] as const;
export type ASLLetter = (typeof ASL_LETTERS)[number]['id'];

/** Given a four-card set, vary the answer position and omit one foil. */
export function meaningChoices(language: Language, index: number): readonly Meaning[] {
  const cards = PHRASES[language];
  if (!Number.isInteger(index) || index < 0 || index >= cards.length) return [];
  const answer = cards[index]!.meaning;
  const wrong = cards.filter((_, i) => i !== index).map((card) => card.meaning);
  const choices = wrong.slice(0, 2);
  choices.splice(index % 3, 0, answer);
  return choices;
}
