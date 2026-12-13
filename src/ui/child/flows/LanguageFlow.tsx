import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { ASL_LETTERS, LOCALES, PHRASES, meaningChoices, type ASLLetter, type Language } from '../../../domain/languages/starter';
import { guessHandshape, heldMatch } from '../../../domain/languages/handshape';
import { ParentGate } from '../Overlays';
import { TeacherPortrait } from '../TeacherPortrait';

type Track = 'asl' | Language;
type Detector = Awaited<ReturnType<(typeof import('./languageVision'))['loadHandDetector']>>;

export function LanguageFlow({ parentPin, muted, onClose }: { parentPin: string; muted: boolean; onClose: () => void }) {
  const [track, setTrack] = useState<Track>('asl');
  const [letter, setLetter] = useState<ASLLetter>('L');
  const [asking, setAsking] = useState(false);
  const [cameraMode, setCameraMode] = useState(false);
  const dialog = useRef<HTMLElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const cameraButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
  }, []);
  const restoreCameraFocus = () => requestAnimationFrame(() => cameraButton.current?.focus());
  const dismissGate = () => {
    setAsking(false);
    restoreCameraFocus();
  };
  const endCamera = () => {
    setCameraMode(false);
    restoreCameraFocus();
  };
  const handleKeys = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (cameraMode) endCamera();
      else onClose();
      return;
    }
    if (event.key !== 'Tab') return;
    const buttons = Array.from(dialog.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []);
    if (event.shiftKey && document.activeElement === buttons[0]) {
      event.preventDefault();
      buttons.at(-1)?.focus();
    } else if (!event.shiftKey && document.activeElement === buttons.at(-1)) {
      event.preventDefault();
      buttons[0]?.focus();
    }
  };
  if (asking) {
    return (
      <div
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return;
          event.stopPropagation();
          dismissGate();
        }}
      >
        <ParentGate
          pin={parentPin}
          showHint={false}
          prompt="Enter the family PIN to allow this optional camera practice. The camera will not turn on until you press Start camera."
          onClose={dismissGate}
          onPass={() => {
            setAsking(false);
            setCameraMode(true);
          }}
        />
      </div>
    );
  }

  const lesson = ASL_LETTERS.find((sign) => sign.id === letter)!;
  return (
    <div className="language-backdrop">
      <section
        ref={dialog}
        className="language-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="language-title"
        onKeyDown={handleKeys}
        data-testid="language-corner"
      >
        <header className="language-header">
          <TeacherPortrait id="mira" size={64} />
          <div>
            <p>MIRA · ASL &amp; WORLD LANGUAGES</p>
            <h2 id="language-title">Language Corner</h2>
          </div>
          <button type="button" ref={close} className="btn" aria-label="Close Language Corner" onClick={onClose}>
            ✕
          </button>
        </header>
        <nav className="language-tracks" aria-label="Choose a language">
          <button
            type="button"
            aria-pressed={track === 'asl'}
            onClick={() => {
              setTrack('asl');
              setCameraMode(false);
            }}
          >
            🤟 ASL
          </button>
          {LOCALES.map((item) => (
            <button
              type="button"
              key={item.id}
              aria-pressed={track === item.id}
              onClick={() => {
                setCameraMode(false);
                setTrack(item.id);
              }}
            >
              {item.icon} {item.name}
            </button>
          ))}
        </nav>
        {track === 'asl' ? (
          <div className="language-card">
            <h3>Two letters in American Sign Language</h3>
            <p>ASL is a language of its own. Fingerspelling is one part of it. Try these two letters with either hand.</p>
            <div className="language-choices" role="group" aria-label="Choose a letter">
              {ASL_LETTERS.map(({ id }) => (
                <button type="button" key={id} aria-pressed={letter === id} onClick={() => setLetter(id)}>
                  {id}
                </button>
              ))}
            </div>
            <div className="language-demonstration">
              <HandDrawing letter={letter} />
              <div>
                <h4>Make the letter {letter}</h4>
                <p>{lesson.description}</p>
                <p className="muted">Try it without a camera, or ask a grown-up to help you practice.</p>
              </div>
            </div>
            {!__LANGUAGE_CAMERA_PREVIEW__ ? (
              <p className="muted">Camera feedback isn’t enabled in this version.</p>
            ) : cameraMode ? (
              <CameraPractice key={letter} letter={letter} onClose={endCamera} />
            ) : (
              <button className="btn" type="button" ref={cameraButton} onClick={() => setAsking(true)}>
                Camera practice with a grown-up
              </button>
            )}
          </div>
        ) : (
          <Words key={track} language={track} muted={muted} />
        )}
      </section>
    </div>
  );
}

