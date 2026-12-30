/**
 * Every room name in one file. A typo'd room name never throws — the message
 * simply goes nowhere — so these are built, never written by hand.
 */

/** Every connection belonging to one person: phone, laptop, three tabs. */
export const userRoom = (userId) => `user:${userId}`;

/**
 * Both sides must derive the same name from opposite viewpoints: Grace has
 * (grace, ada) and Ada has (ada, grace). Sorting first makes the pair
 * order-independent, so no lookup or coordination is needed.
 *
 * 1-to-1 only. Group chats need a Conversation document with a participants
 * array — there is no stable function of N members that survives joins/leaves.
 */
export const conversationRoom = (a, b) => `conv:${[a, b].sort().join(":")}`;
