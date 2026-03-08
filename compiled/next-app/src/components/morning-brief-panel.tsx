"use client";

import React, { useEffect, useState } from "react";

export interface BriefSection {
    title: string;
    content: string;
}

export interface BriefSource {
    title: string;
    url: string;
}

export interface MorningBriefData {
    date: string;
    sections: BriefSection[];
    sources?: BriefSource[];
}

interface MorningBriefPanelProps {
    data?: MorningBriefData | null;
    loading?: boolean;
    fallbackText?: string;
}

export default function MorningBriefPanel({
    data,
    loading,
    fallbackText,
}: MorningBriefPanelProps) {
    const [visible, setVisible] = useState(true);

    useEffect(() => {
        setVisible(false);
        const t = setTimeout(() => setVisible(true), 80);
        return () => clearTimeout(t);
    }, [data, fallbackText]);

    // Loading state
    if (loading) {
        return (
            <div className="space-y-4 animate-pulse">
                {[1, 2, 3].map((i) => (
                    <div key={i}>
                        <div className="h-3 w-32 bg-[#1a1a1a] rounded mb-2" />
                        <div className="h-2 w-full bg-[#141414] rounded mb-1" />
                        <div className="h-2 w-3/4 bg-[#141414] rounded" />
                    </div>
                ))}
                <p className="text-[10px] text-neutral-700 font-mono text-center mt-2">
                    Generating brief...
                </p>
            </div>
        );
    }

    // Dynamic brief from Mistral
    if (data && data.sections?.length > 0) {
        return (
            <div
                className={`transition-opacity duration-500 ${visible ? "opacity-100" : "opacity-0"
                    }`}
            >
                <p className="text-[10px] text-neutral-600 font-mono mb-4 uppercase tracking-widest">
                    {data.date}
                </p>
                {data.sections.map((section, i) => (
                    <div key={i} className="mb-4 last:mb-0">
                        <h4 className="text-sm font-semibold text-neutral-100 mb-1.5 tracking-wide">
                            {section.title}
                        </h4>
                        <p className="text-xs text-neutral-400 leading-relaxed">
                            {section.content}
                        </p>
                    </div>
                ))}

                {/* Source Links */}
                {data.sources && data.sources.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-[#1a1a1a]">
                        <p className="text-[10px] uppercase tracking-widest text-neutral-600 mb-2">
                            Sources
                        </p>
                        <div className="space-y-1">
                            {data.sources.map((source, i) => (
                                <a
                                    key={i}
                                    href={source.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block text-[11px] text-indigo-400/70 hover:text-indigo-400 transition-colors truncate"
                                >
                                    → {source.title}
                                </a>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        );
    }

    // Fallback: render markdown-style text (original behavior)
    if (fallbackText) {
        const lines = fallbackText.split("\n").filter((l) => l.trim() !== "");
        return (
            <div
                className={`transition-opacity duration-500 ${visible ? "opacity-100" : "opacity-0"
                    }`}
            >
                {lines.map((line, i) => {
                    if (line.startsWith("## ")) {
                        return (
                            <h4
                                key={i}
                                className="text-sm font-semibold text-neutral-100 mb-3 tracking-wide"
                            >
                                {line.replace("## ", "")}
                            </h4>
                        );
                    }
                    const parts = line.split(/(\*\*.*?\*\*)/g);
                    return (
                        <p key={i} className="text-xs text-neutral-400 leading-relaxed mb-2">
                            {parts.map((part, j) => {
                                if (part.startsWith("**") && part.endsWith("**")) {
                                    return (
                                        <span key={j} className="text-neutral-200 font-medium">
                                            {part.slice(2, -2)}
                                        </span>
                                    );
                                }
                                return <React.Fragment key={j}>{part}</React.Fragment>;
                            })}
                        </p>
                    );
                })}
            </div>
        );
    }

    return null;
}
