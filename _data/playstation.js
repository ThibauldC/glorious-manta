import { readFileSync } from "node:fs";

export default JSON.parse(readFileSync("_includes/playstation/playstation.json", "utf8"));
