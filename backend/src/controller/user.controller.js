import mongoose from "mongoose";
import { User } from "../models/user.model.js";
import { toPublicUser } from "../helpers/user.js";

/** Escapes regex metacharacters so a search term stays a literal string. */
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function listUsers(req, res) {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";

  // Never include the signed-in user in their own contact list.
  const filter = { _id: { $ne: req.user._id } };

  if (q) {
    const pattern = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ name: pattern }, { username: pattern }];
  }

  const users = await User.find(filter).sort({ name: 1 }).limit(50);

  return res.status(200).json({ users: users.map(toPublicUser) });
}

export async function getUser(req, res) {
  const { id } = req.params;

  // findById on a malformed id throws a CastError, which would surface as 500.
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ error: "Invalid user id." });
  }

  const user = await User.findById(id);

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  return res.status(200).json({ user: toPublicUser(user) });
}
