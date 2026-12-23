const bcrypt = require("bcryptjs");

function seed(db) {
  db.pragma("foreign_keys = OFF");
  for (const t of [
    "enrollments",
    "courses",
    "students",
    "instructors",
    "users",
  ])
    db.exec(`DELETE FROM ${t}; DELETE FROM sqlite_sequence WHERE name='${t}';`);
  db.pragma("foreign_keys = ON");

  db.prepare("INSERT INTO users (name, email, password) VALUES (?,?,?)").run(
    "Administrateur",
    "admin@ecole.test",
    bcrypt.hashSync("Admin@2027", 10),
  );

  const ins = db.prepare(
    "INSERT INTO instructors (name, email, specialty) VALUES (?,?,?)",
  );
  [
    ["Hery Rakotoarisoa", "hery@cursus.test", "Développement web full stack"],
    [
      "Miora Randria",
      "miora@cursus.test",
      "Data science et intelligence artificielle",
    ],
    ["Tahina Andrianina", "tahina@cursus.test", "Cybersécurité et réseaux"],
  ].forEach((r) => ins.run(...r));

  const c = db.prepare(
    "INSERT INTO courses (title, description, price, duration_hours, instructor_id) VALUES (?,?,?,?,?)",
  );
  c.run(
    "Laravel et API REST",
    "Construisez des API REST robustes avec Laravel, de la base de données à la documentation.",
    600000,
    30,
    1,
  );
  c.run(
    "React pour débutants",
    "Maîtrisez les composants, les hooks et le routage pour créer vos premières interfaces.",
    450000,
    24,
    1,
  );
  c.run(
    "Python et Machine Learning",
    "Passez des bases de Python à vos premiers modèles prédictifs, étape par étape.",
    750000,
    40,
    2,
  );
  c.run("Sécurité des applications web", null, 550000, 20, 3);
  c.run("Introduction à la Data Science", null, 400000, 16, 2);

  const s = db.prepare(
    "INSERT INTO students (name, email, phone, enrolled_at) VALUES (?,?,?,?)",
  );
  s.run(
    "Aina Rasoanaivo",
    "aina@etu.test",
    "+261 34 00 111 01",
    "2026-09-05T08:00:00Z",
  );
  s.run(
    "Faly Rakotomalala",
    "faly@etu.test",
    "+261 33 00 222 02",
    "2026-09-06T09:30:00Z",
  );
  s.run(
    "Lalaina Ravelo",
    "lalaina@etu.test",
    "+261 32 00 333 03",
    "2026-09-10T10:15:00Z",
  );
  s.run(
    "Tsiory Andriamasy",
    "tsiory@etu.test",
    "+261 34 00 444 04",
    "2026-09-12T14:00:00Z",
  );

  const e = db.prepare(
    "INSERT INTO enrollments (student_id, course_id, status, payment_status) VALUES (?,?,?,?)",
  );
  e.run(1, 1, "active", "paid");
  e.run(1, 3, "pending", "unpaid");
  e.run(2, 1, "completed", "paid");
  e.run(2, 2, "active", "paid");
  e.run(3, 4, "pending", "unpaid");
  e.run(4, 5, "pending", "unpaid");
}

function seedIfEmpty(db) {
  if (db.prepare("SELECT COUNT(*) c FROM users").get().c === 0) seed(db);
}

module.exports = { seed, seedIfEmpty };

if (require.main === module) {
  const db = require("./db");
  db.init().then(() => {
    seed(db);
    db.flush();
    console.log(
      "Base peuplée : 3 formateurs, 5 cours, 4 étudiants, 6 inscriptions, 1 compte (admin@ecole.test / Admin@2027).",
    );
  });
}
