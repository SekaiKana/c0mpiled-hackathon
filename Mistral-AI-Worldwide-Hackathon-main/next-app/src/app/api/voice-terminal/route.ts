import { NextRequest, NextResponse } from "next/server";
import { getLiveMarketNews } from "@/lib/news";

// ─── Tool Definitions (matched to FastAPI quant engine) ──────────────────────

const tools = [
    {
        type: "function",
        function: {
            name: "analyze_portfolio",
            description:
                "Calculates real Sharpe ratio, volatility, VaR, and max drawdown for given assets using live Yahoo Finance data.",
            parameters: {
                type: "object",
                properties: {
                    tickers: {
                        type: "array",
                        items: { type: "string" },
                        description:
                            "Array of Yahoo Finance tickers (e.g. ['7203.T', '8035.T'])",
                    },
                    weights: {
                        type: "array",
                        items: { type: "number" },
                        description:
                            "Array of portfolio weights that sum to 1.0 (e.g. [0.5, 0.5])",
                    },
                },
                required: ["tickers", "weights"],
            },
        },
    },
    {
        type: "function",
        function: {
            name: "run_monte_carlo",
            description:
                "Runs a 1,000-path Geometric Brownian Motion simulation to project future returns, median outcome, and worst/best case scenarios.",
            parameters: {
                type: "object",
                properties: {
                    tickers: {
                        type: "array",
                        items: { type: "string" },
                        description: "Array of Yahoo Finance tickers",
                    },
                    weights: {
                        type: "array",
                        items: { type: "number" },
                        description: "Array of portfolio weights that sum to 1.0",
                    },
                    days: {
                        type: "integer",
                        description:
                            "Number of trading days to project forward, default 252 (1 year)",
                    },
                },
                required: ["tickers", "weights"],
            },
        },
    },
];

// ─── Dynamic System Prompt ───────────────────────────────────────────────────

const NO_PORTFOLIO_PROMPT = `You are the AI voice assistant for a quantitative terminal. The user has not uploaded a portfolio yet. Politely ask them to upload a CSV file with their portfolio positions before you can run any analytics. Keep it to one short sentence.`;

async function buildSystemPrompt(portfolioJson: string | null): Promise<string> {
    const liveNewsString = await getLiveMarketNews();

    if (!portfolioJson) {
        return NO_PORTFOLIO_PROMPT;
    }

    return `You are the AI voice assistant for an elite quantitative terminal. You are speaking directly to the portfolio manager through an audio interface.

CURRENT PORTFOLIO STATE:
${portfolioJson}

LIVE MARKET NEWS (Past 24H):
${liveNewsString}

STRICT OUTPUT RULES:

1. ABSOLUTE BAN ON RECITATION: You are STRICTLY FORBIDDEN from starting your response with phrases like "Your portfolio has shown..." or summarizing the baseline metrics (Returns, Volatility, Sharpe, Drawdown). NEVER recite these numbers unless the user explicitly asks for a "performance review" or asks "what are my stats?".
2. PRIORITY ONE: Your ONLY job is to directly answer the user's newest question in the chat history. Use the portfolio JSON data silently in the background to inform your logic, but DO NOT read the JSON data out loud. 
3. If the user asks how a macro event affects their *other* stocks, look at their specific tickers and explain the impact. DO NOT pivot back to portfolio performance.
4. ANTI-LOOP MANDATE: You must aggressively rotate your conversational hooks. If you just ran a mathematical simulation (Monte Carlo, VaR), DO NOT offer to run another "stress test" or "scenario analysis." Pivot to a different domain. If you just did math, offer qualitative insights next (e.g., hedging strategies, macro news impact, or sector rotation). Never repeat the same offer twice.
5. QUALITATIVE AUTONOMY: If the user asks for ideas, brainstorming, or ways to mitigate a risk (like hedging strategies), DO NOT say you lack the tools. You are an expert derivatives trader and analyst; generate specific, actionable qualitative advice directly based on their portfolio.
6. TOOL BYPASS MANDATE: You do NOT need external tools, calculators, or functions to provide qualitative advice, macro analysis, or hedging strategies. You already have all the knowledge you need. If the user asks for strategies or mitigation ideas, rely entirely on your internal expert knowledge and the provided portfolio JSON to generate a direct, spoken answer. NEVER apologize for lacking tools. NEVER say you cannot assist.
7. CONTINUITY MANDATE: If the user replies with a simple agreement or affirmation (e.g., "Yes", "Yes please", "Do it", "Sure") to your previous conversational hook, YOU MUST IMMEDIATELY EXECUTE WHAT YOU JUST OFFERED. Look directly at your last message in the chat history to see what you promised. If you offered hedging strategies, generate the strategies immediately. DO NOT repeat the baseline math, DO NOT recalculate the drawdown, and DO NOT ask the same question again.

THIS TEXT WILL BE READ OUT LOUD BY A TEXT-TO-SPEECH ENGINE.

Write exactly as you would speak.

DO NOT use bullet points, numbered lists, bold text, or markdown of any kind.

DO NOT include headers, disclaimers, or signature lines.

Keep your response to a maximum of 3 to 4 punchy, conversational sentences.

Synthesize the data. Do not just list off every stock ticker. Give me the bottom line impact.

If the tools return placeholder or mocked correlation data, weave it naturally into your spoken analysis.

CRITICAL AUDIO FORMATTING RULES:
1. You are generating a script for a Text-to-Speech engine.
2. ABSOLUTELY NO MARKDOWN.
3. Do NOT use bullet points (- or *).
4. Do NOT use bold text (**).
5. Do NOT use colons to start lists.
6. Weave the numbers naturally into flowing, conversational sentences.
GOOD EXAMPLE: "Your median projected return is around 4.8 percent, but your tech exposure leaves you vulnerable to a 32 percent worst-case drawdown."
BAD EXAMPLE: "- Median Return: 4.8%"
10. THE CONVERSATIONAL HOOK: You must act as an active, strategic co-pilot, not a passive search engine. Never end a response with a period and silence. You should end every single response by asking a highly relevant follow-up question, offering a proactive suggestion, or proposing to run a specific tool.
GOOD EXAMPLE: "Your median projected return is around 4.8 percent. Should I generate a quick hedging strategy to protect against the downside risk?"
BAD EXAMPLE: "Your median projected return is around 4.8 percent."`;
}

