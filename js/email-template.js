// Email template rendering, shared by the admin screen (preview) and by
// scripts/send-emails.mjs (real emails), so both always render the same way.
// Pure module: no DOM, no network.

/**
 * Variables an email template may use. None of them gives access to a draw in progress:
 * {paires} is filled only for the reveal of a Christmas already revealed to everybody
 * (christmas_reveal, after 26 December), and is empty in every other email.
 */
export const TEMPLATE_VARIABLES = ["prenom", "evenement", "budget", "date", "date_limite", "lien", "resume", "paires"];

/** Replaces {variable} placeholders; unknown ones are left untouched. */
export function renderTemplate(text, values) {
  return String(text).replace(/\{(\w+)\}/g, (match, name) =>
    TEMPLATE_VARIABLES.includes(name) && name in values ? String(values[name] ?? "") : match,
  );
}
