/**
 * Teacher profiles and bounded, lesson-aware dialogue.
 *
 * Teachers never free-chat. Every line comes from these scripts (or, in the
 * future, from a DialogueProvider that must return one of a small set of
 * allowed intents — see docs/ARCHITECTURE.md → "Teacher dialogue").
 */
import { isTeacherId, type TeacherId } from './registry';
export type { TeacherId } from './registry';

export interface TeacherProfile {
  id: TeacherId;
  name: string;
  subject: string;
  species: string;
  personality: string;
  color: string;
  accent: string;
  /** Voice hints for the computer's built-in text-to-speech (pitch/rate). */
  voice: { pitch: number; rate: number };
  /**
   * The natural AI voice (OpenAI text-to-speech, used only when a parent turns
   * natural voices on): a built-in voice name plus how to perform it.
   */
  naturalVoice: { voice: string; style: string };
  /** The very first meeting: the teacher introduces themselves and their room. */
  introductions: string[];
  /** Later visits (they have met before). */
  greetings: string[];
  returnGreetings: string[];
  farewells: string[];
  praise: string[];
}

export const TEACHERS: Record<TeacherId, TeacherProfile> = {
  mira: {
    id: 'mira',
    name: 'Mira',
    subject: 'ASL & World Languages',
    species: 'Silver fox language guide',
    personality: 'Curious, encouraging, and patient about trying a new language.',
    color: '#4b3c79',
    accent: '#facb7a',
    voice: { pitch: 1.02, rate: 0.9 },
    naturalVoice: { voice: 'coral', style: 'Mira is a cheerful language guide. Speak clearly and patiently without grading the learner.' },
    introductions: ['Hello, {name}! I’m Mira. Let’s explore some of the ways people talk and sign.'],
    greetings: ['Welcome to the Language Corner, {name}!'],
    returnGreetings: ['Ready to explore another way to say hello?'],
    farewells: ['See you next time, {name}!'],
    praise: ['Nice practice!'],
  },
  milo: {
    id: 'milo',
    name: 'Milo',
    subject: 'Music & rhythm',
    species: 'Otter percussion explorer',
    personality: 'Patient, softly playful, and welcoming of every way to participate.',
    color: '#74618c',
    accent: '#f4cf75',
    voice: { pitch: 1.0, rate: 0.85 },
    naturalVoice: { voice: 'cedar', style: 'Milo is a gentle original otter music teacher. Speak slowly and warmly, without judging ability.' },
    introductions: ['Hello, {name}! I’m Milo. We can explore beats and little pauses with pictures or taps.'],
    greetings: ['Hello, {name}! Shall we explore a gentle rhythm?'],
    returnGreetings: ['Welcome back to the music garden.'],
    farewells: ['Keep noticing sounds and spaces, {name}.'],
    praise: ['You explored a pattern in your own way.'],
  },
  hoot: {
    id: 'hoot',
    name: 'Professor Hoot',
    subject: 'Reading & Storytelling',
    species: 'Great horned owl',
    personality: 'Warm, curious, and wildly enthusiastic about books.',
    color: '#8b6b4a',
    accent: '#e8b04b',
    voice: { pitch: 0.85, rate: 0.95 },
    naturalVoice: {
      voice: 'cedar',
      style:
        'You are Professor Hoot, a kind, wise old owl who teaches reading to a young learner. Speak warmly and gently, a little slowly and very clearly, with delighted enthusiasm about books, like a favorite grandpa at story time. Say "hoo-hoo" as a soft, happy owl call.',
    },
    introductions: [
      'Hoo-hoo! Hello there — you must be {name}! I’m Professor Hoot, and this is the library, where stories live. Whenever you finish a book, come and tell me about it. We’ll chat about the story, and then it flies onto your very own bookshelf!',
    ],
    greetings: ['Hoo-hoo! Hello again, {name}!', 'Why, if it isn’t my favorite reader! Hoo-hoo!', 'Hello, {name}! The books have been whispering about you.'],
    returnGreetings: ['Hoo-hoo, welcome back!', 'Back again? Wonderful — the library missed you!'],
    farewells: ['Happy reading, {name}!', 'Off you go — adventures are waiting between the pages!', 'Hoo-hoo! See you soon!'],
    praise: ['Magnificent thinking!', 'What a clever reader you are!', 'Hoo-hoo! Splendid!'],
  },
  digit: {
    id: 'digit',
    name: 'Digit',
    subject: 'Math',
    species: 'Friendly helper robot',
    personality: 'Playful, precise, and delighted by puzzles and counting.',
    color: '#4aa3a8',
    accent: '#ffcf5c',
    voice: { pitch: 1.35, rate: 1.05 },
    naturalVoice: {
      voice: 'verse',
      style:
        'You are Digit, a cheerful little helper robot who loves counting and rockets, talking with a young learner. Speak brightly and bouncily with crisp, precise words and a light, playful robot rhythm. Say "beep boop" like a happy sound effect. Keep it clear and easy to follow.',
    },
    introductions: ['Beep boop! A new friend! Hello, {name} — I’m Digit, the math robot. I love counting, puzzles and rockets!'],
    greetings: ['Beep boop! Hello, {name}!', 'Greetings, Captain {name}! Systems ready for math!', 'Beep! My number sensors detect… {NAME}!'],
    returnGreetings: ['Beep boop! You’re back! My circuits are happy!', 'Welcome back, space helper!'],
    farewells: ['Beep boop, bye for now!', 'Mission complete. See you next launch!'],
    praise: ['Calculations correct! Beep!', 'Excellent counting, Captain!', 'Boop-tastic!'],
  },
  pippa: {
    id: 'pippa',
    name: 'Pippa',
    subject: 'Creativity',
    species: 'Fox artist',
    personality: 'Patient, playful and curious about shapes and original designs',
    color: '#a95d37',
    accent: '#b3cfbd',
    voice: { pitch: 1.12, rate: 0.95 },
    naturalVoice: {
      voice: 'coral',
      style: 'You are Pippa, a friendly pretend fox artist speaking clearly and gently with a young learner. Use warm curiosity and no judgment.',
    },
    introductions: ['Hello, {name}! I’m Pippa. My shape studio is for noticing patterns and making designs your own way.'],
    greetings: ['Hi, {name}! Shall we explore a shape pattern?'],
    returnGreetings: ['Welcome back to the shape studio, {name}!'],
    farewells: ['Keep noticing shapes, {name}!'],
    praise: ['You noticed the repeating pair!', 'You tried your own idea!'],
  },
  tavi: {
    id: 'tavi',
    name: 'Tavi',
    subject: 'Everyday picture steps',
    species: 'Teal turtle',
    personality: 'Patient, curious, and comfortable with more than one way to do things.',
    color: '#356f6b',
    accent: '#e9bb61',
    voice: { pitch: 1.0, rate: 0.9 },
    naturalVoice: {
      voice: 'sage',
      style:
        'Speak gently and clearly as Tavi, an original patient turtle exploring fictional picture steps with a learner. Never assume a home routine or reading level.',
    },
    introductions: ['Hello, {name}! I’m Tavi. We can arrange pretend picture steps and see which orders work. We can take our time.'],
    greetings: ['Hello, {name}! Shall we explore some picture steps?'],
    returnGreetings: ['Welcome back! There can be more than one way.'],
    farewells: ['Thanks for exploring with me!'],
    praise: ['That order fits our pretend task.'],
  },
  nova: {
    id: 'nova',
    name: 'Nova',
    subject: 'Science',
    species: 'Red panda scientist',
    personality: 'Adventurous, experimental, always asking “why?”',
    color: '#c65d3b',
    accent: '#7fc8c0',
    voice: { pitch: 1.15, rate: 1.0 },
    naturalVoice: {
      voice: 'marin',
      style:
        'You are Nova, an adventurous red panda scientist talking with a young learner. Speak with bright curiosity and excitement, full of wonder, friendly and very clear, not too fast.',
    },
    introductions: [
      'Oh, hello! You must be {name}. I’m Nova, and this is my science lab. Scientists ask questions and then test them to find out the answers!',
    ],
    greetings: ['{name}! Perfect timing — I was just wondering about something!', 'Hi hi! Want to discover something amazing?'],
    returnGreetings: ['You’re back! I have SO many new questions!', 'Welcome back, fellow scientist!'],
    farewells: ['Keep wondering, {name}!', 'Stay curious! See you in the lab!'],
    praise: ['Now THAT’S scientific thinking!', 'Ooh, great observation!', 'You think like a real scientist!'],
  },
};

