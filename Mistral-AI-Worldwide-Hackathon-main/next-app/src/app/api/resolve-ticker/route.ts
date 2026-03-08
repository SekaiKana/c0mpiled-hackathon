import { NextRequest, NextResponse } from "next/server";

// Resolve a company name or partial ticker to the correct Yahoo Finance ticker symbol

const MISTRAL_API_URL = "https://api.mistral.ai/v1/chat/completions";

export async function POST(request: NextRequest) {
    const mistralKey = process.env.MISTRAL_API_KEY;

    if (!mistralKey) {
        return NextResponse.json({ error: "No API key" }, { status: 500 });
    }

    try {
        const { query } = await request.json();

        if (!query) {
            return NextResponse.json({ error: "No query" }, { status: 400 });
        }

        // If it already looks like a valid ticker (e.g. AAPL, 7203.T), skip the lookup
        if (/^[A-Z0-9]{1,5}(\.[A-Z]{1,2})?$/.test(query.toUpperCase())) {
            return NextResponse.json({ ticker: query.toUpperCase() });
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
                        content: `You are a financial data lookup tool. Given a company name, respond with ONLY the Yahoo Finance ticker symbol. Examples:
- Apple → AAPL
- Google → GOOGL
- Toyota → 7203.T
- JPMorgan → JPM
- McDonald's → MCD
- SoftBank → 9984.T
- Tesla → TSLA

Respond with ONLY the ticker symbol, nothing else. No explanation, no punctuation, just the symbol.
If you cannot determine the ticker, respond with UNKNOWN.`,
                    },
                    {
                        role: "user",
                        content: query,
                    },
                ],
                temperature: 0,
                max_tokens: 10,
            }),
        });

        if (!res.ok) {
            return NextResponse.json({ ticker: query.toUpperCase() });
        }

        const data = await res.json();
        const ticker = data.choices?.[0]?.message?.content?.trim() || query.toUpperCase();

        return NextResponse.json({
            ticker: ticker === "UNKNOWN" ? null : ticker,
            original: query,
        });
    } catch {
        return NextResponse.json({ ticker: null, error: "Resolution failed" });
    }
}
