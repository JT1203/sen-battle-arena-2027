import nodemailer, { type Transporter } from "nodemailer";
import QRCode from "qrcode";
import { EVENT_CONFIG } from "@/config/event";
import {
  buildVerifyUrl,
  type EmailSendResult,
  type RegistrationRecord,
} from "@/lib/tickets";

export type { EmailSendResult };

interface CachedTempAccount {
  user: string;
  pass: string;
  smtp: {
    host: string;
    port: number;
    secure: boolean;
  };
}

let cachedTempAccount: CachedTempAccount | null = null;

async function getTransporter(): Promise<{
  transporter: Transporter;
  from: string;
  mode: "smtp" | "temp-ethereal";
}> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const port = Number(process.env.SMTP_PORT || "587");
  const secure = process.env.SMTP_SECURE === "true" || port === 465;

  if (host && user && pass) {
    const from =
      process.env.SMTP_FROM || `"${EVENT_CONFIG.event.name}" <${user}>`;
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });
    return { transporter, from, mode: "smtp" };
  }

  // Zero-config fallback: auto-create a real temporary Ethereal SMTP inbox
  if (!cachedTempAccount) {
    const account = await nodemailer.createTestAccount();
    cachedTempAccount = {
      user: account.user,
      pass: account.pass,
      smtp: account.smtp,
    };
  }

  const transporter = nodemailer.createTransport({
    host: cachedTempAccount.smtp.host,
    port: cachedTempAccount.smtp.port,
    secure: cachedTempAccount.smtp.secure,
    auth: {
      user: cachedTempAccount.user,
      pass: cachedTempAccount.pass,
    },
  });

  const from = `"${EVENT_CONFIG.event.name}" <${cachedTempAccount.user}>`;
  return { transporter, from, mode: "temp-ethereal" };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildTicketEmailHtml(
  record: RegistrationRecord,
  verifyUrl: string
): string {
  const isFF = record.game === "freefire";
  const isSquad = record.entryType === "squad" || Boolean(record.players?.length);
  const accent = isFF ? "#E03124" : "#FF5A1F";
  const titleText = isSquad
    ? `${escapeHtml(record.squadName || "Squad")}${record.squadTag ? ` [${escapeHtml(record.squadTag)}]` : ""}`
    : escapeHtml(record.fullName);

  const rosterRows =
    isSquad && record.players
      ? record.players
          .map(
            (p, idx) => `
          <tr>
            <td style="padding:8px 10px;border-bottom:1px solid #252A34;color:#A9B0BC;font-family:monospace;font-size:12px;">0${idx + 1}</td>
            <td style="padding:8px 10px;border-bottom:1px solid #252A34;color:#F4F5F7;font-size:13px;font-weight:600;">${escapeHtml(p.ign)}</td>
            <td style="padding:8px 10px;border-bottom:1px solid #252A34;color:#A9B0BC;font-size:12px;">${escapeHtml(p.fullName)}</td>
            <td style="padding:8px 10px;border-bottom:1px solid #252A34;color:#FF8852;font-family:monospace;font-size:12px;text-align:right;">${escapeHtml(p.uid)}</td>
          </tr>`
          )
          .join("") +
        (record.substitute
          ? `
          <tr>
            <td style="padding:8px 10px;color:#FF8852;font-family:monospace;font-size:11px;">SUB</td>
            <td style="padding:8px 10px;color:#F4F5F7;font-size:13px;font-weight:600;">${escapeHtml(record.substitute.ign)}</td>
            <td style="padding:8px 10px;color:#A9B0BC;font-size:12px;">${escapeHtml(record.substitute.fullName)}</td>
            <td style="padding:8px 10px;color:#FF8852;font-family:monospace;font-size:12px;text-align:right;">${escapeHtml(record.substitute.uid)}</td>
          </tr>`
          : "")
      : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(EVENT_CONFIG.event.name)} — Entry Ticket</title>
