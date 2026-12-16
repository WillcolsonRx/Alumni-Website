import { displayReference } from "../lib/registration.mjs";
import { base64, encodeSubject, sender, sendMail } from "./smtp.mjs";

const staffCopy = "willcolson543@gmail.com";

export function canSendApplicantConfirmation(email) {
  return /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+$/i.test(email);
}

function encodeAttachment(bytes) {
  const lines = [];
  for (let offset = 0; offset < bytes.length; offset += 57) {
    lines.push(btoa(String.fromCharCode(...bytes.subarray(offset, offset + 57))));
  }
  return lines.join("\r\n");
}

export async function sendApplicantConfirmation(socket, { password, reference, name, email, registrationId, pdf }) {
  const boundary = `niper-confirmation-${crypto.randomUUID()}`;
  const filename = `niper-registration-${reference}.pdf`;
  const subject = `${name.replace(/\s+/g, " ")} || Alumni registration received`;
  const body = [
    `Hello ${name},`,
    "",
    "We received your NIPER Raebareli Alumni Association registration. Your application is pending while staff verify your payment.",
    "",
    `Registration ID: ${registrationId ?? "Unavailable"}`,
    `Private status code: ${displayReference(reference)}`,
    "",
    "Your registration and payment record is attached. Check your status using the private code:",
    "https://niper-raebareli-alumni.vercel.app/#membership",
    "",
    "NIPER Raebareli Alumni Association",
  ].join("\r\n");
  const message = [
    `From: NIPER Raebareli Alumni Association <${sender}>`,
    `To: <${email}>`,
    `Cc: <${staffCopy}>`,
    `Subject: ${encodeSubject(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <registration-confirmation-${reference}-${crypto.randomUUID()}@gmail.com>`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    base64(body).match(/.{1,76}/g).join("\r\n"),
    `--${boundary}`,
    `Content-Type: application/pdf; name="${filename}"`,
    "Content-Transfer-Encoding: base64",
    `Content-Disposition: attachment; filename="${filename}"`,
    "",
    encodeAttachment(pdf),
    `--${boundary}--`,
    ".",
  ].join("\r\n");
  await sendMail(socket, { password, recipients: [...new Set([email, staffCopy])], message });
}
