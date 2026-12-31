import express from "express";
import { rateLimit } from "express-rate-limit";

const router = express.Router();

import * as auth from "../services/auth.js";

const minutes = Number(process.env.ZU_LOGIN_LIMIT_WINDOW) || 30;
const loginLimiter = rateLimit({
  windowMs: minutes * 60 * 1000,
  max: Number(process.env.ZU_LOGIN_LIMIT_ATTEMPTS) || 50, // limit each IP to 50 requests per windowMs
  skip: () =>
    process.env.NODE_ENV !== "production" ||
    process.env.ZU_LOGIN_LIMIT !== "true",
  message: {
    status: 429,
    error: "tooManyAttempts",
    minutes,
  },
});

router.get("/login", async function (req, res) {
  if (process.env.ZU_DISABLE_AUTH === "true") {
    res.send({ enabled: false });
  } else {
    res.send({ enabled: true });
  }
});

router.post("/login", loginLimiter, async function (req, res) {
  const { username, password } = req.body;
  if (
    username &&
    password &&
    typeof username === "string" &&
    typeof password === "string"
  ) {
    auth.authorize(username, password, function (err, user) {
      if (user) {
        res.send({ token: user["token"] });
      } else {
        res.status(401).send({
          error: err.message,
        });
      }
    });
  } else {
    res.status(400).send({ error: "Specify username and password" });
  }
});

export default router;
