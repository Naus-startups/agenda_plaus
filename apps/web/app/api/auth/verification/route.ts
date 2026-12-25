import type { EmailVerificationStatusDTO } from "@slotix/types";
import { apiProxyFetch } from "@/lib/api-proxy";
import { clearPendingVerification, readPendingVerification } from "@/lib/email-verification";

// What the "E-mail não verificado" bar shows. The answer is always the API's, read from the
// database on each request.
export async function GET() {
  const none = { pending: false, email: null, canChangeEmail: false, codeExpiresIn: null, resendAvailableIn: 0 };

  const verificationToken = await readPendingVerification();
  if (!verificationToken) return Response.json(none);

  const response = await apiProxyFetch("/auth/email-verification/status", {
    method: "POST",
    body: JSON.stringify({ verificationToken }),
  }).catch(() => null);
  const json = response ? await response.json().catch(() => null) : null;

  if (response?.ok && json?.success) {
    const status = json.data as EmailVerificationStatusDTO;
    if (!status.emailVerified) {
      return Response.json({
        pending: true,
        email: status.email,
        canChangeEmail: status.canChangeEmail,
        codeExpiresIn: status.codeExpiresIn ?? null,
        resendAvailableIn: status.resendAvailableIn ?? 0,
      });
    }
    await clearPendingVerification();
    return Response.json(none);
  }

  // The token expired or its account no longer exists: signing in again brings it back.
  if (json?.error?.code === "VERIFICATION_SESSION_INVALID") {
    await clearPendingVerification();
    return Response.json(none);
  }

  // The API couldn't answer: nothing confirmed the address, so the bar stays.
  return Response.json({ ...none, pending: true });
}
