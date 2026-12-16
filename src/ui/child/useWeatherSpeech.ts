import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { SpeechOutput } from '../../voice/SpeechService';
import { weatherSpeech } from '../../voice/weatherSpeech';

export function useWeatherSpeech(output: SpeechOutput, auto: boolean, muted: boolean, volume: number) {
  const subscribe = useCallback((listener: () => void) => output.onVoicesChanged(listener), [output]);
  const snapshot = useCallback(() => output.voiceFor()?.name ?? '', [output]);
  const voice = useSyncExternalStore(subscribe, snapshot, () => '');
  return useMemo(() => weatherSpeech(output, auto, muted, volume), [output, auto, muted, volume, voice]);
}
