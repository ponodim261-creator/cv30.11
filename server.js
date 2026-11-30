const express = require("express");
const mysql = require("mysql2");
const bcrypt = require("bcryptjs");
const path = require("path");
const app = express();

let cookieParser;
try {
  cookieParser = require("cookie-parser");
} catch (error) {
  if (error.code !== "MODULE_NOT_FOUND" || !error.message.includes("'cookie-parser'")) throw error;
  console.warn("cookie-parser is not installed; using a minimal cookie parser");
  cookieParser = () => (req, res, next) => {
    req.cookies = Object.create(null);
    for (const item of (req.headers.cookie || "").split(";")) {
      const separator = item.indexOf("=");
      if (separator < 0) continue;
      const name = item.slice(0, separator).trim();
      const value = item.slice(separator + 1).trim();
      if (name) req.cookies[name] = decodeURIComponent(value);
    }
    next();
  };
}

app.use(express.json({ limit: "16kb" }));
app.use(cookieParser());
app.use(express.static(__dirname));

const db = mysql.createPool({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT) || 3307,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "kniznica_db",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: ["DATE"]
});

db.getConnection((error, connection) => {
  if (error) console.error("Chyba databazy:", error.message);
  else {
    console.log("Databaza pripojena");
    connection.release();
  }
});

const bookColumns = {
  id: "id",
  nazov: "nazov",
  autor: "autor",
  rok: "rok",
  cena: "cena"
};

async function bookExists(id) {
  const [rows] = await db.promise().execute("SELECT id FROM knihy WHERE id = ?", [id]);
  return rows.length > 0;
}

const listBooks = async (req, res) => {
  const hladat = typeof req.query.hladat === "string" ? req.query.hladat.trim() : "";
  const requestedSort = typeof req.query.zoradit === "string" ? req.query.zoradit : "id";
  const stlpec = Object.hasOwn(bookColumns, requestedSort) ? bookColumns[requestedSort] : bookColumns.id;
  const smer = req.query.smer === "DESC" ? "DESC" : "ASC";
  const parametre = [];
  let sql = "SELECT id, nazov, autor, rok, cena, vymazana, pocet_kusov, kategoria FROM knihy";

  if (hladat) {
    sql += " WHERE nazov LIKE ? OR autor LIKE ?";
    parametre.push(`%${hladat}%`, `%${hladat}%`);
  }
  sql += ` ORDER BY ${stlpec} ${smer}`;

  try {
    const [knihy] = await db.promise().query(sql, parametre);
    res.json(knihy);
  } catch (error) {
    console.error("Chyba pri nacitani knih:", error.message);
    res.status(500).send("Databaza je docasne nedostupna");
  }
};

app.get("/api/knihy", listBooks);
app.get("/api/knihi", listBooks);

app.post(["/api/knihy", "/api/knihi"], async (req, res) => {
  const { nazov, autor, rok, cena } = req.body || {};
  const bookYear = Number(rok);
  const price = Number(cena);
  if (typeof nazov !== "string" || !nazov.trim() ||
      typeof autor !== "string" || !autor.trim() ||
      !Number.isInteger(bookYear) || !Number.isFinite(price) || price < 0) {
    return res.status(400).send("Skontrolujte nazov, autora, rok a cenu knihy");
  }

  try {
    const [result] = await db.promise().execute(
      "INSERT INTO knihy (nazov, autor, rok, cena) VALUES (?, ?, ?, ?)",
      [nazov.trim(), autor.trim(), bookYear, price]
    );
    res.status(201).send("Kniha pridana");
  } catch (error) {
    console.error("Chyba pri pridavani knihy:", error.message);
    res.status(500).send("Knihu sa nepodarilo pridat");
  }
});

app.put(["/api/knihy/:id", "/api/knihi/:id"], async (req, res) => {
  const id = Number(req.params.id);
  const { nazov, autor, rok, cena } = req.body || {};
  const bookYear = Number(rok);
  const price = Number(cena);
  if (!Number.isSafeInteger(id) || id < 1 ||
      typeof nazov !== "string" || !nazov.trim() ||
      typeof autor !== "string" || !autor.trim() ||
      !Number.isInteger(bookYear) || !Number.isFinite(price) || price < 0) {
    return res.status(400).send("Neplatne udaje knihy");
  }

  try {
    const [result] = await db.promise().execute(
      "UPDATE knihy SET nazov = ?, autor = ?, rok = ?, cena = ? WHERE id = ?",
      [nazov.trim(), autor.trim(), bookYear, price, id]
    );
    if (!result.affectedRows && !(await bookExists(id))) return res.sendStatus(404);
    res.send("Kniha upravena");
  } catch (error) {
    console.error("Chyba pri zmene knihy:", error.message);
    res.status(500).send("Chyba SQL");
  }
});

