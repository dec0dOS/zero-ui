import fs from "node:fs";
import low from "lowdb";

const HOUR = 60 * 60 * 1000;
// the folder is read-only, or db.json itself is a Docker volume
const CANNOT_REPLACE = ["EACCES", "EBUSY", "EPERM", "EROFS", "EXDEV"];

// Replaces the file in one step and keeps a copy that is at most an hour behind.
class SafeFile {
  constructor(file) {
    this.file = fs.existsSync(file) ? fs.realpathSync(file) : file;
    this.backup = this.file + ".bak";
  }

  read() {
    if (!fs.existsSync(this.file)) return {};
    const text = fs.readFileSync(this.file, "utf8").trim();
    try {
      const data = JSON.parse(text);
      if (data.users) this.saved = text;
      return data;
    } catch (err) {
      if (fs.existsSync(this.backup)) {
        console.error(`${this.file} is damaged, using ${this.backup}`);
        return JSON.parse(fs.readFileSync(this.backup, "utf8"));
      }
      if (text === "") return {};
      err.message = `${this.file} is damaged: ${err.message}`;
      throw err;
    }
  }

  write(data) {
    const text = JSON.stringify(data, null, 2);
    try {
      if (this.saved && this.backupAge() > HOUR) {
        this.replace(this.backup, this.saved);
      }
      this.replace(this.file, text);
    } catch (err) {
      if (!CANNOT_REPLACE.includes(err.code)) throw err;
      fs.writeFileSync(this.file, text);
    }
    this.saved = text;
  }

  backupAge() {
    const stat = fs.statSync(this.backup, { throwIfNoEntry: false });
    return stat ? Math.abs(Date.now() - stat.mtimeMs) : Infinity;
  }

  replace(file, text) {
    const temp = this.file + ".tmp";
    const old = fs.statSync(this.file, { throwIfNoEntry: false });
    try {
      fs.writeFileSync(temp, text, { mode: old?.mode, flush: true });
      if (old) {
        fs.chmodSync(temp, old.mode);
        fs.chownSync(temp, old.uid, old.gid);
      }
      fs.renameSync(temp, file);
    } catch (err) {
      fs.rmSync(temp, { force: true });
      throw err;
    }
  }
}

export const db = low(new SafeFile(process.env.ZU_DATAPATH || "data/db.json"));
