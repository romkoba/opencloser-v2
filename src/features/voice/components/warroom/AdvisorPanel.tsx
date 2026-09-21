// ============================================================
// AdvisorPanel — Deterministic Sales Advisor HUD
// Renders top-3 next-best action cards, talk-ratio HUD,
// stage & qualification indicators, at-risk banner, and framework citations.
// ============================================================

import { memo, useRef, useEffect } from "react";
import {
  AlertTriangle,
  Flame,
  Layers,
  Sparkles,
  BookOpen,
  Volume2,
} from "lucide-react";
import type { AdvisorReadout, AdvisorAction } from "../../lib/advisor/types";
import { type TalkRatio, talkRatioHint } from "../../lib/talk-ratio";

interface AdvisorPanelProps {
  readout: AdvisorReadout | null;
  talkRatio: TalkRatio | null;
  onSelectScript?: (script: string) => void;
}

const STAGE_LABELS: Record<string, string> = {
  opening: "Opening & Contract",
  discovery: "Discovery (Situation & Problem)",
  diagnosis: "Diagnosis (Implication & Pain)",
  vision: "Vision (Need-Payoff)",
  proposal: "Proposal & Scope",
  objection: "Objection Resolution",
  close: "Closing & Commitment",
};

const ACTION_KIND_STYLES: Record<AdvisorAction["kind"], { bg: string; text: string; border: string }> = {
  handle_objection: { bg: "bg-red-500/10", text: "text-red-400", border: "border-red-500/30" },
  slow_down: { bg: "bg-amber-500/10", text: "text-amber-400", border: "border-amber-500/30" },
  disqualify: { bg: "bg-purple-500/10", text: "text-purple-400", border: "border-purple-500/30" },
  make_commitment_ask: { bg: "bg-blue-500/10", text: "text-blue-400", border: "border-blue-500/30" },
  book_next_step: { bg: "bg-emerald-500/10", text: "text-emerald-400", border: "border-emerald-500/30" },
  advance_stage: { bg: "bg-cyan-500/10", text: "text-cyan-400", border: "border-cyan-500/30" },
  ask_question: { bg: "bg-indigo-500/10", text: "text-indigo-400", border: "border-indigo-500/30" },
  de_risk: { bg: "bg-teal-500/10", text: "text-teal-400", border: "border-teal-500/30" },
};

