import _ from "lodash";

import { api } from "./controller-api.js";

export async function getPeers() {
  try {
    const res = await api.get("peer");
    return _.keyBy(res.data, "address");
  } catch (err) {
    return {};
  }
}
