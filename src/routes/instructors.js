const router = require("express").Router();
const db = require("../db");
const { requireAuth } = require("../auth");
const { ok, invalid, paginate, listResponse, validate } = require("../http");

router.get("/", (req, res) => {
  const p = paginate(req);
  const total = db.prepare("SELECT COUNT(*) c FROM instructors").get().c;
  const rows = db
    .prepare("SELECT * FROM instructors ORDER BY name LIMIT ? OFFSET ?")
    .all(p.per_page, p.offset);
  listResponse(res, rows, total, p);
});

router.post("/", requireAuth, (req, res) => {
  const { errors, clean } = validate(req.body, {
    name: { required: true, type: "string", max: 120 },
    email: { required: true, type: "email" },
    specialty: { required: true, type: "string", max: 120 },
  });
  if (errors) return invalid(res, errors);
  if (db.prepare("SELECT 1 FROM instructors WHERE email = ?").get(clean.email))
    return invalid(res, { email: ["L'email est déjà utilisé."] });
  const info = db
    .prepare("INSERT INTO instructors (name, email, specialty) VALUES (?,?,?)")
    .run(clean.name, clean.email, clean.specialty);
  ok(
    res,
    db
      .prepare("SELECT * FROM instructors WHERE id = ?")
      .get(info.lastInsertRowid),
    "Formateur créé",
    201,
  );
});

module.exports = router;
