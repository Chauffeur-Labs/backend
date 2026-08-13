import { z } from "zod";

export const webhookEventSchema = z.object({
  url: z.string().url(),
  events: z.array(
    z.enum([
      "credential.issued",
      "credential.revoked",
      "credential.expired",
      "driver.verified",
      "driver.suspended",
      "trip.recorded",
      "verification.completed",
    ])
  ),
  secret: z.string().min(16).optional(),
});

export type WebhookEvent = z.infer<typeof webhookEventSchema>["events"][number];

// In-memory webhook store (replace with DB table in production)
const webhooks = new Map<
  string,
  { url: string; events: WebhookEvent[]; secret?: string }
>();

let nextId = 1;

export function registerWebhook(
  url: string,
  events: WebhookEvent[],
  secret?: string
): string {
  const id = String(nextId++);
  webhooks.set(id, { url, events, secret });
  return id;
}

export function removeWebhook(id: string): boolean {
  return webhooks.delete(id);
}

export function listWebhooks() {
  return Array.from(webhooks.entries()).map(([id, wh]) => ({
    id,
    url: wh.url,
    events: wh.events,
  }));
}

export async function dispatchEvent(event: WebhookEvent, payload: unknown) {
  const matching = Array.from(webhooks.values()).filter((wh) =>
    wh.events.includes(event)
  );

  const promises = matching.map(async (wh) => {
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "X-Chauffeur-Event": event,
      };

      if (wh.secret) {
        headers["X-Chauffeur-Secret"] = wh.secret;
      }

      await fetch(wh.url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          event,
          timestamp: new Date().toISOString(),
          data: payload,
        }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      // Log but don't fail the main operation
      console.error(`Webhook delivery failed for ${wh.url}`);
    }
  });

  // Fire and forget — don't block the response
  Promise.allSettled(promises);
}
