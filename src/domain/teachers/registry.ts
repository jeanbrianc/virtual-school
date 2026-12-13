import type { DomainId } from '../curriculum/types';

export type TeacherActivity =
  | { kind: 'reading' }
  | { kind: 'lesson'; lessonId: string }
  | { kind: 'keyboard' }
  | { kind: 'globe' }
  | { kind: 'routine' }
  | { kind: 'rhythm' }
  | { kind: 'language' };

export interface TeacherActivityChoice {
  /** Stable route key, never a label or user-supplied lesson ID. */
  id: string;
  label: string;
  description: string;
  icon: string;
  activity: TeacherActivity;
}

export interface TeacherRegistration {
  domains: readonly DomainId[];
  local: { questions: readonly string[]; shares: readonly string[]; likes: string; unclear: string };
  activity: TeacherActivity;
  activities: readonly TeacherActivityChoice[];
  scene: { x: number; z: number; model: 'owl' | 'robot' | 'panda' | 'fox' | 'turtle' | 'otter' | 'language-fox'; icon: string };
  room: string;
  startLabel: string;
  completionIcon: string;
  celebration: { icon: string; anchor: 'rocket' | 'aquarium' | 'pippa'; message: string };
}

/** Stable IDs are persisted. Profiles and scene factories must implement every entry. */
export const TEACHER_REGISTRY = {
  hoot: {
    local: {
      questions: ['What a wonderful question! Books are full of answers — let’s find one about it.', 'Hoo! I love questions. What do you think?'],
      shares: ['Hoo-hoo! Tell me more!', 'How wonderful! What happened next?'],
      likes: 'You love {likes}? Hoo-hoo, so do I!',
      unclear: 'Hoo? Could you say that again?',
    },
    domains: ['reading', 'vocabulary'],
    activity: { kind: 'reading' },
    activities: [
      { id: 'story-chat', label: 'Talk about a book', description: 'Read and share a story with Hoot.', icon: '📚', activity: { kind: 'reading' } },
      { id: 'keyboard-trail', label: 'Keyboard trail', description: 'Explore letters and keys.', icon: '⌨️', activity: { kind: 'keyboard' } },
    ],
    scene: { x: -8.3, z: -5.2, model: 'owl', icon: '🦉' },
    room: 'the library, where you help the learner talk about books so they can go on the bookshelf',
    startLabel: 'Let’s read!',
    completionIcon: '📚',
    celebration: { icon: '📚', anchor: 'rocket', message: 'You explored a story!' },
  },
  digit: {
    local: {
      questions: ['Beep! Great question! My circuits say: let’s count and find out!', 'Ooh, a puzzle! Let’s figure it out together.'],
      shares: ['Beep boop! Tell me more!', 'My sensors say that’s very interesting! Tell me more!'],
      likes: 'You love {likes}? Beep boop, so do I!',
      unclear: 'Beep? My sensors missed that. Can you say it again?',
    },
    domains: ['math', 'reasoning'],
    activity: { kind: 'lesson', lessonId: 'moon-rocks' },
    activities: [
      {
        id: 'moon-rocks',
        label: 'Moon Rock Rescue',
        description: 'Count, compare, add and share moon rocks.',
        icon: '🚀',
        activity: { kind: 'lesson', lessonId: 'moon-rocks' },
      },
      {
        id: 'base-ten-mission',
        label: 'Tens and ones mission',
        description: 'Build and take apart numbers from 20 to 99.',
        icon: '🔢',
        activity: { kind: 'lesson', lessonId: 'base-ten-mission' },
      },
      {
        id: 'base-ten-arithmetic',
        label: 'Base-ten Workshop',
        description: 'Optional grown-up choice: join or take away tens and ones.',
        icon: '🧰',
        activity: { kind: 'lesson', lessonId: 'base-ten-arithmetic' },
      },
    ],
    scene: { x: 8.3, z: 4.4, model: 'robot', icon: '🤖' },
    room: 'the math corner, where you rescue moon rocks by counting, adding and sharing',
    startLabel: 'Let’s rescue them!',
    completionIcon: '🪨',
    celebration: { icon: '🚀', anchor: 'rocket', message: 'You helped Digit on another moon mission.' },
  },
  pippa: {
    domains: ['creativity', 'reasoning'],
    activity: { kind: 'lesson', lessonId: 'patterns-shapes' },
    activities: [
      {
        id: 'patterns-shapes',
        label: 'Shapes and patterns',
        description: 'Match shapes and continue a pattern.',
        icon: '🎨',
        activity: { kind: 'lesson', lessonId: 'patterns-shapes' },
      },
      {
        id: 'pattern-progression',
        label: 'Pattern playground',
        description: 'Choose matching or AB, AAB, ABB and ABC patterns.',
        icon: '🔷',
        activity: { kind: 'lesson', lessonId: 'pattern-progression' },
      },
    ],
    scene: { x: -3.6, z: 4.4, model: 'fox', icon: '🎨' },
    room: 'the shape studio, where you match shapes, choose the next shape in a pattern and make a design',
    startLabel: 'Let’s make shapes!',
    completionIcon: '🎨',
    celebration: { icon: '🎨', anchor: 'pippa', message: 'Pippa enjoyed exploring shapes with you!' },
    local: {
      questions: ['A pattern repeats a little group of shapes. What shapes can you notice?', 'You can try a different shape and see how your design changes.'],
      shares: ['Tell me about the shapes you chose!', 'You can make a design in your own way.'],
      likes: 'You love {likes}? Let’s imagine a shape design about it!',
      unclear: 'Shall we match shapes, continue a pattern or make a design?',
    },
  },
  tavi: {
    domains: ['lifeSkills', 'reasoning'],
    activity: { kind: 'routine' },
    activities: [
      {
        id: 'everyday-sequencing',
        label: 'What comes next?',
        description: 'Arrange pretend picture steps in an order that works.',
        icon: '🐢',
        activity: { kind: 'routine' },
      },
    ],
    scene: { x: 3.6, z: 5.8, model: 'turtle', icon: '🐢' },
    room: 'the picture-steps corner, where fictional art and toy routines can have more than one valid order',
    startLabel: 'Let’s try two pictures!',
    completionIcon: '🐢',
    celebration: { icon: '🐢', anchor: 'pippa', message: 'You explored some pretend picture steps with Tavi.' },
    local: {
      questions: ['Which picture needs to come first in our pretend task?', 'Sometimes two steps can happen in either order. Let’s look at the pictures.'],
      shares: ['We can try your picture order and see if it works.', 'Take your time. You can ask for a hint or a smaller task.'],
      likes: 'You like {likes}? We can imagine a pretend picture task together.',
      unclear: 'Shall we arrange two pretend picture steps?',
    },
  },
  nova: {
    local: {
      questions: [
        'Ooh, what a great question! Scientists find out by testing. What do you think the answer is?',
        'I wonder that too! Let’s be scientists and find out.',
      ],
      shares: ['Ooh, interesting! Tell me more!', 'Really? What happened next?'],
      likes: 'You love {likes}? Me too! That’s so interesting.',
      unclear: 'Hmm? Can you say that one more time?',
    },
    domains: ['science'],
    activity: { kind: 'lesson', lessonId: 'sink-float' },
    activities: [
      {
        id: 'sink-float',
        label: 'Sink or float',
        description: 'Predict and test objects in the tank.',
        icon: '💧',
        activity: { kind: 'lesson', lessonId: 'sink-float' },
      },
      {
        id: 'life-cycle',
        label: 'Growing and changing',
        description: 'Notice and sequence plant and butterfly pictures.',
        icon: '🌱',
        activity: { kind: 'lesson', lessonId: 'life-cycle' },
      },
      {
        id: 'weather-pictures',
        label: 'Sky picture detectives',
        description: 'Match sky pictures and compare made-up weather charts.',
        icon: '🌦️',
        activity: { kind: 'lesson', lessonId: 'weather-pictures' },
      },
      { id: 'globe', label: 'Globe adventure', description: 'Explore US states or world countries.', icon: '🌎', activity: { kind: 'globe' } },
    ],
    scene: { x: 8.2, z: -5.4, model: 'panda', icon: '🔬' },
    room: 'the science lab, where you test which things sink or float',
    startLabel: 'Let’s investigate!',
    completionIcon: '💧',
    celebration: { icon: '🔬', anchor: 'aquarium', message: 'Nova added a new fish friend to the aquarium to thank you!' },
  },
  milo: {
    domains: ['creativity'],
    activity: { kind: 'rhythm' },
    activities: [
      {
        id: 'rhythm-garden',
        label: 'Beats and little pauses',
        description: 'Copy gentle beats or match pictures without timing.',
        icon: '🥁',
        activity: { kind: 'rhythm' },
      },
    ],
    scene: { x: -4.8, z: -6.8, model: 'otter', icon: '🥁' },
    room: 'the music garden, where you explore original beat-and-pause patterns at a comfortable pace',
    startLabel: 'Explore a rhythm',
    completionIcon: '🥁',
    celebration: { icon: '🥁', anchor: 'pippa', message: 'You explored beats and pauses with Milo.' },
    local: {
      questions: ['A rhythm can have beats with short or long pauses. Shall we watch one?', 'We can explore a beat with pictures or taps.'],
      shares: ['Every way of joining in is welcome.', 'Tell a grown-up about a sound you noticed.'],
      likes: 'You like {likes}? You can imagine a gentle beat about it.',
      unclear: 'We can watch a pattern, copy it, or choose matching pictures.',
    },
  },
  mira: {
    domains: ['vocabulary'],
    activity: { kind: 'language' },
    activities: [
      {
        id: 'language-corner',
        label: 'Language Corner',
        description: 'Try ASL fingerspelling or practice everyday words in another language.',
        icon: '💬',
        activity: { kind: 'language' },
      },
    ],
    scene: { x: -7, z: 4.7, model: 'language-fox', icon: '💬' },
    room: 'the language corner, where you practice fingerspelling and everyday greetings',
    startLabel: 'Explore languages',
    completionIcon: '💬',
    celebration: { icon: '💬', anchor: 'pippa', message: 'You explored another way to say hello!' },
    local: {
      questions: ['Which language would you like to explore?'],
      shares: ['There are so many ways to greet a friend.'],
      likes: 'We can look for more ways to say {likes} together.',
      unclear: 'Shall we practice a letter or a hello?',
    },
  },
} as const satisfies Record<string, TeacherRegistration>;
export type TeacherId = keyof typeof TEACHER_REGISTRY;
export const TEACHER_IDS = Object.keys(TEACHER_REGISTRY) as TeacherId[];
/** Child-facing availability only. Retain every stable ID above for records and restoration. */
const HIDDEN_TEACHER_IDS: readonly TeacherId[] = ['milo', 'tavi'];
export const AVAILABLE_TEACHER_IDS = TEACHER_IDS.filter((id) => !HIDDEN_TEACHER_IDS.includes(id));
export function isTeacherAvailable(id: unknown): boolean {
  return isTeacherId(id) && AVAILABLE_TEACHER_IDS.includes(id);
}
export function isTeacherId(id: unknown): id is TeacherId {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(TEACHER_REGISTRY, id);
}
export function teacherRegistration(id: string): TeacherRegistration | undefined {
  return isTeacherId(id) ? TEACHER_REGISTRY[id] : undefined;
}
const aliases: Record<string, TeacherId> = { rocket: 'digit', tank: 'nova' };
export function teacherForInteraction(id: string): TeacherId | undefined {
  const teacher = isTeacherId(id) ? id : Object.prototype.hasOwnProperty.call(aliases, id) ? aliases[id] : undefined;
  return isTeacherAvailable(teacher) ? teacher : undefined;
}

/** Registry-only routes: reject unknown teachers, cross-teacher and prototype keys. */
export function teacherActivities(id: string): readonly TeacherActivityChoice[] {
  return isTeacherId(id) && isTeacherAvailable(id) ? TEACHER_REGISTRY[id].activities : [];
}
export function teacherActivity(id: string, activityId: string): TeacherActivityChoice | undefined {
  return teacherActivities(id).find((choice) => choice.id === activityId);
}
