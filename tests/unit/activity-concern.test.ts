import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { getLesson } from '../../src/domain/lessons/registry';
import { recordConversation } from '../../src/services/lessonService';
import { LessonFlow, type LessonFlowProps } from '../../src/ui/child/flows/LessonFlow';
import { TalkBar } from '../../src/ui/child/Talk';
import { makeContext } from './helpers';

Object.assign(globalThis, {
  IS_REACT_ACT_ENVIRONMENT: true,
  window: { matchMedia: () => ({ matches: true }), clearTimeout: globalThis.clearTimeout },
  document: { createElement: () => ({ getContext: () => null }) },
});

for (const [teacher, lessonId] of [
  ['digit', 'moon-rocks'],
  ['pippa', 'patterns-shapes'],
] as const) {
  test(`${teacher} activity switching waits for an intro concern to save and retries on failure`, async (t) => {
    const { ctx } = makeContext();
    let opened = 0;
    let writes = 0;
    let release!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const props: LessonFlowProps = {
      teacher,
      lesson: getLesson(lessonId)!,
      startTier: 0,
      visitsToday: 0,
      childName: 'Sample',
      firstMeeting: true,
      speech: { auto: false, canSpeak: false, speak() {} },
      playSfx() {},
      onComplete: async () => {},
      onClose() {},
      talk: {
        mic: null,
        phrases: [],
        autoSpeaks: false,
        speakReply() {},
        chat: {
          id: 'local',
          sendsDataOffDevice: false,
          respond: async () => ({
            reply: 'A grown-up can help.',
            intent: 'share',
            finished: null,
            source: 'local',
            parentNote: 'Sample concern',
          }),
        },
      },
      onChooseActivity: async (transcript, startedAt, notes) => {
        if (notes.length) {
          if (++writes === 1) {
            await held;
            throw new Error('Synthetic write failure');
          }
          await recordConversation(ctx, 'sample-child', teacher, 'talk', startedAt, transcript, 'Visited a teacher', notes);
        }
        opened++;
      },
    };
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = create(createElement(LessonFlow, props));
    });
    t.after(async () => {
      await act(async () => tree.unmount());
    });
    const pick = () => tree.root.findByProps({ 'data-testid': 'choose-teacher-activity' });
    await act(async () => {
      tree.root.findByType(TalkBar).props.onSay('Sample report', 'typed');
    });
    await act(async () => {
      const click = pick().props.onClick;
      click();
      click();
    });
    assert.equal(opened, 0);
    assert.equal(writes, 1);
    assert.equal(pick().props.disabled, true);
    assert.equal(tree.root.findByProps({ 'data-testid': 'dialogue-close' }).props.disabled, true);
    await act(async () => release());
    assert.equal(opened, 0);
    assert.equal(pick().props.disabled, false);
    assert.equal(tree.root.findByProps({ role: 'alert' }).type, 'p');
    await act(async () => {
      pick().props.onClick();
    });
    assert.equal(opened, 1);
    const records = await ctx.repos.teacherInteractions.all();
    assert.equal(records.length, 1);
    assert.deepEqual(records[0]?.parentNotes, ['Sample concern']);
    assert.ok(records[0]?.transcript.some((line) => line.text === 'Sample report'));
  });
}
