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

const STATUS = ["pending", "active", "completed"];
const PAY = ["unpaid", "paid"];

router.get("/", (req, res) => {
  const p = paginate(req);
  const conds = [],
    args = [];
  if (req.query.status) {
    if (!STATUS.includes(req.query.status))
      return invalid(res, { status: [`Valeurs : ${STATUS.join(", ")}`] });
    conds.push("e.status = ?");
    args.push(req.query.status);
  }
  if (req.query.payment_status) {
    if (!PAY.includes(req.query.payment_status))
      return invalid(res, { payment_status: [`Valeurs : ${PAY.join(", ")}`] });
    conds.push("e.payment_status = ?");
    args.push(req.query.payment_status);
  }
  const where = conds.length ? "WHERE " + conds.join(" AND ") : "";
  const total = db
    .prepare(`SELECT COUNT(*) c FROM enrollments e ${where}`)
    .get(...args).c;
  const rows = db
    .prepare(
      `
    SELECT e.*, s.name AS student_name, c.title AS course_title
    FROM enrollments e JOIN students s ON s.id = e.student_id JOIN courses c ON c.id = e.course_id
    ${where} ORDER BY e.id DESC LIMIT ? OFFSET ?`,
    )
    .all(...args, p.per_page, p.offset);
  listResponse(res, rows, total, p);
});

router.post("/", (req, res) => {
  const { errors, clean } = validate(req.body, {
    student_id: { required: true, type: "int", min: 1 },
    course_id: { required: true, type: "int", min: 1 },
  });
  if (errors) return invalid(res, errors);
  if (!db.prepare("SELECT 1 FROM students WHERE id = ?").get(clean.student_id))
    return fail(res, 404, "Étudiant introuvable.");
  if (!db.prepare("SELECT 1 FROM courses WHERE id = ?").get(clean.course_id))
    return fail(res, 404, "Cours introuvable.");
  if (
    db
      .prepare(
        "SELECT 1 FROM enrollments WHERE student_id = ? AND course_id = ?",
      )
      .get(clean.student_id, clean.course_id)
  )
    return fail(res, 409, "Cet étudiant est déjà inscrit à ce cours.");
  const info = db
    .prepare("INSERT INTO enrollments (student_id, course_id) VALUES (?,?)")
    .run(clean.student_id, clean.course_id);
  ok(
    res,
    db
      .prepare("SELECT * FROM enrollments WHERE id = ?")
      .get(info.lastInsertRowid),
    "Inscription créée",
    201,
  );
});

router.patch("/:id/complete", (req, res) => {
  const e = db
    .prepare("SELECT * FROM enrollments WHERE id = ?")
    .get(req.params.id);
  if (!e) return fail(res, 404, "Inscription introuvable.");
  db.prepare("UPDATE enrollments SET status = 'completed' WHERE id = ?").run(
    e.id,
  );
  ok(
    res,
    db.prepare("SELECT * FROM enrollments WHERE id = ?").get(e.id),
    "Inscription terminée",
  );
});

module.exports = router;
