import { execSync } from "node:child_process";

const rawDbUrl =
  process.env.DATABASE_URL_POOLED ??
  process.env.DATABASE_URL ??
  process.env.POSTGRES_URL ??
  "";

const isPostgres =
  rawDbUrl.startsWith("postgres://") || rawDbUrl.startsWith("postgresql://");

const schemaFlag = isPostgres ? "--schema=prisma/schema.postgres.prisma" : "";

console.log(
  `[build:prod] Detected database provider: ${isPostgres ? "postgresql" : "sqlite"}`,
);

// Use direct DATABASE_URL for schema sync when available (avoid pooled connection limits)
const cliDbUrl = process.env.DATABASE_URL || rawDbUrl;
const env = {
  ...process.env,
  ...(cliDbUrl ? { DATABASE_URL: cliDbUrl } : {}),
};

execSync(`npx prisma generate ${schemaFlag}`.trim(), { stdio: "inherit", env });

if (isPostgres) {
  execSync(`npx prisma db push --skip-generate ${schemaFlag}`.trim(), {
    stdio: "inherit",
    env,
  });
  execSync("npx tsx prisma/seed.ts", { stdio: "inherit", env });
} else if (!process.env.VERCEL) {
  execSync("npx prisma db push --skip-generate", { stdio: "inherit", env });
  execSync("npx tsx prisma/seed.ts", { stdio: "inherit", env });
}

execSync("npx next build", { stdio: "inherit", env });
