const sender = "alumni@niperrbl.ac.in";
const encoder = new TextEncoder();

function base64(text) {
  return btoa(String.fromCharCode(...encoder.encode(text)));
}

export async function sendGmailReceipt(socket, { email, password, reference, fee, statusUrl }) {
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

    if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+$/i.test(email)) {
      throw new Error("SMTP recipient address format unsupported");
    }
    await expect([220], "greeting");
    await command("EHLO niperrbl.ac.in", [250], "EHLO");
    await command(`AUTH PLAIN ${base64(`\0${sender}\0${password}`)}`, [235], "authentication");
    await command(`MAIL FROM:<${sender}>`, [250], "sender");
    await command(`RCPT TO:<${email}>`, [250, 251], "recipient");
    await command("DATA", [354], "DATA");

    const body = [
      "We received your NIPER Raebareli Alumni Association registration.",
      `Your registration is pending until staff verify your ${fee} payment.`,
      `Your private registration reference is ${reference}. Keep it for your records.`,
      `To check your status, enter the reference at ${statusUrl}`,
    ].join("\r\n\r\n");
    const message = [
      `From: NIPER Raebareli Alumni Association <${sender}>`,
      `To: <${email}>`,
      "Subject: NIPER Raebareli alumni registration received",
      `Date: ${new Date().toUTCString()}`,
      `Message-ID: <registration-${reference}@niperrbl.ac.in>`,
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
