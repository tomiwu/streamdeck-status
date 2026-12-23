import { readFileSync } from "node:fs";
import { Project } from "ts-morph";
import { runCrapCheck } from "./crap/run.js";

const COVERAGE_FILE = "coverage/coverage-final.json";
const project = new Project({ skipAddingFilesFromTsConfig: true });

process.exitCode = runCrapCheck({
  readCoverage: () => JSON.parse(readFileSync(COVERAGE_FILE, "utf8")),
  loadSource: (path) => project.addSourceFileAtPath(path),
  log: (message) => console.log(message),
});
