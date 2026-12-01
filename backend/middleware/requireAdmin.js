export function requireAdmin(req, res, next) {
  if (req.session?.role !== "admin") {
    return res.status(403).json({ message: "Administrator access required." });
  }
  next();
}
