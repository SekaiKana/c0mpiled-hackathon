import { NextRequest, NextResponse } from "next/server";

// ─── Enrich Portfolio: classify tickers into sectors via Mistral ──────────────

const MISTRAL_API_URL = "https://api.mistral.ai/v1/chat/completions";

export async function POST(request: NextRequest) {
    const mistralKey = process.env.MISTRAL_API_KEY;

    if (!mistralKey || mistralKey === "your_key_here") {
        return NextResponse.json(
            { error: "MISTRAL_API_KEY not configured" },
            { status: 500 }
        );
    }

    try {
        const { ticker } = await request.json();

        if (!ticker) {
            return NextResponse.json(
                { error: "No ticker provided" },
                { status: 400 }
            );
        }

        const res = await fetch(MISTRAL_API_URL, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${mistralKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                model: "mistral-small-latest",
                messages: [
                    {
                        role: "system",
                        content: `You are a financial data classifier. Given a stock ticker, respond with ONLY the macro sector name. Use one of these exact categories: Technology, Financials, Healthcare, Energy, Consumer, Industrials, Materials, Real Estate, Utilities, Communications.

Do NOT include any explanation, punctuation, or extra text. Just the single sector name.`,
                    },
                    {
                        role: "user",
                        content: `Classify the stock ticker: ${ticker}`,
                    },
                ],
                temperature: 0,
                max_tokens: 10,
            }),
        });

        if (!res.ok) {
            const errText = await res.text();
            console.error("Mistral enrichment error:", res.status, errText);
            return NextResponse.json({ sector: "Other" });
        }

        const data = await res.json();
        const sector =
            data.choices?.[0]?.message?.content?.trim() || "Other";

        return NextResponse.json({ sector });
    } catch (error) {
        console.error("Enrichment failed:", error);
        return NextResponse.json({ sector: "Other" });
    }
}
