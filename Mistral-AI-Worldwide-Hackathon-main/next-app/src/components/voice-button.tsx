"use client";

import React from "react";
import { Mic, Square } from "lucide-react";

interface VoiceButtonProps {
    isListening: boolean;
    onClick: () => void;
}

export default function VoiceButton({ isListening, onClick }: VoiceButtonProps) {
    return (
        <button
            onClick={onClick}
            className="relative group flex items-center justify-center w-11 h-11 rounded-full border border-[#1f1f1f] bg-[#111111] transition-all duration-300 hover:border-indigo-500/40 hover:bg-[#161616]"
            aria-label={isListening ? "Stop recording" : "Activate voice assistant"}
        >
            {/* Pulsing ring when active */}
            {isListening && (
                <>
                    <span className="absolute inset-0 rounded-full border-2 border-indigo-500/60 animate-ping" />
                    <span className="absolute inset-0 rounded-full border border-indigo-500/30 animate-pulse" />
                </>
            )}

            {isListening ? (
                <Square
                    size={12}
                    className="text-red-400 transition-colors duration-300"
                    fill="currentColor"
                />
            ) : (
                <Mic
                    size={16}
                    className="text-neutral-500 group-hover:text-neutral-200 transition-colors duration-300"
                />
            )}

            {/* Status indicator dot */}
            <span
                className={`absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full transition-colors duration-300 ${isListening ? "bg-red-500 animate-pulse" : "bg-neutral-700"
                    }`}
            />
        </button>
    );
}
