const router = require("express").Router();
const bcrypt = require("bcryptjs");
const db = require("../db");
const { sign } = require("../auth");
const { ok, fail, invalid, validate } = require("../http");

router.post("/login", (req, res) => {
  const { errors, clean } = validate(req.body, {
    email: { required: true, type: "email" },
    password: { required: true, type: "string" },
  });
  if (errors) return invalid(res, errors);
  const user = db
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(clean.email);
  if (!user || !bcrypt.compareSync(clean.password, user.password)) {
    return fail(res, 401, "Identifiants incorrects.");
  }
  return ok(
    res,
    {
      token: sign(user),
      token_type: "Bearer",
      user: { id: user.id, name: user.name, email: user.email },
    },
    "Connexion réussie",
  );
});

module.exports = router;
