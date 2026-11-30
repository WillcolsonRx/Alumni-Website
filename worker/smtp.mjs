import { displayReference } from "../lib/registration.mjs";

const sender = "alumni@niperrbl.ac.in";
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

const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escape = (text) => text.replace(/[&<>"']/g, (character) => entities[character]);

function receiptDetails(candidate) {
  const sections = [
    ["Candidate details", [
      ["Full name", candidate.name], ["Email", candidate.email], ["Phone", candidate.phone],
      ["Gender", candidate.gender], ["Current city", candidate.city], ["Current country", candidate.country],
    ]],
    ["Academic details", [
      ["Department", candidate.department], ["Degree and specialisation", candidate.programme],
      ["Enrollment or roll number", candidate.enrollment_number], ["Admission year", candidate.admission_year],
      ["Graduation year", candidate.graduation_year], ["Thesis or dissertation", candidate.thesis_title],
    ]],
    ["Professional details", [
      ["Employer or organisation", candidate.employer], ["Job title or role", candidate.job_title],
      ["Industry or sector", candidate.industry], ["LinkedIn profile", candidate.linkedin_url],
    ]],
    ["Payment details", [
      ["Transaction reference (UTR)", candidate.transaction_reference],
      ["Registration submitted (UTC)", candidate.submitted_at],
      ["Payment verified (UTC)", candidate.reviewed_at],
      ["Profile photo", candidate.profile_photo_key ? "Received and stored privately" : null],
      ["Payment screenshot", candidate.screenshot_key ? "Received and stored privately" : null],
    ]],
  ];
  return sections.map(([title, rows]) => [title, rows.filter(([, value]) => value != null && value !== "")]);
}

function receiptHtml({ name, code, fee, statusUrl, verified, details }) {
  const logo = new URL("/institute/niper-emblem.png", statusUrl).href;
  return `<!doctype html><html lang="en"><body style="margin:0;background:#edf3fa;color:#172841;font-family:Arial,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#edf3fa"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background:#fff;border:1px solid #dce5ef;border-radius:16px;overflow:hidden">
<tr><td style="padding:22px 26px;border-top:5px solid #167d98;border-bottom:1px solid #dce5ef">
<table role="presentation" cellspacing="0" cellpadding="0"><tr><td style="padding-right:14px"><img src="${escape(logo)}" width="52" alt="NIPER Raebareli emblem" style="display:block;height:auto"></td>
<td style="font-size:15px;line-height:1.45;font-weight:bold;color:#10294e">NIPER Raebareli<br>Alumni Association</td></tr></table>
</td></tr>
<tr><td style="padding:25px 26px 30px;font-size:15px;line-height:1.6">
<p style="margin:0 0 10px"><span style="display:inline-block;background:#fff0ca;color:#704900;border-radius:16px;padding:3px 10px;font-size:12px;font-weight:bold">${verified ? "Payment verified" : "Pending payment verification"}</span></p>
<h1 style="margin:0 0 14px;color:#10294e;font-size:27px;line-height:1.2">${verified ? "Alumni registration fee receipt" : "Registration and payment submission received"}</h1>
<p style="margin:0 0 12px">Hello ${escape(name)},</p>
<p style="margin:0 0 18px">${verified ? "Staff verified your payment and confirmed your alumni registration." : "Staff will check your payment against the association’s bank records."} Fee amount <strong>${escape(fee)}</strong>.</p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f1f6fb;border:1px solid #dce5ef;border-radius:10px"><tr><td style="padding:12px 16px">
<div style="font-size:13px;color:#465e7a">Private registration reference</div>
<div style="font:bold 22px/1.6 monospace;color:#10294e;letter-spacing:2px;overflow-wrap:anywhere">${escape(code)}</div>
<div style="font-size:13px;color:#465e7a">Keep this code for your records.</div>
</td></tr></table>
 ${details.filter(([, rows]) => rows.length).map(([title, rows]) => `<h2 style="margin:22px 0 6px;color:#10294e;font-size:16px">${title}</h2>
<table width="100%" cellspacing="0" cellpadding="0" style="font-size:13px;border-top:1px solid #dce5ef;table-layout:fixed">
${rows.map(([label, value]) => `<tr><th scope="row" width="38%" align="left" style="padding:6px 8px 6px 0;border-bottom:1px solid #dce5ef;color:#465e7a">${label}</th><td style="padding:6px 0;border-bottom:1px solid #dce5ef;overflow-wrap:anywhere;word-break:break-word">${escape(String(value))}</td></tr>`).join("")}
</table>`).join("")}
<p style="margin:22px 0 0"><a href="${escape(statusUrl)}" style="display:inline-block;background:#124b78;color:#fff;text-decoration:none;border-radius:8px;padding:11px 17px;font-weight:bold">Check registration status</a></p>
</td></tr>
<tr><td style="padding:14px 26px;border-top:1px solid #dce5ef;color:#465e7a;font-size:13px">Questions? Reply to this email or contact <a href="mailto:${sender}" style="color:#124b78">${sender}</a>.</td></tr>
</table></td></tr></table></body></html>`;
}

export async function sendGmailReceipt(socket, { email, password, name, reference, fee, statusUrl, candidate }) {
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

    const code = displayReference(reference);
    const verified = candidate.status === "verified";
    const details = receiptDetails(candidate);
    const subject = `${name.replace(/\s+/g, " ")} || ${verified ? "Alumni registration fee receipt" : "Alumni registration received"}`;
    const body = [
      `Hello ${name},`,
      "We received your NIPER Raebareli Alumni Association registration.",
      verified ? `Staff verified your ${fee} payment and confirmed your alumni registration.`
        : `Your registration is pending until staff verify your ${fee} payment.`,
      `Your private registration reference is ${code}. Keep it for your records.`,
      `To check your status, enter the reference at ${statusUrl}`,
      ...details.filter(([, rows]) => rows.length).map(([title, rows]) =>
        [title, ...rows.map(([label, value]) => `${label}: ${value}`)].join("\r\n")),
    ].join("\r\n\r\n");
    const boundary = `niper-receipt-${reference}`;
    const parts = [["text/plain", body], ["text/html", receiptHtml({ name, code, fee, statusUrl, verified, details })]];
    const message = [
      `From: NIPER Raebareli Alumni Association <${sender}>`,
      `To: <${email}>`,
      `Subject: ${encodeSubject(subject)}`,
      `Date: ${new Date().toUTCString()}`,
      `Message-ID: <registration-${reference}-${candidate.status}-${crypto.randomUUID()}@niperrbl.ac.in>`,
      "MIME-Version: 1.0",
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      "",
      ...parts.flatMap(([type, content]) => [
        `--${boundary}`,
        `Content-Type: ${type}; charset=UTF-8`,
        "Content-Transfer-Encoding: base64",
        "",
        base64(content).match(/.{1,76}/g).join("\r\n"),
        "",
      ]),
      `--${boundary}--`,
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
