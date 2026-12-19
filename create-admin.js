const readline = require("node:readline/promises");
const bcrypt = require("bcryptjs");
const { db } = require("./db");

function promptSecret(label) {
  const input = process.stdin;
  const output = process.stdout;

  if (!input.isTTY || typeof input.setRawMode !== "function") {
    return Promise.reject(new Error("Jalankan perintah ini dari terminal interaktif."));
  }

  return new Promise((resolve, reject) => {
    let value = "";

    const finish = (error) => {
      input.off("data", onData);
      input.setRawMode(false);
      input.pause();
      output.write("\n");
      if (error) reject(error);
      else resolve(value);
    };

    const onData = (chunk) => {
      for (const character of chunk.toString("utf8")) {
        if (character === "\u0003") {
          finish(new Error("Pembuatan akun dibatalkan."));
          return;
        }
        if (character === "\r" || character === "\n") {
          finish();
          return;
        }
        if (character === "\u007f" || character === "\b") {
          value = value.slice(0, -1);
        } else if (character >= " ") {
          value += character;
        }
      }
    };

    output.write(label);
    input.setRawMode(true);
    input.resume();
    input.on("data", onData);
  });
}

async function main() {
  const resetExisting = process.argv.includes("--reset");
  const prompt = readline.createInterface({ input: process.stdin, output: process.stdout });
  const username = (await prompt.question("Nama pengguna admin: ")).trim().toLowerCase();
  prompt.close();

  if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
    throw new Error("Nama pengguna harus 3–32 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.");
  }
  const existingAdmin = db.prepare("SELECT id FROM admin_users WHERE username = ?").get(username);
  if (existingAdmin && !resetExisting) {
    throw new Error("Nama pengguna tersebut sudah terdaftar.");
  }

  const password = await promptSecret("Kata sandi (minimal 12 karakter, tidak ditampilkan): ");
  const confirmation = await promptSecret("Ulangi kata sandi: ");
  if (password.length < 12) {
    throw new Error("Kata sandi harus memiliki setidaknya 12 karakter.");
  }
  if (password !== confirmation) {
    throw new Error("Kata sandi tidak cocok.");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  if (existingAdmin) {
    db.prepare("UPDATE admin_users SET password_hash = ? WHERE id = ?").run(passwordHash, existingAdmin.id);
    console.log(`Kata sandi akun admin "${username}" berhasil diatur ulang.`);
    return;
  }
  db.prepare("INSERT INTO admin_users (username, password_hash) VALUES (?, ?)").run(username, passwordHash);
  console.log(`Akun admin "${username}" berhasil dibuat.`);
}

main()
  .then(() => db.close())
  .catch((error) => {
    console.error(error.message);
    db.close();
    process.exitCode = 1;
  });
