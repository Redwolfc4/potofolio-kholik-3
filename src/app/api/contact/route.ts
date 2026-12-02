import { NextResponse } from "next/server";
import { getContactEnv } from "@/lib/server-env";
import { getDictionary, isValidLocale } from "@/lib/i18n";
import { Locale } from "@/types/i18n";
import { rateLimit } from "@/lib/rate-limit";
import nodemailer from "nodemailer";
import { buildContactEmailHtml, buildContactEmailText } from "@/lib/email-template";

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

export async function POST(req: Request) {
  const requestId = crypto.randomUUID();
  const rawLocale = req.headers.get("x-locale") || "en";
  const locale: Locale = isValidLocale(rawLocale) ? rawLocale : "en";
  const timestamp = new Date().toISOString();

  try {
    const common = await getDictionary(locale, "common");

    let data: Record<string, unknown> | null = null;
    try {
      data = (await req.json()) as Record<string, unknown>;
    } catch {
      return buildResponse(req, requestId, 400, common.errors.validation, {
        error: "Invalid JSON payload",
      });
    }

    const name = typeof data?.name === "string" ? data.name.trim() : "";
    const email = typeof data?.email === "string" ? data.email.trim() : "";
    const subject = typeof data?.subject === "string" ? data.subject.trim() : "";
    const message = typeof data?.message === "string" ? data.message.trim() : "";

    if (
      !name ||
      !email ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !subject ||
      !message
    ) {
      return buildResponse(req, requestId, 400, common.errors.validation, {
        error: "Invalid contact payload",
      });
    }

    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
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
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("Contact API error [FULL]:", {
      requestId,
      error: errorMessage,
      stack: error instanceof Error ? error.stack : undefined,
    });

    const common = await getDictionary(locale, "common").catch(() => null);
    const fallbackMessage = common?.errors?.server || "Contact service unavailable";

    return buildResponse(req, requestId, 500, fallbackMessage, {
      error: "Contact service unavailable",
    });
  }
}
