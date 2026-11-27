import { useCallback, useEffect, useRef, useState } from 'react';
import { parseVoiceInput } from '../services/careerApi';

export type VoiceTarget = 'all' | 'skills' | 'job' | 'experience';
export type VoicePhase = 'READY' | 'LISTENING' | 'PROCESSING' | 'CAPTURED' | 'ERROR';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

interface UseVoiceDictationOptions {
  onApplyAll: (fields: { skills?: string; job?: string; experience?: string }) => void;
  onApplyField: (field: 'skills' | 'job' | 'experience', text: string) => void;
}

export function useVoiceDictation({ onApplyAll, onApplyField }: UseVoiceDictationOptions) {
  const [phase, setPhase] = useState<VoicePhase>('READY');
  const [activeTarget, setActiveTarget] = useState<VoiceTarget | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>(
    'Optional — tap mic to dictate, or type below'
  );

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const phaseRef = useRef<VoicePhase>('READY');

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const stopMediaStream = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  const stopActiveCapture = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore already stopped
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore already stopped
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      stopActiveCapture();
      stopMediaStream();
    };
  }, [stopActiveCapture, stopMediaStream]);

  const processTranscriptOrAudio = useCallback(
    async (
      target: VoiceTarget,
      payload: { transcript?: string; audioBase64?: string; mimeType?: string }
    ) => {
      setPhase('PROCESSING');
      setStatusMessage(
        target === 'all'
          ? 'Extracting skills, job, and experience from your voice...'
          : 'Transcribing your voice input...'
      );
      try {
        const result = await parseVoiceInput({
          ...payload,
          targetField: target,
        });

        if (target === 'all') {
          onApplyAll({
            skills: result.skills,
            job: result.job,
            experience: result.experience,
          });
          setStatusMessage('Captured by voice — review or edit your details below');
        } else {
          onApplyField(target, result.transcript);
          setStatusMessage('Captured by voice — review or edit below');
        }
        setPhase('CAPTURED');
        setActiveTarget(null);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to process voice input right now.';
        setPhase('ERROR');
        setActiveTarget(null);
        setStatusMessage(message);
      }
    },
    [onApplyAll, onApplyField]
  );

  const startAudioRecorderFallback = useCallback(
    async (target: VoiceTarget) => {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices?.getUserMedia ||
        typeof MediaRecorder === 'undefined'
      ) {
        setPhase('ERROR');
        setActiveTarget(null);
        setStatusMessage('Microphone unavailable in this browser — type your details below');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        audioChunksRef.current = [];

        const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
        const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
        const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        recorder.onstop = async () => {
          stopMediaStream();
          mediaRecorderRef.current = null;
          const chunks = audioChunksRef.current;
          audioChunksRef.current = [];
          if (!chunks.length) {
            setPhase('READY');
            setActiveTarget(null);
            setStatusMessage('Optional — tap mic to dictate, or type below');
            return;
          }
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          try {
            const audioBase64 = await blobToBase64(blob);
            await processTranscriptOrAudio(target, {
              audioBase64,
              mimeType: (recorder.mimeType || 'audio/webm').split(';')[0],
            });
          } catch (err) {
            setPhase('ERROR');
            setActiveTarget(null);
            setStatusMessage(
              err instanceof Error ? err.message : 'Could not read recorded audio.'
            );
          }
        };

        setPhase('LISTENING');
        setActiveTarget(target);
        setStatusMessage(
          target === 'all'
            ? 'Recording... speak your skills, job, and experience, then tap Stop'
            : 'Recording... speak clearly, then tap Stop'
        );
        recorder.start();
      } catch {
        stopMediaStream();
        setPhase('ERROR');
        setActiveTarget(null);
        setStatusMessage('Microphone permission denied — type your details below');
      }
    },
    [processTranscriptOrAudio, stopMediaStream]
  );

  const toggleDictation = useCallback(
    (target: VoiceTarget) => {
      if (phaseRef.current === 'LISTENING') {
        stopActiveCapture();
        if (recognitionRef.current === null && mediaRecorderRef.current === null) {
          setPhase('READY');
          setActiveTarget(null);
          setStatusMessage('Optional — tap mic to dictate, or type below');
        }
        return;
      }

      if (phaseRef.current === 'PROCESSING') {
        return;
      }

      const SpeechRecognition = getSpeechRecognitionCtor();
      if (!SpeechRecognition) {
        void startAudioRecorderFallback(target);
        return;
      }

      try {
        const recognition = new SpeechRecognition();
        recognition.lang = 'en-US';
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;
        recognitionRef.current = recognition;

        setPhase('LISTENING');
        setActiveTarget(target);
        setStatusMessage(
          target === 'all'
            ? 'Listening... speak your skills, role, and years of experience'
            : 'Listening... speak clearly into your microphone'
        );

        let handledResult = false;

        recognition.onresult = (event) => {
          handledResult = true;
          const transcript = event.results?.[0]?.[0]?.transcript?.trim() ?? '';
          recognitionRef.current = null;
          if (!transcript) {
            setPhase('READY');
            setActiveTarget(null);
            setStatusMessage('No speech detected — tap mic to try again or type below');
            return;
          }
          if (target === 'all') {
            void processTranscriptOrAudio('all', { transcript });
          } else {
            onApplyField(target, transcript);
            setPhase('CAPTURED');
            setActiveTarget(null);
            setStatusMessage('Captured by voice — review or edit below');
          }
        };

        recognition.onerror = (event) => {
          recognitionRef.current = null;
          const code = event.error || '';
          if (code === 'not-allowed' || code === 'service-not-allowed') {
            setPhase('ERROR');
            setActiveTarget(null);
            setStatusMessage('Microphone unavailable — type your details below');
            return;
          }
          if (code === 'network' || code === 'audio-capture') {
            void startAudioRecorderFallback(target);
            return;
          }
          setPhase('ERROR');
          setActiveTarget(null);
          setStatusMessage('Could not capture voice — tap mic to retry or type below');
        };

        recognition.onend = () => {
          recognitionRef.current = null;
          if (!handledResult && phaseRef.current === 'LISTENING') {
            setPhase('READY');
            setActiveTarget(null);
            setStatusMessage('Optional — tap mic to dictate, or type below');
          }
        };

        recognition.start();
      } catch {
        recognitionRef.current = null;
        void startAudioRecorderFallback(target);
      }
    },
    [onApplyField, processTranscriptOrAudio, startAudioRecorderFallback, stopActiveCapture]
  );

  return {
    phase,
    activeTarget,
    statusMessage,
    toggleDictation,
  };
}
