import bcrypt from "bcrypt";
import { randomBytes } from "node:crypto";
import { User } from "../models/user.model.js";
import { clearAuthCookie, setAuthCookie, signToken } from "../helpers/jwt.js";
import { toPublicUser } from "../helpers/user.js";

/**
 * A real hash of a value nobody knows. Compared against when no account
 * matches, so a missing account costs the same time as a wrong password —
 * otherwise response timing alone reveals which accounts exist.
 */
const DECOY_HASH = bcrypt.hashSync(randomBytes(32).toString("hex"), 12);

const REQUIRED = ["name", "username", "email", "password"];

/** Request bodies are JSON: a field can arrive as an object, array or number. */
const isNonEmptyString = (value) =>
    typeof value === "string" && value.trim().length > 0;


export async function signup(req, res) {
    const { name, username, email, password } = req.body ?? {};

    const fieldErrors = {};
    for (const field of REQUIRED) {
        if (!isNonEmptyString(req.body?.[field]))
            fieldErrors[field] = "This field is required.";
    }

    if (Object.keys(fieldErrors).length > 0) {
        return res
            .status(400)
            .json({ error: "Please fill in all fields.", fieldErrors });
    }

    try {
        const user = await User.create({ name, username, email, password });

        const token = signToken(user);
        setAuthCookie(res, token);

        return res.status(201).json({ user: toPublicUser(user), token });
    } catch (error) {
        // Unique index rejected the insert — the only race-free duplicate check.
        if (error.code === 11000) {
            const field = Object.keys(error.keyPattern ?? {})[0] ?? "account";
            const message = `That ${field} is already in use.`;
            return res.status(409).json({ error: message, fieldErrors: { [field]: message } });
        }

        // Schema rules (minlength, match, required) rejected the values.
        if (error.name === "ValidationError") {
            const errors = Object.fromEntries(
                Object.entries(error.errors).map(([field, detail]) => [field, detail.message])
            );
            return res
                .status(400)
                .json({ error: "Please check the highlighted fields.", fieldErrors: errors });
        }

        throw error; // Express 5 forwards it to the error handler.
    }
}

export async function signin(req, res) {
    const { identifier, password } = req.body ?? {};

    const fieldErrors = {};
    if (!isNonEmptyString(identifier))
        fieldErrors.identifier = "Email or username is required.";
    if (!isNonEmptyString(password))
        fieldErrors.password = "Password is required.";

    if (Object.keys(fieldErrors).length > 0) {
        return res
            .status(400)
            .json({ error: "Please fill in all fields.", fieldErrors });
    }

    // The schema lowercases on write, not on read — normalize before querying.
    const value = identifier.trim().toLowerCase();

    const user = await User.findOne({
        $or: [{ email: value }, { username: value }],
    }).select("+password");

    const matches = user
        ? await user.comparePassword(password)
        : await bcrypt.compare(password, DECOY_HASH).then(() => false);

    // One message for both failures: a different response for "no such account"
    // would let anyone test which emails are registered here.
    if (!user || !matches) {
        return res
            .status(401)
            .json({ error: "Incorrect email/username or password." });
    }

    const token = signToken(user);
    setAuthCookie(res, token);

    return res.status(200).json({ user: toPublicUser(user), token });
}


export async function signout(req, res) {
    clearAuthCookie(res);
    return res.status(200).json({ message: "Signed out Successfully." });
}

/** Who am I? `authenticate` has already loaded the user onto the request. */
export async function me(req, res) {
    return res.status(200).json({ user: toPublicUser(req.user) });
}