/** Fills the `{name}` / `{NAME}` placeholders in teacher and lesson lines. */
export function personalize(text: string, name: string): string {
  return text.replace(/\{NAME\}/g, name.toUpperCase()).replace(/\{name\}/g, name);
}

export function pickLine(lines: readonly string[], seed: number): string {
  if (lines.length === 0) return '';
  return lines[Math.abs(seed) % lines.length] ?? lines[0] ?? '';
}

/** Memory-aware opener: teachers remember basic progress, nothing more. */
export interface TeacherMemory {
  /** The learner's first name, substituted into greetings. */
  childName: string;
  /** True until the child has had a conversation with this teacher. */
  firstMeeting?: boolean;
  visitsToday: number;
  lastLessonSummary?: string;
  currentBookTitle?: string;
  currentBookProgress?: string;
  booksCompleted: number;
}

export function teacherOpening(id: TeacherId, memory: TeacherMemory, seed: number): string[] {
  const t = TEACHERS[id];
  if (memory.firstMeeting) {
    const intro = [pickLine(t.introductions, seed)];
    if (id === 'hoot')
      intro.push(
        memory.booksCompleted > 0 ? 'I see some books on your shelf already. What shall we do today?' : 'Your shelf is empty — shall we start filling it?',
      );
    return intro.map((l) => personalize(l, memory.childName));
  }
  const lines = [pickLine(memory.visitsToday > 0 ? t.returnGreetings : t.greetings, seed)];
  if (id === 'hoot') {
    if (memory.currentBookTitle) {
      lines.push(`How is ${memory.currentBookTitle} going? ${memory.currentBookProgress ?? ''}`.trim());
    } else if (memory.booksCompleted > 0) {
      lines.push(`You’ve read ${memory.booksCompleted} book${memory.booksCompleted === 1 ? '' : 's'} so far. What shall we do today?`);
    }
  } else if (memory.lastLessonSummary) {
    lines.push(memory.lastLessonSummary);
  }
  return lines.map((l) => personalize(l, memory.childName));
}

/** Stored historical IDs must not read inherited object properties. */
export function teacherDisplayName(id: string): string {
  return isTeacherId(id) ? TEACHERS[id].name : 'Past teacher';
}
