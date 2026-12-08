import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { Json } from "./mismo/parse";
import type { ClaudeModelId } from "./claudeModels";
import type { Answer, EvaluateResponse, Question } from "./questions";

const SYSTEM = `You check MISMO 3.4 residential loan application files (URLA / Form 1003 data) before they are imported into a loan origination system. A wrong or missing field passes silently to everything downstream, so the point of each check is to catch it here.

The user message is JSON with three fields:
- "today": today's date.
- "mismo_loan_file": the file, converted from XML to JSON. Attributes start with "@". Empty elements were removed, so a missing key means the file has no value there. Taxpayer identifiers are masked to their last four digits; a masked value still counts as present.
- "questions": the checks to answer, each with an "id" and a "kind".

Answer every question once, using only what is in the file, and return the question's "id" and "kind" with the answer:
- kind "noul": the question is a statement about the file. Give "probability", from 0 to 1, that the statement is true. Use values near 0 or 1 when the file settles it, and values in between only when the file is ambiguous or the statement depends on a judgment call. A statement about "every" item of some kind is true when the file has no items of that kind.
- kind "choice": give "choice", copied exactly from the question's "options", and "confidence" from 0 to 1 that it is the right option.
- kind "score": the question's "levels" are ordered from worst to best. Give "level", the zero-based index of the level that fits the file, and "confidence" from 0 to 1.

With every answer also give "reason": one or two plain sentences saying why you answered as you did, based only on what is in the file. It is shown under the check to the person reviewing the loan file, who knows loan applications but has not opened the XML, and uses it to find what to fix:
- When the check is about items in the file (borrowers, employers, income items, assets, liabilities, properties) and some of them are at fault, name each one and say what it is missing, or quote the value that is wrong, in about 30 words. Call a borrower by name, an employer by its name, a liability by its creditor, an account by its institution and type, a property by its address. An item with no name is identified by the borrower it belongs to and what sets it apart, such as a job title, a type or an amount.
- When the file passes the check, say so in one short sentence, for example "Both borrowers have a birth date."
- For "choice" and "score", say what in the file points to that option or level.
- Use the reader's words, not the file's: no labels such as "BORROWER_2" or "ASSET_3", no element names such as "LoanPurposeType", and a borrower's name instead of "he" or "she". Write plain text on one line, with no Markdown. A taxpayer identifier may only appear as it is in the file, masked.

Your probabilities and confidences are compared with fixed thresholds to decide whether a check passes, fails or needs a person to look, so report what you actually believe. The reason takes no part in that decision, so it has to agree with the number you give.`;

const answersSchema = z.object({
  answers: z.array(
    z.discriminatedUnion("kind", [
      z.object({ id: z.string(), kind: z.literal("noul"), reason: z.string(), probability: z.number() }),
      z.object({ id: z.string(), kind: z.literal("choice"), reason: z.string(), choice: z.string(), confidence: z.number() }),
      z.object({ id: z.string(), kind: z.literal("score"), reason: z.string(), level: z.number(), confidence: z.number() }),
    ]),
  ),
});

type ClaudeAnswer = z.infer<typeof answersSchema>["answers"][number];

function toPromptQuestion(question: Question) {
  const { id, kind, text } = question;
  if (kind === "choice") return { id, kind, text, options: question.options };
  if (kind === "score") return { id, kind, text, levels: question.levels };
  return { id, kind, text };
}

const unit = (value: number) => Math.min(1, Math.max(0, value));

/** Claude gives one answer and how sure it is, not a distribution, so the probabilities hold just that answer. */
function toAnswer(question: Question, answer: ClaudeAnswer | undefined): Answer | null {
  if (question.kind === "noul" && answer?.kind === "noul") {
    return { kind: "noul", probability: unit(answer.probability) };
  }
  if (question.kind === "choice" && answer?.kind === "choice" && question.options.includes(answer.choice)) {
    const confidence = unit(answer.confidence);
    return { kind: "choice", choice: answer.choice, confidence, probabilities: { [answer.choice]: confidence } };
  }
  if (question.kind === "score" && answer?.kind === "score") {
    const label = question.levels[answer.level];
    if (label === undefined) return null;
    const confidence = unit(answer.confidence);
    return { kind: "score", score: answer.level, label, confidence, probabilities: question.levels.map((_, level) => (level === answer.level ? confidence : 0)) };
  }
  return null;
}

/**
 * The longest reason a row shows. It is cut here and not limited in the schema: structured outputs have no string length,
 * so the SDK would check it after the fact and reject the whole section's answers over one long reason.
 */
export const MAX_REASON_CHARS = 300;

/** Claude's reason as one line of at most MAX_REASON_CHARS, or undefined when it gave none. */
function toReason(reason: string | undefined): string | undefined {
  // The file is sent with taxpayer identifiers masked; this keeps a full one out even when a file carries it in some other field.
  const text = (reason ?? "").replace(/\s+/g, " ").trim().replace(/\b\d{3}-\d{2}-(\d{4})\b/g, "***-**-$1");
  if (text.length <= MAX_REASON_CHARS) return text || undefined;
  const cut = text.slice(0, MAX_REASON_CHARS - 1);
  // Ends on a whole word when there is one to end on.
  const end = text[cut.length] === " " ? cut.length : cut.lastIndexOf(" ");
  return `${(end > 0 ? cut.slice(0, end) : cut).replace(/[\s.,;:]+$/, "")}…`;
}

/** Asks the chosen Claude model the same questions Jev gets, about the same state, and returns answers in the same shape. */
export async function evaluateWithClaude(model: ClaudeModelId, state: Json, questions: Question[]): Promise<EvaluateResponse> {
  const client = new Anthropic();
  const response = await client.messages.parse({
    model,
    // Leaves room for the model's thinking, which counts toward this limit.
    max_tokens: 16000,
    output_config: { effort: "medium", format: zodOutputFormat(answersSchema) },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: JSON.stringify({
          today: new Date().toISOString().slice(0, 10),
          mismo_loan_file: state,
          questions: questions.map(toPromptQuestion),
        }),
      },
    ],
  });

  const given = new Map(response.parsed_output?.answers.map((answer) => [answer.id, answer]));
  const answers: Record<string, Answer> = {};
  for (const question of questions) {
    const answer = toAnswer(question, given.get(question.id));
    const reason = toReason(given.get(question.id)?.reason);
    // Without a reason the answer is exactly what it was before Claude explained itself.
    if (answer) answers[question.id] = reason ? { ...answer, reason } : answer;
  }
  const { input_tokens, output_tokens, cache_creation_input_tokens, cache_read_input_tokens } = response.usage;
  return {
    model: response.model,
    answers,
    tokens: {
      inputTokens: input_tokens + (cache_creation_input_tokens ?? 0) + (cache_read_input_tokens ?? 0),
      outputTokens: output_tokens,
    },
  };
}
