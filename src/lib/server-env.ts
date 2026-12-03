import "server-only";
import { z } from "zod";

const contactEnvSchema = z
  .object({
    CONTACT_EMAIL: z.string().email(),
    RESEND_API_KEY: z.string().min(1).optional(),
    RESEND_FROM: z.string().min(1).optional(),
    SMTP_HOST: z.string().min(1).optional(),
    SMTP_PORT: z.coerce.number().int().positive().optional(),
    SMTP_USER: z.string().min(1).optional(),
    SMTP_PASS: z.string().min(1).optional(),
  })
  .refine(
    (env) =>
      Boolean(env.RESEND_API_KEY) ||
      Boolean(env.SMTP_HOST && env.SMTP_PORT && env.SMTP_USER && env.SMTP_PASS),
    {
      message: "Either RESEND_API_KEY or full SMTP configuration is required",
    },
  );

export type ContactEnv = z.infer<typeof contactEnvSchema>;

function optionalNonEmpty(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function getContactEnv(): ContactEnv {
  return contactEnvSchema.parse({
    CONTACT_EMAIL: process.env.CONTACT_EMAIL,
    RESEND_API_KEY: optionalNonEmpty(process.env.RESEND_API_KEY),
    RESEND_FROM: optionalNonEmpty(process.env.RESEND_FROM),
    SMTP_HOST: optionalNonEmpty(process.env.SMTP_HOST),
    SMTP_PORT: optionalNonEmpty(process.env.SMTP_PORT) ?? "587",
    SMTP_USER: optionalNonEmpty(process.env.SMTP_USER),
    SMTP_PASS: optionalNonEmpty(process.env.SMTP_PASS),
  });
}
