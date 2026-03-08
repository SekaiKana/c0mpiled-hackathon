"use client";

import React, { useRef, useEffect, useCallback } from "react";

export type VisualizerStatus = "idle" | "recording" | "processing";

interface AudioVisualizerProps {
    status: VisualizerStatus;
    analyserNode?: AnalyserNode | null;
}

const BAR_COUNT = 120;

const statusConfig = {
    idle: {
        label: "STATUS: AWAITING QUERY...",
        labelColor: "#404040",
    },
    recording: {
        label: "STATUS: RECORDING...",
        labelColor: "#f87171",
    },
    processing: {
        label: "STATUS: PROCESSING AUDIO...",
        labelColor: "#818cf8",
    },
};

// Pre-compute per-bar static geometry
const barMeta = Array.from({ length: BAR_COUNT }, (_, i) => {
    const center = (BAR_COUNT - 1) / 2;
    const dist = Math.abs(i - center);
    const normalised = 1 - dist / center;
    const edgeFade = Math.pow(normalised, 0.6);
    return { normalised, edgeFade, dist };
});

export default function AudioVisualizer({
    status,
    analyserNode,
}: AudioVisualizerProps) {
    const isActive = status !== "idle";
    const config = statusConfig[status];
    const barsRef = useRef<(HTMLDivElement | null)[]>([]);
    const rafRef = useRef<number | null>(null);
    const dataArrayRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

    // Map a bar index to a frequency bin index (spread across the spectrum)
    const getFreqIndex = useCallback(
        (barIndex: number, binCount: number) => {
            // Mirror: both sides of center map to the same frequency
            const center = (BAR_COUNT - 1) / 2;
            const dist = Math.abs(barIndex - center);
            const normalised = dist / center; // 0 at center, 1 at edge
            // Use lower frequencies for center bars, higher for edges (more musical)
            const freqIndex = Math.floor(normalised * (binCount * 0.7));
            return Math.min(freqIndex, binCount - 1);
        },
        []
    );

    // Animation loop for recording state — reads real mic data
    useEffect(() => {
        if (status !== "recording" || !analyserNode) {
            // Cleanup when not recording
            if (rafRef.current) {
                cancelAnimationFrame(rafRef.current);
                rafRef.current = null;
            }
            return;
        }

        const binCount = analyserNode.frequencyBinCount;
        if (!dataArrayRef.current || dataArrayRef.current.length !== binCount) {
            dataArrayRef.current = new Uint8Array(binCount) as Uint8Array<ArrayBuffer>;
        }

        const animate = () => {
            if (!analyserNode || !dataArrayRef.current) return;
            analyserNode.getByteFrequencyData(dataArrayRef.current);

            for (let i = 0; i < BAR_COUNT; i++) {
                const bar = barsRef.current[i];
                if (!bar) continue;

                const { edgeFade } = barMeta[i];
                const freqIdx = getFreqIndex(i, binCount);

                // Sample a small neighbourhood for smoother look
                let sum = 0;
                let count = 0;
                for (let j = Math.max(0, freqIdx - 1); j <= Math.min(binCount - 1, freqIdx + 1); j++) {
                    sum += dataArrayRef.current[j];
                    count++;
                }
                const raw = sum / count / 255; // 0–1
                const amplitude = raw * edgeFade;

                // Height: min 3%, max 90%, driven by real amplitude
                const height = 3 + amplitude * 87;
                // Opacity: min 0.1, driven by amplitude
                const opacity = 0.1 + amplitude * 0.9;

                bar.style.height = `${height}%`;
                bar.style.opacity = `${opacity}`;
                bar.style.background = `linear-gradient(180deg, #f87171 0%, #ef4444 40%, #dc2626 100%)`;
                bar.style.boxShadow = amplitude > 0.15
                    ? `0 0 ${4 + amplitude * 8}px rgba(239, 68, 68, ${amplitude * 0.4})`
                    : "none";
            }

            rafRef.current = requestAnimationFrame(animate);
        };

        rafRef.current = requestAnimationFrame(animate);

        return () => {
            if (rafRef.current) {
                cancelAnimationFrame(rafRef.current);
                rafRef.current = null;
            }
        };
    }, [status, analyserNode, getFreqIndex]);

    // Reset bars when leaving recording state
    useEffect(() => {
        if (status !== "recording") {
            // Let CSS handle the transition for processing / idle
            for (let i = 0; i < BAR_COUNT; i++) {
                const bar = barsRef.current[i];
                if (!bar) continue;
                bar.style.height = "";
                bar.style.opacity = "";
                bar.style.background = "";
                bar.style.boxShadow = "";
            }
        }
    }, [status]);

    return (
        <div className="relative flex items-center justify-center h-24 w-full overflow-hidden">
            {/* ── Idle State: breathing horizontal line ── */}
            <div
                className="absolute inset-x-0 top-1/2 -translate-y-1/2 mx-auto transition-opacity duration-700"
                style={{ opacity: isActive ? 0 : 1 }}
            >
                <div
                    className="h-[1px] w-full mx-auto"
                    style={{
                        maxWidth: "80%",
                        background:
                            "linear-gradient(90deg, transparent 0%, #6b7280 30%, #9ca3af 50%, #6b7280 70%, transparent 100%)",
                        animation: "idleBreathing 3s ease-in-out infinite",
                    }}
                />
            </div>

            {/* ── Active State: waveform bars ── */}
            <div
                className="flex items-center justify-center h-full w-full transition-opacity duration-500"
                style={{
                    opacity: isActive ? 1 : 0,
                    gap: "1.5px",
                    maskImage:
                        "linear-gradient(90deg, transparent 0%, black 15%, black 85%, transparent 100%)",
                    WebkitMaskImage:
                        "linear-gradient(90deg, transparent 0%, black 15%, black 85%, transparent 100%)",
                }}
            >
                {Array.from({ length: BAR_COUNT }).map((_, i) => {
                    const { edgeFade } = barMeta[i];
                    const delay = (barMeta[i].dist * 0.03).toFixed(2);
                    const maxH = 6 + edgeFade * 84;

                    // During recording: bars are driven by RAF, no CSS animation
                    // During processing: use CSS keyframe animation (indigo)
                    const isProcessing = status === "processing";

                    return (
                        <div
                            key={i}
                            ref={(el) => { barsRef.current[i] = el; }}
                            className="rounded-full"
                            style={{
                                width: "2px",
                                // Only set CSS-driven styles for processing; recording is RAF-driven
                                ...(isProcessing
                                    ? {
                                        height: `${maxH}%`,
                                        background:
                                            "linear-gradient(180deg, #818cf8 0%, #6366f1 40%, #4f46e5 100%)",
                                        boxShadow: `0 0 ${4 + edgeFade * 6}px rgba(99, 102, 241, ${0.3 * edgeFade})`,
                                        opacity: 0.15 + edgeFade * 0.85,
                                        animation: `waveformPulse 1.6s ease-in-out ${delay}s infinite alternate`,
                                    }
                                    : status === "recording"
                                        ? {
                                            // Initial state; RAF will override immediately
                                            height: "3%",
                                            opacity: 0.1,
                                            background: "transparent",
                                            animation: "none",
                                        }
                                        : {
                                            height: "2px",
                                            opacity: 0,
                                            background: "transparent",
                                            animation: "none",
                                        }),
                                transition:
                                    status === "recording"
                                        ? "none"
                                        : "height 0.5s ease, opacity 0.5s ease, background 0.5s ease",
                            }}
                        />
                    );
                })}
            </div>

            {/* ── Status text ── */}
            <p
                className="absolute bottom-0 left-0 right-0 text-center text-[10px] tracking-[0.2em] font-mono pb-0"
                style={{ color: config.labelColor }}
            >
                {config.label}
            </p>
        </div>
    );
}
