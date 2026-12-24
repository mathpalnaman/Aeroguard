export type GearType = "drone" | "battery";
export type RuleKind = "hours" | "cycles" | "date";
export type State = "ready" | "soon" | "grounded";

export type Rule = {
  title: string;
  kind: RuleKind;
  /** Minutes, cycles or days, depending on kind. */
  every: number;
  lastUsage: number;
  lastOn: string;
};

const DAY = 86_400_000;
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);
export const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function formatMinutes(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export const formatUsage = (type: GearType, usage: number) =>
  type === "drone" ? formatMinutes(usage) : plural(usage, "cycle");

export function formatEvery(kind: RuleKind, every: number) {
  if (kind === "hours") return formatMinutes(every);
  return plural(every, kind === "cycles" ? "cycle" : "day");
}

/**
 * One service rule. The last tenth of the interval is "due soon".
 * Hours and cycles ground the gear when they reach the limit; a date still
 * allows flying on the due day itself and grounds from the day after.
 */
export function checkRule(rule: Rule, usage: number, today: string) {
  const used = rule.kind === "date" ? daysBetween(rule.lastOn, today) : usage - rule.lastUsage;
  const left = rule.every - used;
  const over = rule.kind === "date" ? left < 0 : left <= 0;
  const state: State = over ? "grounded" : left <= rule.every / 10 ? "soon" : "ready";

  let text = `${formatEvery(rule.kind, Math.abs(left))} ${left < 0 ? "overdue" : "left"}`;
  if (left === 0) text = rule.kind === "date" ? "due today" : "due now";
  return { state, used, left, text };
}

/** The rule that will run out first, which is what the gauges show. */
export function mostUrgent<R extends Rule>(rules: R[], usage: number, today: string) {
  return rules
    .map((rule) => ({ ...checkRule(rule, usage, today), rule }))
    .sort((a, b) => a.left / a.rule.every - b.left / b.rule.every)
    .at(0);
}

/** The one place that decides whether a drone or battery may fly. */
export function checkGear(
  gear: { groundedReason: string | null; usage: number; rules: Rule[] },
  today: string,
): { state: State; reasons: string[] } {
  const checked = gear.rules
    .map((rule) => ({ ...checkRule(rule, gear.usage, today), title: rule.title, every: rule.every }))
    .sort((a, b) => a.left / a.every - b.left / b.every);
  const lines = (state: State) => checked.filter((c) => c.state === state).map((c) => `${c.title}: ${c.text}`);

  const grounded = [...(gear.groundedReason ? [gear.groundedReason] : []), ...lines("grounded")];
  if (grounded.length) return { state: "grounded", reasons: grounded };
  const soon = lines("soon");
  return { state: soon.length ? "soon" : "ready", reasons: soon };
}
