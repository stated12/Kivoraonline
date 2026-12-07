/** Error codes used by admin actions (?e=code) and their plain-language messages. */
const MSG: Record<string, string> = {
  note: "A note is required for this action (at least 5 characters for decisions).", failed: "Could not save. Try again.", bad: "Invalid request.", bad_id: "Not found.", rate: "Too many attempts. Wait a while and try again.",
  supplier: "The supplier must be approved first.", norooms: "Add at least one active room type before publishing.", nophotos: "At least one photo with confirmed rights is needed before publishing.",
  dates: "Enter valid start and end dates (end not before start).", notlive: "Only a published property can be featured.", no_cancel: "This booking can no longer be cancelled.",
  refund: "The refund could not be sent. See the error on the Refunds page.", nothing: "Nothing is due for this supplier yet (only stays that have ended are settled).", ref: "Enter the bank reference (at least 4 characters).",
  pct: "Commission must be between 0 and 50 percent.", country: "Enter a 2-letter country code.", price: "Enter a price in rupees between 1 and 10,00,000 for each plan.",
  live: "Blocked: this provider cannot go live yet. See the reason on its card.", fields: "Fill in all required fields (key: lowercase letters, digits, underscore).", dup: "That key already exists.", url: "The link must start with https:// and may only use {q} {in} {out} {adults}.",
  self: "You cannot do that to your own account.",
};
export const errMsg = (e?: string) => (e ? MSG[e] || "Something went wrong." : undefined);
