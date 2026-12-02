import { readFileSync } from "node:fs";

export default JSON.parse(readFileSync("_includes/cabinet/cabinet.json", "utf8"));
