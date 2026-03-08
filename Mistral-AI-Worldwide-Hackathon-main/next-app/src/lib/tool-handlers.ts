// ─── Tool Handlers (Server-side mock business logic) ─────────────────────────

export interface ToolResult {
    name: string;
    result: Record<string, unknown>;
}

export function simulateMacroShock(args: {
    shock_type: string;
    magnitude_percentage: number;
}): Record<string, unknown> {
    const magnitude = args.magnitude_percentage;
    const shockType = args.shock_type;

    // Generate realistic-looking simulated results
    const portfolioDrawdown = -(magnitude * 0.18 + Math.random() * 1.2).toFixed(2);
    const varBreachProb = Math.min(0.95, 0.3 + magnitude * 0.012).toFixed(2);

    return {
        scenario: `${shockType} shock at ${magnitude}% magnitude`,
        portfolio_impact: {
            estimated_drawdown_pct: Number(portfolioDrawdown),
            var_95_10d: Number(portfolioDrawdown) * 0.85,
            cvar_99: Number(portfolioDrawdown) * 1.3,
            var_breach_probability: Number(varBreachProb),
        },
        most_affected_holdings: [
            { ticker: "NVDA", exposure_pct: 18.2, estimated_loss_pct: +(magnitude * 0.28).toFixed(2) },
            { ticker: "TSM", exposure_pct: 14.1, estimated_loss_pct: +(magnitude * 0.22).toFixed(2) },
            { ticker: "ASML", exposure_pct: 12.4, estimated_loss_pct: +(magnitude * 0.25).toFixed(2) },
        ],
        recommended_hedges: [
            `Buy 1M 25Δ puts on SMH (est. cost: ${(magnitude * 4.1).toFixed(0)} bps of NAV)`,
            `Add ${(magnitude * 0.1).toFixed(1)}% allocation to SGOV as cash buffer`,
            `Reduce highest-beta semiconductor position by ${Math.min(50, magnitude * 2).toFixed(0)}%`,
        ],
        net_alpha_post_hedge_bps: +(14 - magnitude * 0.3).toFixed(0),
    };
}

export function analyzeConcentrationRisk(args: {
    asset_class: string;
    correlation_threshold: number;
}): Record<string, unknown> {
    const threshold = args.correlation_threshold;
    const assetClass = args.asset_class;

    return {
        asset_class: assetClass,
        correlation_threshold: threshold,
        analysis: {
            portfolio_hhi: 0.142,
            effective_positions: 7.04,
            concentration_score: "ELEVATED",
        },
        breaches: [
            {
                pair: ["NVDA", "TSM"],
                pairwise_correlation: 0.86,
                combined_weight_pct: 32.3,
                breach: 0.86 > threshold,
            },
            {
                pair: ["NVDA", "ASML"],
                pairwise_correlation: 0.79,
                combined_weight_pct: 30.6,
                breach: 0.79 > threshold,
            },
            {
                pair: ["TSM", "ASML"],
                pairwise_correlation: 0.82,
                combined_weight_pct: 26.5,
                breach: 0.82 > threshold,
            },
        ],
        diversification_ratio: 0.68,
        risk_contribution_top3_pct: 58.4,
        recommendation: `Top-3 ${assetClass} holdings exceed correlation threshold of ${threshold}. Consider reducing pairwise exposure or adding decorrelated assets.`,
    };
}

export function executeToolCall(
    functionName: string,
    args: Record<string, unknown>
): Record<string, unknown> {
    switch (functionName) {
        case "simulate_macro_shock":
            return simulateMacroShock(
                args as { shock_type: string; magnitude_percentage: number }
            );
        case "analyze_concentration_risk":
            return analyzeConcentrationRisk(
                args as { asset_class: string; correlation_threshold: number }
            );
        default:
            return { error: `Unknown function: ${functionName}` };
    }
}
