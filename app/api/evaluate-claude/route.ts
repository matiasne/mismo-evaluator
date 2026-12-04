import Anthropic from "@anthropic-ai/sdk";
import { MAX_XML_BYTES, parseMismo } from "@/lib/mismo/parse";
import { evaluateWithClaude } from "@/lib/claudeEvaluate";
import { CLAUDE_MODELS, claudeModel, claudeModelSchema } from "@/lib/claudeModels";
import { evaluateRequestSchema } from "@/lib/questions";

export const runtime = "nodejs";
// Opus can take a few minutes on one section of a large file.
export const maxDuration = 300;

const error = (message: string, status: number) => Response.json({ error: message }, { status });

export async function POST(request: Request): Promise<Response> {
  const json: unknown = await request.json().catch(() => null);
  // Checked before anything else, so an unknown model never reaches Anthropic and never falls back to another one.
  const model = claudeModelSchema.safeParse((json as { model?: unknown } | null)?.model);
  if (!model.success) {
    return error(`The request needs a Claude model: one of ${CLAUDE_MODELS.map((m) => m.id).join(", ")}.`, 400);
  }
  const { name } = claudeModel(model.data);

  if (!process.env.ANTHROPIC_API_KEY) {
    return error("The Anthropic API key is not configured. Set ANTHROPIC_API_KEY on the server.", 503);
  }

  const body = evaluateRequestSchema.safeParse(json);
  if (!body.success) return error("The request is not valid: it needs the XML and at least one question.", 400);
  if (Buffer.byteLength(body.data.xml) > MAX_XML_BYTES) return error("The file is larger than 4 MB.", 413);

  const parsed = parseMismo(body.data.xml);
  if (!parsed.ok) return error(parsed.error, 422);

  try {
    return Response.json(await evaluateWithClaude(model.data, parsed.state, body.data.questions));
  } catch (cause) {
    if (cause instanceof Anthropic.AuthenticationError) return error("Anthropic rejected the API key.", 502);
    if (cause instanceof Anthropic.RateLimitError) return error("Anthropic is rate limiting requests. Try again in a moment.", 429);
    // Timeouts and connection errors are also APIErrors, so they have to be checked first.
    if (cause instanceof Anthropic.APIConnectionTimeoutError) return error(`${name} took too long on this section. Try again.`, 504);
    if (cause instanceof Anthropic.APIConnectionError) return error("Could not reach Anthropic. Try again.", 504);
    if (cause instanceof Anthropic.APIError) return error(`${name} could not evaluate this section (${cause.status}): ${cause.message}`, 502);
    throw cause;
  }
}
