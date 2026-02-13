"use client";
import { useState, useMemo } from "react";

// ============================================================================
// SOURCE: University of Illinois BracketOdds (bracketodds.cs.illinois.edu)
// DATA: 1985–2025, 40 tournaments (excl. 2020 COVID), 160 teams per seed
// Per-team probability of REACHING each round
// ============================================================================
const VERIFIED_PROBS = {
  1:  { r32: 0.988, s16: 0.850, e8: 0.669, f4: 0.413, champ: 0.256, win: 0.1625 },
  2:  { r32: 0.931, s16: 0.644, e8: 0.450, f4: 0.200, champ: 0.081, win: 0.03125 },
  3:  { r32: 0.856, s16: 0.525, e8: 0.256, f4: 0.106, champ: 0.069, win: 0.025 },
  4:  { r32: 0.794, s16: 0.481, e8: 0.156, f4: 0.094, champ: 0.025, win: 0.0125 },
  5:  { r32: 0.644, s16: 0.344, e8: 0.075, f4: 0.056, champ: 0.025, win: 0.000 },
  6:  { r32: 0.613, s16: 0.294, e8: 0.106, f4: 0.019, champ: 0.0125, win: 0.00625 },
  7:  { r32: 0.613, s16: 0.181, e8: 0.063, f4: 0.019, champ: 0.00625, win: 0.00625 },
  8:  { r32: 0.481, s16: 0.100, e8: 0.056, f4: 0.038, champ: 0.025, win: 0.00625 },
  9:  { r32: 0.519, s16: 0.050, e8: 0.031, f4: 0.013, champ: 0.000, win: 0.000 },
  10: { r32: 0.388, s16: 0.150, e8: 0.056, f4: 0.006, champ: 0.000, win: 0.000 },
  11: { r32: 0.388, s16: 0.169, e8: 0.063, f4: 0.038, champ: 0.000, win: 0.000 },
  12: { r32: 0.356, s16: 0.138, e8: 0.013, f4: 0.000, champ: 0.000, win: 0.000 },
  13: { r32: 0.206, s16: 0.038, e8: 0.000, f4: 0.000, champ: 0.000, win: 0.000 },
  14: { r32: 0.144, s16: 0.013, e8: 0.000, f4: 0.000, champ: 0.000, win: 0.000 },
  15: { r32: 0.069, s16: 0.025, e8: 0.006, f4: 0.000, champ: 0.000, win: 0.000 },
  16: { r32: 0.013, s16: 0.000, e8: 0.000, f4: 0.000, champ: 0.000, win: 0.000 },
};

// Blowout loss probabilities are ESTIMATES (not from a verified source)
// Based on reasoning: higher seeds lose more often and by larger margins in R64
const BLOWOUT_LOSS_PER_TEAM = {
  16: 0.110, 15: 0.065, 14: 0.050, 13: 0.035,
  12: 0.020, 11: 0.012, 10: 0.010, 9: 0.006,
  8: 0.005, 7: 0.004, 6: 0.003, 5: 0.003,
  4: 0.002, 3: 0.001, 2: 0.0005, 1: 0.0001,
};

const TEAMS_PER_SEED = 4;

const SEED_ROWS = [
  { id: "1", label: "#1 Seeds", seeds: [1], teams: 4 },
  { id: "2", label: "#2 Seeds", seeds: [2], teams: 4 },
  { id: "3", label: "#3 Seeds", seeds: [3], teams: 4 },
  { id: "4", label: "#4 Seeds", seeds: [4], teams: 4 },
  { id: "5", label: "#5 Seeds", seeds: [5], teams: 4 },
  { id: "6", label: "#6 Seeds", seeds: [6], teams: 4 },
  { id: "7", label: "#7 Seeds", seeds: [7], teams: 4 },
  { id: "8", label: "#8 Seeds", seeds: [8], teams: 4 },
  { id: "9", label: "#9 Seeds", seeds: [9], teams: 4 },
  { id: "10", label: "#10 Seeds", seeds: [10], teams: 4 },
  { id: "11", label: "#11 Seeds", seeds: [11], teams: 4 },
  { id: "12", label: "#12 Seeds", seeds: [12], teams: 4 },
  { id: "13-16", label: "#13\u201316 Bundle", seeds: [13, 14, 15, 16], teams: 16 },
];

