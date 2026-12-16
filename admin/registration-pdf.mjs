import "regenerator-runtime/runtime.js";
import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { displayReference } from "../lib/registration.mjs";
import { receiptImage } from "./receipt-images.mjs";

const width = 595.28;
const a4Height = 841.89;
const margin = 36;
const navy = rgb(.063, .145, .227);
const teal = rgb(.03, .40, .37);
const ink = rgb(.09, .16, .24);
const muted = rgb(.31, .39, .47);
const pale = rgb(.94, .97, .97);
const line = rgb(.85, .90, .92);
const money = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const dates = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

function ist(value) {
  if (!value) return null;
  const date = new Date(value.replace(" ", "T") + "Z");
  return Number.isNaN(date.getTime()) ? null : dates.format(date) + " IST";
}

function fitImage(page, image, x, y, boxWidth, boxHeight) {
  const size = image.scaleToFit(boxWidth, boxHeight);
  page.drawImage(image, { x: x + (boxWidth - size.width) / 2, y: y + (boxHeight - size.height) / 2, ...size });
}

export async function registrationPdf(row, bucket, assets) {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const regular = await pdf.embedFont(assets.latin, { subset: true });
  const devanagari = await pdf.embedFont(assets.devanagari, { subset: true });
  const bold = await pdf.embedFont(assets.bold, { subset: true });
  const logo = await pdf.embedPng(assets.logo);
  const photo = await receiptImage(pdf, bucket, row.profile_photo_key, 480, 100_000);
  const proof = await receiptImage(pdf, bucket, row.screenshot_key, 1250, 650_000);
  const reference = displayReference(row.reference);
  const verified = row.status === "verified";
  const title = verified ? "Membership fee receipt" : "Registration payment record";
  const status = { pending: "Pending payment verification", declined: "Payment declined", verified: "Payment verified" }[row.status];
  pdf.setTitle(title + " | " + reference);
  pdf.setAuthor("NIPER Raebareli Alumni Association");

  const latinSet = new Set(regular.getCharacterSet());
  const devanagariSet = new Set(devanagari.getCharacterSet());
  function runs(text) {
    const result = [];
    for (const character of text) {
      const point = character.codePointAt(0);
      const font = devanagariSet.has(point) && /\p{Script=Devanagari}/u.test(character) ? devanagari : regular;
      const glyph = latinSet.has(point) || devanagariSet.has(point) ? character : "?";
      if (result.at(-1)?.font === font) result.at(-1).text += glyph;
      else result.push({ font, text: glyph });
    }
    return result;
  }

  function textWidth(text, size) {
    return runs(text).reduce((total, run) => total + run.font.widthOfTextAtSize(run.text, size), 0);
  }

  function write(text, x, y, size, color = ink) {
    for (const run of runs(text)) {
      page.drawText(run.text, { x, y, size, color, font: run.font });
      x += run.font.widthOfTextAtSize(run.text, size);
    }
  }

  function wrap(value, available, size) {
    const words = String(value ?? "").trim().split(/\s+/).filter(Boolean);
    const lines = [];
    let current = "";
    for (const word of words) {
      const next = current ? current + " " + word : word;
      if (textWidth(next, size) <= available) {
        current = next;
        continue;
      }
      if (current) lines.push(current);
      current = "";
      for (const character of word) {
        if (current && textWidth(current + character, size) > available) {
          lines.push(current);
          current = "";
        }
        current += character;
      }
    }
    if (current) lines.push(current);
    return lines.length ? lines : ["—"];
  }

  // Layout direction adapted from Unslop by Damir Sokolovsky (CC BY 4.0).
  // https://heydamir.design/unslop
  const right = width - margin;
  const contentWidth = right - margin;
  const columnWidth = (contentWidth - 24) / 2;
  const columns = [
    [
      ["Personal information", [
        ["Email address", row.email], ["Phone number", row.phone], ["Gender", row.gender],
        ["Current city", row.city], ["Current country", row.country],
      ]],
      ["Academic background", [
        ["Department", row.department], ["Degree and specialisation", row.programme],
        ["Enrollment or roll number", row.enrollment_number], ["Year of admission", row.admission_year],
        ["Graduation year", row.graduation_year],
        ...(row.thesis_title ? [["Thesis or dissertation", row.thesis_title]] : []),
      ]],
    ],
    [
      ["Professional information", [
        ["Employer or organization", row.employer], ["Job title or role", row.job_title],
        ["Industry or sector", row.industry], ["LinkedIn profile URL", row.linkedin_url],
      ]],
      ["Payment details", [
        ["Transaction reference (UTR)", row.transaction_reference], ["Private status code", reference],
        ["Submitted", ist(row.submitted_at)], ["Reviewed", ist(row.reviewed_at)],
      ]],
    ],
  ];

  function layoutColumn(groups, size) {
    const valueX = 97;
    const leading = size + 3;
    let offset = 0;
    const layout = [];
    for (const [heading, entries] of groups) {
      layout.push({ heading, offset });
      offset += 19;
      for (const [field, value] of entries) {
        const fieldLines = wrap(field, valueX - 8, size);
        const values = wrap(value, columnWidth - valueX, size);
        layout.push({ fieldLines, values, offset });
        offset += Math.max(fieldLines.length, values.length) * leading + 4;
      }
      offset += 12;
    }
    return { layout, offset, leading, valueX };
  }
  const size = 10;
  const layouts = columns.map((column) => layoutColumn(column, size));
  const detailHeight = Math.max(...layouts.map(({ offset }) => offset));
  const nameLines = wrap(row.name, contentWidth - 86, 13);
  const identityHeight = Math.max(73, 39 + (nameLines.length - 1) * 16);
  const evidenceBottom = 48;
  const minEvidenceHeight = 132;
  const requiredHeight = margin + 70 + identityHeight + 56 + 22 + detailHeight + 10 + minEvidenceHeight + evidenceBottom;
  const height = Math.max(a4Height, Math.ceil(requiredHeight / 4) * 4);
  const page = pdf.addPage([width, height]);

  function rule(x, end, y, color = line) {
    page.drawLine({ start: { x, y }, end: { x: end, y }, color, thickness: .7 });
  }

  function label(text, x, y, size = 8) {
    page.drawText(text, { x, y, size, color: muted, font: bold });
  }

  const top = height - margin;
  fitImage(page, logo, margin, top - 38, 36, 38);
  page.drawText("NIPER Raebareli Alumni Association", { x: margin + 48, y: top - 17, size: 13, color: navy, font: bold });
  label("Membership records", margin + 48, top - 32, 9);
  rule(margin, right, top - 48, teal);

  const identityTop = top - 70;
  page.drawText(title, { x: margin, y: identityTop - 17, size: 21, color: navy, font: bold });
  nameLines.forEach((name, index) => write(name, margin, identityTop - 39 - index * 16, 13));
  const photoX = right - 64;
  const photoY = identityTop - 73;
  page.drawRectangle({ x: photoX, y: photoY, width: 64, height: 76, color: pale, borderColor: line, borderWidth: .7 });
  if (photo) fitImage(page, photo, photoX + 2, photoY + 2, 60, 72);
  else {
    label("Photo", photoX + 8, photoY + 40);
    label("unavailable", photoX + 8, photoY + 28);
  }

  const bandY = identityTop - identityHeight - 56;
  page.drawRectangle({ x: margin, y: bandY, width: contentWidth, height: 44, color: pale });
  label("Fee amount", margin + 12, bandY + 29);
  write("₹" + money.format(row.amount_paise / 100), margin + 12, bandY + 10, 15, teal);
  label("Registration ID", margin + 132, bandY + 29);
  write(row.registration_id ?? reference, margin + 132, bandY + 12, 10);
  label("Payment status", margin + 352, bandY + 29);
  write(status, margin + 352, bandY + 12, 10);

  const detailsTop = bandY - 22;
  layouts.forEach(({ layout, leading, valueX }, columnIndex) => {
    const x = margin + columnIndex * (columnWidth + 24);
    for (const entry of layout) {
      const y = detailsTop - entry.offset;
      if (entry.heading) {
        page.drawText(entry.heading, { x, y, size: 11, color: navy, font: bold });
        rule(x, x + columnWidth, y - 5);
      } else {
        entry.fieldLines.forEach((field, index) => write(field, x, y - index * leading, size, muted));
        entry.values.forEach((value, index) => write(value, x + valueX, y - index * leading, size));
      }
    }
  });

  const evidenceTop = detailsTop - detailHeight;
  page.drawText("Payment screenshot", { x: margin, y: evidenceTop, size: 11, color: navy, font: bold });
  const imageHeight = evidenceTop - evidenceBottom - 10;
  if (proof) {
    page.drawRectangle({ x: margin, y: evidenceBottom, width: contentWidth, height: imageHeight, borderColor: line, borderWidth: .7 });
    fitImage(page, proof, margin + 4, evidenceBottom + 4, contentWidth - 8, imageHeight - 8);
  } else {
    write("Payment screenshot unavailable", margin, evidenceTop - 19, 10, muted);
  }
  rule(margin, right, 34);
  label("NIPER Raebareli Alumni Association  /  Staff copy", margin, 22, 7.5);

  const bytes = await pdf.save();
  if (bytes.length > 1_000_000) throw new Error("PDF exceeds 1 MB");
  return bytes;
}
