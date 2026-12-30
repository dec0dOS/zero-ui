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

export default API;