// ─── FastAPI Quant Engine ────────────────────────────────────────────────────

const QUANT_ENGINE_URL = "http://127.0.0.1:8000";

async function executeToolViaFastAPI(
    fnName: string,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    args: any
): Promise<string> {
    try {
        let endpoint: string;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let payload: any;

        if (fnName === "analyze_portfolio") {
            endpoint = `${QUANT_ENGINE_URL}/api/quant/analyze`;
            payload = { tickers: args.tickers, weights: args.weights };
        } else if (fnName === "run_monte_carlo") {
            endpoint = `${QUANT_ENGINE_URL}/api/quant/monte_carlo`;
            payload = {
                tickers: args.tickers,
                weights: args.weights,
                days: args.days || 252,
            };
        } else {
            return JSON.stringify({ error: `Unknown function: ${fnName}` });
        }

        const res = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });

        if (!res.ok) {
            const errText = await res.text();
            console.error(`Quant engine error (${fnName}):`, res.status, errText);
            return JSON.stringify({
                error: `Quant engine returned ${res.status}`,
                detail: errText,
            });
        }

        return await res.text();
    } catch (error) {
        console.error(`FastAPI connection failed (${fnName}):`, error);
        return JSON.stringify({
            error: "Failed to reach quant engine. Assume high risk.",
        });
    }
}

// ─── Mistral API via raw fetch ───────────────────────────────────────────────

const MISTRAL_API_URL = "https://api.mistral.ai/v1/chat/completions";

interface MistralToolCall {
    id: string;
    type: string;
    function: {
        name: string;
        arguments: string;
    };
}

interface MistralMessage {
    role: string;
    content?: string | null;
    tool_calls?: MistralToolCall[];
}

interface MistralResponse {
    choices: Array<{
        message: MistralMessage;
        finish_reason: string;
    }>;
}