export const AdvisorPanel = memo(function AdvisorPanel({
  readout,
  talkRatio,
  onSelectScript,
}: AdvisorPanelProps) {
  const topActionRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll to top action if it's an objection handler
  useEffect(() => {
    if (readout?.actions?.[0]?.kind === "handle_objection") {
      topActionRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [readout?.actions]);

  if (!readout) {
    return (
      <div className="p-5 text-center text-gray-500 text-xs font-mono">
        Waiting for conversation turns to initialize Sales Advisor...
      </div>
    );
  }

  const { stage, stageConfidence, actions, health, qualification, missing } = readout;
  const isAtRisk = health.label === "at_risk";
  const ratioHint = talkRatio ? talkRatioHint(talkRatio) : null;
  const agentRatioPct = talkRatio ? Math.round(talkRatio.ratio * 100) : 0;
  const prospectRatioPct = 100 - agentRatioPct;

  return (
    <div className="flex flex-col gap-4 p-4 text-white">
      {/* ── At-Risk Banner ── */}
      {isAtRisk && (
        <div className="p-3.5 bg-red-500/15 border border-red-500/30 rounded-2xl flex items-start gap-2.5 animate-pulse">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <div>
            <div className="text-[11px] font-bold text-red-300 uppercase tracking-wider">
              Deal Health: At Risk
            </div>
            <p className="text-[11px] text-red-200/90 mt-0.5 leading-relaxed">
              {health.monologueRisk > 0.6
                ? "Talk ratio is unbalanced (monologue detected). Slow down and ask open questions."
                : `${health.openObjectionCount} open objection(s) unaddressed. Handle blockers before attempting to close.`}
            </p>
          </div>
        </div>
      )}

      {/* ── Talk Ratio HUD ── */}
      {talkRatio && (
        <div className="p-3.5 bg-white/[0.03] border border-white/[0.06] rounded-2xl">
          <div className="flex items-center justify-between text-[10px] font-mono text-gray-400 mb-2">
            <span className="font-semibold uppercase tracking-wider flex items-center gap-1.5">
              <Volume2 className="w-3 h-3 text-cyan-400" />
              Talk Ratio
            </span>
            <span className="font-bold tabular-nums">
              {agentRatioPct}% You / {prospectRatioPct}% Prospect
            </span>
          </div>
          {/* Progress bar */}
          <div className="h-2 w-full bg-white/[0.06] rounded-full overflow-hidden flex">
            <div
              className={`h-full transition-all duration-500 ${
                talkRatio.monologueRisk ? "bg-red-500" : "bg-cyan-500"
              }`}
              style={{ width: `${agentRatioPct}%` }}
            />
            <div
              className="h-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${prospectRatioPct}%` }}
            />
          </div>
          {ratioHint && (
            <p className="text-[10px] text-cyan-200/80 mt-2 font-sans leading-tight">
              💡 {ratioHint}
            </p>
          )}
        </div>
      )}

      {/* ── Stage & MEDDPICC Mini Meter ── */}
      <div className="grid grid-cols-2 gap-2">
        <div className="p-3 bg-white/[0.03] border border-white/[0.06] rounded-xl">
          <div className="text-[9px] font-mono uppercase tracking-widest text-gray-400 font-semibold">
            Stage
          </div>
          <div className="text-[11px] font-bold text-white mt-1 capitalize flex items-center gap-1">
            <Layers className="w-3 h-3 text-indigo-400" />
            {STAGE_LABELS[stage] || stage}
          </div>
          <div className="text-[9px] font-mono text-gray-400 mt-0.5">
            Conf: {Math.round(stageConfidence * 100)}%
          </div>
        </div>

        <div className="p-3 bg-white/[0.03] border border-white/[0.06] rounded-xl">
          <div className="text-[9px] font-mono uppercase tracking-widest text-gray-400 font-semibold">
            MEDDPICC Score
          </div>
          <div className="text-[11px] font-bold text-emerald-400 mt-1 flex items-center gap-1">
            <Flame className="w-3 h-3 text-emerald-400" />
            {Math.round(qualification.total * 100)}%
          </div>
          <div className="text-[9px] font-mono text-gray-400 mt-0.5 capitalize">
            {health.label.replace("_", " ")}
          </div>
        </div>
      </div>

      {/* ── Top-3 Action Cards ── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-[10px] font-mono text-gray-400 uppercase tracking-widest font-bold px-1">
          <span className="flex items-center gap-1.5 text-gray-300">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Next-Best Actions
          </span>
          <span>Top {actions.length}</span>
        </div>

        {actions.length === 0 ? (
          <div className="p-4 bg-white/[0.02] border border-white/[0.05] rounded-xl text-center text-gray-500 text-xs font-mono">
            No active recommendations for current state.
          </div>
        ) : (
          actions.map((action, idx) => {
            const style = ACTION_KIND_STYLES[action.kind] || {
              bg: "bg-white/5",
              text: "text-gray-300",
              border: "border-white/10",
            };
            const isTop = idx === 0;

            return (
              <div
                key={`${action.kind}-${idx}`}
                ref={isTop ? topActionRef : null}
                className={`p-3.5 rounded-2xl border transition-all ${
                  isTop
                    ? `${style.bg} ${style.border} shadow-[0_4px_20px_rgba(0,0,0,0.4)] ring-1 ring-white/10`
                    : "bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.04]"
                }`}
              >
                {/* Header: Kind & Framework */}
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span
                    className={`text-[9px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${style.bg} ${style.text} border ${style.border}`}
                  >
                    #{idx + 1} {action.kind.replace(/_/g, " ")}
                  </span>
                  {action.framework && (
                    <span className="text-[9px] font-mono text-gray-400 truncate max-w-[130px] flex items-center gap-1">
                      <BookOpen className="w-2.5 h-2.5 shrink-0 text-gray-400" />
                      {action.framework}
                    </span>
                  )}
                </div>

                {/* Headline */}
                <h4 className="text-[12px] font-bold text-white leading-snug mb-1.5">
                  {action.headline}
                </h4>

                {/* Why / Rationale */}
                <p className="text-[11px] text-gray-400 leading-relaxed mb-2.5">
                  {action.rationale}
                </p>

                {/* Script Box (Monospace) */}
                {action.script && (
                  <div className="mb-2.5">
                    <div className="text-[9px] font-mono uppercase tracking-widest text-emerald-400 font-bold mb-1 flex items-center justify-between">
                      <span>Say this:</span>
                      {onSelectScript && (
                        <button
                          onClick={() => onSelectScript(action.script!)}
                          className="text-[9px] text-gray-400 hover:text-emerald-300 underline"
                        >
                          use script
                        </button>
                      )}
                    </div>
                    <div className="p-2.5 bg-black/60 border border-emerald-500/20 rounded-xl text-emerald-300 font-mono text-[11px] leading-relaxed select-text whitespace-pre-wrap">
                      "{action.script}"
                    </div>
                  </div>
                )}

                {/* Sources & Meters Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.04] text-[9px] font-mono text-gray-400">
                  {action.sources && action.sources.length > 0 ? (
                    <span className="text-gray-400 truncate max-w-[140px]">
                      KB: {action.sources.map((s) => s.id).join(", ")}
                    </span>
                  ) : (
                    <span className="text-gray-600">Deterministic</span>
                  )}

                  <div className="flex items-center gap-2 ml-auto">
                    <span title="Confidence">
                      Conf: {Math.round(action.confidence * 100)}%
                    </span>
                    <span
                      title="Urgency"
                      className={
                        action.urgency >= 0.8
                          ? "text-red-400 font-bold"
                          : action.urgency >= 0.5
                          ? "text-amber-400"
                          : "text-gray-400"
                      }
                    >
                      Urg: {Math.round(action.urgency * 100)}%
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* ── Missing Signals Gap Analysis ── */}
      {missing.length > 0 && (
        <div className="p-3 bg-white/[0.02] border border-white/[0.05] rounded-xl">
          <div className="text-[9px] font-mono text-gray-400 uppercase tracking-wider font-semibold mb-1.5">
            Missing Expected Signals (Stage Gaps):
          </div>
          <div className="flex flex-wrap gap-1.5">
            {missing.map((sig) => (
              <span
                key={sig}
                className="text-[9px] font-mono bg-white/[0.04] border border-white/[0.08] text-amber-300/80 px-2 py-0.5 rounded-md"
              >
                ? {sig.replace(/_/g, " ")}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
});
