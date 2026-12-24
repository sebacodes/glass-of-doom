import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { serve } from "inngest/express";
import { createServer as createViteServer } from "vite";
import {
  addSseClient,
  getEventsSince,
  getOrCreateSession,
  recordBurstBpm,
  removeSseClient,
  resetSessionState,
  resolveSessionForGlass,
} from "./src/inngest/bus.js";
import { inngest } from "./src/inngest/client.js";
import { ActionPayloadSchema } from "./src/inngest/events.js";
import { functions } from "./src/inngest/functions.js";
import { dispatchLocalFallback, resetLocalMem } from "./src/inngest/localRunner.js";

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";
const hasProdInngestKeys = Boolean(
  process.env.INNGEST_EVENT_KEY && process.env.INNGEST_SIGNING_KEY
);

if (isProduction && !hasProdInngestKeys) {
  console.error(
    "[Glass of Doom] FATAL CONFIGURATION WARNING: NODE_ENV=production requires INNGEST_EVENT_KEY and INNGEST_SIGNING_KEY."
  );
}

let lastInngestPostAt = 0;
let devLocalFallbackActive = false;
let warnedDevFallback = false;

async function canUseInngestServer(): Promise<boolean> {
  if (hasProdInngestKeys) {
    return true;
  }
  const devBase = process.env.INNGEST_BASE_URL || "http://127.0.0.1:8288";
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 350);
    const res = await fetch(`${devBase}/dev`, { method: "GET", signal: controller.signal });
    clearTimeout(t);
    return res.ok || res.status < 500;
  } catch {
    return false;
  }
}

async function dispatchEvent(
  payload: ReturnType<typeof ActionPayloadSchema.parse>
): Promise<"inngest" | "local"> {
  // Always ensure dice rolls carry the actual rolled value before reaching Inngest/onFailure
  if (payload.name === "water/dice.thrown" && payload.data.roll === undefined) {
    payload = {
      ...payload,
      data: { ...payload.data, roll: Math.floor(Math.random() * 6) + 1 },
    };
  }
  // Track peak BPM for the burst regardless of execution mode
  if (payload.name === "water/faucet.scratch") {
    const peak = recordBurstBpm(
      payload.data.sessionId,
      Math.max(payload.data.bpm, payload.data.peakBpm ?? 0)
    );
    payload = {
      ...payload,
      data: { ...payload.data, peakBpm: peak },
    };
  }

  if (isProduction && !hasProdInngestKeys) {
    throw new Error(
      "Missing INNGEST_EVENT_KEY or INNGEST_SIGNING_KEY in production mode."
    );
  }

  if (!isProduction && devLocalFallbackActive) {
    await dispatchLocalFallback(payload);
    return "local";
  }

  const inngestReachable = await canUseInngestServer();
  if (inngestReachable) {
    try {
      await inngest.send(payload as Parameters<typeof inngest.send>[0]);
    } catch (err) {
      if (isProduction) throw err;
      if (!warnedDevFallback) {
        warnedDevFallback = true;
        console.warn(
          "[Glass of Doom] inngest.send failed in dev; falling back to localRunner for preview:",
          err instanceof Error ? err.message : err
        );
      }
      devLocalFallbackActive = true;
      await dispatchLocalFallback(payload);
      return "local";
    }

    // In non-production dev, if Inngest Cloud keys are present but no execution
    // callback ever hits this dev container (e.g. unsynced/unreachable ais-dev URL),
    // wait briefly and fall back to localRunner so Station 1 never hangs forever.
    if (!isProduction && lastInngestPostAt === 0) {
      const deadline = Date.now() + 1500;
      while (Date.now() < deadline && lastInngestPostAt === 0) {
        await new Promise((r) => setTimeout(r, 120));
      }
      if (lastInngestPostAt === 0) {
        if (!warnedDevFallback) {
          warnedDevFallback = true;
          console.warn(
            "[Glass of Doom] No Inngest execution callback reached dev /api/inngest within 1.5s; using localRunner fallback for dev preview."
          );
        }
        devLocalFallbackActive = true;
        await dispatchLocalFallback(payload);
        return "local";
      }
    }

    return "inngest";
  }
  await dispatchLocalFallback(payload);
  return "local";
}

