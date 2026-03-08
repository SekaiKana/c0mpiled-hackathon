"use client";

import React, { useState, useCallback, useRef } from "react";
import Papa from "papaparse";
import { Upload, CheckCircle2 } from "lucide-react";

export interface PortfolioEntry {
    ticker: string;
    weight: number;
}

interface PortfolioUploaderProps {
    onPortfolioLoaded: (entries: PortfolioEntry[]) => void;
}

export default function PortfolioUploader({ onPortfolioLoaded }: PortfolioUploaderProps) {
    const [status, setStatus] = useState<"empty" | "loaded" | "error">("empty");
    const [info, setInfo] = useState<string>("");
    const [isDragging, setIsDragging] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    const parseCSV = useCallback(
        (file: File) => {
            Papa.parse(file, {
                header: true,
                skipEmptyLines: true,
                complete: (results) => {
                    try {
                        const entries: PortfolioEntry[] = [];

                        for (const row of results.data as Record<string, string>[]) {
                            // Case-insensitive header matching
                            const ticker =
                                row["Ticker"] || row["ticker"] || row["TICKER"] || row["Symbol"] || row["symbol"];
                            const weightStr =
                                row["Weight"] || row["weight"] || row["WEIGHT"] || row["Allocation"] || row["allocation"];

                            if (!ticker || !weightStr) continue;

                            const weight = parseFloat(weightStr);
                            if (isNaN(weight)) continue;

                            entries.push({ ticker: ticker.trim(), weight });
                        }

                        if (entries.length === 0) {
                            setStatus("error");
                            setInfo("No valid rows found. Expected columns: Ticker, Weight");
                            return;
                        }

                        setStatus("loaded");
                        setInfo(`${entries.length} positions loaded`);
                        onPortfolioLoaded(entries);
                    } catch {
                        setStatus("error");
                        setInfo("Failed to parse CSV");
                    }
                },
                error: () => {
                    setStatus("error");
                    setInfo("Failed to read file");
                },
            });
        },
        [onPortfolioLoaded]
    );

    const handleFile = useCallback(
        (file: File | undefined) => {
            if (!file) return;
            if (!file.name.endsWith(".csv")) {
                setStatus("error");
                setInfo("Only .csv files accepted");
                return;
            }
            parseCSV(file);
        },
        [parseCSV]
    );

    const handleDrop = useCallback(
        (e: React.DragEvent) => {
            e.preventDefault();
            setIsDragging(false);
            handleFile(e.dataTransfer.files[0]);
        },
        [handleFile]
    );

    return (
        <div
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`
        relative cursor-pointer rounded border border-dashed transition-all duration-300
        flex flex-col items-center justify-center gap-2 py-6 px-4
        ${isDragging
                    ? "border-indigo-500/60 bg-indigo-500/5"
                    : status === "loaded"
                        ? "border-emerald-500/30 bg-emerald-500/5"
                        : status === "error"
                            ? "border-red-500/30 bg-red-500/5"
                            : "border-[#2a2a2a] hover:border-[#3a3a3a] bg-transparent"
                }
      `}
        >
            <input
                ref={inputRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0])}
            />

            {status === "loaded" ? (
                <CheckCircle2 size={16} className="text-emerald-500/70" />
            ) : (
                <Upload size={16} className={isDragging ? "text-indigo-400" : "text-neutral-600"} />
            )}

            <span
                className={`text-[10px] tracking-[0.2em] font-mono uppercase ${status === "loaded"
                        ? "text-emerald-500/70"
                        : status === "error"
                            ? "text-red-400/70"
                            : isDragging
                                ? "text-indigo-400"
                                : "text-neutral-600"
                    }`}
            >
                {status === "loaded"
                    ? info
                    : status === "error"
                        ? info
                        : "DROP PORTFOLIO CSV"}
            </span>

            {status === "empty" && (
                <span className="text-[9px] text-neutral-700 font-mono">
                    Ticker, Weight
                </span>
            )}
        </div>
    );
}