function HandDrawing({ letter }: { letter: ASLLetter }) {
  return (
    <svg className="language-hand" viewBox="0 0 140 130" aria-hidden="true">
      <rect x="3" y="3" width="134" height="124" rx="18" fill="#f4effe" />
      <g fill="#eeb88b" stroke="#754b36" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
        {letter === 'L' ? (
          <>
            <path d="M66 117v-14L31 82q-12-7-6-15 4-6 14-2l23 11V26q0-10 8-10t8 10v50q4-10 12-7 5 1 6 6 7-6 13 1 8-2 10 6l-3 15q-2 10-15 13v7z" />
            <path d="M79 76v11m17-12-1 11m14-10-2 12" fill="none" />
          </>
        ) : (
          <>
            <path d="M62 117v-13q-14-5-15-15l-3-15q0-8 8-8 5 0 7 5v-2q0-8 8-8 6 0 8 8v-4q0-8 8-8 6 0 9 7V34q0-8 8-8t8 8v55q0 10-12 16v12z" />
            <path d="M59 71v10m16-12v11m17-16v16" fill="none" />
            <path d="M48 87q2-9 12-10l18 1q8 1 8 7-1 6-8 7l-15-1" />
          </>
        )}
      </g>
    </svg>
  );
}

function CameraPractice({ letter, onClose }: { letter: ASLLetter; onClose: () => void }) {
  const [status, setStatus] = useState('Camera off.');
  const [running, setRunning] = useState(false);
  const [starting, setStarting] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const startButton = useRef<HTMLButtonElement>(null);
  const generation = useRef(0);
  const resource = useRef<{ stream?: MediaStream; detector?: Detector; frame?: number }>({});
  function release() {
    generation.current++;
    const current = resource.current;
    resource.current = {};
    if (current.frame !== undefined) cancelAnimationFrame(current.frame);
    current.stream?.getTracks().forEach((track) => track.stop());
    current.detector?.close();
    if (video.current) video.current.srcObject = null;
  }
  function stop(message = 'Camera off.') {
    release();
    setRunning(false);
    setStarting(false);
    setStatus(message);
  }
  useEffect(() => {
    startButton.current?.focus();
    return () => release();
  }, []);
  useEffect(() => {
    const pause = () => {
      if (document.visibilityState !== 'visible') stop('Camera off because you left the tab.');
    };
    document.addEventListener('visibilitychange', pause);
    return () => document.removeEventListener('visibilitychange', pause);
  }, []);

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('This browser cannot start the camera here. You can still practice using the picture.');
      return;
    }
    const run = ++generation.current;
    setStarting(true);
    setStatus('Loading the on-device hand model…');
    try {
      const { loadHandDetector } = await import('./languageVision');
      const detector = await loadHandDetector();
      if (generation.current !== run) {
        detector.close();
        return;
      }
      resource.current.detector = detector;
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 360 } },
        audio: false,
      });
      if (generation.current !== run) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      resource.current.stream = stream;
      stream.getVideoTracks().forEach((track) => {
        track.addEventListener(
          'ended',
          () => {
            if (generation.current === run) stop('Camera off. You can practice with the drawing.');
          },
          { once: true },
        );
      });
      const preview = video.current;
      if (!preview) {
        stop();
        return;
      }
      preview.srcObject = stream;
      await preview.play();
      if (generation.current !== run) return;
      setRunning(true);
      setStarting(false);
      setStatus('Show one hand in the frame.');
      let lastFrame = -Infinity;
      let lastVideoTime = -1;
      let matchingSince: number | null = null;
      const tick = (now: number) => {
        if (generation.current !== run) return;
        try {
          if (preview.readyState >= 2 && now - lastFrame >= 125 && preview.currentTime !== lastVideoTime) {
            if (now - lastFrame > 350) matchingSince = null;
            lastFrame = now;
            lastVideoTime = preview.currentTime;
            const frame = detector.detectForVideo(preview, now);
            const hand = frame.worldLandmarks[0];
            const matches = heldMatch(matchingSince, now, Boolean(hand && guessHandshape(hand) === letter));
            matchingSince = matches.since;
            setStatus(
              matches.held ? `That looks like the ${letter} handshape!` : hand ? 'Compare the finger shapes with the drawing.' : 'Show one hand in the frame.',
            );
          }
          resource.current.frame = requestAnimationFrame(tick);
        } catch {
          stop('Camera feedback stopped. You can still practice with the drawing.');
        }
      };
      resource.current.frame = requestAnimationFrame(tick);
    } catch (error) {
      if (generation.current !== run) return;
      stop(
        error instanceof DOMException && error.name === 'NotAllowedError'
          ? 'Camera permission was not available. You can still practice with the drawing.'
          : 'Camera feedback isn’t available on this build or browser. You can still practice with the drawing.',
      );
    }
  }

  return (
    <div className="language-camera">
      <p>Optional: the camera checks the handshape only. It can miss good attempts and does not judge your signing. Nothing is recorded or sent.</p>
      <video ref={video} muted playsInline hidden={!running} aria-label="Your live camera preview" />
      <p aria-live="polite" role="status">
        {status}
      </p>
      <div className="language-choices">
        {!running && !starting && (
          <button type="button" ref={startButton} onClick={() => void start()}>
            Start camera
          </button>
        )}
        {(running || starting) && (
          <button type="button" onClick={() => stop()}>
            Stop camera
          </button>
        )}
        <button type="button" onClick={onClose}>
          Done with camera practice
        </button>
      </div>
    </div>
  );
}

