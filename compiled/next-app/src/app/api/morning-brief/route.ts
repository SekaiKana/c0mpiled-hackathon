import { NextRequest, NextResponse } from "next/server";
import { getLiveMarketNewsItems, type NewsItem } from "@/lib/news";

// ─── In-memory news cache (10-minute TTL) ────────────────────────────────────
let cachedItems: NewsItem[] | null = null;
let lastFetchTime = 0;
const NEWS_TTL = 600_000; // 10 minutes

async function getCachedNewsItems(): Promise<NewsItem[]> {
    if (cachedItems && Date.now() - lastFetchTime < NEWS_TTL) {
        return cachedItems;
    }
    cachedItems = await getLiveMarketNewsItems();
    lastFetchTime = Date.now();
    return cachedItems;
}

// ─── POST handler ────────────────────────────────────────────────────────────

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
        const newsItems = await getCachedNewsItems();
        const newsString = newsItems
            .map((item) => `- ${item.title}: ${item.snippet}`)
            .join("\n");

        const today = new Date().toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });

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
                        content: `You are a Chief Investment Officer writing a Morning Brief for a Portfolio Manager. You will be provided with live news headlines and the manager's current portfolio. Write a tailored, 3-section brief. Format your response strictly as JSON: { "date": "${today}", "sections": [ { "title": "Section Title", "content": "2 sentences explaining the news and its specific impact on the user's holdings." } ] }. If a news item affects a specific ticker they hold, mention it directly. Each section should cover a different angle: macro outlook, sector-specific impact, and risk/opportunity.`,
                    },
                    {
                        role: "user",
                        content: `PORTFOLIO:\n${JSON.stringify(portfolio)}\n\nLIVE NEWS HEADLINES:\n${newsString}`,
                    },
                ],
                temperature: 0.3,
                max_tokens: 600,
            }),
        });

        if (!res.ok) {
            const errText = await res.text();
            console.error("Morning brief Mistral error:", res.status, errText);
            return NextResponse.json(
                { error: "Failed to generate brief" },
                { status: 500 }
            );
        }

        const data = await res.json();
        const content = data.choices?.[0]?.message?.content;

        if (!content) {
            return NextResponse.json(
                { error: "Empty response from Mistral" },
                { status: 500 }
            );
        }

        const brief = JSON.parse(content);

        // Attach the source articles with URLs
        brief.sources = newsItems
            .filter((item) => item.url)
            .map((item) => ({ title: item.title, url: item.url }));

        return NextResponse.json(brief);
    } catch (error) {
        console.error("Morning brief error:", error);
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}
