const DEFAULT_TELEGRAM_BOT_TOKEN = "9173760046:AAFt0ExUp57WI70MBjs3QVez2AsCp7r2V6o";
const DEFAULT_TELEGRAM_CHAT_ID = "-5362567284";

const MATCH_LABELS = {
  e: "точне",
  exact: "точне",
  p: "фразове",
  phrase: "фразове",
  b: "широке",
  broad: "широке",
};

function cleanAdField(value, maxLength) {
  if (typeof value !== "string") return "";
  const text = value.replace(/[\u0000-\u001F\u007F]/g, "").trim();
  if (!text || text.startsWith("{") || text === "(not set)" || text === "(not provided)") return "";
  return text.slice(0, maxLength);
}

function matchLabel(code) {
  return MATCH_LABELS[code.toLowerCase()] || code;
}

/**
 * Validate and forward order form submissions to Telegram without exposing the bot token in client JS.
 */
module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "Method Not Allowed" });
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ ok: false, error: "Invalid JSON" });
    }
  }

  if (!body || typeof body !== "object") {
    return res.status(400).json({ ok: false, error: "Invalid request body" });
  }

  if (body.botcheck) {
    return res.status(400).json({ ok: false, error: "Spam check failed" });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const product = typeof body.product === "string" ? body.product.trim() : "";
  const keyword = cleanAdField(body.keyword, 200);
  const matchtype = cleanAdField(body.matchtype, 20);
  const campaign = cleanAdField(body.campaign, 200);
  const fromGoogleAds = body.fromGoogleAds === true;

  const phoneDigits = phone.replace(/\D/g, "");
  if (!name || name.length > 100) {
    return res.status(400).json({ ok: false, error: "Invalid name" });
  }
  if (!phone || phone.length > 30 || !/^[+\d\s()-]+$/.test(phone) || phoneDigits.length < 10 || phoneDigits.length > 15) {
    return res.status(400).json({ ok: false, error: "Invalid phone" });
  }
  if (!product || product.length > 200) {
    return res.status(400).json({ ok: false, error: "Invalid product" });
  }

  const token = process.env.TELEGRAM_BOT_TOKEN || DEFAULT_TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID || DEFAULT_TELEGRAM_CHAT_ID;

  const lines = [
    "🖼 Нова заявка на картину — Podarunok",
    "",
    `👤 Ім'я: ${name}`,
    `📞 Телефон: ${phone}`,
    `🎨 Обрана картина: ${product}`,
  ];

  if (keyword) {
    lines.push(`🔑 Ключове слово: ${keyword}`);
    if (matchtype) lines.push(`🎯 Відповідність: ${matchLabel(matchtype)}`);
    if (campaign) lines.push(`📣 Кампанія: ${campaign}`);
  } else if (fromGoogleAds) {
    lines.push("🔑 Ключове слово: не передано з Google Ads");
  }

  const text = lines.join("\n");

  try {
    const tgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        chat_id: chatId,
        text,
      }),
      signal: AbortSignal.timeout(15000),
    });

    const tgData = await tgRes.json().catch(() => null);
    if (!tgRes.ok || !tgData || tgData.ok !== true) {
      return res.status(502).json({ ok: false, error: "Telegram API error" });
    }

    return res.status(200).json({ ok: true });
  } catch {
    return res.status(502).json({ ok: false, error: "Failed to reach Telegram API" });
  }
};