function Words({ language, muted }: { language: Language; muted: boolean }) {
  const info = LOCALES.find((l) => l.id === language)!;
  const cards = PHRASES[language];
  const [index, setIndex] = useState(0);
  const [quiz, setQuiz] = useState(false);
  const [chosen, setChosen] = useState<string>();
  const [right, setRight] = useState(0);
  const [done, setDone] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const phase = useRef('');
  const card = cards[index]!;
  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  useEffect(() => {
    const current = `${quiz}:${index}:${done}`;
    if (phase.current && phase.current !== current) heading.current?.focus();
    phase.current = current;
  }, [quiz, index, done]);
  useEffect(() => {
    if (chosen !== undefined) nextButton.current?.focus();
  }, [chosen]);
  const hear = () => {
    const player = window.speechSynthesis;
    const voice =
      player?.getVoices().find((v) => v.localService && v.lang.toLowerCase() === info.locale.toLowerCase()) ??
      (language === 'zh'
        ? player?.getVoices().find((v) => v.localService && /^(cmn(?:-|$)|zh-(cn|tw)(?:-|$)|zh-hans(?:-|$)|zh-hant-tw(?:-|$))/i.test(v.lang))
        : player?.getVoices().find((v) => v.localService && v.lang.toLowerCase().split('-')[0] === language));
    if (!voice || !player) {
      setVoiceStatus('No downloaded voice for this language was found. You can practice with the text.');
      return;
    }
    const line = new SpeechSynthesisUtterance(card.written);
    line.lang = voice.lang;
    line.voice = voice;
    line.rate = 0.84;
    player.cancel();
    player.speak(line);
    setVoiceStatus('');
  };
  const restart = () => {
    setIndex(0);
    setQuiz(false);
    setDone(false);
    setChosen(undefined);
    setRight(0);
  };
  const next = () => {
    setChosen(undefined);
    setVoiceStatus('');
    if (index + 1 === cards.length) {
      if (quiz) setDone(true);
      else {
        setQuiz(true);
        setIndex(0);
      }
    } else setIndex(index + 1);
  };
  if (done)
    return (
      <div className="language-card" role="status">
        <h3 ref={heading} tabIndex={-1}>
          Practice complete!
        </h3>
        <p>
          {right} of {cards.length} meanings matched. Try again whenever you like.
        </p>
        <button type="button" className="btn" onClick={restart}>
          Practice again
        </button>
      </div>
    );
  return (
    <div className="language-card">
      <p className="language-stage">
        {quiz ? 'QUICK MATCH' : 'MEET THE PHRASES'} · {index + 1} of {cards.length}
      </p>
      <h3 ref={heading} tabIndex={-1} className="language-word" lang={info.locale}>
        {card.written}
      </h3>
      {card.reading && (
        <p className="language-reading" lang="zh-Latn">
          {card.reading}
        </p>
      )}
      {!quiz && <p className="language-meaning">{card.meaning}</p>}
      {!muted && (
        <button type="button" className="btn" onClick={hear}>
          Hear it
        </button>
      )}
      {voiceStatus && <p role="status">{voiceStatus}</p>}
      {quiz && (
        <>
          <p>What does it mean?</p>
          <div className="language-choices">
            {meaningChoices(language, index).map((meaning) => (
              <button
                type="button"
                key={meaning}
                disabled={chosen !== undefined}
                onClick={() => {
                  setChosen(meaning);
                  if (meaning === card.meaning) setRight((value) => value + 1);
                }}
              >
                {meaning}
              </button>
            ))}
          </div>
          {chosen && <p role="status">{chosen === card.meaning ? 'Nice match!' : `It means “${card.meaning}.”`}</p>}
        </>
      )}
      <button ref={nextButton} type="button" className="btn btn-primary" disabled={quiz && chosen === undefined} onClick={next}>
        {index + 1 === cards.length ? (quiz ? 'See how you did' : 'Try a quick match') : 'Next phrase'}
      </button>
    </div>
  );
}