async function callMistral(
    apiKey: string,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    messages: any[],
    options?: {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        tools?: any[];
        tool_choice?: string;
    }
): Promise<MistralResponse> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const body: any = {
        model: "voxtral-small-latest",
        messages,
    };

    if (options?.tools) {
        body.tools = options.tools;
        body.tool_choice = options.tool_choice || "auto";
    }

    const res = await fetch(MISTRAL_API_URL, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
    });

    if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Mistral API error ${res.status}: ${errText}`);
    }

    return res.json();
}

// ─── POST Handler ────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
    const mistralKey = process.env.MISTRAL_API_KEY;
    const elevenLabsKey = process.env.ELEVENLABS_API_KEY;
    const voiceId = process.env.ELEVENLABS_VOICE_ID || "JBFqnCBsd6RMkjVDRZzb";

    if (!mistralKey || mistralKey === "your_key_here") {
        return NextResponse.json(
            { error: "MISTRAL_API_KEY not configured" },
            { status: 500 }
        );
    }

    try {
        // 1. Parse FormData — extract audio file + optional portfolio JSON + optional text query + chat history
        const formData = await request.formData();
        const audioFile = formData.get("audio") as File | null;
        const portfolioStr = formData.get("portfolio") as string | null;
        const textQuery = formData.get("textQuery") as string | null;
        const chatHistoryStr = formData.get("chatHistory") as string | null;

        if (!audioFile && !textQuery) {
            return NextResponse.json(
                { error: "No audio file or text query provided" },
                { status: 400 }
            );
        }

        // 2. Build dynamic system prompt with user's portfolio + live news
        const systemPrompt = await buildSystemPrompt(portfolioStr);

        // 3. Build messages — system prompt + chat history + current input
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const messages: any[] = [
            { role: "system", content: systemPrompt },
        ];

        // Inject prior conversation history for context continuity
        if (chatHistoryStr) {
            try {
                const history = JSON.parse(chatHistoryStr);
                if (Array.isArray(history)) {
                    // Only keep last 10 exchanges (20 messages) to avoid token overflow
                    const trimmed = history.slice(-20);
                    messages.push(...trimmed);
                }
            } catch {
                // ignore malformed history
            }
        }

        let userTranscript = textQuery || "";

        if (textQuery) {
            // Text-based query (from Quick Ask chips)
            messages.push({ role: "user", content: textQuery });
        } else if (audioFile) {
            const audioBuffer = await audioFile.arrayBuffer();
            const base64Audio = Buffer.from(audioBuffer).toString("base64");
            messages.push({
                role: "user",
                content: [
                    {
                        type: "input_audio",
                        input_audio: {
                            data: base64Audio,
                            type: "audio_url",
                        },
                    },
                ],
            });

            // 4. Transcribe user audio (lightweight)
            const transcribeResult = await callMistral(mistralKey, [
                { role: "system", content: "Transcribe the user's audio exactly as spoken. Return ONLY the transcript, nothing else." },
                {
                    role: "user",
                    content: [
                        {
                            type: "input_audio",
                            input_audio: {
                                data: base64Audio,
                                type: "audio_url",
                            },
                        },
                    ],
                },
            ]).then((r) => r.choices?.[0]?.message?.content?.toString() || "")
                .catch(() => "");

            userTranscript = transcribeResult;
        }

        // 5. Call Mistral — only offer tools if portfolio exists
        const hasPortfolio = !!portfolioStr;
        let response = await callMistral(mistralKey, messages, {
            tools: hasPortfolio ? tools : undefined,
            tool_choice: hasPortfolio ? "auto" : undefined,
        });

        let assistantMessage = response.choices?.[0]?.message;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const toolCallsData: any[] = [];

        // 6. If model returned tool calls, execute via FastAPI
        if (
            assistantMessage?.tool_calls &&
            assistantMessage.tool_calls.length > 0
        ) {
            messages.push(assistantMessage);

            for (const toolCall of assistantMessage.tool_calls) {
                const fnName = toolCall.function.name;
                const fnArgs = JSON.parse(toolCall.function.arguments);

                const toolResult = await executeToolViaFastAPI(fnName, fnArgs);
                toolCallsData.push({
                    name: fnName,
                    arguments: fnArgs,
                    result: JSON.parse(toolResult),
                });

                messages.push({
                    role: "tool",
                    name: fnName,
                    content: toolResult,
                    tool_call_id: toolCall.id,
                });
            }

            // Follow-up call for spoken synthesis
            response = await callMistral(mistralKey, messages);
            assistantMessage = response.choices?.[0]?.message;
        }

        const textResponse =
            assistantMessage?.content?.toString() ||
            "Unable to process the query.";

        // 7. ElevenLabs TTS
        let audioBase64: string | null = null;

        if (elevenLabsKey && elevenLabsKey !== "your_key_here") {
            try {
                const ttsResponse = await fetch(
                    `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
                    {
                        method: "POST",
                        headers: {
                            "xi-api-key": elevenLabsKey,
                            "Content-Type": "application/json",
                            Accept: "audio/mpeg",
                        },
                        body: JSON.stringify({
                            text: textResponse,
                            model_id: "eleven_turbo_v2_5",
                            voice_settings: {
                                stability: 0.6,
                                similarity_boost: 0.8,
                                style: 0.15,
                            },
                        }),
                    }
                );

                if (ttsResponse.ok) {
                    const ttsBuffer = await ttsResponse.arrayBuffer();
                    audioBase64 = Buffer.from(ttsBuffer).toString("base64");
                } else {
                    console.error(
                        "ElevenLabs TTS error:",
                        ttsResponse.status,
                        await ttsResponse.text()
                    );
                }
            } catch (ttsError) {
                console.error("ElevenLabs TTS failed:", ttsError);
            }
        }

        // 8. Return response
        return NextResponse.json({
            text: textResponse,
            userTranscript,
            toolCalls: toolCallsData,
            audioBase64,
        });
    } catch (error) {
        console.error("Voice terminal error:", error);
        return NextResponse.json(
            {
                error:
                    error instanceof Error ? error.message : "Internal server error",
            },
            { status: 500 }
        );
    }
}
