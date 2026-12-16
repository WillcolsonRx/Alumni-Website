export const sender = "niperralumni@gmail.com";
const encoder = new TextEncoder();

export function base64(text) {
  return btoa(String.fromCharCode(...encoder.encode(text)));
}

export function encodeSubject(subject) {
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

export async function sendMail(socket, { password, recipients, message }) {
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
    for (const recipient of recipients) await command(`RCPT TO:<${recipient}>`, [250, 251], "recipient");
    await command("DATA", [354], "DATA");

    await command(message, [250], "message acceptance");
  } finally {
    clearTimeout(timeout);
    reader.releaseLock();
    writer.releaseLock();
    await socket.close().catch(() => {});
  }
}
