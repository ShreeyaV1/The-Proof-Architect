// The Anthropic SDK's zodOutputFormat() helper is typed against zod/v4's
// ZodType, not the classic top-level "zod" export — import from there so
// this schema is assignable to it.
import { z } from "zod/v4";

/**
 * Structured shape Claude must return on every turn of the examination.
 * Enforced server-side via output_config.format so the UI never has to
 * defend against malformed or free-text responses.
 */
export const ExaminerVerdictSchema = z.object({
  verdict: z.enum([
    "definitions_issued",
    "accepted",
    "blocked",
    "clarification_requested",
    "proof_complete",
  ]),
  message: z.string(),
  cited_requirement: z.string(),
  definitions: z.array(
    z.object({
      name: z.string(),
      statement: z.string(),
    }),
  ),
});

export type ExaminerVerdict = z.infer<typeof ExaminerVerdictSchema>;
