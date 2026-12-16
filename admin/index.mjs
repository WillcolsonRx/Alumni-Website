import { WorkerEntrypoint } from "cloudflare:workers";
import { registrationPdf } from "./registration-pdf.mjs";
import bold from "./fonts/NotoSans-Bold.ttf";
import latin from "./fonts/NotoSans-Regular.ttf";
import devanagari from "./fonts/NotoSansDevanagari-Regular.ttf";
import logo from "../public/institute/niper-emblem.png";
import { dashboard } from "./view.mjs";

import { REFERENCE_PATTERN } from "../lib/registration.mjs";
const statuses = ["pending", "verified", "declined"];
const pageSize = 25;
const headers = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "same-origin",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
};

function response(body, status = 200, extra = {}) {
  return new Response(body, { status, headers: { ...headers, ...extra } });
}

async function authenticated(request, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const encoder = new TextEncoder();
  const expected = "Basic " + btoa("alumni-admin:" + env.ADMIN_PASSWORD);
  const [supplied, required] = await Promise.all(
    [request.headers.get("Authorization") ?? "", expected].map(
      (value) => crypto.subtle.digest("SHA-256", encoder.encode(value)),
    ),
  );
  return crypto.subtle.timingSafeEqual(supplied, required);
}

async function deleteRegistration(db, bucket, reference) {
  const row = await db.prepare(
    "SELECT screenshot_key, profile_photo_key FROM registrations WHERE reference = ?",
  ).bind(reference).first();
  if (!row) return "delete-missing";

  const { screenshot_key: screenshot, profile_photo_key: photo } = row;
  if (!screenshot.startsWith("payments/") || (photo && !photo.startsWith("profiles/"))) {
    throw new Error("Unexpected registration attachment key");
  }
  // Keep the row and its attachment keys available for retry until R2 deletion succeeds.
  await bucket.delete(photo ? [screenshot, photo] : [screenshot]);
  const result = await db.prepare(
    "DELETE FROM registrations WHERE reference = ? AND screenshot_key = ? AND profile_photo_key IS ?",
  ).bind(reference, screenshot, photo).run();
  return result.meta.changes === 1 ? "deleted" : "delete-missing";
}

const pdfAssets = { latin, devanagari, bold, logo };

export class RegistrationDocuments extends WorkerEntrypoint {
  async pendingPdf(reference) {
    if (typeof reference !== "string" || !REFERENCE_PATTERN.test(reference)) throw new Error("Invalid registration reference");
    const row = await this.env.REGISTRATIONS.withSession("first-primary")
      .prepare("SELECT * FROM registrations WHERE reference = ?").bind(reference).first();
    if (!row) throw new Error("Registration unavailable");
    return registrationPdf({ ...row, status: "pending", reviewed_at: null }, this.env.SCREENSHOTS, pdfAssets);
  }
}

export default {
  async fetch(request, env) {
    if (!await authenticated(request, env)) {
      return response("Admin credentials required.", 401, {
        "WWW-Authenticate": 'Basic realm="NIPER Alumni Staff", charset="UTF-8"',
      });
    }

    const url = new URL(request.url);
    const db = env.REGISTRATIONS.withSession("first-primary");
    try {
      const pdf = url.pathname.match(/^\/pdf\/([a-z0-9]+)$/);
      if (request.method === "GET" && pdf && REFERENCE_PATTERN.test(pdf[1])) {
        const row = await db.prepare("SELECT * FROM registrations WHERE reference = ?").bind(pdf[1]).first();
        if (!row) return response("Registration unavailable.", 404);
        const bytes = await registrationPdf(row, env.SCREENSHOTS, pdfAssets);
        return response(bytes, 200, {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="niper-registration-${pdf[1]}.pdf"`,
        });
      }

      const proof = url.pathname.match(/^\/(proof|photo)\/([a-z0-9]+)$/);
      if (request.method === "GET" && proof && REFERENCE_PATTERN.test(proof[2])) {
        const row = await db.prepare("SELECT screenshot_key, profile_photo_key FROM registrations WHERE reference = ?")
          .bind(proof[2]).first();
        const key = proof[1] === "photo" ? row?.profile_photo_key : row?.screenshot_key;
        if (!key) return response("Image unavailable.", 404);
        const object = await env.SCREENSHOTS.get(key);
        if (!object) return response("Image unavailable.", 404);
        return response(object.body, 200, {
          "Content-Type": key.endsWith(".png") ? "image/png" : "image/jpeg",
          "Content-Disposition": "inline",
        });
      }

      if (request.method === "POST" && ["/review", "/delete"].includes(url.pathname)) {
        if (request.headers.get("Origin") !== url.origin) return response("Invalid request origin.", 403);
        const form = await request.formData();
        const reference = form.get("reference");
        if (typeof reference !== "string" || !REFERENCE_PATTERN.test(reference) ||
            form.get("confirm") !== "on") {
          return response("Invalid reference or missing confirmation.", 400);
        }

        if (url.pathname === "/delete") {
          try {
            const notice = await deleteRegistration(db, env.SCREENSHOTS, reference);
            return response(null, 303, { Location: `/?notice=${notice}` });
          } catch {
            console.error("Registration deletion failed");
            return response(null, 303, { Location: "/?notice=delete-failed" });
          }
        }

        const status = form.get("status");
        if (!["verified", "declined"].includes(status)) return response("Invalid review decision.", 400);
        const result = await db.prepare(
          "UPDATE registrations SET status = ?, reviewed_at = CURRENT_TIMESTAMP WHERE reference = ? AND status = 'pending'",
        ).bind(status, reference).run();
        return response(null, 303, {
          Location: result.meta.changes === 1 ? "/?notice=saved" : "/?notice=unchanged",
        });
      }

      if (request.method !== "GET" || url.pathname !== "/") return response("Not found.", 404);
      const status = url.searchParams.get("status") ?? "";
      const query = (url.searchParams.get("q") ?? "").trim().slice(0, 120);
      const page = Math.min(1000000, Math.max(1, parseInt(url.searchParams.get("page"), 10) || 1));
      const filter = statuses.includes(status) ? status : "";
      const [counts, records] = await db.batch([
        db.prepare("SELECT status, COUNT(*) AS total FROM registrations GROUP BY status"),
        db.prepare(`SELECT reference, registration_id, name, email, programme, graduation_year, transaction_reference,
                    amount_paise, status, submitted_at, reviewed_at,
                    phone, city, country, employer, job_title, linkedin_url, industry,
                    gender, department, enrollment_number, admission_year, thesis_title,
                    profile_photo_key IS NOT NULL AS has_profile_photo
                    FROM registrations
                    WHERE (?1 = '' OR status = ?1) AND
                          (?2 = '' OR instr(lower(name), lower(?2)) OR instr(lower(email), lower(?2))
                                   OR instr(lower(transaction_reference), lower(?2)) OR reference = lower(?2) OR instr(lower(registration_id), lower(?2)))
                    ORDER BY submitted_at DESC, reference DESC LIMIT ?3 OFFSET ?4`)
          .bind(filter, query, pageSize + 1, (page - 1) * pageSize),
      ]);
      const rows = records.results.slice(0, pageSize);
      return response(dashboard({
        rows, counts: counts.results, filter, query, page, hasNext: records.results.length > pageSize,
        notice: url.searchParams.get("notice"),
      }), 200, { "Content-Type": "text/html; charset=utf-8" });
    } catch {
      console.error("Alumni admin request failed");
      return response("The dashboard is temporarily unavailable.", 503);
    }
  },
};
