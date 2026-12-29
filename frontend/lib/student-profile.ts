// SCRUM-13 profile fields. Keep conversion at the API boundary.
export const fields = {
  university: "University",
  programme: "Programme of study",
  level: "Academic level",
  qualifications: "Qualifications",
  gpa: "GPA",
  grading_scale: "Grading scale maximum",
  nationality: "Nationality",
  country_of_residence: "Country of residence",
  interests: "Areas of interest",
  preferred_destinations: "Preferred study destinations",
  funding_preferences: "Funding preferences",
};

export type Field = keyof typeof fields;
export type Draft = Record<Field, string>;
export type Errors = Partial<Draft>;
type ListField = "interests" | "preferred_destinations" | "funding_preferences";
type Score = "gpa" | "grading_scale";
export type Profile = Partial<
  Omit<Draft, ListField | Score> &
  Record<ListField, string[]> &
  Record<Score, number | string | null>
> & { completion_percentage?: number; missing_fields?: string[] };

export function missingFields(profile: Profile): Field[] {
  return (profile.missing_fields ?? []).filter((key): key is Field =>
    Object.hasOwn(fields, key)
  );
}

const textLimits: Partial<Record<Field, number>> = {
  university: 160, programme: 160, qualifications: 240,
  nationality: 100, country_of_residence: 100,
};

export function draftFrom(profile: Profile): Draft {
  const draft = {} as Draft;
  for (const key of Object.keys(fields) as Field[]) {
    const value = profile[key];
    draft[key] = Array.isArray(value) ? value.join(", ") : String(value ?? "");
  }
  return draft;
}

export function validate(draft: Draft): Errors {
  const errors: Errors = {};
  for (const key of Object.keys(textLimits) as Field[]) {
    const limit = textLimits[key];
    if (limit && Array.from(draft[key].trim()).length > limit) {
      errors[key] = `Use at most ${limit} characters.`;
    }
  }
  for (const key of ["interests", "preferred_destinations", "funding_preferences"] as const) {
    const items = list(draft[key]);
    if (items.length > 30) errors[key] = "Enter up to 30 different answers.";
    else if (items.some(item => Array.from(item).length > 80)) {
      errors[key] = "Use at most 80 characters per answer.";
    }
  }
  const scale = Number(draft.grading_scale);
  const gpa = Number(draft.gpa);
  const decimal = /^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/;
  if (draft.grading_scale.trim() || draft.gpa.trim()) {
    if (!decimal.test(draft.grading_scale.trim()) || scale <= 0 || scale > 999.99) {
      errors.grading_scale = "Enter a maximum from 0.01 to 999.99 with up to two decimal places.";
    }
    if (draft.gpa.trim() && (!decimal.test(draft.gpa.trim()) || gpa > 999.99 || (scale > 0 && gpa > scale))) {
      errors.gpa = "Enter a GPA from 0 to the scale maximum with up to two decimal places.";
    }
  }
  return errors;
}

function list(value: string) {
  return [...new Set(value.split(",").map(item => item.trim()).filter(Boolean))];
}

export function changesSince(saved: Draft, draft: Draft): Profile {
  const changes: Profile = {};
  for (const key of Object.keys(fields) as Field[]) {
    const value = draft[key].trim();
    if (value === saved[key].trim()) continue;
    switch (key) {
      case "interests":
      case "preferred_destinations":
      case "funding_preferences":
        changes[key] = list(value);
        break;
      case "gpa":
      case "grading_scale":
        changes[key] = value ? Number(value) : null;
        break;
      default:
        changes[key] = value;
    }
  }
  return changes;
}

export function wasApplied(profile: Profile, changes: Profile) {
  return (Object.keys(changes) as Field[]).every(key => {
    if (!(key in profile)) return false;
    const value = profile[key];
    if ((key === "gpa" || key === "grading_scale") && changes[key] != null) {
      return value != null && value !== "" && Number(value) === changes[key];
    }
    return JSON.stringify(value) === JSON.stringify(changes[key]);
  });
}
