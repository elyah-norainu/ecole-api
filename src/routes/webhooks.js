const router = require("express").Router();
const crypto = require("crypto");
const db = require("../db");
const { fail } = require("../http");

// Le corps brut (Buffer) est fourni par express.raw monté sur cette route dans app.js.
function signatureValid(raw, header) {
  if (!header || typeof header !== "string") return false;
  const secret = process.env.WEBHOOK_SECRET || "secret_examen_2027";
  const expected =
    "sha256=" + crypto.createHmac("sha256", secret).update(raw).digest("hex");
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

router.post("/payment", (req, res) => {
  const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from("");
  if (!signatureValid(raw, req.get("X-Webhook-Signature"))) {
    return fail(res, 401, "Signature invalide");
  }
  let payload;
  try {
    payload = JSON.parse(raw.toString("utf8"));
  } catch {
    return fail(res, 400, "Corps JSON invalide.");
  }

  if (payload.event === "payment.succeeded") {
    const id = payload.data && payload.data.enrollment_id;
    const e = id
      ? db.prepare("SELECT id FROM enrollments WHERE id = ?").get(id)
      : null;
    if (!e) return fail(res, 404, "Inscription introuvable.");
    db.prepare(
      "UPDATE enrollments SET payment_status = 'paid', status = 'active' WHERE id = ?",
    ).run(e.id);
  }
  res.status(200).json({ success: true, received: true });
});

module.exports = router;
