const crypto = require("node:crypto");
const path = require("node:path");
const bcrypt = require("bcryptjs");
const express = require("express");
const session = require("express-session");
const { rateLimit } = require("express-rate-limit");
const helmet = require("helmet");
const { db, DATA_DIRECTORY } = require("./db");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === "production";
const HOST = process.env.HOST || (IS_PRODUCTION ? "0.0.0.0" : "127.0.0.1");
const SESSION_SECRET = process.env.SESSION_SECRET || (IS_PRODUCTION ? "" : crypto.randomBytes(48).toString("hex"));
const SESSION_COOKIE = "kunjorowesi.sid";
const ADMIN_DIRECTORY = path.join(__dirname, "admin");

if (SESSION_SECRET.length < 32) {
  throw new Error("SESSION_SECRET wajib disetel dan minimal 32 karakter saat NODE_ENV=production.");
}

if (process.env.TRUST_PROXY === "1") {
  app.set("trust proxy", 1);
}

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        imgSrc: ["'self'", "data:", "https://images.unsplash.com", "https://nulebak.id"],
        frameSrc: ["https://maps.google.com", "https://www.google.com"],
        connectSrc: ["'self'"],
      },
    },
    hsts: IS_PRODUCTION ? undefined : false,
  }),
);
app.use(express.json({ limit: "32kb" }));
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

class SQLiteSessionStore extends session.Store {
  constructor(database) {
    super();
    this.database = database;
    this.readSession = database.prepare("SELECT data, expires_at FROM sessions WHERE sid = ?");
    this.writeSession = database.prepare(`
      INSERT INTO sessions (sid, data, expires_at) VALUES (?, ?, ?)
      ON CONFLICT(sid) DO UPDATE SET data = excluded.data, expires_at = excluded.expires_at
    `);
    this.deleteSession = database.prepare("DELETE FROM sessions WHERE sid = ?");
    this.deleteExpiredSessions = database.prepare("DELETE FROM sessions WHERE expires_at <= ?");
  }

  get(sid, callback) {
    try {
      const row = this.readSession.get(sid);
      if (!row || row.expires_at <= Date.now()) {
        if (row) this.deleteSession.run(sid);
        return callback(null, null);
      }
      return callback(null, JSON.parse(row.data));
    } catch (error) {
      return callback(error);
    }
  }

  set(sid, sess, callback) {
    try {
      const expiresAt = sess.cookie.expires
        ? new Date(sess.cookie.expires).getTime()
        : Date.now() + 8 * 60 * 60 * 1000;
      this.writeSession.run(sid, JSON.stringify(sess), expiresAt);
      this.deleteExpiredSessions.run(Date.now());
      if (callback) callback(null);
    } catch (error) {
      if (callback) callback(error);
      else throw error;
    }
  }

  destroy(sid, callback) {
    try {
      this.deleteSession.run(sid);
      if (callback) callback(null);
    } catch (error) {
      if (callback) callback(error);
      else throw error;
    }
  }

  touch(sid, sess, callback) {
    try {
      const expiresAt = sess.cookie.expires
        ? new Date(sess.cookie.expires).getTime()
        : Date.now() + 8 * 60 * 60 * 1000;
      this.database
        .prepare("UPDATE sessions SET data = ?, expires_at = ? WHERE sid = ?")
        .run(JSON.stringify(sess), expiresAt, sid);
      if (callback) callback(null);
    } catch (error) {
      if (callback) callback(error);
      else throw error;
    }
  }
}

app.use(
  session({
    name: SESSION_COOKIE,
    secret: SESSION_SECRET,
    store: new SQLiteSessionStore(db),
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "strict",
      secure: IS_PRODUCTION,
      maxAge: 8 * 60 * 60 * 1000,
      path: "/",
    },
  }),
);

function requireSameOrigin(req, res, next) {
  const expectedOrigin = `${req.protocol}://${req.get("host")}`;
  if (req.get("origin") !== expectedOrigin) {
    return res.status(403).json({ error: "Permintaan lintas situs tidak diizinkan." });
  }
  return next();
}

function requireAdmin(req, res, next) {
  if (!req.session.admin) {
    return res.status(401).json({ error: "Sesi admin tidak ditemukan. Silakan masuk kembali." });
  }
  return next();
}

function requireAdminPage(req, res, next) {
  if (!req.session.admin) {
    return res.redirect("/admin/login");
  }
  return next();
}

function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => (error ? reject(error) : resolve()));
  });
}

function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((error) => (error ? reject(error) : resolve()));
  });
}

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Terlalu banyak percobaan masuk. Coba lagi beberapa saat." },
});

app.get("/admin", (req, res) => {
  res.redirect(req.session.admin ? "/admin/dashboard" : "/admin/login");
});

app.get("/admin/login", (req, res) => {
  if (req.session.admin) return res.redirect("/admin/dashboard");
  return res.sendFile(path.join(ADMIN_DIRECTORY, "login.html"));
});

app.get("/admin/dashboard", requireAdminPage, (req, res) => {
  res.sendFile(path.join(ADMIN_DIRECTORY, "dashboard.html"));
});

