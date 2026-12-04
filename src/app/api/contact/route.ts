import { isIP } from "node:net";
import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { z } from "zod";
import { buildContactEmailHtml, buildContactEmailText } from "@/lib/email-template";
import { getDictionary, isValidLocale } from "@/lib/i18n";
import { rateLimit } from "@/lib/rate-limit";
import { getContactEnv } from "@/lib/server-env";
import { Locale } from "@/types/i18n";

const MAX_BODY_BYTES = 16 * 1024; // 16 KiB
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
  // Only trust single-IP proxy headers when explicitly running behind that platform/proxy
  if (process.env.NETLIFY === "true") {
    const netlifyIp = normalizeIp(req.headers.get("x-nf-client-connection-ip"));
    if (netlifyIp) return netlifyIp;
  }

  if (process.env.TRUST_CF_HEADER === "true") {
    const cfIp = normalizeIp(req.headers.get("cf-connecting-ip"));
    if (cfIp) return cfIp;
  }

  if (process.env.TRUST_X_REAL_IP === "true") {
    const realIp = normalizeIp(req.headers.get("x-real-ip"));
    if (realIp) return realIp;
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
  const secFetchSite = req.headers.get("sec-fetch-site");
  if (secFetchSite === "cross-site") {
    return false;
  }

  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const originUrl = new URL(origin);
    const requestUrl = new URL(req.url);
    if (originUrl.origin === requestUrl.origin) {
      return true;
    }

    // Behind reverse proxies (Cloudflare Tunnel, Instabox, Netlify), req.url
    // may reflect the internal bind address while Host/X-Forwarded-Host holds the public host.
    const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const hostHeader = req.headers.get("host")?.trim();
    const allowedHosts = new Set(
      [forwardedHost, hostHeader, requestUrl.host].filter(
        (host): host is string => Boolean(host),
      ),
    );

    return allowedHosts.has(originUrl.host);
  } catch {
    return false;
  }
}

class PayloadTooLargeError extends Error {
  constructor() {
    super("Payload too large");
  }
}

async function readBodyWithLimit(req: Request, maxBytes: number): Promise<string> {
  if (!req.body) {
    return "";
  }

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel("Payload too large");
        throw new PayloadTooLargeError();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder("utf-8", { fatal: false }).decode(combined);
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

    // Apply per-IP and global burst rate limits before buffering/parsing body
    const ip = extractClientIp(req);
    const [ipLimitResult, globalLimitResult] = await Promise.all([
      rateLimit(`ip:${ip}`, { limit: 10, windowMs: 60 * 1000 }),
      rateLimit("global:contact", { limit: 60, windowMs: 60 * 1000 }),
    ]);

    if (!ipLimitResult.success || !globalLimitResult.success) {
      return buildResponse(req, requestId, 429, "Too Many Requests", {
        error: "Rate limit exceeded. Please try again later.",
      });
    }

    let rawBody: string;
    try {
      rawBody = await readBodyWithLimit(req, MAX_BODY_BYTES);
    } catch (readError) {
      if (readError instanceof PayloadTooLargeError) {
        return buildResponse(req, requestId, 413, common.errors.validation, {
          error: "Payload too large",
        });
      }
      return buildResponse(req, requestId, 400, common.errors.validation, {
        error: "Unable to read request body",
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

    const configuredSiteUrl = process.env.SITE_URL?.trim() || process.env.URL?.trim();
    const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const forwardedProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
    const hostHeader = req.headers.get("host")?.trim();
    const derivedHost = forwardedHost || hostHeader;
    const siteUrl =
      configuredSiteUrl || (derivedHost ? `${forwardedProto}://${derivedHost}` : undefined);

    const emailParams = { name, email, subject, message, timestamp, requestId, siteUrl };
    const fullSubject = `Portofolio ${subject} from ${name}`;
    const textBody = buildContactEmailText(emailParams);
    const htmlBody = buildContactEmailHtml(emailParams);

    if (contactEnv.RESEND_API_KEY) {
      const safeSenderName = name.replace(/[<>"]/g, "").trim() || "Portfolio Visitor";

      const resendResponse = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${contactEnv.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: `${safeSenderName} <onboarding@resend.dev>`,
          to: [contactEnv.CONTACT_EMAIL],
          reply_to: email,
          subject: fullSubject,
          text: textBody,
          html: htmlBody,
        }),
        signal: AbortSignal.timeout(10_000),
      });

      if (!resendResponse.ok) {
        const errorDetail = await resendResponse.text().catch(() => "");
        throw new Error(`Resend API error (${resendResponse.status}): ${errorDetail}`);
      }
    } else {
      const transporter = nodemailer.createTransport({
        host: contactEnv.SMTP_HOST!,
        port: contactEnv.SMTP_PORT!,
        secure: contactEnv.SMTP_PORT === 465,
        auth: {
          user: contactEnv.SMTP_USER!,
          pass: contactEnv.SMTP_PASS!,
        },
      });

      await transporter.sendMail({
        from: `"Portfolio Contact" <${contactEnv.SMTP_USER}>`,
        to: contactEnv.CONTACT_EMAIL,
        replyTo: email,
        subject: fullSubject,
        text: textBody,
        html: htmlBody,
      });
    }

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