app.patch(["/api/knihy/:id/cena", "/api/knihi/:id/cena"], async (req, res) => {
  const id = Number(req.params.id);
  const cena = Number(req.body?.cena);
  if (!Number.isSafeInteger(id) || id < 1 || !Number.isFinite(cena) || cena < 0) {
    return res.status(400).send("Neplatna cena");
  }

  try {
    const [result] = await db.promise().execute("UPDATE knihy SET cena = ? WHERE id = ?", [cena, id]);
    if (!result.affectedRows && !(await bookExists(id))) return res.sendStatus(404);
    res.send("Cena zmenena");
  } catch (error) {
    console.error("Chyba pri zmene ceny:", error.message);
    res.status(500).send("Chyba SQL");
  }
});

app.delete(["/api/knihy/:id", "/api/knihi/:id"], async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).send("Neplatne ID knihy");

  try {
    const [result] = await db.promise().execute("UPDATE knihy SET vymazana = 1 WHERE id = ?", [id]);
    if (!result.affectedRows && !(await bookExists(id))) return res.sendStatus(404);
    res.send("Kniha vymazana");
  } catch (error) {
    console.error("Chyba pri mazani knihy:", error.message);
    res.status(500).send("Knihu sa nepodarilo vymazat");
  }
});

app.patch(["/api/knihy/:id/obnovit", "/api/knihi/:id/obnovit"], async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).send("Neplatne ID knihy");

  try {
    const [result] = await db.promise().execute("UPDATE knihy SET vymazana = 0 WHERE id = ?", [id]);
    if (!result.affectedRows && !(await bookExists(id))) return res.sendStatus(404);
    res.send("Kniha obnovena");
  } catch (error) {
    console.error("Chyba pri obnoveni knihy:", error.message);
    res.status(500).send("Knihu sa nepodarilo obnovit");
  }
});

app.get("/api/pouzivatelia", async (req, res) => {
  try {
    const [pouzivatelia] = await db.promise().query(
      "SELECT id, meno, email FROM pouzivatelia ORDER BY id ASC"
    );
    res.json(pouzivatelia);
  } catch (error) {
    console.error("Chyba pri nacitani pouzivatelov:", error.message);
    res.status(500).send("Zoznam pouzivatelov sa nepodarilo nacitat");
  }
});

app.post("/api/pouzivatelia", async (req, res) => {
  const { meno, email, heslo } = req.body || {};
  const name = typeof meno === "string" ? meno.trim() : "";
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

  if (!name || name.length > 100 || !normalizedEmail || normalizedEmail.length > 150 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || typeof heslo !== "string") {
    return res.status(400).send("Zadajte platne meno a e-mail aj heslo");
  }
  if (heslo.length < 6) return res.status(400).send("Heslo musi mat aspon 6 znakov");
  if (Buffer.byteLength(heslo, "utf8") > 72) {
    return res.status(400).send("Heslo nesmie presiahnut 72 bajtov");
  }

  try {
    const hesloHash = await bcrypt.hash(heslo, 10);
    await db.promise().execute(
      "INSERT INTO pouzivatelia (meno, email, heslo_hash) VALUES (?, ?, ?)",
      [name, normalizedEmail, hesloHash]
    );
    res.status(201).send("Pouzivatel bol uspesne zaregistrovany");
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).send("Pouzivatel s tymto e-mailom uz existuje");
    }
    console.error("Chyba pri registracii pouzivatela:", error.message);
    res.status(500).send("Pouzivatela sa nepodarilo zaregistrovat");
  }
});

app.delete("/api/pouzivatelia/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).send("Neplatne ID pouzivatela");

  try {
    const [result] = await db.promise().execute("DELETE FROM pouzivatelia WHERE id = ?", [id]);
    if (!result.affectedRows) return res.sendStatus(404);
    res.send("Pouzivatel vymazany");
  } catch (error) {
    console.error("Chyba pri mazani pouzivatela:", error.message);
    res.status(500).send("Pouzivatela sa nepodarilo vymazat");
  }
});

