import axios from "axios";

const baseURL = "/api/";

const API = axios.create({
  baseURL: baseURL,
  responseType: "json",
  withCredentials: "true",
  headers:
    localStorage.getItem("disableAuth") === "true"
      ? {}
      : {
          Authorization: `token ${JSON.parse(localStorage.getItem("token"))}`,
        },
});

API.interceptors.response.use(undefined, (err) => {
  const refused = ["Invalid token", "Specify token"].includes(
    err.response?.data?.error
  );
  if (refused) {
    // the reloaded page offers to log in again
    if (localStorage.getItem("loggedIn") === "true") {
      ["loggedIn", "token", "disableAuth"].forEach((key) =>
        localStorage.removeItem(key)
      );
      window.location.reload();
    }
  } else if (err.config?.method !== "get" || err.response?.status !== 404) {
    window.dispatchEvent(new Event("requestFailed"));
  }
  return Promise.reject(err);
});

const queues = {};

// Sends changes to one network or device one after another, so an older value
// never replaces a newer one. Those that wait go out together, or fail together.
export function sendChange(url, data) {
  const queue = (queues[url] ??= {});
  if (queue.waiting) {
    const { config } = queue.waiting;
    Object.assign(queue.waiting, data);
    if (config) queue.waiting.config = { ...config, ...data.config };
    return queue.last;
  }
  const changes = (queue.waiting = { ...data });
  const result = Promise.resolve(queue.last)
    .finally(() => (queue.waiting = null))
    .then(() => API.post(url, changes));
  const done = () => {
    if (queue.last === result) queue.last = null;
  };
  result.then(done, done);
  return (queue.last = result);
}

export default API;
