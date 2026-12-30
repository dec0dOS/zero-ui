import express from "express";
const router = express.Router({ mergeParams: true });

import * as auth from "../services/auth.js";
import * as member from "../services/member.js";

import { api, inOrder } from "../utils/controller-api.js";
import { checkMemberId } from "../utils/ids.js";

router.param("mid", checkMemberId);

// get all members
router.get("/", auth.isAuthorized, async function (req, res) {
  const { nwid } = res.locals;
  await api
    .get("controller/network/" + nwid + "/member")
    .then(async function (controllerRes) {
      const mids = Object.keys(controllerRes.data);
      const data = await member.getMembersData(nwid, mids);
      res.send(data);
    })
    .catch(function (err) {
      if (err.status !== 404) throw err;
      res.status(404).send({ error: `Network not found ${err}` });
    });
});

// get member
router.get("/:mid", auth.isAuthorized, async function (req, res) {
  const { nwid, mid } = res.locals;
  const data = await member.getMembersData(nwid, [mid]);
  if (data[0]) {
    res.send(data[0]);
  } else {
    res.status(404).send({ error: "Member not found" });
  }
});

// update member
router.post("/:mid", auth.isAuthorized, async function (req, res) {
  const { nwid, mid } = res.locals;
  await member.updateMemberAdditionalData(nwid, mid, req.body);
  if (req.body.config) {
    await inOrder(nwid, () =>
      api.post("controller/network/" + nwid + "/member/" + mid, req.body.config)
    );
  }
  const data = await member.getMembersData(nwid, [mid]);
  res.send(data[0]);
});

// delete member
router.delete("/:mid", auth.isAuthorized, async function (req, res) {
  const { nwid, mid } = res.locals;
  // Need this to fix ZT controller bug https://github.com/zerotier/ZeroTierOne/issues/859
  const defaultConfig = {
    authorized: false,
    ipAssignments: [],
    capabilities: [],
    tags: [],
  };
  const link = "controller/network/" + nwid + "/member/" + mid;
  const controllerRes = await inOrder(nwid, async () => {
    await api.delete(link);
    return api.post(link, defaultConfig);
  });
  await member.deleteMemberAdditionalData(nwid, mid);
  res.status(controllerRes.status).send("");
});

export default router;
