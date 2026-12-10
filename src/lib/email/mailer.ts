import nodemailer from "nodemailer";
import { getPublicSiteMeta, requireEmailEnv } from "@/lib/env";
import { formatINR } from "@/lib/utils";

function createTransporter() {
  const env = requireEmailEnv();
  return nodemailer.createTransport({
    host: env.EMAIL_HOST,
    port: env.EMAIL_PORT,
    secure: env.EMAIL_SECURE,
    auth: {
      user: env.EMAIL_USER,
      pass: env.EMAIL_PASS,
    },
  });
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function sendPurchaseConfirmationEmail(input: {
  to: string;
  orderId: string;
  items: Array<{ title: string; finalPrice: number; fileNames: string[] }>;
  totalAmount: number;
  accessUrl: string;
  expiresDays: number;
}) {
  const env = requireEmailEnv();
  const { appName } = getPublicSiteMeta();
  const transporter = createTransporter();

  const itemRowsHtml = input.items
    .map(
      (item) =>
        `<tr>
          <td style="padding:10px 0;border-bottom:1px solid #e2e8f0;color:#0f172a;">
            <strong>${escapeHtml(item.title)}</strong><br/>
            <span style="font-size:12px;color:#64748b;">Files: ${escapeHtml(item.fileNames.join(", ") || "Digital download")}</span>
          </td>
          <td style="padding:10px 0;border-bottom:1px solid #e2e8f0;text-align:right;color:#0f172a;font-weight:600;">
            ${escapeHtml(formatINR(item.finalPrice))}
          </td>
        </tr>`
    )
    .join("");

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#f8fafc;">
      <div style="background:#ffffff;border-radius:12px;padding:28px;border:1px solid #e2e8f0;">
        <h1 style="margin:0 0 8px;font-size:22px;color:#0f172a;">Thank you for your purchase on ${escapeHtml(appName)}!</h1>
        <p style="margin:0 0 20px;color:#475569;font-size:14px;">
          Order ID: <strong>${escapeHtml(input.orderId)}</strong>
        </p>

        <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:14px;">
          ${itemRowsHtml}
          <tr>
            <td style="padding:12px 0 0;font-weight:700;color:#0f172a;">Total Paid</td>
            <td style="padding:12px 0 0;text-align:right;font-weight:700;color:#2563eb;font-size:16px;">${escapeHtml(formatINR(input.totalAmount))}</td>
          </tr>
        </table>

        <div style="margin:24px 0;text-align:center;">
          <a href="${escapeHtml(input.accessUrl)}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600;font-size:15px;">
            Access &amp; Download Your Files
          </a>
        </div>

        <p style="margin:0;color:#64748b;font-size:12px;line-height:1.5;">
          This secure access link expires in ${input.expiresDays} days. If it expires, you can request a fresh link anytime using the Resend Link option with your email address (${escapeHtml(input.to)}).
        </p>
      </div>
    </div>
  `;

  const text = [
    `Thank you for your purchase on ${appName}!`,
    `Order ID: ${input.orderId}`,
    `Total Paid: ${formatINR(input.totalAmount)}`,
    "",
    "Purchased items:",
    ...input.items.map((i) => `- ${i.title} (${formatINR(i.finalPrice)})`),
    "",
    `Access & download your files here (expires in ${input.expiresDays} days):`,
    input.accessUrl,
  ].join("\n");

  await transporter.sendMail({
    from: env.EMAIL_FROM,
    to: input.to,
    subject: `${appName} Order Confirmed (${input.orderId}) – Download Your Files`,
    text,
    html,
  });
}

export async function sendGuestOrderLinksEmail(input: {
  to: string;
  orders: Array<{
    orderId: string;
    totalAmount: number;
    createdAt: Date;
    accessUrl: string;
  }>;
  expiresDays: number;
}) {
  const env = requireEmailEnv();
  const { appName } = getPublicSiteMeta();
  const transporter = createTransporter();

  const rowsHtml = input.orders
    .map(
      (o) => `
      <div style="padding:14px;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:12px;">
        <div style="font-weight:600;color:#0f172a;font-size:14px;">Order ${escapeHtml(o.orderId)}</div>
        <div style="color:#64748b;font-size:12px;margin:4px 0 10px;">
          ${escapeHtml(o.createdAt.toDateString())} • ${escapeHtml(formatINR(o.totalAmount))}
        </div>
        <a href="${escapeHtml(o.accessUrl)}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;padding:8px 16px;border-radius:6px;font-size:13px;font-weight:600;">
          Download Files
        </a>
      </div>`
    )
    .join("");

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#f8fafc;">
      <div style="background:#ffffff;border-radius:12px;padding:28px;border:1px solid #e2e8f0;">
        <h1 style="margin:0 0 10px;font-size:20px;color:#0f172a;">Your ${escapeHtml(appName)} Download Links</h1>
        <p style="margin:0 0 18px;color:#475569;font-size:14px;">
          Here are fresh secure links for your paid orders. Each link expires in ${input.expiresDays} days.
        </p>
        ${rowsHtml}
      </div>
    </div>
  `;

  const text = [
    `Your ${appName} download links (valid for ${input.expiresDays} days):`,
    ...input.orders.map(
      (o) => `- Order ${o.orderId} (${formatINR(o.totalAmount)}): ${o.accessUrl}`
    ),
  ].join("\n");

  await transporter.sendMail({
    from: env.EMAIL_FROM,
    to: input.to,
    subject: `${appName} – Your Fresh Download Links`,
    text,
    html,
  });
}
