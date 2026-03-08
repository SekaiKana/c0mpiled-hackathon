"use client";

import { useState, useRef, useCallback } from "react";

interface UseVoiceRecorderReturn {
    isRecording: boolean;
    startRecording: () => Promise<void>;
    stopRecording: () => void;
    audioBlob: Blob | null;
    analyserNode: AnalyserNode | null;
}

export function useVoiceRecorder(
    onRecordingComplete: (blob: Blob) => void,
    maxDurationMs: number = 15000,
    silenceTimeoutMs: number = 3000
): UseVoiceRecorderReturn {
    const [isRecording, setIsRecording] = useState(false);
    const [audioBlob, setAudioBlob] = useState<Blob | null>(null);

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const chunksRef = useRef<Blob[]>([]);
    const streamRef = useRef<MediaStream | null>(null);
    const maxTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const rafRef = useRef<number | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);

    const cleanup = useCallback(() => {
        if (maxTimerRef.current) clearTimeout(maxTimerRef.current);
        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        if (streamRef.current) {
            streamRef.current.getTracks().forEach((t) => t.stop());
        }
        if (audioContextRef.current && audioContextRef.current.state !== "closed") {
            audioContextRef.current.close();
        }
        mediaRecorderRef.current = null;
        streamRef.current = null;
        analyserRef.current = null;
        audioContextRef.current = null;
    }, []);

    const stopRecording = useCallback(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
            mediaRecorderRef.current.stop();
        }
    }, []);

    const startRecording = useCallback(async () => {
        if (isRecording) return;

        chunksRef.current = [];
        setAudioBlob(null);

        const stream = await navigator.mediaDevices.getUserMedia({
            audio: {
                echoCancellation: true,
                noiseSuppression: true,
                sampleRate: 16000,
            },
        });
        streamRef.current = stream;

        // Setup silence detection
        const audioContext = new AudioContext();
        audioContextRef.current = audioContext;
        const source = audioContext.createMediaStreamSource(stream);
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 512;
        analyser.smoothingTimeConstant = 0.8;
        source.connect(analyser);
        analyserRef.current = analyser;

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        let lastSoundTime = Date.now();

        const checkSilence = () => {
            if (!analyserRef.current) return;
            analyserRef.current.getByteFrequencyData(dataArray);
            const average = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;

            if (average > 10) {
                lastSoundTime = Date.now();
            } else if (Date.now() - lastSoundTime > silenceTimeoutMs) {
                stopRecording();
                return;
            }
            rafRef.current = requestAnimationFrame(checkSilence);
        };

        // Determine supported MIME type
        const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
            ? "audio/webm;codecs=opus"
            : MediaRecorder.isTypeSupported("audio/webm")
                ? "audio/webm"
                : "audio/mp4";

        const recorder = new MediaRecorder(stream, { mimeType });
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (e) => {
            if (e.data.size > 0) {
                chunksRef.current.push(e.data);
            }
        };

        recorder.onstop = () => {
            const blob = new Blob(chunksRef.current, { type: mimeType });
            setAudioBlob(blob);
            setIsRecording(false);
            cleanup();
            onRecordingComplete(blob);
        };

        recorder.start(250); // Collect data every 250ms
        setIsRecording(true);

        // Start silence detection
        rafRef.current = requestAnimationFrame(checkSilence);

        // Max duration failsafe
        maxTimerRef.current = setTimeout(() => {
            stopRecording();
        }, maxDurationMs);
    }, [isRecording, onRecordingComplete, maxDurationMs, silenceTimeoutMs, stopRecording, cleanup]);

    return { isRecording, startRecording, stopRecording, audioBlob, analyserNode: analyserRef.current };
}
