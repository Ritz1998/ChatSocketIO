/**
 * The only shape of a user that leaves the server.
 *
 * Every endpoint returning a user goes through here, so a field added to the
 * schema is invisible to clients until it is added deliberately — a new
 * `passwordResetToken` or `isAdmin` cannot leak by being spread into a
 * response somewhere.
 */
export const toPublicUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  username: user.username,
  email: user.email,
});
