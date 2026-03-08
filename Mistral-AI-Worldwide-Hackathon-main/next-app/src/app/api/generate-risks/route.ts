import { NextRequest, NextResponse } from "next/server";

const MISTRAL_API_URL = "https://api.mistral.ai/v1/chat/completions";

export async function POST(request: NextRequest) {
    const mistralKey = process.env.MISTRAL_API_KEY;

    if (!mistralKey) {
        return NextResponse.json(
            { error: "MISTRAL_API_KEY not configured" },
            { status: 500 }
        );
    }

    try {
        const { portfolio } = await request.json();

        const res = await fetch(MISTRAL_API_URL, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${mistralKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                model: "mistral-small-latest",
                response_format: { type: "json_object" },
                messages: [
                    {
                        role: "system",
                        content: `You are a quantitative Chief Risk Officer. The user will provide their current portfolio holdings with weights. You must return exactly 3 tailored risk alerts based on their specific macro, sector, or concentration exposures. Additionally, generate 3 short, highly relevant questions the Portfolio Manager should ask the voice AI based on the portfolio's specific exposures. IMPORTANT: The suggested_queries must be creative, varied, and different every time — never repeat the same questions. Draw from diverse angles: macro events, sector rotations, correlation risks, earnings impacts, geopolitical scenarios, rate sensitivity, liquidity concerns, etc. Output strict JSON matching this schema: { "risks": [ { "title": "Risk Headline (e.g. FX Exposure - JPY)", "severity": "HIGH" | "MED" | "LOW", "description": "2 short sentences explaining the threat.", "metrics": { "ASSETS": "NVDA, AAPL", "EXPOSURE": "62%" } } ], "suggested_queries": ["Question 1", "Question 2", "Question 3"] }. Do not invent or hallucinate mathematical metrics like Sharpe, P/E, or correlation values. For the metrics object, accurately identify the specific ASSETS driving this risk, and calculate their exact combined EXPOSURE percentage based on the weights provided in the prompt. Make alerts and suggested queries specific to the tickers they hold.`,
                    },
                    {
                        role: "user",
                        content: `PORTFOLIO:\n${JSON.stringify(portfolio)}`,
                    },
                ],
                temperature: 0.9,
                max_tokens: 500,
            }),
        });

        if (!res.ok) {
            const errText = await res.text();
            console.error("Risk generation error:", res.status, errText);
            return NextResponse.json(
                { error: "Failed to generate risks" },
                { status: 500 }
            );
        }

        const data = await res.json();
        const content = data.choices?.[0]?.message?.content;

        if (!content) {
            return NextResponse.json(
                { error: "Empty response" },
                { status: 500 }
            );
        }

        const parsed = JSON.parse(content);
        return NextResponse.json(parsed);
    } catch (error) {
        console.error("Risk generation error:", error);
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}
