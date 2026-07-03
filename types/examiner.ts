import type { ExaminerVerdict } from "@/lib/schema";

export type Role = "user" | "assistant";

/** One turn of raw conversation, in the shape the Anthropic Messages API expects. */
export interface ChatTurn {
  role: Role;
  content: string;
}

export type StepKind = "definitions" | "line";

/** One entry in the on-screen interactive log. */
export interface LogStep {
  id: string;
  kind: StepKind;
  /** Sequential proof-line number; absent for the definitions step. */
  lineNumber?: number;
  /** True if this step is a corrected resubmission of a previously blocked line. */
  isRevision?: boolean;
  /** The raw text the user submitted for this step. */
  input: string;
  status: "loading" | "done" | "error";
  result?: ExaminerVerdict;
  error?: string;
}

export interface ExaminerRequestBody {
  theorem: string;
  history: ChatTurn[];
}

export interface ExaminerResponseBody {
  verdict?: ExaminerVerdict;
  error?: string;
}
