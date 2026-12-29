import { apply } from "./core.mjs";

// Work on validated proposals, never on fragments of natural language.
// Resolve removals first so later choices can only reference retained IDs.
const fields = [
  "remove",
  "copies",
  "colour",
  "duplex",
  "binding",
  "front",
  "rotate",
];
export function draft(state, proposal) {
  const { needs = [], ...plan } = proposal ?? {};
  if (!Array.isArray(needs) || needs.some((key) => !fields.includes(key)))
    throw Error("Unrecognised decision. Edit the order and try again.");
  apply(state, plan);
  if (needs.includes("remove") && plan.order.length !== state.pages.length)
    throw Error("Unclear removal. Enter the exact page numbers and retry.");
  return {
    plan,
    pending: fields.filter((key) => needs.includes(key)),
    confirmed: {},
  };
}

export function resolve(state, job, value) {
  const [key, ...pending] = job.pending;
  if (!key) throw Error("No open decision.");
  const plan = { ...job.plan };
  if (key === "remove") {
    if (
      !Array.isArray(value) ||
      new Set(value).size !== value.length ||
      value.some((n) => !plan.order.includes(n))
    )
      throw Error("Choose pages from this job.");
    for (const field of ["order", "colour", "front", "rotate"])
      plan[field] = plan[field].filter((n) => !value.includes(n));
    if (!plan.order.length) throw Error("Keep at least one page.");
  } else plan[key] = value;
  apply(state, plan);
  return { plan, pending, confirmed: { ...job.confirmed, [key]: value } };
}

// Quick commands have an exact grammar. A repeated identical setting is fine.
// Two different explicit values require an operator choice.
export function recordSetting(plan, seen, key, value) {
  if (seen.has(key) && JSON.stringify(seen.get(key)) !== JSON.stringify(value))
    plan.needs = [...new Set([...(plan.needs || []), key])];
  seen.set(key, value);
  plan[key] = value;
}
