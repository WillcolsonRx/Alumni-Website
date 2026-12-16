import { displayReference } from "../lib/registration.mjs";
import { base64, encodeSubject, sender, sendMail } from "./smtp.mjs";

export async function sendStaffAlert(socket, { password, reference, name, email, registrationId }) {
  const subject = `${name.replace(/\s+/g, " ")} || New alumni registration awaiting review`;
  const canReply = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+$/i.test(email);
  const body = [
    "A new alumni registration has been submitted and saved.",
    "",
    `Alumnus: ${name}`,
    `Email: ${email}`,
    `Registration ID: ${registrationId ?? "Unavailable"}`,
    `Private status code: ${displayReference(reference)}`,
    "Payment status: Pending staff verification",
    "",
    "Review the application and its payment evidence in the staff portal:",
    "https://niper-raebareli-alumni.vercel.app/admin",
  ].join("\r\n");
  const message = [
    `From: NIPER Raebareli Alumni Association <${sender}>`,
    `To: <${sender}>`,
    ...(canReply ? [`Reply-To: <${email}>`] : []),
    `Subject: ${encodeSubject(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <registration-alert-${reference}-${crypto.randomUUID()}@gmail.com>`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    base64(body).match(/.{1,76}/g).join("\r\n"),
    ".",
  ].join("\r\n");
  await sendMail(socket, { password, recipients: [sender], message });
}
