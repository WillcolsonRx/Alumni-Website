import { displayReference } from "../lib/registration.mjs";
import { dashboardStyles } from "./dashboard-styles.mjs";

const labels = { pending: "Pending", verified: "Verified", declined: "Declined" };
const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => entities[character]);
const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

function showDate(value) {
  if (!value) return "";
  const timestamp = new Date(value.replace(" ", "T") + "Z");
  return Number.isNaN(timestamp.getTime()) ? "" : date.format(timestamp) + " IST";
}

function field(label, value, wide = false) {
  return `<div${wide ? ' class="wide"' : ""}><dt>${label}</dt><dd>${escape(value) || '<span class="muted">—</span>'}</dd></div>`;
}

function section(title, fields) {
  return `<section class="detail-card"><h3>${title}</h3><dl>${fields.join("")}</dl></section>`;
}

function attachment(label, path) {
  return `<a class="attachment" href="${path}" target="_blank" rel="noopener noreferrer">
    <img src="${path}" alt="" loading="lazy" width="52" height="52">
    <span><strong>${label}</strong><small>Open full image ↗</small></span>
  </a>`;
}

function registration(row) {
  const reference = escape(row.reference);
  const code = displayReference(row.reference);
  const amount = currency.format(row.amount_paise / 100);
  const status = labels[row.status] ?? "";
  const initials = row.name.trim().split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0]).join("").toUpperCase();
  return `<details class="record">
    <summary class="record-row">
      <span class="identity"><span class="avatar" aria-hidden="true">${escape(initials)}</span>
        <span><strong>${escape(row.name)}</strong><small>${escape(row.email)}</small></span>
      </span>
      <span class="academic-summary">${escape(row.programme)}<small>Class of ${escape(row.graduation_year)}</small></span>
      <span class="fee-summary"><strong>${amount}</strong><small><code>${escape(row.registration_id ?? code)}</code></small></span>
      <span class="record-status"><span class="badge ${escape(row.status)}">${status}</span></span>
      <span class="record-toggle"><span class="expand-label">View details</span><span class="collapse-label">Close details</span><span class="chevron" aria-hidden="true"></span></span>
    </summary>
    <div class="record-body">
      <div class="detail-grid">
        ${section("Personal information", [
          field("Full name", row.name), field("Email address", row.email), field("Phone number", row.phone),
          field("Gender", row.gender), field("Current city", row.city), field("Current country", row.country),
        ])}
        ${section("Academic background", [
          field("Department", row.department), field("Degree and specialisation", row.programme),
          field("Enrollment or roll number", row.enrollment_number), field("Year of admission", row.admission_year),
          field("Graduation year", row.graduation_year), field("Thesis or dissertation", row.thesis_title, true),
        ])}
        ${section("Professional information", [
          field("Employer or organization", row.employer), field("Job title or role", row.job_title),
          field("Industry or sector", row.industry), field("LinkedIn profile URL", row.linkedin_url, true),
        ])}
        ${section("Payment and registration", [
          field("Registration ID", row.registration_id), field("Private status code", code), field("Payment amount", amount),
          field("Transaction reference (UTR)", row.transaction_reference), field("Status", status),
          field("Submitted", showDate(row.submitted_at)), field("Reviewed", showDate(row.reviewed_at)),
        ])}
      </div>
      <section class="detail-card documents">
        <div class="document-heading"><h3>Attachments</h3>
          <a class="button secondary pdf-download" href="/pdf/${reference}">Download PDF</a>
        </div>
        <div class="attachments">
          ${row.has_profile_photo ? attachment("Profile photo", `/photo/${reference}`) : '<p class="muted">Profile photo · —</p>'}
          ${attachment("Payment screenshot", `/proof/${reference}`)}
        </div>
      </section>
      ${row.status === "pending" ? `<form method="post" action="/review" class="review">
        <input type="hidden" name="reference" value="${reference}">
        <label><input type="checkbox" name="confirm" required> I checked the screenshot and bank records.</label>
        <div class="actions">
          <button class="button secondary danger" name="status" value="declined">Decline</button>
          <button class="button" name="status" value="verified">Verify payment</button>
        </div>
      </form>` : ""}
      <details class="delete-options">
        <summary>Delete registration</summary>
        <form method="post" action="/delete" class="delete-form">
          <input type="hidden" name="reference" value="${reference}">
          <p>This permanently deletes the registration and its uploaded files.</p>
          <label><input type="checkbox" name="confirm" required> I confirm the permanent deletion.</label>
          <button class="button secondary danger">Delete permanently</button>
        </form>
      </details>
    </div>
  </details>`;
}

