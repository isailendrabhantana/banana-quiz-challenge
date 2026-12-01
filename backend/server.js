import express from "express";
import session from "express-session";
import FileStoreFactory from "session-file-store";
import { mkdirSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnvFile } from "node:process";
import authRoutes from "./routes/authRoutes.js";
import quizRoutes from "./routes/quizRoutes.js";
import { requireAuth } from "./middleware/requireAuth.js";
import { requireAdmin } from "./middleware/requireAdmin.js";
import { getUsers } from "./storage/userStore.js";
import { getLeaderboard } from "./storage/leaderboardStore.js";

const here = path.dirname(fileURLToPath(import.meta.url));
// Load the project-root .env (next to the root package.json). Also accept
// backend/.env for users who keep backend configuration inside that folder.
// Existing shell/deployment environment variables take precedence.
for (const envPath of [path.resolve(here, "../.env"), path.join(here, ".env")]) {
  if (existsSync(envPath)) loadEnvFile(envPath);
}
const app = express();
const PORT = Number(process.env.PORT || 5000);
const FileStore = FileStoreFactory(session);
const sessionsPath = path.join(here, "sessions");
mkdirSync(sessionsPath, { recursive: true });

app.disable("x-powered-by");
app.use(express.json({ limit: "20kb" }));
app.use(session({
  name: "banana.sid",
  store: new FileStore({ path: sessionsPath, retries: 0, logFn: () => {} }),
  secret: process.env.SESSION_SECRET || "development-secret-change-before-deployment",
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 24 * 60 * 60 * 1000
  }
}));

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/quiz", requireAuth, quizRoutes);
app.get("/api/admin/leaderboard", requireAdmin, async (_req, res, next) => {
  try {
    const users = await getUsers();
    const leaderboard = await getLeaderboard(users);
    res.json({ leaderboard });
  } catch (error) { next(error); }
});

const dist = path.resolve(here, "../frontend/dist");
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    res.sendFile(path.join(dist, "index.html"));
  });
}
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ message: "Unexpected server error." });
});
app.listen(PORT, () => {
  console.log(`Backend ready: http://localhost:${PORT}`);
  if (!process.env.SESSION_SECRET) console.warn("Using development session secret.");
  if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
    console.warn("Admin login is not configured. Add ADMIN_EMAIL and ADMIN_PASSWORD to the project-root .env file and restart the backend.");
  } else {
    console.log("Administrator login is configured.");
  }
});
