// SQLite via sql.js (WebAssembly) : aucune compilation native, fonctionne sur tout poste avec Node.
// Petite couche de compatibilité : prepare().get/all/run, exec, pragma.
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const initSqlJs = require("sql.js");

const file = path.resolve(process.env.DB_PATH || "./data/ecole.sqlite");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  enrolled_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE TABLE IF NOT EXISTS instructors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  specialty TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE TABLE IF NOT EXISTS courses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT,
  price REAL NOT NULL DEFAULT 0,
  duration_hours INTEGER NOT NULL DEFAULT 1,
  instructor_id INTEGER NOT NULL REFERENCES instructors(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE TABLE IF NOT EXISTS enrollments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','completed')),
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid','paid')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  UNIQUE (student_id, course_id)
);`;

let raw = null;
let timer = null;

function flush() {
  if (!raw) return;
  clearTimeout(timer);
  timer = null;
  const data = raw.export(); // export() réinitialise les PRAGMA
  raw.run("PRAGMA foreign_keys = ON");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(data));
}
const persist = () => {
  if (!timer) timer = setTimeout(flush, 80);
};

const db = {
  async init() {
    const SQL = await initSqlJs();
    raw = fs.existsSync(file)
      ? new SQL.Database(fs.readFileSync(file))
      : new SQL.Database();
    raw.run("PRAGMA foreign_keys = ON");
    raw.exec(SCHEMA);
    flush();
    process.on("exit", flush);
    process.on("SIGINT", () => process.exit(0));
    process.on("SIGTERM", () => process.exit(0));
    return db;
  },
  flush,
  pragma(s) {
    raw.run("PRAGMA " + s);
  },
  exec(sql) {
    raw.exec(sql);
    persist();
  },
  prepare(sql) {
    return {
      get(...a) {
        const st = raw.prepare(sql);
        try {
          st.bind(a);
          return st.step() ? st.getAsObject() : undefined;
        } finally {
          st.free();
        }
      },
      all(...a) {
        const st = raw.prepare(sql),
          rows = [];
        try {
          st.bind(a);
          while (st.step()) rows.push(st.getAsObject());
        } finally {
          st.free();
        }
        return rows;
      },
      run(...a) {
        raw.run(sql, a);
        const changes = raw.getRowsModified();
        const lastInsertRowid = raw.exec("SELECT last_insert_rowid()")[0]
          .values[0][0];
        persist();
        return { changes, lastInsertRowid };
      },
    };
  },
};

module.exports = db;