app.post("/api/prihlasenie", async (req, res) => {
  const { email, heslo } = req.body || {};
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (!normalizedEmail || typeof heslo !== "string" || !heslo) {
    return res.status(400).json({ sprava: "Zadajte e-mail aj heslo" });
  }

  try {
    const [users] = await db.promise().execute(
      "SELECT id, meno, email, heslo_hash FROM pouzivatelia WHERE email = ?",
      [normalizedEmail]
    );
    if (!users.length || !(await bcrypt.compare(heslo, users[0].heslo_hash))) {
      return res.status(401).json({ sprava: "Nespravny e-mail alebo heslo" });
    }

    const user = users[0];
    res.cookie("user_id", String(user.id), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 1000,
      path: "/"
    });
    res.json({
      sprava: "Prihlasenie uspesne",
      pouzivatel: { id: user.id, meno: user.meno, email: user.email }
    });
  } catch (error) {
    console.error("Chyba pri prihlaseni:", error.message);
    res.status(500).json({ sprava: "Prihlasenie sa nepodarilo" });
  }
});

app.get("/api/me", async (req, res) => {
  const userId = Number(req.cookies?.user_id);
  if (!Number.isSafeInteger(userId) || userId < 1) {
    return res.status(401).json({ prihlaseny: false });
  }

  try {
    const [users] = await db.promise().execute(
      "SELECT id, meno, email FROM pouzivatelia WHERE id = ?",
      [userId]
    );
    if (!users.length) {
      res.clearCookie("user_id", { path: "/" });
      return res.status(401).json({ prihlaseny: false });
    }
    res.json({ prihlaseny: true, pouzivatel: users[0] });
  } catch (error) {
    console.error("Chyba pri overeni pouzivatela:", error.message);
    res.status(500).json({ sprava: "Stav prihlasenia sa nepodarilo nacitat" });
  }
});

app.post("/api/odhlasenie", (req, res) => {
  res.clearCookie("user_id", { path: "/" });
  res.json({ sprava: "Odhlasenie uspesne" });
});

const authenticatedUserId = (req) => {
  const userId = Number(req.cookies?.user_id);
  return Number.isSafeInteger(userId) && userId > 0 ? userId : null;
};

app.post("/api/vypozicky", async (req, res) => {
  const userId = authenticatedUserId(req);
  if (!userId) return res.status(401).send("Pre vypozicku sa musite prihlasit");

  const knihaId = Number(req.body?.kniha_id);
  if (!Number.isSafeInteger(knihaId) || knihaId < 1) {
    return res.status(400).send("Neplatne ID knihy");
  }

  let connection;
  try {
    connection = await db.promise().getConnection();
    await connection.beginTransaction();
    const [users] = await connection.execute(
      "SELECT id FROM pouzivatelia WHERE id = ? FOR UPDATE",
      [userId]
    );
    if (!users.length) {
      await connection.rollback();
      res.clearCookie("user_id", { path: "/" });
      return res.status(401).send("Pre vypozicku sa musite prihlasit");
    }

    const [stockUpdate] = await connection.execute(
      "UPDATE knihy SET pocet_kusov = pocet_kusov - 1 WHERE id = ? AND pocet_kusov > 0 AND vymazana = 0",
      [knihaId]
    );
    if (!stockUpdate.affectedRows) {
      await connection.rollback();
      return res.status(400).send("Kniha nie je na sklade");
    }

    await connection.execute(
      "INSERT INTO vypozicky (pouzivatel_id, kniha_id, datum_vypozicky) VALUES (?, ?, CURDATE())",
      [userId, knihaId]
    );
    await connection.commit();
    res.status(201).send("Kniha bola uspesne pozicana");
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Chyba pri vrateni transakcie vypozicky:", rollbackError.message);
      }
    }
    console.error("Chyba pri zapise vypozicky:", error.message);
    res.status(500).send("Vypozicku sa nepodarilo ulozit");
  } finally {
    connection?.release();
  }
});

