// Utilitaires : format de réponse uniforme, pagination, validation.
const ok = (res, data, message = "OK", code = 200) =>
  res.status(code).json({ success: true, data, message });

const fail = (res, code, message, extra = {}) =>
  res.status(code).json({ success: false, message, ...extra });

const invalid = (res, errors) =>
  fail(res, 422, "Validation échouée", { errors });

function paginate(req, defaultPer = 15) {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const per_page = Math.min(
    Math.max(parseInt(req.query.per_page, 10) || defaultPer, 1),
    100,
  );
  return { page, per_page, offset: (page - 1) * per_page };
}

function listResponse(res, rows, total, { page, per_page }) {
  return res.status(200).json({
    success: true,
    data: rows,
    message: "OK",
    meta: {
      total,
      current_page: page,
      last_page: Math.max(Math.ceil(total / per_page), 1),
      per_page,
    },
  });
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// rules : { champ: { required, type: 'string'|'email'|'number'|'int', min, max, in } }
function validate(body, rules, { partial = false } = {}) {
  const errors = {};
  const clean = {};
  for (const [field, r] of Object.entries(rules)) {
    let v = body ? body[field] : undefined;
    const missing = v === undefined || v === null || v === "";
    if (missing) {
      if (r.required && !partial)
        errors[field] = [`Le champ ${field} est obligatoire.`];
      continue;
    }
    if (r.type === "email") {
      if (typeof v !== "string" || !EMAIL.test(v)) {
        errors[field] = ["L'email n'est pas valide."];
        continue;
      }
      v = v.trim().toLowerCase();
    } else if (r.type === "number" || r.type === "int") {
      const n = Number(v);
      if (!Number.isFinite(n)) {
        errors[field] = [`Le champ ${field} doit être numérique.`];
        continue;
      }
      if (r.type === "int" && !Number.isInteger(n)) {
        errors[field] = [`Le champ ${field} doit être un entier.`];
        continue;
      }
      if (r.min !== undefined && n < r.min) {
        errors[field] = [`Le champ ${field} doit être ≥ ${r.min}.`];
        continue;
      }
      v = n;
    } else {
      if (typeof v !== "string") {
        errors[field] = [`Le champ ${field} doit être une chaîne.`];
        continue;
      }
      v = v.trim();
      if (r.max && v.length > r.max) {
        errors[field] = [`Le champ ${field} dépasse ${r.max} caractères.`];
        continue;
      }
    }
    if (r.in && !r.in.includes(v)) {
      errors[field] = [`Valeur invalide (${r.in.join(", ")}).`];
      continue;
    }
    clean[field] = v;
  }
  return { errors: Object.keys(errors).length ? errors : null, clean };
}

module.exports = { ok, fail, invalid, paginate, listResponse, validate };
