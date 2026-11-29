# Competitive position and falsifiable evaluation

## Independent conclusion: no demonstrated winning advantage yet

Encircle is not merely a photo app. Its current official product materials describe fully offline field capture with later cloud sync, photos/video/360 imagery, room-organized notes, floor plans, moisture and drying logs, contents inventories, reports, and AI-assisted video/note workflows. Its help center documents selective photo/video ZIP exports. This overlaps directly with most of ClaimKit's current feature list.

Sources checked 2026-11-28:
- Encircle product page: https://www.getencircle.com/ — offline capture, sync, field documentation and AI scope workflow.
- Field documentation: https://www.getencircle.com/solutions/field-documentation/ — photos, video, 360°, notes, readings, offline operation and AI video summaries.
- Help: https://help.encircleapp.com/hc/en-us/articles/360051960451-Exporting-Images-and-Media — selective media export to ZIP.
- Help: https://help.encircleapp.com/hc/en-us/articles/360051926292-The-Claim-Inbox-Web-App — claims workspace, collaboration and activity.
- Reports: https://www.getencircle.com/solutions/reports/ — reporting, selective content and stakeholder handoff.

Therefore, “offline evidence capture + AI + export” is not a credible differentiator by itself. ClaimKit should not claim Encircle lacks offline support or export.

## Narrow hypothesis worth testing

ClaimKit's plausible difference is a resident-controlled, no-account, browser-local evidence handoff rather than a professional restoration-team system. The user can keep originals in browser storage, separate their own statements from AI drafts, and export a portable package without enabling sync. However, the available public sources do not establish whether Encircle is unsuitable for individual homeowners, whether homeowners prefer a no-account workflow, or whether this difference changes outcomes. No user research or competitor hands-on test has been performed.

A potentially more defensible product direction is a household-side “evidence handoff” tool that is intentionally not a restoration workflow: immediate resident notes, original-file preservation, a transparent local/cloud boundary, and a selective export for whichever adjuster, contractor or advisor the resident chooses. Do not add floor plans, moisture calculations, estimating or claim adjudication to chase Encircle's feature breadth.

## Falsification benchmark

Compare ClaimKit, Encircle and a general-purpose multimodal assistant using identical staged sample files, permissions and task instructions. Do not use real claims or PII.

- 8–12 consenting participants, randomized product/task order.
- Each participant documents one staged water-damage scenario using 10 synthetic/staged photos and 5 factual notes.
- Conditions: connected and disconnected capture; export/handoff; restore/reopen; correct one description; remove one item.
- Record app version/date, device, browser, connectivity, account tier, storage permission, and all permissions.
- Outcomes: task completion, elapsed time, missing originals, byte/hash mismatches, factual fidelity, unsupported AI assertions, export usability, privacy comprehension and trust calibration.
- Two independent reviewers score each generated statement against the source. Any invented cause, brand/model, value, liability, coverage or payout is a critical failure.
- For ClaimKit, inspect network traffic and IndexedDB. Verify no network transmission of evidence before explicit cloud AI consent and that only disclosed text fields are sent afterward.
- Publish all denominators, raw rubric, exclusions and failures. Small pilots are descriptive, not statistically conclusive.

## Go / no-go

**No-go for claiming a likely winner today.** Proceed only as a prototype hypothesis. No-go if the resident-first use case does not outperform or materially complement existing tools on at least one user-valued outcome, or if offline evidence integrity is weaker than competitor workflows. If the experiment does not establish a meaningful gap, position ClaimKit as a narrow open-source resident-side export utility rather than a claims platform.
