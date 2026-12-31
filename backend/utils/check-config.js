import _ from "lodash";

export function checkConfig(req, res, next) {
  const { config } = req.body;
  if (config && !_.isPlainObject(config)) {
    return res.status(400).send({ error: "Bad request" });
  }
  next();
}
