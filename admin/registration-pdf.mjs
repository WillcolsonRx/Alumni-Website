import "regenerator-runtime/runtime.js";
import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { displayReference } from "../lib/registration.mjs";
import { receiptImage } from "./receipt-images.mjs";

const width = 595.28;
const height = 841.89;
const margin = 42;
const navy = rgb(.063, .145, .227);
const teal = rgb(.03, .40, .37);
const ink = rgb(.09, .16, .24);
const muted = rgb(.31, .39, .47);
const pale = rgb(.94, .97, .97);
const line = rgb(.85, .90, .92);
const white = rgb(1, 1, 1);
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

  let page;
  let y;
  function newPage(banner) {
    page = pdf.addPage([width, height]);
    page.drawRectangle({ x: 0, y: height - 142, width, height: 142, color: navy });
    page.drawRectangle({ x: 0, y: height - 147, width, height: 5, color: teal });
    for (let index = 0; index < 4; index++) {
      page.drawLine({ start: { x: width - 110 + index * 20, y: height - 142 }, end: { x: width - 58 + index * 20, y: height }, color: rgb(.19, .42, .47), opacity: .55, thickness: 1 });
    }
    page.drawRectangle({ x: margin, y: height - 73, width: 43, height: 48, color: white });
    fitImage(page, logo, margin + 4, height - 69, 35, 40);
    page.drawText("NIPER RAEBARELI", { x: margin + 56, y: height - 44, size: 13, color: white, font: bold });
    page.drawText("ALUMNI ASSOCIATION", { x: margin + 56, y: height - 61, size: 9, color: rgb(.69, .82, .84), font: bold });
    page.drawText(banner, { x: margin, y: height - 114, size: 24, color: white, font: bold });
    y = height - 174;
  }

  function heading(text) {
    if (y < 98) newPage("Registration details");
    page.drawRectangle({ x: margin, y: y - 20, width: width - margin * 2, height: 24, color: pale });
    page.drawRectangle({ x: margin, y: y - 20, width: 3, height: 24, color: teal });
    page.drawText(text, { x: margin + 11, y: y - 12, size: 10.5, color: teal, font: bold });
    y -= 29;
  }

  function fields(entries) {
    const column = (width - margin * 2 - 16) / 2;
    for (let index = 0; index < entries.length; index += 2) {
      const pair = entries.slice(index, index + 2).map(([label, value]) => [label, wrap(value, column - 8, 10)]);
      const needed = 28 + Math.max(...pair.map(([, lines]) => lines.length)) * 14;
      if (y - needed < 46) newPage("Registration details");
      pair.forEach(([label, lines], columnIndex) => {
        const x = margin + columnIndex * (column + 16);
        page.drawText(label, { x, y: y - 11, size: 8.5, color: muted, font: bold });
        lines.forEach((text, lineIndex) => write(text, x, y - 27 - lineIndex * 14, 10));
      });
      y -= needed;
    }
    y -= 5;
  }

  newPage(title);
  page.drawRectangle({ x: width - margin - 86, y: y - 92, width: 86, height: 100, color: pale, borderColor: line, borderWidth: 1 });
  if (photo) fitImage(page, photo, width - margin - 83, y - 89, 80, 94);
  else page.drawText("Photo unavailable", { x: width - margin - 79, y: y - 48, size: 8, font: bold, color: muted });
  const nameLines = wrap(row.name, width - margin * 2 - 107, 19);
  nameLines.forEach((text, index) => write(text, margin, y - 16 - index * 23, 19));
  const summaryY = y - 20 - nameLines.length * 23;
  page.drawText(status, { x: margin, y: summaryY, size: 11, color: teal, font: bold });
  write("Registration reference  " + reference, margin, summaryY - 19, 10);
  y = Math.min(y - 112, summaryY - 39);

  heading("Personal information");
  fields([["Full name", row.name], ["Email address", row.email], ["Phone number", row.phone], ["Gender", row.gender], ["Current city", row.city], ["Current country", row.country]]);
  heading("Academic background");
  fields([["Department", row.department], ["Degree and specialisation", row.programme], ["Enrollment or roll number", row.enrollment_number], ["Year of admission", row.admission_year], ["Graduation year", row.graduation_year], ...(row.thesis_title ? [["Thesis or dissertation", row.thesis_title]] : [])]);
  heading("Professional information");
  fields([["Employer or organization", row.employer], ["Job title or role", row.job_title], ["Industry or sector", row.industry], ["LinkedIn profile URL", row.linkedin_url]]);

  newPage("Payment details and evidence");
  heading(verified ? "Verified payment" : "Payment review");
  fields([["Fee amount (INR)", "₹" + money.format(row.amount_paise / 100)], ["Payment status", status], ["Transaction reference (UTR)", row.transaction_reference], ["Registration reference", reference], ["Submitted", ist(row.submitted_at)], ["Reviewed", ist(row.reviewed_at)]]);
  heading("Uploaded payment screenshot");
  if (proof) {
    page.drawRectangle({ x: margin, y: 50, width: width - margin * 2, height: y - 50, borderColor: line, borderWidth: 1 });
    fitImage(page, proof, margin + 8, 58, width - margin * 2 - 16, y - 66);
  } else {
    write("Payment screenshot unavailable.", margin, y - 15, 10);
  }

  const pages = pdf.getPages();
  pages.forEach((current, index) => {
    current.drawLine({ start: { x: margin, y: 35 }, end: { x: width - margin, y: 35 }, color: line, thickness: 1 });
    current.drawText("NIPER RAEBARELI ALUMNI ASSOCIATION" + "  /  STAFF COPY", { x: margin, y: 22, size: 7.5, font: bold, color: muted });
    current.drawText(`${index + 1} / ${pages.length}`, { x: width - margin - 34, y: 22, size: 8, font: bold, color: muted });
  });
  const bytes = await pdf.save();
  if (bytes.length > 1_000_000) throw new Error("PDF exceeds 1 MB");
  return bytes;
}
