import { db } from "./db.js";

export function pingAll(network, peers) {
  const online = (network.members ?? []).filter((member) => peers[member.id]);
  for (const member of online) {
    member.lastOnline = Date.now();
  }
  if (online.length > 0) db.write();
}
