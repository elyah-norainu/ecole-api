require("dotenv").config();
const path = require("path");
const fs = require("fs");
const express = require("express");
const cors = require("cors");
const swaggerUi = require("swagger-ui-express");
const YAML = require("yaml");
const { requireAuth } = require("./auth");
const { fail } = require("./http");

const app = express();
app.use(cors());

// Webhook : corps BRUT pour le calcul HMAC (doit précéder express.json)
app.use("/api/v1/webhooks/payment", express.raw({ type: "*/*", limit: "1mb" }));
app.use(express.json());

// Documentation Swagger UI
const spec = YAML.parse(
  fs.readFileSync(path.join(__dirname, "..", "openapi.yaml"), "utf8"),
);
const swaggerCss = fs.readFileSync(
  path.join(__dirname, "..", "public", "swagger-theme.css"),
  "utf8",
);
app.use(
  "/api/docs",
  swaggerUi.serve,
  swaggerUi.setup(spec, {
    customCss: swaggerCss,
    customSiteTitle: "Cursus — Documentation API",
    swaggerOptions: { persistAuthorization: true },
  }),
);
app.get("/api/docs.json", (req, res) => res.json(spec));

// API v1
const v1 = express.Router();
v1.use("/auth", require("./routes/auth"));
v1.use("/students", requireAuth, require("./routes/students"));
v1.use("/instructors", require("./routes/instructors"));
v1.use("/courses", require("./routes/courses"));
v1.use("/enrollments", requireAuth, require("./routes/enrollments"));
v1.use("/webhooks", require("./routes/webhooks"));
app.use("/api/v1", v1);

// Interface web
app.use(express.static(path.join(__dirname, "..", "public")));

app.use("/api", (req, res) => fail(res, 404, "Route introuvable."));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed")
    return fail(res, 400, "JSON invalide.");
  console.error(err);
  fail(res, 500, "Erreur interne du serveur.");
});

module.exports = app;
