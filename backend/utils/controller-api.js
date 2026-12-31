import axios from "axios";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";

const baseURL = process.env.ZU_CONTROLLER_ENDPOINT || "http://localhost:9993/";

var token;
if (process.env.ZU_CONTROLLER_TOKEN) {
  token = process.env.ZU_CONTROLLER_TOKEN;
} else if (os.platform() === "linux") {
  token = fs.readFileSync("/var/lib/zerotier-one/authtoken.secret", "utf8");
} else {
  throw new Error("Please provide ZU_CONTROLLER_TOKEN in environment");
}

export const api = axios.create({
  baseURL: baseURL,
  responseType: "json",
  headers: {
    "X-ZT1-Auth": token,
  },
  // ZeroTier 1.16 stalls on idle connections and drops them when many come at once
  httpAgent: new http.Agent({ keepAlive: false, maxSockets: 8 }),
  timeout: 30000,
});

// leaves out what the controller does not know
export async function getAll(links) {
  const answers = await Promise.all(
    links.map((link) =>
      api.get(link).catch((err) => {
        if (err.status !== 404) throw err;
      })
    )
  );
  return answers.filter((answer) => answer);
}

const lastChange = new Map();

// ZeroTier 1.16 can lose one of two changes to a network that arrive together
export function inOrder(nwid, change) {
  const result = Promise.resolve(lastChange.get(nwid)).then(change);
  const done = result
    .catch(() => {})
    .then(() => {
      if (lastChange.get(nwid) === done) lastChange.delete(nwid);
    });
  lastChange.set(nwid, done);
  return result;
}
