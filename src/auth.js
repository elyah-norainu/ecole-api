const jwt = require("jsonwebtoken");
const { fail } = require("./http");

const secret = () => process.env.JWT_SECRET || "dev_secret_a_changer";

const sign = (user) =>
  jwt.sign({ sub: user.id, email: user.email }, secret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || "8h",
  });

function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token)
    return fail(res, 401, "Token manquant ou mal formé.");
  try {
    req.user = jwt.verify(token, secret());
    next();
  } catch {
    return fail(res, 401, "Token invalide ou expiré.");
  }
}

module.exports = { sign, requireAuth };
