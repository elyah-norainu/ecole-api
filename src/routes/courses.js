const router = require("express").Router();
const db = require("../db");
const { requireAuth } = require("../auth");
const ai = require("../ai");
const {
  ok,
  fail,
  invalid,
  paginate,
  listResponse,
  validate,
} = require("../http");

const rules = {
  title: { required: true, type: "string", max: 160 },
  description: { type: "string", max: 2000 },
  price: { required: true, type: "number", min: 0 },
  duration_hours: { required: true, type: "int", min: 1 },
  instructor_id: { required: true, type: "int", min: 1 },
};
const SORTABLE = ["price", "title", "duration_hours", "created_at"];
const instructorExists = (id) =>
  db.prepare("SELECT 1 FROM instructors WHERE id = ?").get(id);
const getCourse = (id) =>
  db.prepare("SELECT * FROM courses WHERE id = ?").get(id);

router.get("/", (req, res) => {
  const p = paginate(req);
  const conds = [],
    args = [];
  if (req.query.instructor_id) {
    conds.push("instructor_id = ?");
    args.push(Number(req.query.instructor_id) || 0);
  }
  if (req.query.title) {
    conds.push("title LIKE ?");
    args.push(`%${req.query.title}%`);
  }
  const where = conds.length ? "WHERE " + conds.join(" AND ") : "";
  const sort = SORTABLE.includes(req.query.sort) ? req.query.sort : "id";
  const dir =
    String(req.query.direction).toLowerCase() === "desc" ? "DESC" : "ASC";
  const total = db
    .prepare(`SELECT COUNT(*) c FROM courses ${where}`)
    .get(...args).c;
  const rows = db
    .prepare(
      `
    SELECT c.*, i.name AS instructor_name FROM (SELECT * FROM courses ${where}) c
    JOIN instructors i ON i.id = c.instructor_id ORDER BY c.${sort} ${dir} LIMIT ? OFFSET ?`,
    )
    .all(...args, p.per_page, p.offset);
  listResponse(res, rows, total, p);
});

router.post("/", requireAuth, (req, res) => {
  const { errors, clean } = validate(req.body, rules);
  if (errors) return invalid(res, errors);
  if (!instructorExists(clean.instructor_id))
    return invalid(res, { instructor_id: ["Ce formateur n'existe pas."] });
  const info = db
    .prepare(
      "INSERT INTO courses (title, description, price, duration_hours, instructor_id) VALUES (?,?,?,?,?)",
    )
    .run(
      clean.title,
      clean.description || null,
      clean.price,
      clean.duration_hours,
      clean.instructor_id,
    );
  ok(res, getCourse(info.lastInsertRowid), "Cours créé", 201);
});

router.get("/:id", (req, res) => {
  const c = getCourse(req.params.id);
  if (!c) return fail(res, 404, "Cours introuvable.");
  c.instructor = db
    .prepare("SELECT * FROM instructors WHERE id = ?")
    .get(c.instructor_id);
  c.enrollments_count = db
    .prepare("SELECT COUNT(*) c FROM enrollments WHERE course_id = ?")
    .get(c.id).c;
  ok(res, c);
});

router.put("/:id", requireAuth, (req, res) => {
  const c = getCourse(req.params.id);
  if (!c) return fail(res, 404, "Cours introuvable.");
  const { errors, clean } = validate(req.body, rules, { partial: true });
  if (errors) return invalid(res, errors);
  if (clean.instructor_id && !instructorExists(clean.instructor_id))
    return invalid(res, { instructor_id: ["Ce formateur n'existe pas."] });
  const m = { ...c, ...clean };
  db.prepare(
    "UPDATE courses SET title=?, description=?, price=?, duration_hours=?, instructor_id=? WHERE id=?",
  ).run(
    m.title,
    m.description,
    m.price,
    m.duration_hours,
    m.instructor_id,
    c.id,
  );
  ok(res, getCourse(c.id), "Cours modifié");
});

// BONUS : suppression bloquée s'il existe des inscriptions actives
router.delete("/:id", requireAuth, (req, res) => {
  const c = getCourse(req.params.id);
  if (!c) return fail(res, 404, "Cours introuvable.");
  const active = db
    .prepare(
      "SELECT COUNT(*) c FROM enrollments WHERE course_id = ? AND status = 'active'",
    )
    .get(c.id).c;
  if (active > 0) {
    return fail(
      res,
      409,
      `Suppression impossible : ${active} inscription(s) active(s) existent pour ce cours.`,
    );
  }
  db.prepare("DELETE FROM courses WHERE id = ?").run(c.id);
  res.status(204).end();
});

// ---- IA ----
router.post("/:id/generate-description", requireAuth, async (req, res) => {
  const c = db
    .prepare(
      `SELECT c.*, i.specialty FROM courses c JOIN instructors i ON i.id = c.instructor_id WHERE c.id = ?`,
    )
    .get(req.params.id);
  if (!c) return fail(res, 404, "Cours introuvable.");
  if (c.description && c.description.trim()) {
    return ok(
      res,
      { course_id: c.id, description: c.description, generated: false },
      "Description déjà existante",
    );
  }
  try {
    const text = await ai.generate(c);
    db.prepare("UPDATE courses SET description = ? WHERE id = ?").run(
      text,
      c.id,
    );
    ok(
      res,
      { course_id: c.id, description: text, generated: true },
      "Description générée",
    );
  } catch (e) {
    fail(res, 503, `Fournisseur d'IA indisponible : ${e.message}`);
  }
});

router.get("/:id/description", (req, res) => {
  const c = getCourse(req.params.id);
  if (!c) return fail(res, 404, "Cours introuvable.");
  if (!c.description || !c.description.trim())
    return fail(res, 404, "Aucune description générée pour ce cours.");
  ok(res, { course_id: c.id, description: c.description });
});

// BONUS : streaming SSE
router.get("/:id/description/stream", async (req, res) => {
  const c = db
    .prepare(
      `SELECT c.*, i.specialty FROM courses c JOIN instructors i ON i.id = c.instructor_id WHERE c.id = ?`,
    )
    .get(req.params.id);
  if (!c) return fail(res, 404, "Cours introuvable.");
  const hasDesc = c.description && c.description.trim();
  if (!hasDesc && !process.env.OPENAI_API_KEY)
    return fail(res, 503, "Fournisseur d'IA indisponible : clé API absente.");

  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  res.flushHeaders();
  const send = (event, data) =>
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  try {
    if (hasDesc) {
      for (const w of c.description.split(/(\s+)/)) {
        send("chunk", { text: w });
        await new Promise((r) => setTimeout(r, 25));
      }
      send("done", { generated: false });
    } else {
      const full = await ai.stream(c, (t) => send("chunk", { text: t }));
      db.prepare("UPDATE courses SET description = ? WHERE id = ?").run(
        full,
        c.id,
      );
      send("done", { generated: true });
    }
  } catch (e) {
    send("error", { message: `Fournisseur d'IA indisponible : ${e.message}` });
  }
  res.end();
});

module.exports = router;
