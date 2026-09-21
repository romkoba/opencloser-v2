# Sales playbooks

Drop a `<productId>.json` here to override the default question bank in
`hardening/frontend/advisor/playbook.ts` for a specific product / offer.

## Schema (v1)

```jsonc
{
  "id": "<productId>",              // e.g. "innie-pro"
  "version": 1,
  "updated_at": "YYYY-MM-DD",
  "language_primary": "uk" | "en",
  "entries": {
    "opening":   [ /* PlaybookEntry[] */ ],
    "discovery": [ /* ... */ ],
    "diagnosis": [ /* ... */ ],
    "vision":    [ /* ... */ ],
    "proposal":  [ /* ... */ ],
    "objection": [ /* ... */ ],
    "close":     [ /* ... */ ]
  }
}
```

Each `PlaybookEntry`:

```jsonc
{
  "headline_uk": "…",
  "headline_en": "…",
  "script_uk":   "… {price} …",
  "script_en":   "… {price} …",
  "framework":   "SPIN — Problem" // any named framework you can defend
}
```

## Placeholders you may use in `script_*`

| Placeholder | Filled by |
|---|---|
| `{price}` | KB `pricing.md` for `<productId>` |
| `{monthly_price}` | `pricing.md` / monthly |
| `{hour_cost}` | Company FAQ / talent cost |
| `{hours_saved}` | Case-study KB per `<productId>` |
| `{case_reference}` | KB `references.md` |
| `{measurable_outcome}` | KB `references.md` |
| `{differentiator}` | KB `competition.md` |
| `{inaction_cost}` | KB `roi.md` |
| `{next_step}` | Runtime, from `debrief.next_step.action` |
| `{date}` | Runtime, from `debrief.next_step.date` |
| `{kb_updated_at}` | Runtime, from KB row `updated_at` |
| `{pain}` | Runtime, from the most-recent pain signal |

**Every placeholder MUST resolve to a KB-sourced value before the script
is rendered to the rep.** The Copilot's numeric-claim guardrail rejects
scripts with unresolved placeholders — no fabricated ROI is allowed to
reach the rep, ever.

## Loader

`src/features/voice/lib/playbook-loader.ts` (to be added by implementor,
per `docs/SALES-ADVISOR.md` "Wire target"):

1. On WarRoom start, read `<productId>` from lead's ICP.
2. If `knowledge/playbooks/<productId>.json` exists, replace
   `DEFAULT_PLAYBOOK` entries stage-by-stage.
3. If missing, log a warning and use `DEFAULT_PLAYBOOK`.
