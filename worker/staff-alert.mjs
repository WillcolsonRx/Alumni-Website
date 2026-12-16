import { displayReference } from "../lib/registration.mjs";

const sender = "niperralumni@gmail.com";
const encoder = new TextEncoder();

function base64(text) {
  return btoa(String.fromCharCode(...encoder.encode(text)));
}

function encodeSubject(subject) {
  const words = [];
  let chunk = "";
  for (const character of subject) {
    if (encoder.encode(chunk + character).length > 42) {
      words.push(`=?UTF-8?B?${base64(chunk)}?=`);
      chunk = "";
    }
    chunk += character;
  }
  words.push(`=?UTF-8?B?${base64(chunk)}?=`);
  return words.join("\r\n ");
}

export async function sendStaffAlert(socket, { password, reference, name, email, registrationId }) {
  const timeout = setTimeout(() => {
    void socket.close().catch(() => {});
  }, 15000);
  const reader = socket.readable.getReader();
  const writer = socket.writable.getWriter();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    async function expect(codes, stage) {
      while (true) {
        const end = buffer.indexOf("\r\n");
        if (end < 0) {
          const { done, value } = await reader.read();
          if (done) throw new Error(`SMTP ${stage} ended early`);
          buffer += decoder.decode(value, { stream: true });
          if (buffer.length > 16384) throw new Error("SMTP reply too long");
          continue;
        }
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        const reply = /^(\d{3})([ -])/.exec(line);
        if (!reply || !codes.includes(Number(reply[1]))) {
          throw new Error(`SMTP ${stage} failed (${reply?.[1] ?? "invalid reply"})`);
        }
        if (reply[2] === " ") return;
      }
    }

    async function command(line, codes, stage) {
      await writer.write(encoder.encode(line + "\r\n"));
      await expect(codes, stage);
    }

    await expect([220], "greeting");
    await command("EHLO niper-raebareli-alumni.vercel.app", [250], "EHLO");
    await command(`AUTH PLAIN ${base64(`\0${sender}\0${password}`)}`, [235], "authentication");
    await command(`MAIL FROM:<${sender}>`, [250], "sender");
    await command(`RCPT TO:<${sender}>`, [250, 251], "recipient");
    await command("DATA", [354], "DATA");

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
    await command(message, [250], "message acceptance");
  } finally {
    clearTimeout(timeout);
    reader.releaseLock();
    writer.releaseLock();
    await socket.close().catch(() => {});
  }
}
