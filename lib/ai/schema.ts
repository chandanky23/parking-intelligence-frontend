import { z } from "zod";
import type { SignReading } from "@/lib/rules/types";

const day = z.enum(["mo", "tu", "we", "th", "fr", "sa", "su"]);
const hhmm = z.string().regex(/^\d{1,2}:\d{2}$/);

const window = z.object({
  days: z.array(day).min(1),
  from: hhmm,
  to: hhmm,
  excludeHolidays: z.boolean().optional(),
  includeHolidays: z.boolean().optional(),
});

const regulation = z.object({
  kind: z.enum([
    "no_stopping", "no_parking", "residents_only", "paid", "parking_disc", "max_stay",
    "loading_only", "ev_charging_only", "disabled_only", "taxi_only", "car_sharing_only", "parking_allowed",
  ]),
  when: z.array(window).optional(),
  maxStayMinutes: z.number().int().positive().max(7 * 24 * 60).optional(),
  exemptions: z.array(z.enum(["residents", "ev", "disabled", "delivery", "taxi", "car_sharing"])).optional(),
  permitZone: z.string().max(20).optional(),
  validFrom: z.string().max(25).optional(),
  validTo: z.string().max(25).optional(),
  vehicleTypes: z.array(z.enum(["car", "truck", "bus", "motorcycle", "trailer", "camper"])).optional(),
  placement: z.enum(["street", "pavement", "half_pavement", "lot"]).optional(),
  arrow: z.enum(["left", "right", "both", "none"]).optional(),
});

export const signReadingSchema = z.object({
  kind: z.enum(["parking_sign", "other_traffic_sign", "not_a_sign"]),
  signs: z.array(z.object({ code: z.string().max(20).optional(), name: z.string().max(120) })).max(10),
  regulations: z.array(regulation).max(12),
  detectedText: z.string().max(1000),
  explanation: z.string().max(1500),
  warnings: z.array(z.string().max(300)).max(8),
  confidence: z.enum(["low", "medium", "high"]),
}) satisfies z.ZodType<SignReading>;

/** JSON schema sent to Gemini (responseJsonSchema). Kept flat & explicit for reliable structured output. */
export const geminiJsonSchema = {
  type: "object",
  properties: {
    kind: { type: "string", enum: ["parking_sign", "other_traffic_sign", "not_a_sign"] },
    signs: {
      type: "array",
      items: {
        type: "object",
        properties: {
          code: { type: "string", description: "StVO sign number, e.g. 283, 286, 314, 315, 1040-30, 1020-32" },
          name: { type: "string", description: "Short name in the user's language" },
        },
        required: ["name"],
      },
    },
    regulations: {
      type: "array",
      items: {
        type: "object",
        properties: {
          kind: {
            type: "string",
            enum: [
              "no_stopping", "no_parking", "residents_only", "paid", "parking_disc", "max_stay",
              "loading_only", "ev_charging_only", "disabled_only", "taxi_only", "car_sharing_only", "parking_allowed",
            ],
          },
          when: {
            type: "array",
            items: {
              type: "object",
              properties: {
                days: { type: "array", items: { type: "string", enum: ["mo", "tu", "we", "th", "fr", "sa", "su"] } },
                from: { type: "string", description: "HH:MM 24h" },
                to: { type: "string", description: "HH:MM 24h; may be earlier than from for overnight" },
                excludeHolidays: { type: "boolean" },
                includeHolidays: { type: "boolean" },
              },
              required: ["days", "from", "to"],
            },
          },
          maxStayMinutes: { type: "integer" },
          exemptions: {
            type: "array",
            items: { type: "string", enum: ["residents", "ev", "disabled", "delivery", "taxi", "car_sharing"] },
          },
          permitZone: { type: "string" },
          validFrom: { type: "string", description: "YYYY-MM-DD or YYYY-MM-DDTHH:MM (temporary signs)" },
          validTo: { type: "string", description: "YYYY-MM-DD or YYYY-MM-DDTHH:MM (temporary signs)" },
          vehicleTypes: {
            type: "array",
            items: { type: "string", enum: ["car", "truck", "bus", "motorcycle", "trailer", "camper"] },
          },
          placement: { type: "string", enum: ["street", "pavement", "half_pavement", "lot"] },
          arrow: { type: "string", enum: ["left", "right", "both", "none"] },
        },
        required: ["kind"],
      },
    },
    detectedText: { type: "string" },
    explanation: { type: "string" },
    warnings: { type: "array", items: { type: "string" } },
    confidence: { type: "string", enum: ["low", "medium", "high"] },
  },
  required: ["kind", "signs", "regulations", "detectedText", "explanation", "warnings", "confidence"],
} as const;
