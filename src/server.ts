import { app } from "./app.js";
import { config } from "./config.js";
import { initDb } from "./db.js";

initDb();

app.listen(config.port, () => {
  console.log(`UniMuseum API listening on http://localhost:${config.port}`);
});
