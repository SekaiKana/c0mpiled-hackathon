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
        const { portfolio, riskTitle } = await request.json();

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
                        content: `You are a quantitative derivatives trader. The user has a risk alert: "${riskTitle}". Based on their portfolio, suggest a specific, realistic 1-2 sentence hedging strategy using options, futures, or counter-assets. Be precise about instruments, strike ranges, and sizing relative to the exposure. Return strict JSON: { "hedge_strategy": "string" }.`,
                    },
                    {
                        role: "user",
                        content: `PORTFOLIO:\n${JSON.stringify(portfolio)}\n\nRISK ALERT: ${riskTitle}`,
                    },
                ],
                temperature: 0.3,
                max_tokens: 200,
            }),
        });

        if (!res.ok) {
            const errText = await res.text();
            console.error("Hedge generation error:", res.status, errText);
            return NextResponse.json(
                { error: "Failed to generate hedge" },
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
        console.error("Hedge generation error:", error);
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}