export function dashboard({ rows, counts, filter, query, page, hasNext, notice }) {
  const totals = new Map(counts.map(({ status, total }) => [status, total]));
  const total = counts.reduce((sum, entry) => sum + entry.total, 0);
  const link = (status, nextPage = 1) => "/?" + escape(new URLSearchParams({ status, q: query, page: nextPage }));
  const stats = [["", "All registrations", total], ...Object.entries(labels).map(
    ([status, label]) => [status, label, totals.get(status) ?? 0],
  )];
  const noticeText = {
    deleted: "Registration and uploaded files deleted.",
    "delete-missing": "The registration was already removed or could not be found.",
    "delete-failed": "Deletion did not finish. The registration is still listed. Try again to complete cleanup.",
    saved: "Review saved. The applicant can see the updated status.",
    unchanged: "This registration is no longer pending or could not be found.",
  };
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>NIPER Alumni | Staff portal</title><style>${dashboardStyles}</style></head>
<body>
<header class="masthead"><div class="shell brand"><a href="/" class="brand-name">NIPER Raebareli <span>Alumni Association</span></a><span class="portal-label">Staff portal</span></div></header>
<main class="shell">
  <div class="page-heading"><h1>Alumni registrations</h1><p>Manage submissions and review payments.</p></div>
  ${Object.hasOwn(noticeText, notice) ? `<p class="notice" role="status">${noticeText[notice]}</p>` : ""}
  <nav class="stats" aria-label="Filter by registration status">
    ${stats.map(([status, label, count]) => `<a class="stat" href="${link(status)}"${filter === status ? ' aria-current="page"' : ""}><span><i class="dot ${status}" aria-hidden="true"></i>${label}</span><strong>${count}</strong></a>`).join("")}
  </nav>
  <section class="panel" aria-labelledby="records-title">
    <div class="toolbar">
      <div><h2 id="records-title">${filter ? `${labels[filter]} registrations` : "Registration records"}</h2><span class="muted">${rows.length} shown on this page</span></div>
      <form class="search" method="get" action="/">
        <input type="hidden" name="status" value="${escape(filter)}">
        <label class="sr-only" for="registration-search">Search registrations</label>
        <input id="registration-search" type="search" name="q" value="${escape(query)}" maxlength="120" placeholder="Name, email, UTR or ID">
        <button class="button secondary">Search</button>
        ${query ? `<a href="/?status=${escape(filter)}">Clear</a>` : ""}
      </form>
    </div>
    ${rows.length ? `<div class="record-row column-head" aria-hidden="true"><span>Alumnus</span><span>Programme</span><span>Fee / ID</span><span>Status</span><span></span></div>${rows.map(registration).join("")}`
      : '<div class="empty">No registrations match the current filters.</div>'}
    ${page > 1 || hasNext ? `<nav class="pagination" aria-label="Registration pages">
      ${page > 1 ? `<a href="${link(filter, page - 1)}">← Previous</a>` : "<span></span>"}
      <span>Page ${page}</span>
      ${hasNext ? `<a href="${link(filter, page + 1)}">Next →</a>` : "<span></span>"}
    </nav>` : ""}
  </section>
</main></body></html>`;
}
