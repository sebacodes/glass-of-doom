import { z } from "zod";

export const ActionPayloadSchema = z.discriminatedUnion("name", [
  z.object({
    name: z.literal("water/sink.enter"),
    data: z.object({
      sessionId: z.string().min(1).max(120),
      userId: z.string().min(1).max(120).optional(),
      isTwin: z.boolean().optional(),
      isNpc: z.boolean().optional(),
      slotHint: z.number().int().min(0).max(4).optional(),
    }),
  }),
  z.object({
    name: z.literal("water/faucet.scratch"),
    data: z.object({
      sessionId: z.string().min(1).max(120),
      bpm: z.number().min(0).max(300),
      peakBpm: z.number().min(0).max(300).optional(),
      scratchCount: z.number().int().min(1).max(1000),
    }),
  }),
  z.object({
    name: z.literal("water/dice.thrown"),
    data: z.object({
      sessionId: z.string().min(1).max(120),
      roll: z.number().int().min(1).max(6).optional(),
    }),
  }),
  z.object({
    name: z.literal("water/phone.dial"),
    data: z.object({
      sessionId: z.string().min(1).max(120),
      isPro: z.boolean().optional(),
      callId: z.string().min(1).max(120),
    }),
  }),
  z.object({
    name: z.literal("water/operator.woken"),
    data: z.object({
      sessionId: z.string().min(1).max(120),
      callId: z.string().min(1).max(120),
    }),
  }),
  z.object({
    name: z.literal("water/filter.start"),
    data: z.object({
      sessionId: z.string().min(1).max(120),
      glassId: z.string().min(1).max(120),
    }),
  }),
  z.object({
    name: z.literal("water/bacteria.shot"),
    data: z.object({
      sessionId: z.string().min(1).max(120),
      glassId: z.string().min(1).max(120),
      germIndex: z.number().int().min(0).max(100),
    }),
  }),
  z.object({
    name: z.literal("water/lottery.pull"),
    data: z.object({
      sessionId: z.string().min(1).max(120),
      glassId: z.string().min(1).max(120),
    }),
  }),
  z.object({
    name: z.literal("water/wheel.spin"),
    data: z.object({
      sessionId: z.string().min(1).max(120),
      spinId: z.string().min(1).max(120),
      clones: z
        .array(
          z.object({
            glassId: z.string().min(1).max(120),
            cloneIndex: z.number().int().min(0).max(5),
          })
        )
        .min(1)
        .max(3),
    }),
  }),
  z.object({
    name: z.literal("water/approval.decided"),
    data: z.object({
      sessionId: z.string().min(1).max(120),
      glassId: z.string().min(1).max(120),
      approved: z.boolean(),
    }),
  }),
  z.object({
    name: z.literal("water/mail.fastforward"),
    data: z.object({
      sessionId: z.string().min(1).max(120),
      glassId: z.string().min(1).max(120),
    }),
  }),
  z.object({
    name: z.literal("water/mail.cancelled"),
    data: z.object({
      sessionId: z.string().min(1).max(120),
      glassId: z.string().min(1).max(120),
    }),
  }),
  z.object({
    name: z.literal("water/glass.rated"),
    data: z.object({
      sessionId: z.string().min(1).max(120).optional(),
      glassId: z.string().min(1).max(120),
      stars: z.number().int().min(1).max(5),
    }),
  }),
]);

export type ActionPayload = z.infer<typeof ActionPayloadSchema>;
