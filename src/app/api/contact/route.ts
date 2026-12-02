import { isIP } from "node:net";
import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { z } from "zod";
import { buildContactEmailHtml, buildContactEmailText } from "@/lib/email-template";
import { getDictionary, isValidLocale } from "@/lib/i18n";
import { rateLimit } from "@/lib/rate-limit";
import { getContactEnv } from "@/lib/server-env";
import { Locale } from "@/types/i18n";

const MAX_BODY_BYTES = 16 * 1024; // 16 KB
const HEADER_CONTROL_CHARS = /[\r\n\0]/;
const UNSAFE_EMAIL_SYNTAX = /[\r\n\0<>()[\]\\,;:\s"]/;

const contactPayloadSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .refine((val) => !HEADER_CONTROL_CHARS.test(val), "Invalid characters in name"),
  email: z
    .string()
    .trim()
    .min(5)
    .max(254)
    .email()
    .refine((val) => !UNSAFE_EMAIL_SYNTAX.test(val), "Malformed email address syntax"),
  subject: z
    .string()
    .trim()
    .min(3)
    .max(150)
    .refine((val) => !HEADER_CONTROL_CHARS.test(val), "Invalid characters in subject"),
  message: z.string().trim().min(10).max(4000),
});

type ContactApiResponse = {
  success: boolean;
  statusCode: number;
  timestamp: string;
  path: string;
  method: string;
  requestId: string;
  message: string;
  error?: string;
};

function buildResponse(
  req: Request,
  requestId: string,
  statusCode: number,
  message: string,
  options?: { error?: string },
) {
  const body: ContactApiResponse = {
    success: statusCode >= 200 && statusCode < 300,
    statusCode,
    timestamp: new Date().toISOString(),
    path: new URL(req.url).pathname,
    method: req.method,
    requestId,
    message,
    ...(options?.error ? { error: options.error } : {}),
  };

  return NextResponse.json(body, { status: statusCode });
}

function normalizeIp(candidate: string | null | undefined): string | null {
  if (!candidate) return null;
  const trimmed = candidate.trim();
  return isIP(trimmed) ? trimmed : null;
}

function extractClientIp(req: Request): string {
  // Prefer trusted platform/proxy single-IP headers over spoofable leftmost XFF
  const trustedSingleIp =
    normalizeIp(req.headers.get("x-nf-client-connection-ip")) ??
    normalizeIp(req.headers.get("cf-connecting-ip")) ??
    normalizeIp(req.headers.get("x-real-ip"));
  if (trustedSingleIp) {
    return trustedSingleIp;
  }

  const forwardedFor = req.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const chain = forwardedFor
      .split(",")
      .map((entry) => normalizeIp(entry))
      .filter((entry): entry is string => entry !== null);
    // Rightmost entry is appended by the nearest proxy hop
    if (chain.length > 0) {
      return chain[chain.length - 1];
    }
  }

  return "unknown";
}

function isSameOriginAllowed(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const requestUrl = new URL(req.url);
    const originUrl = new URL(origin);
    return originUrl.origin === requestUrl.origin;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  const requestId = crypto.randomUUID();
  const rawLocale = req.headers.get("x-locale") || "en";
  const locale: Locale = isValidLocale(rawLocale) ? rawLocale : "en";
  const timestamp = new Date().toISOString();

  try {
    const common = await getDictionary(locale, "common");

    if (!isSameOriginAllowed(req)) {
      return buildResponse(req, requestId, 403, common.errors.validation, {
        error: "Forbidden origin",
      });
    }

    const contentLengthHeader = req.headers.get("content-length");
    if (contentLengthHeader) {
      const contentLength = Number(contentLengthHeader);
      if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
        return buildResponse(req, requestId, 413, common.errors.validation, {
          error: "Payload too large",
        });
      }
    }

    let rawBody: string;
    try {
      rawBody = await req.text();
    } catch {
      return buildResponse(req, requestId, 400, common.errors.validation, {
        error: "Unable to read request body",
      });
    }

    if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
      return buildResponse(req, requestId, 413, common.errors.validation, {
        error: "Payload too large",
      });
    }

    let rawJson: unknown;
    try {
      rawJson = JSON.parse(rawBody);
    } catch {
      return buildResponse(req, requestId, 400, common.errors.validation, {
        error: "Invalid JSON payload",
      });
    }

    const parsed = contactPayloadSchema.safeParse(rawJson);
    if (!parsed.success) {
      return buildResponse(req, requestId, 400, common.errors.validation, {
        error: "Invalid contact payload",
      });
    }

    const { name, email, subject, message } = parsed.data;

    const ip = extractClientIp(req);
    const rateLimitResult = await rateLimit(ip, { limit: 10, windowMs: 60 * 1000 });

    if (!rateLimitResult.success) {
      return buildResponse(req, requestId, 429, "Too Many Requests", {
        error: "Rate limit exceeded. Please try again later.",
      });
    }

    let contactEnv;
    try {
      contactEnv = getContactEnv();
    } catch (envError) {
      console.error("Contact API SMTP env missing/invalid:", {
        requestId,
        error: envError instanceof Error ? envError.message : envError,
      });
      return buildResponse(req, requestId, 503, common.errors.server, {
        error: "Contact email service is not configured",
      });
    }

    const emailParams = { name, email, subject, message, timestamp, requestId };

    const transporter = nodemailer.createTransport({
      host: contactEnv.SMTP_HOST,
      port: contactEnv.SMTP_PORT,
      secure: contactEnv.SMTP_PORT === 465,
      auth: {
        user: contactEnv.SMTP_USER,
        pass: contactEnv.SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from: `"Portfolio Contact" <${contactEnv.SMTP_USER}>`,
      to: contactEnv.CONTACT_EMAIL,
      replyTo: email,
      subject: `[Portfolio] ${subject}`,
      text: buildContactEmailText(emailParams),
      html: buildContactEmailHtml(emailParams),
    });

    return buildResponse(req, requestId, 200, common.contact.success.title);
  } catch (error) {
    console.error("Contact API Error:", {
      requestId,
      error: error instanceof Error ? error.message : error,
    });
    const common = await getDictionary(locale, "common");
    return buildResponse(req, requestId, 500, common.errors.server, {
      error: "Failed to send message",
    });
  }
}