app.get("/admin/assets/:asset", (req, res, next) => {
  const allowedAssets = new Set(["admin.css", "login.js", "dashboard.js"]);
  if (!allowedAssets.has(req.params.asset)) return next();
  return res.sendFile(path.join(ADMIN_DIRECTORY, req.params.asset));
});

app.get("/api/admin/session", (req, res) => {
  if (!req.session.admin) return res.json({ authenticated: false });
  return res.json({ authenticated: true, username: req.session.admin.username });
});

app.post("/api/admin/login", requireSameOrigin, loginLimiter, async (req, res) => {
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!username || username.length > 32 || !password || password.length > 256) {
    return res.status(400).json({ error: "Masukkan nama pengguna dan kata sandi yang valid." });
  }

  const admin = db.prepare("SELECT id, username, password_hash FROM admin_users WHERE username = ?").get(username);
  const passwordMatches = admin ? await bcrypt.compare(password, admin.password_hash) : false;
  if (!passwordMatches) {
    return res.status(401).json({ error: "Nama pengguna atau kata sandi tidak sesuai." });
  }

  await regenerateSession(req);
  req.session.admin = { id: admin.id, username: admin.username };
  await saveSession(req);
  return res.json({ username: admin.username });
});

app.post("/api/admin/logout", requireSameOrigin, requireAdmin, (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie(SESSION_COOKIE, {
      httpOnly: true,
      sameSite: "strict",
      secure: IS_PRODUCTION,
      path: "/",
    });
    return res.status(204).end();
  });
});

const NEWS_FIELDS = ["title", "category", "summary"];
const ALLOWED_CATEGORIES = new Set(["Kabar Desa", "Agenda", "Wisata", "Kegiatan Warga"]);

function validateNews(req, res, next) {
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const news = Object.fromEntries(
    NEWS_FIELDS.map((field) => [field, typeof body[field] === "string" ? body[field].trim() : ""]),
  );

  if (news.title.length < 4 || news.title.length > 120) {
    return res.status(400).json({ error: "Judul harus berisi 4–120 karakter." });
  }
  if (!ALLOWED_CATEGORIES.has(news.category)) {
    return res.status(400).json({ error: "Pilih kategori berita yang tersedia." });
  }
  if (news.summary.length < 10 || news.summary.length > 600) {
    return res.status(400).json({ error: "Ringkasan harus berisi 10–600 karakter." });
  }
  req.validatedNews = news;
  return next();
}

const NEWS_SELECT = "SELECT id, title, category, summary, created_at, updated_at FROM news";

app.get("/api/news", (req, res) => {
  const news = db.prepare(`${NEWS_SELECT} ORDER BY created_at DESC, id DESC LIMIT 100`).all();
  return res.json(news);
});

app.get("/api/admin/news", requireAdmin, (req, res) => {
  const news = db.prepare(`${NEWS_SELECT} ORDER BY created_at DESC, id DESC LIMIT 100`).all();
  return res.json(news);
});

app.post("/api/admin/news", requireSameOrigin, requireAdmin, validateNews, (req, res) => {
  const result = db
    .prepare("INSERT INTO news (title, category, summary) VALUES (@title, @category, @summary)")
    .run(req.validatedNews);
  const news = db.prepare(`${NEWS_SELECT} WHERE id = ?`).get(result.lastInsertRowid);
  return res.status(201).json(news);
});

app.put("/api/admin/news/:id", requireSameOrigin, requireAdmin, validateNews, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "ID berita tidak valid." });

  const result = db
    .prepare(`
      UPDATE news
      SET title = @title, category = @category, summary = @summary,
          updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
      WHERE id = @id
    `)
    .run({ ...req.validatedNews, id });
  if (result.changes === 0) return res.status(404).json({ error: "Berita tidak ditemukan." });

  const news = db.prepare(`${NEWS_SELECT} WHERE id = ?`).get(id);
  return res.json(news);
});

app.delete("/api/admin/news/:id", requireSameOrigin, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "ID berita tidak valid." });
  const result = db.prepare("DELETE FROM news WHERE id = ?").run(id);
  if (result.changes === 0) return res.status(404).json({ error: "Berita tidak ditemukan." });
  return res.status(204).end();
});

const publicFiles = new Set([
  "index.html",
  "profil.html",
  "pemerintahan.html",
  "pendidikan.html",
  "olahraga.html",
  "berita.html",
  "organisasi.html",
  "kontak.html",
  "styles.css",
  "theme.js",
  "site.js",
  "news-public.js",
  "islamic-geometric-pattern.svg",
  "islamic-mountain-landscape.svg",
]);
const servePublicFile = express.static(__dirname, { dotfiles: "deny", index: false });

app.get("/", (req, res) => res.sendFile(path.join(__dirname, "index.html")));
app.use((req, res, next) => {
  const filename = req.path.slice(1);
  if (!publicFiles.has(filename)) return next();
  return servePublicFile(req, res, next);
});

app.use((req, res) => res.status(404).send("Halaman tidak ditemukan."));
app.use((error, req, res, next) => {
  console.error(error);
  if (res.headersSent) return next(error);
  return res.status(500).json({ error: "Terjadi kesalahan pada server." });
});

app.listen(PORT, HOST, () => {
  console.log(`Portal Desa Kunjorowesi berjalan di http://localhost:${PORT}`);
  console.log(`Database tersimpan di ${DATA_DIRECTORY}`);
});
