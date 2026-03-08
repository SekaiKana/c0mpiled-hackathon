"use client";

import React from "react";
import {
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    Area,
    AreaChart,
} from "recharts";
import { performanceData } from "@/lib/mock-data";

interface ChartPoint {
    name: string;
    portfolio: number;
    benchmark: number;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function CustomTooltip({ active, payload, label }: any) {
    if (!active || !payload?.length) return null;
    return (
        <div className="rounded-lg border border-[#1a1a1a] bg-[#0f0f0f] px-3 py-2 text-xs shadow-xl">
            <p className="text-neutral-500 mb-1 font-medium">{label}</p>
            {payload.map((p: { color: string; name: string; value: number }) => (
                <p key={p.name} style={{ color: p.color }}>
                    {p.name}: <span className="font-mono">{p.value}</span>
                </p>
            ))}
        </div>
    );
}

export default function PerformanceChart({ data }: { data?: ChartPoint[] }) {
    // Use live data if available, otherwise fall back to mock
    const chartData = data && data.length > 0 ? data : performanceData;
    const dataKey = data && data.length > 0 ? "name" : "month";

    return (
        <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                    data={chartData}
                    margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                >
                    <defs>
                        <linearGradient id="portfolioGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#6366f1" stopOpacity={0.3} />
                            <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" />
                    <XAxis
                        dataKey={dataKey}
                        tick={{ fill: "#525252", fontSize: 11 }}
                        axisLine={{ stroke: "#1a1a1a" }}
                        tickLine={false}
                        interval="preserveStartEnd"
                    />
                    <YAxis
                        tick={{ fill: "#525252", fontSize: 11 }}
                        axisLine={{ stroke: "#1a1a1a" }}
                        tickLine={false}
                        domain={["auto", "auto"]}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Area
                        type="monotone"
                        dataKey="portfolio"
                        stroke="#6366f1"
                        strokeWidth={2}
                        fill="url(#portfolioGrad)"
                        name="Portfolio"
                        dot={false}
                        activeDot={{ r: 3, fill: "#6366f1" }}
                    />
                    <Line
                        type="monotone"
                        dataKey="benchmark"
                        stroke="#525252"
                        strokeWidth={1.5}
                        strokeDasharray="4 4"
                        name="S&P 500"
                        dot={false}
                        activeDot={{ r: 3, fill: "#525252" }}
                    />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    );
}
