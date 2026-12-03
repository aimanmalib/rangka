# AI policy: Kiroween 2026 (read: 2026-11-16; re-read attempt 2026-11-21)

> Purpose: decide WHO may write the submission text and WHAT narration the video may use, from the official text, not from
> assumptions. The quotes below were read directly from kiroween.devpost.com on 16 Nov 2026 (rules, home, FAQs, resources, updates,
> forum) and recorded in the owner's pre-submission notes. On 21 Nov 2026 an automated re-read got HTTP 403 on `/rules`, `/` and
> `/details/faqs`; it was not bypassed. The owner re-reads the rules in a browser on the day of submitting (checklist in
> `docs/HANTAR.md`).

## Quotes

| # | Source (URL, date read) | Text (verbatim) | Effect |
|---|---|---|---|
| A1 | <https://kiroween.devpost.com/rules>, 16 Nov 2026 | "Insufficient use of Kiro will result in disqualification at the Judges' sole discretion" | Kiro must write the product code and the logs must show it; the write-up names each Kiro feature |
| A2 | <https://kiroween.devpost.com/rules>, 16 Nov 2026 | "automated AI-driven analysis" (judging may use it) | text must be exact and checkable against the repo |
| A3 | <https://kiroween.devpost.com/rules>, 16 Nov 2026 | Social Blitz is judged on "original thoughts vs AI writing" | the post is short, in the first person, and every fact in it has a source in the repository |
| A4 | <https://kiroween.devpost.com/rules>, 16 Nov 2026 | video "less than three (3) minutes", on YouTube, "publicly visible"; no third-party trademarks, music or copyrighted material without permission | video ≤ 2:50, no third-party music or logos |
| A5 | <https://kiroween.devpost.com/rules>, 16 Nov 2026 | "must disclose any other pre-existing code or work incorporated" | "Pre-existing code or work" field in `docs/HANTAR.md` |

**Not found:** a ban on AI-assisted submission text; a ban on synthetic voice in the video; a duty to label AI text (we disclose
anyway, in `docs/HANTAR.md` "Use of AI tools" and the README).

## Decisions

1. **Submission text (name, tagline, description, answers):** the agent writes it in full, from the repository's logs and measured
   numbers. Reason: no written ban (Not found), A2 asks for exactness, so every number has a source listed in `docs/HANTAR.md`.
2. **Video:** real screens and real recordings of the apps and of Kiro sessions only. Reason: A4, and the demo must show the
   product working.
3. **Narration:** the owner's cloned voice (ElevenLabs, English), declared on the end card and in "Use of AI tools". Reason: no ban
   found; the owner's general permission for a cloned voice is recorded in the house rules (benchmark of 15 Nov 2026).
4. **AI in the product:** none. Rangka does not call an AI model.
5. **Submitting:** the form is submitted when the owner gives the word.

Rollback: new official text that conflicts → re-read, update the quotes and the decisions, update `docs/HANTAR.md`.
