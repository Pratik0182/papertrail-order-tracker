import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const root = process.cwd();
const envPath = path.join(root, ".env");
const envExamplePath = path.join(root, ".env.example");
const isReset = process.argv.includes("--reset");

if (!fs.existsSync(envPath) && fs.existsSync(envExamplePath)) {
  fs.copyFileSync(envExamplePath, envPath);
  console.log("Created .env from .env.example");
}

if (isReset) {
  for (const suffix of ["dev.db", "dev.db-journal", "dev.db-shm", "dev.db-wal"]) {
    const dbFile = path.join(root, "prisma", suffix);
    if (fs.existsSync(dbFile)) {
      fs.unlinkSync(dbFile);
      console.log(`Removed prisma/${suffix}`);
    }
  }
}

const env = {
  ...process.env,
  DATABASE_URL: process.env.DATABASE_URL || "file:./dev.db",
};

execSync("npx prisma generate", { stdio: "inherit", env });
execSync("npx prisma db push --skip-generate", { stdio: "inherit", env });
execSync("npx tsx prisma/seed.ts", { stdio: "inherit", env });

console.log("Setup complete.");
