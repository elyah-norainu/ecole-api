const db = require("./db");
const { seedIfEmpty } = require("./seed");

db.init()
  .then(() => {
    seedIfEmpty(db);
    const app = require("./app");
    const port = process.env.PORT || 3000;
    app.listen(port, () => {
      console.log(`Cursus API   → http://localhost:${port}`);
      console.log(`Swagger UI   → http://localhost:${port}/api/docs`);
    });
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