app.patch("/api/vypozicky/:id/vratit", async (req, res) => {
  const userId = authenticatedUserId(req);
  if (!userId) return res.status(401).send("Nie ste prihlaseny");

  const loanId = Number(req.params.id);
  if (!Number.isSafeInteger(loanId) || loanId < 1) {
    return res.status(400).send("Neplatne ID vypozicky");
  }

  let connection;
  try {
    connection = await db.promise().getConnection();
    await connection.beginTransaction();
    const [loans] = await connection.execute(
      "SELECT kniha_id FROM vypozicky WHERE id = ? AND pouzivatel_id = ? AND vratena = FALSE FOR UPDATE",
      [loanId, userId]
    );
    if (!loans.length) {
      await connection.rollback();
      return res.status(404).send("Aktivna vypozicka neexistuje");
    }

    await connection.execute("UPDATE vypozicky SET vratena = TRUE WHERE id = ?", [loanId]);
    await connection.execute(
      "UPDATE knihy SET pocet_kusov = pocet_kusov + 1 WHERE id = ?",
      [loans[0].kniha_id]
    );
    await connection.commit();
    res.send("Kniha vratena");
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Chyba pri vrateni transakcie vypozicky:", rollbackError.message);
      }
    }
    console.error("Chyba pri vrateni knihy:", error.message);
    res.status(500).send("Knihu sa nepodarilo vratit");
  } finally {
    connection?.release();
  }
});

app.delete("/api/vypozicky/vratene", async (req, res) => {
  const userId = authenticatedUserId(req);
  if (!userId) return res.status(401).send("Nie ste prihlaseny");

  try {
    const [result] = await db.promise().execute(
      "DELETE FROM vypozicky WHERE pouzivatel_id = ? AND vratena = TRUE",
      [userId]
    );
    res.send(`Pocet vymazanych zaznamov: ${result.affectedRows}`);
  } catch (error) {
    console.error("Chyba pri mazani vratenych vypoziciek:", error.message);
    res.status(500).send("Vypozicky sa nepodarilo vymazat");
  }
});

app.get("/api/vystupy/:typ", async (req, res) => {
  let sql;
  let parametre = [];

  switch (req.params.typ) {
    case "lacne-dostupne":
      sql = `SELECT id, nazov, autor, cena, pocet_kusov
        FROM knihy
        WHERE pocet_kusov > 0 AND cena <= 15.00
        ORDER BY cena ASC`;
      break;
    case "tolkien-herbert":
      sql = `SELECT id, nazov, autor, rok, cena
        FROM knihy
        WHERE (autor LIKE ? OR autor LIKE ?) AND rok > 1950
        ORDER BY rok ASC`;
      parametre = ["%Tolkien%", "%Herbert%"];
      break;
    case "scifi-fantasy-obdobie":
      sql = `SELECT nazov, autor, kategoria, rok, cena
        FROM knihy
        WHERE kategoria IN ('Sci-Fi', 'Fantasy') AND rok BETWEEN 1935 AND 1985
        ORDER BY kategoria ASC, cena DESC`;
      break;
    case "rizikove-vypozicky":
      sql = `SELECT id, pouzivatel_id, kniha_id, datum_vypozicky, poznamka
        FROM vypozicky
        WHERE vratena = FALSE AND (poznamka IS NOT NULL OR datum_vypozicky < '2026-11-20')
        ORDER BY datum_vypozicky ASC`;
      break;
    case "moje-vypozicky": {
      const userId = authenticatedUserId(req);
      if (!userId) return res.status(401).send("Pre zobrazenie vasich vypoziciek sa prihlaste");
      sql = `SELECT v.id AS vypozicka_id, k.nazov, k.autor, v.datum_vypozicky, v.vratena
        FROM vypozicky v
        JOIN knihy k ON v.kniha_id = k.id
        WHERE v.pouzivatel_id = ?
        ORDER BY v.vratena ASC, v.datum_vypozicky DESC`;
      parametre = [userId];
      break;
    }
    default:
      return res.status(400).send("Neznamy typ vystupu");
  }

  try {
    const [riadky] = await db.promise().query(sql, parametre);
    res.json(riadky);
  } catch (error) {
    console.error("Chyba pri nacitani vystupu:", error.message);
    res.status(500).send("SQL zostavu sa nepodarilo vykonat");
  }
});

app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, "404.html"));
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`http://localhost:${port}`));