export async function createAppServer() {
  const app = express();
  app.set("trust proxy", true);
  app.use(express.json({ limit: "1mb" }));

  // Inngest serve endpoint (track live callbacks so dev preview can detect reachability)
  app.use(
    "/api/inngest",
    (req, _res, next) => {
      if (req.method === "POST") {
        lastInngestPostAt = Date.now();
        devLocalFallbackActive = false;
        console.log("[Glass of Doom] /api/inngest POST callback received");
      }
      next();
    },
    serve({ client: inngest, functions })
  );

  // Healthcheck (exposes visible failure signal if prod lacks keys)
  app.get("/api/health", (_req, res) => {
    const eventKeySet = Boolean(process.env.INNGEST_EVENT_KEY);
    const signingKeySet = Boolean(process.env.INNGEST_SIGNING_KEY);
    if (isProduction && !hasProdInngestKeys) {
      res.status(503).json({
        ok: false,
        error: "Missing INNGEST_EVENT_KEY or INNGEST_SIGNING_KEY in production",
        eventKeySet,
        signingKeySet,
      });
      return;
    }
    res.json({
      ok: true,
      mode: hasProdInngestKeys ? "inngest-cloud" : "dev",
      eventKeySet,
      signingKeySet,
      inngestSyncSeen: lastInngestPostAt > 0,
      lastInngestPostAt: lastInngestPostAt || null,
    });
  });

  // Server-Sent Events stream for real-time machine progress
  app.get("/api/stream", (req, res) => {
    const sessionId = typeof req.query.sessionId === "string" ? req.query.sessionId : "default";
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.setHeader("Content-Encoding", "identity");
    res.flushHeaders?.();
    res.write(": connected\n\n");

    addSseClient(sessionId, res);

    const heartbeat = setInterval(() => {
      try {
        res.write(": ping\n\n");
      } catch {
        clearInterval(heartbeat);
      }
    }, 15000);

    req.on("close", () => {
      clearInterval(heartbeat);
      removeSseClient(sessionId, res);
    });
  });

  // Polling backup so Cloudflare/proxy SSE buffering can never stall a session
  app.get("/api/events", (req, res) => {
    const sessionId = typeof req.query.sessionId === "string" ? req.query.sessionId : "default";
    const since = Number(req.query.since ?? 0);
    res.setHeader("Cache-Control", "no-store");
    res.json(getEventsSince(sessionId, Number.isFinite(since) ? since : 0));
  });

  // Current state snapshot
  app.get("/api/state", (req, res) => {
    const sessionId = typeof req.query.sessionId === "string" ? req.query.sessionId : "default";
    res.json(getOrCreateSession(sessionId));
  });

  // Reset session
  app.post("/api/reset", (req, res) => {
    const sessionId = typeof req.body?.sessionId === "string" ? req.body.sessionId : "default";
    resetLocalMem(sessionId);
    const fresh = resetSessionState(sessionId);
    res.json({ ok: true, state: fresh });
  });

  // Browser game action -> inngest.send()
  app.post("/api/act", async (req, res) => {
    const parsed = ActionPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid action payload", issues: parsed.error.issues });
      return;
    }
    try {
      const mode = await dispatchEvent(parsed.data);
      res.json({ ok: true, mode });
    } catch (error) {
      console.error("Action dispatch error:", error);
      res
        .status(isProduction && !hasProdInngestKeys ? 503 : 500)
        .json({
          error:
            error instanceof Error ? error.message : "Failed to dispatch workflow event",
        });
    }
  });

  // Remote phone evaluation endpoint
  app.post("/api/evaluate/:glassId", async (req, res) => {
    const glassId = String(req.params.glassId || "").trim();
    const stars = Number(req.body?.stars);
    if (!glassId || !Number.isInteger(stars) || stars < 1 || stars > 5) {
      res.status(400).json({ error: "Invalid rating payload" });
      return;
    }
    const sessionId = resolveSessionForGlass(glassId);
    const payload = ActionPayloadSchema.parse({
      name: "water/glass.rated",
      data: {
        sessionId,
        glassId,
        stars,
      },
    });
    try {
      const mode = await dispatchEvent(payload);
      res.json({ ok: true, mode, glassId, stars });
    } catch (error) {
      console.error("Evaluate dispatch error:", error);
      res
        .status(isProduction && !hasProdInngestKeys ? 503 : 500)
        .json({
          error:
            error instanceof Error ? error.message : "Failed to record rating",
        });
    }
  });

  if (isProduction) {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    app.use("*", async (req, res, next) => {
      try {
        const template = fs.readFileSync(path.resolve(process.cwd(), "index.html"), "utf-8");
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ "Content-Type": "text/html" }).end(html);
      } catch (err) {
        next(err);
      }
    });
  }

  return app;
}

if (process.env.VITEST !== "true") {
  createAppServer().then((app) => {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Glass of Doom server listening on http://0.0.0.0:${PORT}`);
    });
  });
}
