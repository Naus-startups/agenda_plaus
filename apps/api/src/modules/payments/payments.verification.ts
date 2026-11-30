import { createHash } from "node:crypto";
import { ConflictError } from "../../shared/errors";
import type { ProofFile } from "./payments.storage";

// The proof's hash: the same file can't be handed in for a second payment.
export function proofSha256(file: ProofFile): string {
  return createHash("sha256").update(file.buffer).digest("hex");
}

export function receiptAlreadyUsedError(): ConflictError {
  return new ConflictError("Este comprovativo já foi usado noutro pagamento.", "PAYMENT_PROOF_ALREADY_USED");
}
