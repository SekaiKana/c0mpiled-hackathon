// @ts-expect-error — rss-parser has no bundled types in some setups
import Parser from "rss-parser";

const parser = new Parser();

interface RSSItem {
    title?: string;
    contentSnippet?: string;
    link?: string;
}

export interface NewsItem {
    title: string;
    snippet: string;
    url: string;
}

/** Returns formatted string for Mistral prompts */
export async function getLiveMarketNews(): Promise<string> {
    const items = await getLiveMarketNewsItems();
    return items.map((item) => `- ${item.title}: ${item.snippet}`).join("\n");
}

/** Returns structured news items with URLs */
export async function getLiveMarketNewsItems(): Promise<NewsItem[]> {
    try {
        const feed = await parser.parseURL(
            "https://finance.yahoo.com/news/rssindex"
        );
        return feed.items.slice(0, 5).map((item: RSSItem) => ({
            title: item.title || "Untitled",
            snippet: item.contentSnippet || "",
            url: item.link || "",
        }));
    } catch (error) {
        console.error("Failed to fetch news:", error);
        return [];
    }
}
