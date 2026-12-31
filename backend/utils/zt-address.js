import { api } from "../utils/controller-api.js";

let address;

export async function getZTAddress() {
  if (address) return address;
  try {
    const res = await api.get("status");
    address = res.data.address;
    return address;
  } catch (err) {
    console.error(
      // @ts-ignore
      "Couldn't connect to the controller on " + err.config.baseURL
    );
    throw err;
  }
}
