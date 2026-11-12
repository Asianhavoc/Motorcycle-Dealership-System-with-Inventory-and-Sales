export type EmailDeliveryResult = "sent" | "not_configured" | "failed";

type EmailMessage = {
  to: string;
  subject: string;
  text: string;
};

export async function sendDealershipEmail(message: EmailMessage): Promise<EmailDeliveryResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.DEALERSHIP_EMAIL_FROM;
  if (!apiKey || !from) return "not_configured";

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: message.to, subject: message.subject, text: message.text }),
      signal: AbortSignal.timeout(10_000),
    });
    return response.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}

export async function sendStaffNotification(message: Omit<EmailMessage, "to">): Promise<EmailDeliveryResult> {
  const to = process.env.DEALERSHIP_EMAIL_TO;
  if (!to) return "not_configured";
  return sendDealershipEmail({ ...message, to });
}
