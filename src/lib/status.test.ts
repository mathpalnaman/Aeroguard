import { expect, test } from "vitest";
import { checkGear, checkRule, formatMinutes, type Rule } from "./status";

const today = "2026-06-15";
const hours = (over: Partial<Rule> = {}): Rule => ({
  title: "Propellers",
  kind: "hours",
  every: 600,
  lastUsage: 1000,
  lastOn: "2026-01-01",
  ...over,
});
const date = (lastOn: string, every = 100): Rule => ({ title: "Yearly check", kind: "date", every, lastUsage: 0, lastOn });

test("hours: ready, then due soon in the last tenth, then grounded at the limit", () => {
  expect(checkRule(hours(), 1000, today).state).toBe("ready");
  expect(checkRule(hours(), 1539, today).state).toBe("ready");
  expect(checkRule(hours(), 1540, today)).toMatchObject({ state: "soon", text: "1 h left" });
  expect(checkRule(hours(), 1599, today)).toMatchObject({ state: "soon", text: "1 min left" });
  expect(checkRule(hours(), 1600, today)).toMatchObject({ state: "grounded", text: "due now" });
  expect(checkRule(hours(), 1690, today)).toMatchObject({ state: "grounded", text: "1 h 30 min overdue" });
});

test("cycles use the same limits", () => {
  const rule = hours({ kind: "cycles", every: 50, lastUsage: 0 });
  expect(checkRule(rule, 44, today).state).toBe("ready");
  expect(checkRule(rule, 49, today)).toMatchObject({ state: "soon", text: "1 cycle left" });
  expect(checkRule(rule, 50, today).state).toBe("grounded");
});

test("dates allow the due day and ground from the next day", () => {
  expect(checkRule(date("2026-06-01"), 0, today).state).toBe("ready");
  expect(checkRule(date("2026-03-17"), 0, today)).toMatchObject({ state: "soon", text: "10 days left" });
  expect(checkRule(date("2026-03-07"), 0, today)).toMatchObject({ state: "soon", text: "due today" });
  expect(checkRule(date("2026-03-06"), 0, today)).toMatchObject({ state: "grounded", text: "1 day overdue" });
});

test("gear takes its worst state and lists the most urgent reason first", () => {
  expect(checkGear({ groundedReason: null, usage: 0, rules: [] }, today)).toEqual({ state: "ready", reasons: [] });
  expect(
    checkGear({ groundedReason: null, usage: 1550, rules: [date("2026-03-10"), hours()] }, today).reasons,
  ).toEqual(["Yearly check: 3 days left", "Propellers: 50 min left"]);
  expect(checkGear({ groundedReason: null, usage: 1600, rules: [date("2026-03-10"), hours()] }, today)).toEqual({
    state: "grounded",
    reasons: ["Propellers: due now"],
  });
  expect(checkGear({ groundedReason: "Cracked arm", usage: 0, rules: [] }, today)).toEqual({
    state: "grounded",
    reasons: ["Cracked arm"],
  });
});

test("formatMinutes", () => {
  expect([0, 45, 60, 1460].map(formatMinutes)).toEqual(["0 min", "45 min", "1 h", "24 h 20 min"]);
});
