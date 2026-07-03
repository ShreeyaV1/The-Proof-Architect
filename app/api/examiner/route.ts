import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { anthropic } from "@/lib/anthropic";
import { EXAMINER_SYSTEM_PROMPT } from "@/lib/systemPrompt";
import { ExaminerVerdictSchema } from "@/lib/schema";
import type { ExaminerRequestBody, ExaminerResponseBody } from "@/types/examiner";

const MODEL = "claude-opus-4-8";

export async function POST(req: NextRequest) {
  let body: ExaminerRequestBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json<ExaminerResponseBody>(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  const { theorem, history } = body;

  if (typeof theorem !== "string" || !theorem.trim()) {
    return NextResponse.json<ExaminerResponseBody>(
      { error: "A theorem statement is required." },
      { status: 400 },
    );
  }
  if (!Array.isArray(history) || history.length === 0) {
    return NextResponse.json<ExaminerResponseBody>(
      { error: "Conversation history is required." },
      { status: 400 },
    );
  }

  try {
    const response = await anthropic.messages.parse({
      model: MODEL,
      max_tokens: 4096,
      thinking: { type: "adaptive" },
      system: [
        {
          type: "text",
          text: EXAMINER_SYSTEM_PROMPT,
          cache_control: { type: "ephemeral" },
        },
      ],
      output_config: {
        effort: "high",
        format: zodOutputFormat(ExaminerVerdictSchema),
      },
      messages: history.map((turn) => ({
        role: turn.role,
        content: turn.content,
      })),
    });

    const verdict = response.parsed_output;
    if (!verdict) {
      return NextResponse.json<ExaminerResponseBody>(
        { error: "The examiner did not return a structured verdict. Try again." },
        { status: 502 },
      );
    }

    return NextResponse.json<ExaminerResponseBody>({ verdict });
  } catch (err) {
    console.error("Examiner API error:", err);
    const message =
      err instanceof Anthropic.APIError
        ? err.message
        : "Unexpected error contacting the examiner.";
    return NextResponse.json<ExaminerResponseBody>({ error: message }, { status: 500 });
  }
}
