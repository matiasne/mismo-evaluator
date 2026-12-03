# MISMO file evaluator

Upload a MISMO 3.4 loan application (the URLA / Form 1003 export from Encompass, Byte, Calyx and similar) and have it checked before it is imported. Each check is a typed question answered by [Jev](https://docs.typesafe.ai), TypeSafe AI's System One model. The file goes on the left, the answer to every question on the right, and you can add your own questions.

## Run it

Needs Node.js 22 or newer and a TypeSafe API key.

```sh
npm install
cp .env.example .env.local   # then set TYPESAFE_API_KEY and ANTHROPIC_API_KEY
npm run dev                  # http://localhost:3000
```

"Try the sample" loads and evaluates `public/samples/sample-urla.xml`, a synthetic file with a few planted defects (a state spelled out, an employer with no name, a liability with no monthly payment, a co-borrower with no declarations, an asset linked to nobody).

## Appearance

The app opens in the light style, whatever the operating system's setting. The "Dark mode" switch in the header changes it, and the choice is remembered in this browser (localStorage only, nothing is sent to the server).

## Deploy to Vercel

Import the repository in Vercel (or run `vercel`), and set the `TYPESAFE_API_KEY` environment variable, and `ANTHROPIC_API_KEY` for the results summary and the Claude Haiku comparison. Optionally set `JEV_MODEL` (defaults to `jev-latest`). No other configuration is needed.

## How it works

1. The browser reads the XML (up to 4 MB) and shows a summary of what is in it.
2. For each section, the browser posts the XML and that section's questions to `POST /api/evaluate`.
3. The server parses the XML into compact JSON (`lib/mismo/parse.ts`): namespaces and empty nodes are dropped, relationships are kept, and SSNs are masked to their last four digits. Nothing is stored.
4. The server sends that state and the questions to Jev (`lib/jev.ts`).
5. Code turns each answer into a verdict (`lib/verdict.ts`):
   - True / false: the probability on the expected side must be at least 80% to pass; 50% to 80% is "review"; lower fails.
   - Choice and score: confidence under 60% is "review"; otherwise the answer is compared with the expected one, if the question has one.

Two blocks under the upload box show how long the last run took and what it cost. Cost is the reported tokens times the list prices in `lib/cost.ts`; update them if your pricing differs.

## Comparing with Claude Haiku

"Evaluate" runs the file through two engines at once, and the two tabs above the results switch between them. Each tab shows that engine's time and cost for the last run.

- **Jev** is the process described above ($0.042 per million input tokens, output free).
- **Claude Haiku** (`lib/haiku.ts`, `POST /api/evaluate-haiku`) gets the same masked state and the same questions, one request per section, and answers in the same shape, so the same verdict thresholds apply. It is Claude Haiku 5.5 at $0.10 per million input tokens and $0.50 per million output tokens; output includes the model's thinking.

Where the two reach different verdicts on a question, the row shows the other engine's verdict. The summary is written from Jev's answers. A section's "Run" button runs only the engine whose tab is open.

## Questions

The default questions are in `lib/questions.ts`, grouped by section. In the app you can switch a default off, and add, edit or delete your own. Your questions are saved in your browser (`localStorage`), not on a server, so they do not follow you to another browser.

## Checks

```sh
npm test          # parser and verdict tests
npm run lint
npm run typecheck
npm run build
```
