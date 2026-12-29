import { STATUS_CODES } from "http";
import path from "path";
import * as url from "url";
import express from "express";
import logger from "morgan";
import compression from "compression";
import bearerToken from "express-bearer-token";
import helmet from "helmet";
import { Cron } from "croner";

import { db } from "./utils/db.js";
import { checkConfig } from "./utils/check-config.js";
import { checkNetworkId } from "./utils/ids.js";
import { initAdmin } from "./utils/init-admin.js";
import { getPeers } from "./utils/peers.js";
import { pingAll } from "./utils/ping.js";
import { getZTAddress } from "./utils/zt-address.js";

import authRoutes from "./routes/auth.js";
import networkRoutes from "./routes/network.js";
import memberRoutes from "./routes/member.js";
import controllerRoutes from "./routes/controller.js";

const app = express();
const trustProxy = process.env.ZU_TRUST_PROXY || "true";
app.set(
  "trust proxy",
  { true: "loopback, uniquelocal", false: false }[trustProxy] ?? trustProxy
);
const __dirname = url.fileURLToPath(new URL(".", import.meta.url));

app.use(logger("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(function (req, res, next) {
  req.body ??= {};
  next();
});
if (process.env.ZU_DISABLE_AUTH !== "true") {
  app.use(
    bearerToken({
      headerKey: "token",
    })
  );
}

if (process.env.NODE_ENV === "production") {
  console.debug = function () {};
}

if (
  process.env.NODE_ENV === "production" &&
  process.env.ZU_SECURE_HEADERS !== "false"
) {
  // @ts-ignore
  app.use(helmet());
}

if (
  process.env.NODE_ENV === "production" &&
  process.env.ZU_SERVE_FRONTEND !== "false"
) {
  const frontend = express.static(
    path.join(__dirname, "..", "frontend", "build")
  );
  app.use(compression());
  app.use("/app", frontend);
  app.use(
    "/locales",
    express.static(path.join(__dirname, "..", "frontend", "build", "locales"))
  );
  // these pages exist only in the browser, so send the app itself
  app.get(
    ["/app/network/{*path}", "/app/settings", "/app/404"],
    function (req, res, next) {
      req.url = "/index.html";
      next();
    },
    frontend
  );
  app.get("/", function (req, res) {
    res.redirect("/app");
  });
}

// logs a message if the controller can't be reached
getZTAddress().catch(() => {});

const admin = await initAdmin();
db.defaults({ users: [admin], networks: [] }).write();

if (process.env.ZU_LAST_SEEN_FETCH !== "false") {
  const updateLastSeen = async () => {
    console.debug("Running scheduled job");
    const peers = await getPeers();
    for (const network of db.get("networks").value()) {
      console.debug("Processing network " + network.id);
      pingAll(network, peers);
    }
  };
  const options = { legacyMode: false, catch: (err) => console.error(err) };
  const schedule = process.env.ZU_LAST_SEEN_SCHEDULE || "*/5 * * * *";
  try {
    // quotes end up in the value when they are used in docker-compose.yml
    Cron(schedule.replace(/["']/g, "").trim(), options, updateLastSeen);
  } catch (err) {
    console.error("ZU_LAST_SEEN_SCHEDULE is not usable: " + err.message);
    Cron("*/5 * * * *", options, updateLastSeen);
  }
}

const routerAPI = express.Router();
const routerController = express.Router();

routerAPI.param("nwid", checkNetworkId);
routerAPI.use(checkConfig);
routerAPI.use("/network", networkRoutes);
routerAPI.use("/network/:nwid/member", memberRoutes);
routerController.use("", controllerRoutes);

app.use("/auth", authRoutes);
app.use("/api", routerAPI); // offical SaaS API compatible
app.use("/controller", routerController); // other controller-specific routes

// error handlers
app.get("/{*path}", async function (req, res) {
  res.status(404).json({ error: "404 Not found" });
});
app.use(function (err, req, res, next) {
  // of the controller's own errors only "not found" concerns the visitor
  const known = !err.isAxiosError || err.status === 404;
  if (known && err.status < 500) {
    return res.status(err.status).json({ error: STATUS_CODES[err.status] });
  }
  console.error(err.stack);
  res.status(500).json({ error: "500 Internal server error" });
});

export default app;