</head>
<body style="margin:0;padding:0;background-color:#090A0C;color:#F4F5F7;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#090A0C;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#0F1115;border:1px solid #252A34;">
          <tr>
            <td style="height:6px;background-color:${accent};font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding:28px 32px 20px;">
              <div style="font-family:monospace;font-size:11px;letter-spacing:0.18em;color:#A9B0BC;text-transform:uppercase;">
                ${escapeHtml(EVENT_CONFIG.brand.presenter)} · ${escapeHtml(EVENT_CONFIG.event.organisation)}
              </div>
              <h1 style="margin:10px 0 6px;font-size:32px;line-height:1.05;color:#F4F5F7;letter-spacing:0.01em;">
                <span style="color:#FF5A1F;">SEN</span> BATTLE ARENA 2027
              </h1>
              <div style="display:inline-block;margin-top:8px;padding:5px 12px;background-color:${accent};color:#090A0C;font-family:monospace;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;">
                ${isFF ? "FREE FIRE · 4-PLAYER SQUAD PASS" : "BGMI · 4-PLAYER SQUAD PASS"}
              </div>
            </td>
          </tr>

          <tr>
            <td style="padding:0 32px 24px;">
              <div style="background-color:#14171D;border:1px solid #252A34;padding:18px 20px;">
                <div style="font-family:monospace;font-size:10px;letter-spacing:0.16em;color:#6E7685;text-transform:uppercase;">
                  ${isSquad ? "Registered Squad" : "Registered Student"}
                </div>
                <div style="margin-top:4px;font-size:24px;font-weight:700;color:#F4F5F7;">
                  ${titleText}
                </div>
                <div style="margin-top:8px;font-size:13px;color:#A9B0BC;">
                  ${isSquad ? `Captain / IGL: ${escapeHtml(record.fullName)} · ` : ""}College ID: <strong style="color:#F4F5F7;">${escapeHtml(record.collegeId)}</strong>
                  ${!isSquad && record.ign ? ` · IGN: <strong style="color:#F4F5F7;">${escapeHtml(record.ign)}</strong> · UID: <strong style="color:#FF8852;">${escapeHtml(record.uid || "")}</strong>` : ""}
                </div>
              </div>
            </td>
          </tr>

          ${
            isSquad && rosterRows
              ? `<tr>
                  <td style="padding:0 32px 24px;">
                    <div style="font-family:monospace;font-size:10px;letter-spacing:0.16em;color:#6E7685;text-transform:uppercase;margin-bottom:8px;">
                      Verified Squad Roster
                    </div>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#090A0C;border:1px solid #252A34;">
                      ${rosterRows}
                    </table>
                  </td>
                </tr>`
              : ""
          }

          <tr>
            <td align="center" style="padding:8px 32px 24px;border-top:1px dashed #343B48;">
              <div style="font-family:monospace;font-size:11px;letter-spacing:0.16em;color:#FF5A1F;text-transform:uppercase;margin-top:20px;margin-bottom:12px;">
                Scan At Campus Gate For Entry
              </div>
              <div style="display:inline-block;background-color:#FFFFFF;padding:16px;border:2px solid #FFFFFF;">
                <img src="cid:sen-ticket-qr" width="200" height="200" alt="Entry Ticket QR Code" style="display:block;border:0;" />
              </div>
              <div style="margin-top:14px;font-family:monospace;font-size:20px;font-weight:700;letter-spacing:0.12em;color:#F4F5F7;">
                ${escapeHtml(record.ticketId)}
              </div>
              <div style="margin-top:4px;font-family:monospace;font-size:11px;color:#6E7685;">
                VERIFY CODE: ${escapeHtml(record.verifyCode)}
              </div>
              <div style="margin-top:18px;">
                <a href="${escapeHtml(verifyUrl)}" style="display:inline-block;padding:12px 24px;background-color:#FF5A1F;color:#090A0C;text-decoration:none;font-family:monospace;font-size:12px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;">
                  Open Live Entry Pass
                </a>
              </div>
            </td>
          </tr>

          <tr>
            <td style="padding:20px 32px;background-color:#090A0C;border-top:1px solid #252A34;font-size:12px;line-height:1.6;color:#A9B0BC;">
              <strong style="color:#F4F5F7;">Event Date:</strong> ${escapeHtml(EVENT_CONFIG.event.dayDisplay)}, ${escapeHtml(EVENT_CONFIG.event.dateDisplay)}<br />
              <strong style="color:#F4F5F7;">Time:</strong> ${escapeHtml(EVENT_CONFIG.event.timeDisplay)}<br />
              <strong style="color:#F4F5F7;">Venue:</strong> ${escapeHtml(EVENT_CONFIG.venue.fullAddress)}<br />
              <span style="display:block;margin-top:8px;color:#6E7685;font-size:11px;">
                Carry your valid college photo ID card along with this QR entry pass on tournament day.
              </span>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendTicketEmail(
  record: RegistrationRecord,
  origin: string
): Promise<EmailSendResult> {
  const verifyUrl = buildVerifyUrl(origin, record.ticketId, record.verifyCode);

  try {
    const { transporter, from, mode } = await getTransporter();

    const qrPngBuffer = await QRCode.toBuffer(verifyUrl, {
      type: "png",
      width: 420,
      margin: 2,
      color: {
        dark: "#090A0C",
        light: "#FFFFFF",
      },
    });

    const subject = `Your Entry Ticket — ${EVENT_CONFIG.event.name} (${record.ticketId})`;
    const text = [
      `${EVENT_CONFIG.event.name} — Official Entry Pass`,
      `Ticket ID: ${record.ticketId}`,
      `Verify Code: ${record.verifyCode}`,
      `Game: ${record.game === "freefire" ? "Free Fire (4-Player Squad)" : "BGMI (4-Player Squad)"}`,
      record.entryType === "squad" || record.players?.length
        ? `Squad: ${record.squadName}${record.squadTag ? ` [${record.squadTag}]` : ""} | Captain: ${record.fullName}`
        : `Player: ${record.fullName} | IGN: ${record.ign} | UID: ${record.uid}`,
      `College ID: ${record.collegeId}`,
      `Event: ${EVENT_CONFIG.event.dayDisplay}, ${EVENT_CONFIG.event.dateDisplay} · ${EVENT_CONFIG.event.timeDisplay}`,
      `Venue: ${EVENT_CONFIG.venue.fullAddress}`,
      `Verify URL: ${verifyUrl}`,
      "",
      "Present the attached QR code and your valid college ID card at the gate.",
    ].join("\n");

    const info = await transporter.sendMail({
      from,
      to: record.email,
      subject,
      text,
      html: buildTicketEmailHtml(record, verifyUrl),
      attachments: [
        {
          filename: `${record.ticketId}-qr.png`,
          content: qrPngBuffer,
          cid: "sen-ticket-qr",
          contentType: "image/png",
          contentDisposition: "inline",
        },
        {
          filename: `${record.ticketId}-ENTRY-TICKET-QR.png`,
          content: qrPngBuffer,
          contentType: "image/png",
          contentDisposition: "attachment",
        },
      ],
    });

    const preview =
      mode === "temp-ethereal"
        ? nodemailer.getTestMessageUrl(info) || undefined
        : undefined;

    return {
      sent: true,
      mode,
      to: record.email,
      from,
      messageId: info.messageId,
      previewUrl: preview || undefined,
    };
  } catch (err) {
    return {
      sent: false,
      mode: "failed",
      to: record.email,
      from: "",
      error: err instanceof Error ? err.message : "Could not send email.",
    };
  }
}