const PAYOUTS = {
  s16_loser: 0.02,
  e8_loser: 0.04,
  f4_loser: 0.08,
  runner_up: 0.16,
  champion: 0.32,
  upset_bonus: 0.02,
  blowout_bonus: 0.02,
};

function formatDollar(val) {
  if (Math.abs(val) >= 1000) return `$${(val / 1000).toFixed(1)}k`;
  if (Math.abs(val) >= 1) return `$${val.toFixed(0)}`;
  return `$${val.toFixed(2)}`;
}

function formatSignedDollar(val) {
  const sign = val >= 0 ? "+" : "";
  if (Math.abs(val) >= 1000) return `${sign}$${(val / 1000).toFixed(1)}k`;
  return `${sign}$${val.toFixed(0)}`;
}

function formatPct(val) {
  if (val >= 1) return `${val.toFixed(1)}%`;
  if (val >= 0.1) return `${val.toFixed(1)}%`;
  if (val > 0) return `${val.toFixed(2)}%`;
  return "\u2014";
}

function calcUpsetBonusProbs() {
  const seedNums = [16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
  const r64WinRate = {};
  seedNums.forEach(s => { r64WinRate[s] = VERIFIED_PROBS[s].r32; });

  const pAtLeastOne = {};
  seedNums.forEach(s => {
    pAtLeastOne[s] = 1 - Math.pow(1 - r64WinRate[s], TEAMS_PER_SEED);
  });

  const upsetProb = {};
  let pNoHigherWins = 1.0;
  for (const s of seedNums) {
    upsetProb[s] = pAtLeastOne[s] * pNoHigherWins;
    pNoHigherWins *= (1 - pAtLeastOne[s]);
  }
  return upsetProb;
}

function calcBlowoutProbs() {
  const result = {};
  for (let s = 1; s <= 16; s++) {
    result[s] = BLOWOUT_LOSS_PER_TEAM[s] * TEAMS_PER_SEED;
  }
  return result;
}

export default function CalcuttaCalculator() {
  const [pot, setPot] = useState(1000);
  const [prices, setPrices] = useState(
    Object.fromEntries(SEED_ROWS.map(r => [r.id, ""]))
  );
  const [activeTab, setActiveTab] = useState("calculator");
  const [expandedRow, setExpandedRow] = useState(null);

  const upsetProbs = useMemo(() => calcUpsetBonusProbs(), []);
  const blowoutProbs = useMemo(() => calcBlowoutProbs(), []);

  const evData = useMemo(() => {
    return SEED_ROWS.map(row => {
      let roundEV = 0;
      let upsetEV = 0;
      let blowoutEV = 0;

      for (const seed of row.seeds) {
        const p = VERIFIED_PROBS[seed];

        // Incremental probabilities: eliminated in each round
        const pMakeS16 = p.s16;
        const pMakeE8 = p.e8;
        const pMakeF4 = p.f4;
        const pMakeChamp = p.champ;
        const pWin = p.win;

        const pLoseS16 = pMakeS16 - pMakeE8;      // lose in Sweet 16
        const pLoseE8 = pMakeE8 - pMakeF4;         // lose in Elite 8
        const pLoseF4 = pMakeF4 - pMakeChamp;      // lose in Final Four
        const pLoseChamp = pMakeChamp - pWin;       // runner-up

        const teamRoundEV =
          pLoseS16 * PAYOUTS.s16_loser +
          pLoseE8 * PAYOUTS.e8_loser +
          pLoseF4 * PAYOUTS.f4_loser +
          pLoseChamp * PAYOUTS.runner_up +
          pWin * PAYOUTS.champion;

        roundEV += teamRoundEV * TEAMS_PER_SEED * pot;
        upsetEV += upsetProbs[seed] * PAYOUTS.upset_bonus * pot;
        blowoutEV += blowoutProbs[seed] * PAYOUTS.blowout_bonus * pot;
      }

      const totalEV = roundEV + upsetEV + blowoutEV;
      const price = parseFloat(prices[row.id]) || 0;
      const netEV = totalEV - price;
      const roi = price > 0 ? (netEV / price) * 100 : null;

      return {
        ...row,
        totalEV,
        price,
        netEV,
        roi,
        breakdown: { round: roundEV, upset: upsetEV, blowout: blowoutEV },
      };
    });
  }, [pot, prices, upsetProbs, blowoutProbs]);

  const totalSpent = evData.reduce((a, r) => a + r.price, 0);
  const totalEVBought = evData.filter(r => r.price > 0).reduce((a, r) => a + r.totalEV, 0);
  const totalNetEV = evData.filter(r => r.price > 0).reduce((a, r) => a + r.netEV, 0);

  const getColor = (netEV, price) => {
    if (price === 0) return "rgba(255,255,255,0.3)";
    if (netEV > 0) return "#22c55e";
    if (netEV > -price * 0.15) return "#eab308";
    return "#ef4444";
  };

  const getBg = (netEV, price) => {
    if (price === 0) return "transparent";
    if (netEV > 0) return "rgba(34,197,94,0.05)";
    if (netEV > -price * 0.15) return "rgba(234,179,8,0.03)";
    return "rgba(239,68,68,0.03)";
  };

  const getVerdict = (roi, price) => {
    if (price === 0) return { text: "\u2014", color: "rgba(255,255,255,0.2)" };
    if (roi > 40) return { text: "\uD83D\uDD25 Steal", color: "#22c55e" };
    if (roi > 10) return { text: "\u2705 Good Value", color: "#4ade80" };
    if (roi > -10) return { text: "\u2796 Fair Price", color: "#eab308" };
    if (roi > -30) return { text: "\u26A0\uFE0F Overpay", color: "#f97316" };
    return { text: "\uD83D\uDEAB Way Overpaid", color: "#ef4444" };
  };

  const inputBaseStyle = {
    background: "rgba(255,255,255,0.04)",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: 6,
    color: "#e5e5e5",
    fontFamily: "'JetBrains Mono', 'DM Mono', monospace",
    fontWeight: 500,
    outline: "none",
    boxSizing: "border-box",
  };

  // Notable inversions to highlight
  const inversions = [
    { higher: "8", lower: "5", metric: "F4 rate", detail: "8s reach F4 at 3.8% vs 5s at 5.6%, but 8s win championships (0.6%) while no 5 seed ever has" },
    { higher: "11", lower: "10", metric: "Deep runs", detail: "11s beat 10s at S16 (16.9% vs 15.0%), E8 (6.3% vs 5.6%), and F4 (3.8% vs 0.6%)" },
    { higher: "9", lower: "8", metric: "R64 wins", detail: "9 seeds win R64 51.9% vs 8 seeds at 48.1%" },
    { higher: "15", lower: "14", metric: "S16 & E8", detail: "15s reach S16 at 2.5% vs 14s at 1.3%, and have an E8 appearance while 14s don't" },
  ];

  return (
    <div style={{
      minHeight: "100vh",
      background: "#060606",
      color: "#e5e5e5",
      fontFamily: "'DM Sans', 'Helvetica Neue', sans-serif",
    }}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet" />

      {/* Header */}
      <div style={{
        background: "linear-gradient(180deg, rgba(234,88,12,0.08) 0%, transparent 100%)",
        borderBottom: "1px solid rgba(234,88,12,0.12)",
        padding: "24px 24px 18px",
      }}>
        <div style={{ maxWidth: 920, margin: "0 auto" }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
            <span style={{ fontSize: 26 }}>{"\uD83C\uDFC0"}</span>
            <div>
              <h1 style={{
                margin: 0, fontSize: 22, fontWeight: 800,
                color: "#ea580c", letterSpacing: "-0.3px",
              }}>
                Calcutta EV Calculator
              </h1>
              <p style={{
                margin: "4px 0 0", fontSize: 11,
                color: "rgba(255,255,255,0.3)",
                fontFamily: "'JetBrains Mono', monospace",
                letterSpacing: 0.5,
              }}>
                VERIFIED DATA &middot; U OF ILLINOIS BRACKETODDS &middot; 1985&ndash;2025 (40 TOURNAMENTS)
              </p>
            </div>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 920, margin: "0 auto", padding: "20px 24px 48px" }}>

        {/* Tabs */}
        <div style={{
          display: "flex", gap: 0, marginBottom: 24,
          borderBottom: "1px solid rgba(255,255,255,0.06)",
        }}>
          {[
            { id: "calculator", label: "Calculator" },
            { id: "probabilities", label: "Verified Probabilities" },
            { id: "inversions", label: "Seed Inversions" },
            { id: "rules", label: "Pool Rules" },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: "10px 16px", background: "none", border: "none",
                borderBottom: activeTab === tab.id ? "2px solid #ea580c" : "2px solid transparent",
                color: activeTab === tab.id ? "#ea580c" : "rgba(255,255,255,0.35)",
                fontSize: 13, fontWeight: 600, cursor: "pointer",
                fontFamily: "'DM Sans', sans-serif",
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* ===== INVERSIONS TAB ===== */}
        {activeTab === "inversions" && (
          <div>
            <p style={{ fontSize: 14, color: "rgba(255,255,255,0.5)", marginTop: 0, marginBottom: 20, lineHeight: 1.6 }}>
              The data confirms that lower seeds sometimes outperform higher ones historically. These inversions are key to finding value at auction.
            </p>
            <div style={{ display: "grid", gap: 14 }}>
              {inversions.map((inv, i) => (
                <div key={i} style={{
                  padding: "16px 20px",
                  background: "rgba(234,88,12,0.04)",
                  border: "1px solid rgba(234,88,12,0.12)",
                  borderRadius: 10,
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                    <span style={{
                      fontSize: 11, fontWeight: 700, color: "#ea580c",
                      padding: "3px 8px", background: "rgba(234,88,12,0.15)",
                      borderRadius: 4, fontFamily: "'JetBrains Mono', monospace",
                    }}>
                      #{inv.higher} {">"} #{inv.lower}
                    </span>
                    <span style={{ fontSize: 13, fontWeight: 600, color: "rgba(255,255,255,0.7)" }}>
                      {inv.metric}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: 13, color: "rgba(255,255,255,0.45)", lineHeight: 1.5 }}>
                    {inv.detail}
                  </p>
                </div>
              ))}
            </div>
            <div style={{
              marginTop: 20, padding: "12px 16px",
              background: "rgba(255,255,255,0.02)", borderRadius: 8,
              fontSize: 12, color: "rgba(255,255,255,0.3)", lineHeight: 1.6,
              border: "1px solid rgba(255,255,255,0.05)",
            }}>
              <strong style={{ color: "rgba(255,255,255,0.5)" }}>Auction implication:</strong> People intuitively overpay for 5-seeds and underpay for 8s and 11s. The 8/9 line is especially undervalued &mdash; 8-seeds have championship upside that 5s, 6s, and 7s historically lack.
            </div>
          </div>
        )}

        {/* ===== RULES TAB ===== */}
        {activeTab === "rules" && (
          <div style={{
            background: "rgba(255,255,255,0.02)",
            border: "1px solid rgba(255,255,255,0.06)",
            borderRadius: 12, padding: 28,
            lineHeight: 1.75, fontSize: 14,
            color: "rgba(255,255,255,0.65)",
          }}>
            <h3 style={{ color: "#ea580c", marginTop: 0, fontSize: 17, fontWeight: 700 }}>Payout Structure</h3>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, margin: "16px 0 24px" }}>
              {[
                { label: "Champion", pct: "32%", icon: "\uD83C\uDFC6" },
                { label: "Runner-Up", pct: "16%", icon: "\uD83E\uDD48" },
                { label: "Final Four Losers", pct: "8% each", icon: "\uD83C\uDFDF\uFE0F" },
                { label: "Elite 8 Losers", pct: "4% each", icon: "\u2B50" },
                { label: "Sweet 16 Losers", pct: "2% each", icon: "\uD83D\uDCCB" },
                { label: "R64 / R32", pct: "No payout", icon: "\u274C" },
              ].map(p => (
                <div key={p.label} style={{
                  display: "flex", alignItems: "center", gap: 10,
                  padding: "10px 14px",
                  background: "rgba(255,255,255,0.03)",
                  borderRadius: 8, border: "1px solid rgba(255,255,255,0.05)",
                }}>
                  <span style={{ fontSize: 18 }}>{p.icon}</span>
                  <div>
                    <div style={{ fontWeight: 600, color: "#e5e5e5", fontSize: 13 }}>{p.label}</div>
                    <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)", fontFamily: "'JetBrains Mono', monospace" }}>{p.pct}</div>
                  </div>
                </div>
              ))}
            </div>

            <h3 style={{ color: "#ea580c", fontSize: 17, fontWeight: 700 }}>Bonus Payouts</h3>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, margin: "16px 0 24px" }}>
              <div style={{ padding: "14px 16px", background: "rgba(234,88,12,0.06)", borderRadius: 8, border: "1px solid rgba(234,88,12,0.12)" }}>
                <div style={{ fontWeight: 700, color: "#ea580c", fontSize: 14, marginBottom: 4 }}>{"\uD83C\uDFAF"} Upset Bonus &mdash; 2%</div>
                <div style={{ fontSize: 13, color: "rgba(255,255,255,0.5)" }}>Highest seed to win in Round 1. Split if same seed wins multiple games.</div>
              </div>
              <div style={{ padding: "14px 16px", background: "rgba(234,88,12,0.06)", borderRadius: 8, border: "1px solid rgba(234,88,12,0.12)" }}>
                <div style={{ fontWeight: 700, color: "#ea580c", fontSize: 14, marginBottom: 4 }}>{"\uD83D\uDC80"} Blowout Bonus &mdash; 2%</div>
                <div style={{ fontSize: 13, color: "rgba(255,255,255,0.5)" }}>Team that loses by the most points in Round 1.</div>
              </div>
            </div>

            <h3 style={{ color: "#ea580c", fontSize: 17, fontWeight: 700 }}>Special Rules</h3>
            <p><strong style={{ color: "#e5e5e5" }}>13&ndash;16 Bundle:</strong> Seeds 13, 14, 15, and 16 are auctioned together as one lot. Buying the bundle gives you all 16 teams across those four seeds.</p>

            <div style={{
              marginTop: 16, padding: "12px 16px",
              background: "rgba(255,255,255,0.03)", borderRadius: 8,
              fontSize: 12, color: "rgba(255,255,255,0.35)",
              fontFamily: "'JetBrains Mono', monospace",
            }}>
              Pot allocation: 8x2% + 4x4% + 2x8% + 16% + 32% + 2% + 2% = 100% {"\u2713"}
            </div>
          </div>
        )}

        {/* ===== PROBABILITIES TAB ===== */}
        {activeTab === "probabilities" && (
          <div>
            <div style={{
              marginBottom: 16, padding: "10px 14px",
              background: "rgba(34,197,94,0.06)", borderRadius: 8,
              border: "1px solid rgba(34,197,94,0.12)",
              fontSize: 12, color: "rgba(255,255,255,0.5)",
            }}>
              {"\u2705"} <strong>Verified source:</strong> University of Illinois BracketOdds &mdash; 1985 to 2025, 40 tournaments, 160 teams per seed. Per-team probability of reaching each round.
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, fontFamily: "'JetBrains Mono', monospace" }}>
                <thead>
                  <tr>
                    {["Seed", "Win R64", "Sweet 16", "Elite 8", "Final 4", "Title Game", "Champion"].map(h => (
                      <th key={h} style={{
                        padding: "10px 8px", textAlign: h === "Seed" ? "left" : "center",
                        color: "rgba(255,255,255,0.3)", fontWeight: 500,
                        borderBottom: "1px solid rgba(255,255,255,0.08)",
                        fontSize: 10, textTransform: "uppercase", letterSpacing: 0.8,
                      }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(VERIFIED_PROBS).map(([seed, p]) => {
                    const vals = [p.r32, p.s16, p.e8, p.f4, p.champ, p.win];
                    // Highlight inversions
                    const seedNum = parseInt(seed);
                    const isInversion = [8, 11, 15].includes(seedNum);

                    return (
                      <tr key={seed} style={{
                        borderBottom: "1px solid rgba(255,255,255,0.04)",
                        background: isInversion ? "rgba(234,88,12,0.03)" : "transparent",
                      }}>
                        <td style={{
                          padding: "8px", fontWeight: 700, fontSize: 13,
                          color: isInversion ? "#ea580c" : "#ea580c",
                          fontFamily: "'DM Sans', sans-serif",
                        }}>
                          #{seed}
                          {isInversion && <span style={{ fontSize: 9, marginLeft: 4, color: "rgba(234,88,12,0.6)" }}>{"\u25B2"}</span>}
                        </td>
                        {vals.map((v, i) => (
                          <td key={i} style={{
                            padding: "8px", textAlign: "center",
                            color: `rgba(255,255,255,${Math.max(0.25, Math.min(1, v * 2.5))})`,
                            fontWeight: v > 0.1 ? 500 : 400,
                          }}>
                            {formatPct(v * 100)}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div style={{
              marginTop: 14, fontSize: 11, color: "rgba(255,255,255,0.25)",
              fontFamily: "'JetBrains Mono', monospace",
            }}>
              {"\u25B2"} = seeds that outperform adjacent higher seeds (see Inversions tab)
            </div>
          </div>
        )}

        {/* ===== CALCULATOR TAB ===== */}
        {activeTab === "calculator" && (
          <>
            {/* Pot Input */}
            <div style={{
              display: "flex", alignItems: "center", gap: 16,
              marginBottom: 24, padding: "16px 20px",
              background: "rgba(255,255,255,0.02)",
              border: "1px solid rgba(255,255,255,0.06)", borderRadius: 10,
              flexWrap: "wrap",
            }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: "rgba(255,255,255,0.5)", whiteSpace: "nowrap" }}>Total Pot</label>
              <div style={{ position: "relative", width: 160 }}>
                <span style={{
                  position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)",
                  color: "rgba(255,255,255,0.3)", fontSize: 16, fontWeight: 600,
                }}>$</span>
                <input
                  type="number" value={pot}
                  onChange={e => setPot(Number(e.target.value))}
                  style={{
                    ...inputBaseStyle, width: "100%",
                    padding: "10px 14px 10px 28px", fontSize: 18, fontWeight: 600,
                  }}
                />
              </div>
              <div style={{ flex: 1 }} />
              <div style={{
                fontSize: 12, color: "rgba(255,255,255,0.25)",
                fontFamily: "'JetBrains Mono', monospace", textAlign: "right",
              }}>
                Champ: <span style={{ color: "#ea580c" }}>{formatDollar(pot * 0.32)}</span>
                {" \u00B7 "}Runner-up: <span style={{ color: "rgba(255,255,255,0.5)" }}>{formatDollar(pot * 0.16)}</span>
                {" \u00B7 "}F4: <span style={{ color: "rgba(255,255,255,0.4)" }}>{formatDollar(pot * 0.08)}</span>
              </div>
            </div>

            {/* Main Table */}
            <div style={{
              background: "rgba(255,255,255,0.015)",
              border: "1px solid rgba(255,255,255,0.06)",
              borderRadius: 12, overflow: "hidden",
            }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
                    {[
                      { l: "Seed", a: "left" },
                      { l: "Teams", a: "center", w: 55 },
                      { l: "Exp. Value", a: "center" },
                      { l: "Auction $", a: "center", w: 120 },
                      { l: "Net EV", a: "center" },
                      { l: "ROI", a: "center", w: 65 },
                      { l: "Verdict", a: "center", w: 135 },
                    ].map(h => (
                      <th key={h.l} style={{
                        padding: "12px 14px", textAlign: h.a,
                        fontSize: 10, color: "rgba(255,255,255,0.3)",
                        textTransform: "uppercase", letterSpacing: 1,
                        fontWeight: 600, width: h.w || "auto",
                      }}>{h.l}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {evData.map((row, rowIdx) => {
                    const verdict = getVerdict(row.roi, row.price);
                    const isBundle = row.id === "13-16";
                    const isExpanded = expandedRow === row.id;
                    const hasPrice = row.price > 0;

                    // Check for inversions (this row's EV > previous row's EV)
                    const prevEV = rowIdx > 0 ? evData[rowIdx - 1].totalEV : Infinity;
                    const isInversion = rowIdx > 0 && row.totalEV > prevEV && !isBundle;

                    return [
                      <tr
                        key={row.id}
                        onClick={() => setExpandedRow(isExpanded ? null : row.id)}
                        style={{
                          borderBottom: isExpanded ? "none" : "1px solid rgba(255,255,255,0.04)",
                          background: getBg(row.netEV, row.price),
                          cursor: "pointer", transition: "background 0.15s",
                        }}
                      >
                        <td style={{ padding: "11px 14px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <span style={{
                              display: "inline-flex", alignItems: "center", justifyContent: "center",
                              minWidth: isBundle ? "auto" : 34, height: 34,
                              padding: isBundle ? "0 10px" : 0, borderRadius: 7,
                              background: isBundle ? "rgba(234,88,12,0.15)" : "rgba(234,88,12,0.08)",
                              border: `1px solid ${isBundle ? "rgba(234,88,12,0.3)" : "rgba(234,88,12,0.15)"}`,
                              fontWeight: 700, fontSize: isBundle ? 12 : 14,
                              color: "#ea580c", fontFamily: "'DM Sans', sans-serif",
                            }}>
                              {isBundle ? "13\u201316" : row.seeds[0]}
                            </span>
                            {isInversion && (
                              <span style={{
                                fontSize: 9, color: "#22c55e", fontWeight: 700,
                                padding: "2px 5px", background: "rgba(34,197,94,0.1)",
                                borderRadius: 3, fontFamily: "'JetBrains Mono', monospace",
                              }}>{"\u25B2"}INV</span>
                            )}
                            <span style={{
                              fontSize: 10, color: "rgba(255,255,255,0.2)",
                              transform: `rotate(${isExpanded ? 90 : 0}deg)`,
                              transition: "transform 0.15s",
                            }}>{"\u25B6"}</span>
                          </div>
                        </td>
                        <td style={{
                          padding: "11px 6px", textAlign: "center", fontSize: 12,
                          fontFamily: "'JetBrains Mono', monospace", color: "rgba(255,255,255,0.35)",
                        }}>
                          {row.teams}
                        </td>
                        <td style={{
                          padding: "11px 14px", textAlign: "center",
                          fontFamily: "'JetBrains Mono', monospace",
                          fontSize: 14, fontWeight: 600, color: "rgba(255,255,255,0.7)",
                        }}>
                          {formatDollar(row.totalEV)}
                        </td>
                        <td style={{ padding: "11px 6px", textAlign: "center" }}
                          onClick={e => e.stopPropagation()}
                        >
                          <div style={{ position: "relative", display: "inline-block" }}>
                            <span style={{
                              position: "absolute", left: 10, top: "50%",
                              transform: "translateY(-50%)",
                              color: "rgba(255,255,255,0.2)", fontSize: 14,
                              pointerEvents: "none",
                            }}>$</span>
                            <input
                              type="number" placeholder="0"
                              value={prices[row.id]}
                              onChange={e => setPrices(p => ({ ...p, [row.id]: e.target.value }))}
                              style={{
                                ...inputBaseStyle, width: 100,
                                padding: "8px 10px 8px 24px",
                                fontSize: 14, textAlign: "right",
                              }}
                            />
                          </div>
                        </td>
                        <td style={{
                          padding: "11px 14px", textAlign: "center",
                          fontFamily: "'JetBrains Mono', monospace",
                          fontSize: 14, fontWeight: 700,
                          color: hasPrice ? getColor(row.netEV, row.price) : "rgba(255,255,255,0.2)",
                        }}>
                          {hasPrice ? formatSignedDollar(row.netEV) : "\u2014"}
                        </td>
                        <td style={{
                          padding: "11px 14px", textAlign: "center",
                          fontFamily: "'JetBrains Mono', monospace",
                          fontSize: 12, fontWeight: 600,
                          color: hasPrice ? getColor(row.netEV, row.price) : "rgba(255,255,255,0.2)",
                        }}>
                          {row.roi !== null ? `${row.roi >= 0 ? "+" : ""}${row.roi.toFixed(0)}%` : "\u2014"}
                        </td>
                        <td style={{
                          padding: "11px 14px", textAlign: "center",
                          fontSize: 12, fontWeight: 600, color: verdict.color,
                        }}>
                          {verdict.text}
                        </td>
                      </tr>,

                      isExpanded && (
                        <tr key={`${row.id}-detail`} style={{
                          borderBottom: "1px solid rgba(255,255,255,0.04)",
                          background: "rgba(255,255,255,0.02)",
                        }}>
                          <td colSpan={7} style={{ padding: "4px 14px 16px 58px" }}>
                            <div style={{
                              display: "grid", gridTemplateColumns: "repeat(3, 1fr)",
                              gap: 10, maxWidth: 540,
                            }}>
                              {[
                                { label: "Round Payouts", value: row.breakdown.round, desc: "S16 through Champion", verified: true },
                                { label: "Upset Bonus EV", value: row.breakdown.upset, desc: "Highest seed R1 win", verified: true },
                                { label: "Blowout Bonus EV", value: row.breakdown.blowout, desc: "Biggest R1 loss margin", verified: false },
                              ].map(b => (
                                <div key={b.label} style={{
                                  padding: "10px 12px",
                                  background: "rgba(255,255,255,0.03)",
                                  borderRadius: 8, border: "1px solid rgba(255,255,255,0.05)",
                                }}>
                                  <div style={{
                                    fontSize: 10, color: "rgba(255,255,255,0.3)",
                                    textTransform: "uppercase", letterSpacing: 0.8,
                                    marginBottom: 4, fontWeight: 600,
                                    display: "flex", alignItems: "center", gap: 4,
                                  }}>
                                    {b.label}
                                    {!b.verified && <span style={{ color: "rgba(234,179,8,0.6)", fontSize: 8 }}>{"\u25CF"} EST</span>}
                                  </div>
                                  <div style={{
                                    fontSize: 16, fontWeight: 700,
                                    fontFamily: "'JetBrains Mono', monospace",
                                    color: b.value > 0.5 ? "#ea580c" : "rgba(255,255,255,0.4)",
                                  }}>
                                    {formatDollar(b.value)}
                                  </div>
                                  <div style={{ fontSize: 10, color: "rgba(255,255,255,0.2)", marginTop: 2 }}>
                                    {b.desc}
                                  </div>
                                </div>
                              ))}
                            </div>
                            {isBundle && (
                              <div style={{
                                marginTop: 10, fontSize: 11,
                                color: "rgba(255,255,255,0.3)", fontStyle: "italic",
                              }}>
                                Bundle includes seeds 13&ndash;16 across all regions. Strong upset &amp; blowout bonus value. Only 1 Sweet 16 appearance by a 15 seed (Saint Peter's 2022) and 6 by 13 seeds provide minimal round payout upside.
                              </div>
                            )}
                          </td>
                        </tr>
                      ),
                    ];
                  })}
                </tbody>
              </table>
            </div>

            {/* Summary Cards */}
            {evData.some(r => r.price > 0) && (
              <div style={{
                marginTop: 20, display: "grid",
                gridTemplateColumns: "1fr 1fr 1fr", gap: 14,
              }}>
                {[
                  { label: "Total Spent", value: formatDollar(totalSpent), color: "rgba(255,255,255,0.7)" },
                  { label: "Expected Payout", value: formatDollar(totalEVBought), color: "#ea580c" },
                  { label: "Net EV (Portfolio)", value: formatSignedDollar(totalNetEV), color: totalNetEV >= 0 ? "#22c55e" : "#ef4444" },
                ].map(s => (
                  <div key={s.label} style={{
                    background: "rgba(255,255,255,0.02)",
                    border: "1px solid rgba(255,255,255,0.06)",
                    borderRadius: 10, padding: "14px 18px", textAlign: "center",
                  }}>
                    <div style={{
                      fontSize: 10, color: "rgba(255,255,255,0.3)",
                      textTransform: "uppercase", letterSpacing: 1,
                      marginBottom: 6, fontWeight: 600,
                    }}>{s.label}</div>
                    <div style={{
                      fontSize: 22, fontWeight: 700,
                      fontFamily: "'JetBrains Mono', monospace", color: s.color,
                    }}>{s.value}</div>
                  </div>
                ))}
              </div>
            )}

            {/* Source & Notes */}
            <div style={{
              marginTop: 20, padding: "12px 16px",
              background: "rgba(255,255,255,0.02)",
              border: "1px solid rgba(255,255,255,0.05)",
              borderRadius: 8, fontSize: 11,
              color: "rgba(255,255,255,0.3)", lineHeight: 1.7,
            }}>
              <div><strong style={{ color: "rgba(255,255,255,0.5)" }}>{"\u2705"} Verified:</strong> Round advancement probabilities from bracketodds.cs.illinois.edu (1985&ndash;2025, 40 tournaments, 160 teams/seed)</div>
              <div><strong style={{ color: "rgba(234,179,8,0.6)" }}>{"\u25CF"} Estimated:</strong> Blowout loss bonus probabilities (no verified per-seed source available &mdash; uses informed estimates)</div>
              <div style={{ marginTop: 4 }}><strong style={{ color: "rgba(255,255,255,0.5)" }}>{"\uD83D\uDCA1"} Tip:</strong> Click any row for breakdown. Green <span style={{ color: "#22c55e" }}>{"\u25B2"}INV</span> badges mark seeds whose EV exceeds the seed above them.</div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
