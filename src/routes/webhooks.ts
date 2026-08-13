import { Router } from "express";
import {
  webhookEventSchema,
  registerWebhook,
  removeWebhook,
  listWebhooks,
} from "../lib/webhooks.js";
import { validate } from "../middleware/validate.js";
import { param } from "../lib/params.js";

export const webhookRoutes = Router();

// POST /api/webhooks — register a webhook
webhookRoutes.post(
  "/",
  validate(webhookEventSchema),
  async (req, res) => {
    const { url, events, secret } = req.body;
    const id = registerWebhook(url, events, secret);

    res.status(201).json({
      id,
      url,
      events,
      message: "Webhook registered",
    });
  }
);

// GET /api/webhooks — list all registered webhooks
webhookRoutes.get("/", async (_req, res) => {
  res.json(listWebhooks());
});

// DELETE /api/webhooks/:id — remove a webhook
webhookRoutes.delete("/:id", async (req, res) => {
  const removed = removeWebhook(param(req, "id"));

  if (!removed) {
    return res.status(404).json({ error: "Webhook not found" });
  }

  res.json({ message: "Webhook removed" });
});
