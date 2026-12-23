const router = require("express").Router();
const db = require("../db");
const {
  ok,
  fail,
  invalid,
  paginate,
  listResponse,
  validate,
} = require("../http");

const rules = {
  name: { required: true, type: "string", max: 120 },
  email: { required: true, type: "email" },
  phone: { type: "string", max: 30 },
  enrolled_at: { type: "string", max: 40 },
};
const emailTaken = (email, exceptId = 0) =>
  db
    .prepare("SELECT 1 FROM students WHERE email = ? AND id != ?")
    .get(email, exceptId);

router.get("/", (req, res) => {
  const p = paginate(req);
  const name = (req.query.name || "").trim();
  const where = name ? "WHERE name LIKE ?" : "";
  const args = name ? [`%${name}%`] : [];
  const total = db
    .prepare(`SELECT COUNT(*) c FROM students ${where}`)
    .get(...args).c;
  const rows = db
    .prepare(
      `SELECT * FROM students ${where} ORDER BY id DESC LIMIT ? OFFSET ?`,
    )
    .all(...args, p.per_page, p.offset);
  listResponse(res, rows, total, p);
});

router.post("/", (req, res) => {
  const { errors, clean } = validate(req.body, rules);
  if (errors) return invalid(res, errors);
  if (emailTaken(clean.email))
    return invalid(res, { email: ["L'email est déjà utilisé."] });
  const enrolled = clean.enrolled_at || new Date().toISOString();
  const info = db
    .prepare(
      "INSERT INTO students (name, email, phone, enrolled_at) VALUES (?,?,?,?)",
    )
    .run(clean.name, clean.email, clean.phone || null, enrolled);
  const row = db
    .prepare("SELECT * FROM students WHERE id = ?")
    .get(info.lastInsertRowid);
  ok(res, row, "Étudiant créé", 201);
});

router.get("/:id", (req, res) => {
  const s = db
    .prepare("SELECT * FROM students WHERE id = ?")
    .get(req.params.id);
  if (!s) return fail(res, 404, "Étudiant introuvable.");
  s.enrollments = db
    .prepare(
      `
    SELECT e.*, c.title AS course_title FROM enrollments e
    JOIN courses c ON c.id = e.course_id WHERE e.student_id = ? ORDER BY e.id DESC`,
    )
    .all(s.id);
  ok(res, s);
});

router.put("/:id", (req, res) => {
  const s = db
    .prepare("SELECT * FROM students WHERE id = ?")
    .get(req.params.id);
  if (!s) return fail(res, 404, "Étudiant introuvable.");
  const { errors, clean } = validate(req.body, rules, { partial: true });
  if (errors) return invalid(res, errors);
  if (clean.email && emailTaken(clean.email, s.id))
    return invalid(res, { email: ["L'email est déjà utilisé."] });
  const m = { ...s, ...clean };
  db.prepare(
    "UPDATE students SET name=?, email=?, phone=?, enrolled_at=? WHERE id=?",
  ).run(m.name, m.email, m.phone, m.enrolled_at, s.id);
  ok(
    res,
    db.prepare("SELECT * FROM students WHERE id = ?").get(s.id),
    "Étudiant modifié",
  );
});

router.delete("/:id", (req, res) => {
  const info = db
    .prepare("DELETE FROM students WHERE id = ?")
    .run(req.params.id);
  if (!info.changes) return fail(res, 404, "Étudiant introuvable.");
  res.status(204).end();
});

module.exports = router;
