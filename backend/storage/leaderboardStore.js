import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const folder = path.join(here, "../data");
const file = path.join(folder, "quizResults.json");

async function ensure() {
  await mkdir(folder, { recursive: true });
  try { await readFile(file, "utf8"); }
  catch { await writeFile(file, "[]", "utf8"); }
}

async function getResults() {
  await ensure();
  return JSON.parse(await readFile(file, "utf8"));
}

export async function saveQuizResult(result) {
  const results = await getResults();
  if (results.some(item => item.quizId === result.quizId)) return;
  results.push(result);
  await writeFile(file, JSON.stringify(results, null, 2), "utf8");
}

export async function getLeaderboard(users) {
  const results = await getResults();
  const byUser = new Map();
  for (const result of results) {
    const current = byUser.get(result.userId) || { attempts: 0, bestScore: 0, latestScore: 0, lastPlayedAt: null };
    current.attempts += 1;
    current.bestScore = Math.max(current.bestScore, result.score);
    if (!current.lastPlayedAt || result.completedAt > current.lastPlayedAt) {
      current.latestScore = result.score;
      current.lastPlayedAt = result.completedAt;
    }
    byUser.set(result.userId, current);
  }
  return users.map(user => {
    const stats = byUser.get(user.id) || { attempts: 0, bestScore: 0, latestScore: 0, lastPlayedAt: null };
    return { username: user.username, email: user.email, createdAt: user.createdAt, ...stats };
  }).sort((a, b) => b.bestScore - a.bestScore || a.username.localeCompare(b.username));
}
