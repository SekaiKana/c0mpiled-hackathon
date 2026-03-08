"use client";

import React from "react";
import {
    PieChart,
    Pie,
    Cell,
    ResponsiveContainer,
    Tooltip,
} from "recharts";
import { sectorAllocation } from "@/lib/mock-data";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function CustomTooltip({ active, payload }: any) {
    if (!active || !payload?.length) return null;
    const d = payload[0].payload;
    return (
        <div className="rounded-lg border border-[#1a1a1a] bg-[#0f0f0f] px-3 py-2 text-xs text-neutral-300 shadow-xl">
            <span className="font-semibold text-white">{d.name}</span> — {d.value} %
        </div>
    );
}

export default function SectorAllocationChart({
    data,
}: {
    data?: { name: string; value: number; color: string }[];
}) {
    const chartData = data && data.length > 0 ? data : sectorAllocation;
    return (
        <div className="flex items-center gap-6">
            <div className="w-48 h-48 flex-shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                        <Pie
                            data={chartData}
                            cx="50%"
                            cy="50%"
                            innerRadius={50}
                            outerRadius={80}
                            paddingAngle={2}
                            dataKey="value"
                            stroke="none"
                        >
                            {chartData.map((entry, index) => (
                                <Cell key={index} fill={entry.color} />
                            ))}
                        </Pie>
                        <Tooltip content={<CustomTooltip />} />
                    </PieChart>
                </ResponsiveContainer>
            </div>
            <div className="flex flex-col gap-2">
                {chartData.map((s) => (
                    <div key={s.name} className="flex items-center gap-2 text-xs">
                        <div
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: s.color }}
                        />
                        <span className="text-neutral-400">{s.name}</span>
                        <span className="ml-auto font-mono text-neutral-200">
                            {s.value}%
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}
