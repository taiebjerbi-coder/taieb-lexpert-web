/**
 * Vercel Serverless Function: POST /api/contact
 * Stores mission inquiries into Supabase (contact_requests table) and optionally
 * forwards an email notification to taieb.jerbi@taieb-lexpert.com via Resend.
 *
 * Configure in Vercel -> Project Settings -> Environment Variables:
 *   SUPABASE_URL               (e.g. https://xxxx.supabase.co)
 *   SUPABASE_SERVICE_ROLE_KEY  (service_role secret key from Supabase API settings)
 *   RESEND_API_KEY             (optional, for instant email alerts)
 *   CONTACT_NOTIFY_EMAIL       (defaults to taieb.jerbi@taieb-lexpert.com)
 */
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const { name, role, email, governorate, expertise_type, message, lang, website } = body;

    // Honeypot anti-spam check
    if (website) {
      return res.status(200).json({ ok: true });
    }

    if (!name || !email || !message) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const record = {
      full_name: String(name).trim().slice(0, 200),
      role: String(role || "").trim().slice(0, 100),
      email: String(email).trim().slice(0, 200),
      delegation: String(governorate || "").trim().slice(0, 150),
      expertise_type: String(expertise_type || "").trim().slice(0, 120),
      message: String(message).trim().slice(0, 5000),
      lang: lang === "ar" ? "ar" : "fr",
      status: "nouveau"
    };

    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const resendKey = process.env.RESEND_API_KEY;
    const notifyTo = process.env.CONTACT_NOTIFY_EMAIL || "taieb.jerbi@taieb-lexpert.com";

    if (!supabaseUrl && !resendKey) {
      return res.status(503).json({
        ok: false,
        fallback: "mailto",
        error: "Backend env vars not yet configured"
      });
    }

    // 1. Persist to Supabase Postgres via REST API (zero npm dependencies required)
    if (supabaseUrl && supabaseKey) {
      const sbRes = await fetch(`${supabaseUrl.replace(/\/$/, "")}/rest/v1/contact_requests`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": supabaseKey,
          "Authorization": `Bearer ${supabaseKey}`,
          "Prefer": "return=minimal"
        },
        body: JSON.stringify(record)
      });
      if (!sbRes.ok) {
        const errText = await sbRes.text();
        console.error("Supabase insert error:", sbRes.status, errText);
        return res.status(502).json({ ok: false, error: "Database error" });
      }
    }

    // 2. Optional instant email notification via Resend
    if (resendKey) {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${resendKey}`
        },
        body: JSON.stringify({
          from: "Taieb l'Expert <noreply@taieb-lexpert.com>",
          to: [notifyTo],
          reply_to: record.email,
          subject: `[taieb-lexpert.com] Nouvelle demande — ${record.expertise_type || "Expertise"} (${record.full_name})`,
          text: [
            `Nom : ${record.full_name}`,
            `Qualité : ${record.role}`,
            `E-mail : ${record.email}`,
            `Délégation (Mahdia) : ${record.delegation}`,
            `Objet : ${record.expertise_type}`,
            `Langue : ${record.lang.toUpperCase()}`,
            "",
            record.message
          ].join("\n")
        })
      }).catch((e) => console.error("Resend error:", e));
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("Contact API error:", err);
    return res.status(500).json({ ok: false, error: "Internal server error" });
  }
}
