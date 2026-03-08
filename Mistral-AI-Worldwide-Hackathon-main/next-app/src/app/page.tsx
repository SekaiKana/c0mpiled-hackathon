"use client";

import React, { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { Activity, BarChart3, Database, FileText, MessageSquareText, RefreshCw, ShieldAlert, TableProperties } from "lucide-react";
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import AudioVisualizer, { type VisualizerStatus } from "@/components/audio-visualizer";
import SectorAllocationChart from "@/components/sector-allocation-chart";
import PerformanceChart from "@/components/performance-chart";
import QuantMatrix, { type QuantData } from "@/components/quant-matrix";
import MorningBriefPanel, { type MorningBriefData } from "@/components/morning-brief-panel";
import RiskWatchdogPanel, { type RiskAlert } from "@/components/risk-watchdog-panel";
import HybridIntelligencePanel from "@/components/hybrid-intelligence-panel";
import VoiceButton from "@/components/voice-button";
import PositionBuilder, { type Position } from "@/components/position-builder";
import { useVoiceRecorder } from "@/hooks/use-voice-recorder";
import { blobToWav } from "@/lib/audio-utils";
import { morningBriefDefault } from "@/lib/mock-data";

// ─── Sector colors ───────────────────────────────────────────────────────────
const SECTOR_COLORS: Record<string, string> = {
  Technology: "#6366f1",
  Financials: "#22d3ee",
  Healthcare: "#a78bfa",
  Energy: "#f59e0b",
  Consumer: "#10b981",
  Industrials: "#f97316",
  Materials: "#8b5cf6",
  "Real Estate": "#ec4899",
  Utilities: "#14b8a6",
  Communications: "#3b82f6",
  Other: "#64748b",
};

// ─── Derived position with computed weight ───────────────────────────────────
interface PositionWithWeight extends Position {
  weightPct: number;
  notional: number;
}

export default function Dashboard() {
  const [voiceStatus, setVoiceStatus] = useState<VisualizerStatus>("idle");
  const [briefText, setBriefText] = useState(morningBriefDefault);
  const [briefTitle, setBriefTitle] = useState("Morning Brief");
  const [chatLog, setChatLog] = useState<{ id?: string; user: string; ai: string | null; timestamp: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [positions, setPositions] = useState<Position[]>([
    { ticker: "NVDA", shares: 5, avgCost: 177, sector: "Technology" },
    { ticker: "JPM", shares: 4, avgCost: 300, sector: "Financials" },
    { ticker: "F", shares: 17, avgCost: 15, sector: "Consumer" },
    { ticker: "AAPL", shares: 2, avgCost: 264, sector: "Technology" },
    { ticker: "AMZN", shares: 2, avgCost: 200, sector: "Technology" },
    { ticker: "ORCL", shares: 3, avgCost: 140, sector: "Technology" },
    { ticker: "GM", shares: 7, avgCost: 75, sector: "Consumer" },
  ]);
  const [chartData, setChartData] = useState<{ name: string; portfolio: number; benchmark: number }[] | null>(null);
  const [quantData, setQuantData] = useState<QuantData | null>(null);
  const [quantLoading, setQuantLoading] = useState(false);
  const [morningBrief, setMorningBrief] = useState<MorningBriefData | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [watchdogRisks, setWatchdogRisks] = useState<RiskAlert[]>([]);
  const [risksLoading, setRisksLoading] = useState(false);
  const [suggestedQueries, setSuggestedQueries] = useState<string[]>([]);
  const [refreshingQueries, setRefreshingQueries] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // ─── Compute weights whenever positions change ─────────────────────────────
  const positionsWithWeights: PositionWithWeight[] = useMemo(() => {
    const totalNotional = positions.reduce(
      (sum, p) => sum + p.shares * p.avgCost,
      0
    );
    if (totalNotional === 0) return [];
    return positions.map((p) => {
      const notional = p.shares * p.avgCost;
      return {
        ...p,
        notional,
        weightPct: (notional / totalNotional) * 100,
      };
    });
  }, [positions]);

  // ─── Dynamic sector allocation for the donut chart ─────────────────────────
  const sectorData = useMemo(() => {
    const sectorMap: Record<string, number> = {};
    const totalNotional = positionsWithWeights.reduce(
      (s, p) => s + p.notional,
      0
    );
    if (totalNotional === 0) return [];
    for (const p of positionsWithWeights) {
      const sector = p.sector || "Other";
      sectorMap[sector] = (sectorMap[sector] || 0) + p.notional;
    }
    return Object.entries(sectorMap).map(([name, value]) => ({
      name,
      value: Math.round((value / totalNotional) * 100),
      color: SECTOR_COLORS[name] || SECTOR_COLORS["Other"],
    }));
  }, [positionsWithWeights]);

  // ─── Build portfolio JSON for the voice API ────────────────────────────────
  const portfolioPayload = useMemo(() => {
    if (positions.length === 0) return null;
    return JSON.stringify(
      positionsWithWeights.map((p) => ({
        ticker: p.ticker,
        weight: +(p.weightPct / 100).toFixed(4),
        shares: p.shares,
        avgCost: p.avgCost,
        sector: p.sector || "Unknown",
      }))
    );
  }, [positions, positionsWithWeights]);

  // ─── Auto-fetch live chart data when positions change ──────────────────────
  useEffect(() => {
    if (positionsWithWeights.length < 2) return;
    const tickers = positionsWithWeights.map((p) => p.ticker);
    const weights = positionsWithWeights.map((p) => +(p.weightPct / 100).toFixed(4));

    setQuantLoading(true);
    fetch("http://127.0.0.1:8000/api/quant/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tickers, weights }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.chart_data && data.chart_data.length > 0) {
          setChartData(data.chart_data);
        }
        if (data.sharpe_ratio !== undefined) {
          setQuantData({
            sharpe_ratio: data.sharpe_ratio,
            annualized_volatility: data.annualized_volatility,
            max_drawdown: data.max_drawdown,
            avg_correlation: data.avg_correlation,
          });
        }
      })
      .catch((err) => console.error("Chart data fetch failed:", err))
      .finally(() => setQuantLoading(false));
  }, [positionsWithWeights]);

  // ─── Auto-generate Morning Brief when positions change ─────────────────────
  useEffect(() => {
    if (positionsWithWeights.length === 0) return;
    setBriefLoading(true);
    fetch("/api/morning-brief", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        portfolio: positionsWithWeights.map((p) => ({
          ticker: p.ticker,
          weight: +(p.weightPct / 100).toFixed(4),
          sector: p.sector || "Unknown",
        })),
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.sections) {
          setMorningBrief(data);
        }
      })
      .catch((err) => console.error("Morning brief fetch failed:", err))
      .finally(() => setBriefLoading(false));

    // Risk Watchdog
    setRisksLoading(true);
    fetch("/api/generate-risks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        portfolio: positionsWithWeights.map((p) => ({
          ticker: p.ticker,
          weight: +(p.weightPct / 100).toFixed(4),
          sector: p.sector || "Unknown",
        })),
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.risks) {
          setWatchdogRisks(data.risks);
        }
        if (data.suggested_queries) {
          setSuggestedQueries(data.suggested_queries);
        }
      })
      .catch((err) => console.error("Risk generation failed:", err))
      .finally(() => setRisksLoading(false));
  }, [positionsWithWeights]);

  // ─── Add position + trigger AI enrichment ──────────────────────────────────
  const handleAddPosition = useCallback((position: Position) => {
    setPositions((prev) => [...prev, position]);

    // Fire-and-forget Mistral enrichment
    fetch("/api/enrich-portfolio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticker: position.ticker }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.sector) {
          setPositions((prev) =>
            prev.map((p) =>
              p.ticker === position.ticker && !p.sector
                ? { ...p, sector: data.sector }
                : p
            )
          );
        }
      })
      .catch((err) => console.error("Enrichment failed:", err));
  }, []);

  // ─── Remove position ──────────────────────────────────────────────────────
  const handleRemovePosition = useCallback((ticker: string) => {
    setPositions((prev) => prev.filter((p) => p.ticker !== ticker));
  }, []);

  // ─── Voice recording → API call ───────────────────────────────────────────
  const handleRecordingComplete = useCallback(
    async (blob: Blob) => {
      setVoiceStatus("processing");
      setError(null);

      try {
        const wavBlob = await blobToWav(blob);

        const formData = new FormData();
        formData.append("audio", wavBlob, "recording.wav");
        if (portfolioPayload) {
          formData.append("portfolio", portfolioPayload);
        }
        // Send chat history for context
        if (chatLog.length > 0) {
          const history = chatLog.flatMap((entry) => [
            { role: "user", content: entry.user },
            { role: "assistant", content: entry.ai },
          ]);
          formData.append("chatHistory", JSON.stringify(history));
        }

        const tempId = Date.now().toString();
        const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        setChatLog((prev) => [
          ...prev,
          {
            id: tempId,
            user: "*(Transcribing audio...)*",
            ai: null,
            timestamp: now,
          },
        ]);

        const response = await fetch("/api/voice-terminal", {
          method: "POST",
          body: formData,
        });

        if (!response.ok) {
          const err = await response.json();
          throw new Error(err.error || `Server error ${response.status}`);
        }

        const data = await response.json();

        if (data.text) {
          setChatLog((prev) =>
            prev.map((msg) =>
              msg.id === tempId
                ? {
                  ...msg,
                  user: data.userTranscript || "*(Audio query)*",
                  ai: data.text,
                }
                : msg
            )
          );
        } else {
          // Remove the pending message if no text is returned (error case)
          setChatLog((prev) => prev.filter((msg) => msg.id !== tempId));
        }

        if (data.audioBase64) {
          try {
            const binaryString = atob(data.audioBase64);
            const bytes = new Uint8Array(binaryString.length);
            for (let i = 0; i < binaryString.length; i++) {
              bytes[i] = binaryString.charCodeAt(i);
            }
            const audioBlob = new Blob([bytes], { type: "audio/mpeg" });
            const audioUrl = URL.createObjectURL(audioBlob);

            if (audioRef.current) {
              audioRef.current.pause();
              URL.revokeObjectURL(audioRef.current.src);
            }
            const audio = new Audio(audioUrl);
            audioRef.current = audio;
            await audio.play();
          } catch (playErr) {
            console.error("Audio playback failed:", playErr);
          }
        }
      } catch (err) {
        console.error("Voice terminal error:", err);
        setError(err instanceof Error ? err.message : "An error occurred");
      } finally {
        setVoiceStatus("idle");
      }
    },
    [portfolioPayload, chatLog]
  );

  // ─── Text query (from Quick Ask chips) ─────────────────────────────────────
  const handleTextQuery = useCallback(
    async (query: string) => {
      setVoiceStatus("processing");
      setError(null);

      try {
        const formData = new FormData();
        formData.append("textQuery", query);
        if (portfolioPayload) {
          formData.append("portfolio", portfolioPayload);
        }
        // Send chat history for context
        if (chatLog.length > 0) {
          const history = chatLog.flatMap((entry) => [
            { role: "user", content: entry.user },
            { role: "assistant", content: entry.ai },
          ]);
          formData.append("chatHistory", JSON.stringify(history));
        }

        const tempId = Date.now().toString();
        const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        setChatLog((prev) => [
          ...prev,
          {
            id: tempId,
            user: query,
            ai: null,
            timestamp: now,
          },
        ]);

        const response = await fetch("/api/voice-terminal", {
          method: "POST",
          body: formData,
        });

        if (!response.ok) {
          const err = await response.json();
          throw new Error(err.error || `Server error ${response.status}`);
        }

        const data = await response.json();

        if (data.text) {
          setChatLog((prev) =>
            prev.map((msg) =>
              msg.id === tempId ? { ...msg, ai: data.text } : msg
            )
          );
        } else {
          setChatLog((prev) => prev.filter((msg) => msg.id !== tempId));
        }

        if (data.audioBase64) {
          try {
            const binaryString = atob(data.audioBase64);
            const bytes = new Uint8Array(binaryString.length);
            for (let i = 0; i < binaryString.length; i++) {
              bytes[i] = binaryString.charCodeAt(i);
            }
            const audioBlob = new Blob([bytes], { type: "audio/mpeg" });
            const audioUrl = URL.createObjectURL(audioBlob);
            const audio = new Audio(audioUrl);
            audioRef.current = audio;
            await audio.play();
          } catch (playErr) {
            console.error("Audio playback failed:", playErr);
          }
        }
      } catch (err) {
        console.error("Text query error:", err);
        setError(err instanceof Error ? err.message : "An error occurred");
      } finally {
        setVoiceStatus("idle");
      }
    },
    [portfolioPayload, chatLog]
  );

  const { isRecording, startRecording, stopRecording, analyserNode } =
    useVoiceRecorder(handleRecordingComplete, 15000, 3000);

  const handleVoiceClick = useCallback(() => {
    if (isRecording) {
      stopRecording();
    } else if (voiceStatus === "idle") {
      setVoiceStatus("recording");
      startRecording().catch((err) => {
        console.error("Mic access error:", err);
        setError("Microphone access denied");
        setVoiceStatus("idle");
      });
    }
  }, [isRecording, voiceStatus, startRecording, stopRecording]);

  const statusLabel =
    voiceStatus === "recording"
      ? "Recording…"
      : voiceStatus === "processing"
        ? "Processing…"
        : "Ready";

  return (
    <div className="min-h-screen bg-[#050505] text-neutral-100 relative overflow-hidden">
      {/* Ambient background glows for glassmorphism */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-indigo-600/20 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-[600px] h-[600px] bg-violet-600/10 rounded-full blur-[150px] pointer-events-none" />
      <div className="relative z-10 w-full h-full">

      {/* ── Header ──────────────────────────────── */}
      <header className="sticky top-0 z-50 flex items-center justify-between px-6 py-4 border-b border-white/10 bg-black/40 backdrop-blur-xl shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
          <h1 className="text-sm font-semibold tracking-wide">
            Quantitative Terminal
          </h1>
          <span className="text-xs text-neutral-600 font-mono ml-2">
            v0.4.0
          </span>
        </div>

        <div className="flex items-center gap-4">
          <Link href={`/data-lineage?tickers=${positions.map(p => p.ticker).join(",")}`}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all hover:bg-indigo-500/15 border border-transparent hover:border-indigo-500/30"
            style={{ color: "#a5b4fc" }}>
            <Database size={13} />
            Data Lineage
          </Link>
          <span className="text-xs text-neutral-600 font-mono hidden sm:inline">
            {new Date().toLocaleDateString("en-US", {
              weekday: "short",
              year: "numeric",
              month: "short",
              day: "numeric",
            })}
          </span>
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase tracking-widest text-neutral-500">
              {statusLabel}
            </span>
            <VoiceButton
              isListening={voiceStatus !== "idle"}
              onClick={handleVoiceClick}
            />
          </div>
        </div>
      </header>

      {/* ── Main Grid ───────────────────────────── */}
      <main className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Audio Visualizer — full width */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Activity size={12} className="text-neutral-600" />
              <CardTitle>Voice Interface</CardTitle>
              {voiceStatus === "recording" && (
                <span className="ml-2 text-[10px] text-red-400 animate-pulse">
                  ● REC
                </span>
              )}
              {voiceStatus === "processing" && (
                <span className="ml-2 text-[10px] text-indigo-400 animate-pulse">
                  ● LIVE
                </span>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <AudioVisualizer status={voiceStatus} analyserNode={analyserNode} />
            {error && (
              <p className="text-center text-[10px] text-red-400/70 mt-2 font-mono">
                ERROR: {error}
              </p>
            )}
            {/* Quick Ask Chips */}
            {voiceStatus === "idle" && (suggestedQueries.length > 0 || refreshingQueries) && (
              <div className="flex flex-wrap gap-2 mt-3 justify-center items-center">
                {refreshingQueries ? (
                  <span className="text-[10px] text-neutral-600 font-mono animate-pulse">
                    Generating fresh prompts...
                  </span>
                ) : (
                  suggestedQueries.map((q, i) => (
                    <button
                      key={i}
                      onClick={() => handleTextQuery(q)}
                      className="px-3 py-1.5 rounded-full border border-[#333333] bg-[#0a0a0a] hover:bg-[#1a1a1a] text-xs text-gray-400 hover:text-white cursor-pointer transition-colors whitespace-nowrap flex-shrink-0"
                      title={q}
                    >
                      {q}
                    </button>
                  ))
                )}
                <button
                  disabled={refreshingQueries}
                  onClick={() => {
                    setRefreshingQueries(true);
                    setSuggestedQueries([]);
                    fetch("/api/generate-risks", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        portfolio: positionsWithWeights.map((p) => ({
                          ticker: p.ticker,
                          weight: +(p.weightPct / 100).toFixed(4),
                          sector: p.sector || "Unknown",
                        })),
                      }),
                    })
                      .then((res) => res.json())
                      .then((data) => {
                        if (data.suggested_queries) {
                          setSuggestedQueries(data.suggested_queries);
                        }
                      })
                      .catch(() => { })
                      .finally(() => setRefreshingQueries(false));
                  }}
                  className={`p-1.5 rounded-full border border-[#333333] bg-[#0a0a0a] hover:bg-[#1a1a1a] text-gray-500 hover:text-white cursor-pointer transition-all duration-500 flex-shrink-0 ${refreshingQueries ? "animate-spin" : "hover:rotate-180"}`}
                  title="Refresh suggestions"
                >
                  <RefreshCw size={12} />
                </button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* AI Chat Log — full width, scrollable, animated */}
        {chatLog.length > 0 && (
          <>
            <style>{`
              @keyframes chatSlideIn {
                from { opacity: 0; transform: translateY(16px); }
                to { opacity: 1; transform: translateY(0); }
              }
              }
              @keyframes msgPopIn {
                0% { opacity: 0; transform: translateY(12px) scale(0.95); }
                100% { opacity: 1; transform: translateY(0) scale(1); }
              }
              .chat-card-enter { animation: chatSlideIn 0.4s cubic-bezier(0.16, 1, 0.3, 1); }
              .chat-msg-enter { animation: msgPopIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) both; }
            `}</style>
            <Card className="lg:col-span-2 chat-card-enter">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <MessageSquareText size={12} className="text-indigo-500" />
                  <CardTitle>Voice Chat Log</CardTitle>
                  <div className="ml-auto flex items-center gap-3">
                    <span className="text-[10px] text-neutral-600 font-mono">
                      {chatLog.length} {chatLog.length === 1 ? "exchange" : "exchanges"}
                    </span>
                    <button
                      onClick={() => setChatLog([])}
                      className="text-[10px] font-mono tracking-widest text-[#555] hover:text-red-400/80 transition-colors cursor-pointer"
                    >
                      [ CLEAR TERMINAL ]
                    </button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="max-h-72 overflow-y-auto space-y-4">
                {chatLog.map((entry, i) => (
                  <div
                    key={i}
                    className="space-y-2 chat-msg-enter"
                    style={{ animationDelay: `${i * 0.08}s` }}
                  >
                    {/* User message */}
                    <div className="flex justify-end">
                      <div className="max-w-[75%] rounded-lg bg-indigo-500/10 border border-indigo-500/20 px-3 py-2">
                        <p className="text-[10px] text-indigo-400/60 font-mono mb-0.5">YOU · {entry.timestamp}</p>
                        <p className="text-xs text-indigo-200 leading-relaxed">{entry.user}</p>
                      </div>
                    </div>
                    {/* AI response */}
                    <div className="flex justify-start">
                      <div className="max-w-[85%] rounded-lg bg-[#0f0f0f] border border-[#1a1a1a] px-3 py-2">
                        <p className="text-[10px] text-neutral-600 font-mono mb-0.5">AI · {entry.timestamp}</p>
                        {entry.ai ? (
                          <p className="text-xs text-neutral-300 leading-relaxed whitespace-pre-wrap">{entry.ai}</p>
                        ) : (
                          <div className="flex items-center gap-1.5 py-1.5 px-1">
                            <span className="w-1.5 h-1.5 bg-neutral-600 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                            <span className="w-1.5 h-1.5 bg-neutral-600 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                            <span className="w-1.5 h-1.5 bg-neutral-600 rounded-full animate-bounce"></span>
                          </div>
                        )}
                      </div>
                    </div>
                    {i < chatLog.length - 1 && <div className="border-t border-[#111] mt-2" />}
                  </div>
                ))}
              </CardContent>
            </Card>
          </>
        )}

        {/* Hybrid Intelligence Integration */}
        <HybridIntelligencePanel positions={positionsWithWeights} />

        {/* Sector Allocation + Quant Matrix */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <BarChart3 size={12} className="text-neutral-600" />
              <CardTitle>Sector Allocation</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4 w-full items-center">
              <div className="flex justify-center items-center">
                {sectorData.length > 0 ? (
                  <SectorAllocationChart data={sectorData} />
                ) : (
                  <SectorAllocationChart />
                )}
              </div>
              <div className="flex justify-center items-center">
                <div className="w-full max-w-xs">
                  <QuantMatrix data={quantData} loading={quantLoading} />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Performance Chart */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Activity size={12} className="text-neutral-600" />
              <CardTitle>1Y Performance vs Benchmark</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <PerformanceChart data={chartData ?? undefined} />
          </CardContent>
        </Card>

        {/* Morning Brief / AI Response */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <FileText size={12} className="text-neutral-600" />
              <CardTitle>{briefTitle}</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="max-h-80 overflow-y-auto">
            <MorningBriefPanel
              data={morningBrief}
              loading={briefLoading}
              fallbackText={briefText}
            />
          </CardContent>
        </Card>

        {/* Risk Watchdog */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <ShieldAlert size={12} className="text-neutral-600" />
              <CardTitle>Risk Watchdog</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="max-h-80 overflow-y-auto">
            <RiskWatchdogPanel
              risks={watchdogRisks}
              loading={risksLoading}
              portfolio={positionsWithWeights.map((p) => ({
                ticker: p.ticker,
                weight: +(p.weightPct / 100).toFixed(4),
                sector: p.sector || "Unknown",
              }))}
            />
          </CardContent>
        </Card>

        {/* Holdings Ledger with Position Builder — full width */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center gap-2">
              <TableProperties size={12} className="text-neutral-600" />
              <CardTitle>Holdings Ledger</CardTitle>
              {positions.length > 0 && (
                <span className="ml-2 text-[10px] text-neutral-600 font-mono">
                  {positions.length} POSITIONS
                </span>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {/* Position Builder search bar */}
            <div className="mb-4">
              <PositionBuilder onAddPosition={handleAddPosition} />
            </div>

            {/* Dynamic Holdings Table */}
            {positionsWithWeights.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[#1a1a1a]">
                      {["Ticker", "Sector", "Shares", "Avg Cost", "Weight (%)", ""].map(
                        (header) => (
                          <th
                            key={header}
                            className="pb-2.5 pr-4 text-left font-medium uppercase tracking-widest text-neutral-600 last:text-right last:pr-0 first:pl-0"
                          >
                            {header}
                          </th>
                        )
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {positionsWithWeights.map((row) => (
                      <tr
                        key={row.ticker}
                        className="border-b border-[#111] hover:bg-[#0e0e0e] transition-colors"
                      >
                        <td className="py-2.5 pr-4 font-mono font-semibold text-neutral-200">
                          {row.ticker}
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-neutral-500">
                          {row.sector ? (
                            <span className="flex items-center gap-1.5">
                              <span
                                className="w-2 h-2 rounded-full inline-block"
                                style={{
                                  backgroundColor:
                                    SECTOR_COLORS[row.sector] || SECTOR_COLORS["Other"],
                                }}
                              />
                              {row.sector}
                            </span>
                          ) : (
                            <span className="text-neutral-700 animate-pulse">
                              Classifying…
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-neutral-400">
                          {row.shares.toLocaleString()}
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-neutral-400">
                          {row.avgCost.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-neutral-300">
                          {row.weightPct.toFixed(1)}%
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            onClick={() => handleRemovePosition(row.ticker)}
                            className="text-neutral-700 hover:text-red-400 transition-colors text-[10px] font-mono uppercase tracking-widest"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Summary Footer */}
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-[#1a1a1a]">
                  <span className="text-[10px] uppercase tracking-widest text-neutral-600">
                    {positionsWithWeights.length} positions
                  </span>
                  <span className="text-[10px] font-mono text-neutral-500">
                    Σ weight:{" "}
                    {positionsWithWeights
                      .reduce((s, r) => s + r.weightPct, 0)
                      .toFixed(1)}
                    %
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-center text-[10px] text-neutral-600 font-mono py-4">
                No positions in book. Search a ticker above to add.
              </p>
            )}
          </CardContent>
        </Card>
      </main>

      {/* ── Footer ──────────────────────────────── */}
      <footer className="px-6 py-3 border-t border-white/5 flex items-center justify-between">
        <span className="text-[10px] text-neutral-500 font-mono">
          Voxtral Small · ElevenLabs TTS · FastAPI Quant Engine
        </span>
        <span className="text-[10px] text-neutral-500 font-mono">
          v0.4.0
        </span>
      </footer>
      </div>
    </div>
  );
}
