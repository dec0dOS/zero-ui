// Routes read ids from res.locals, so they only see checked ones.
export function checkNetworkId(req, res, next, id) {
  if (!/^[0-9a-f]{16}$/i.test(id)) {
    return res.status(404).send({ error: "Network not found" });
  }
  res.locals.nwid = encodeURIComponent(id.toLowerCase());
  next();
}

export function checkMemberId(req, res, next, id) {
  if (!/^[0-9a-f]{10}$/i.test(id)) {
    return res.status(404).send({ error: "Member not found" });
  }
  res.locals.mid = encodeURIComponent(id.toLowerCase());
  next();
}
