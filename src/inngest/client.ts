import { Inngest } from "inngest";
import { scoreMiddleware } from "inngest/experimental";

export const inngest = new Inngest({
  id: "glass-of-doom",
  isDev: !process.env.INNGEST_SIGNING_KEY,
  middleware: [scoreMiddleware()],
});
