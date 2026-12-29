// Proposed SCRUM-13 profile fields. Keep conversion at the API boundary.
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
> & { completion_percentage?: number };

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
  const scale = Number(draft.grading_scale);
  const gpa = Number(draft.gpa);
  if (draft.grading_scale.trim() || draft.gpa.trim()) {
    if (!Number.isFinite(scale) || scale <= 0) {
      errors.grading_scale = "Enter the maximum grade, such as 4, 5 or 100.";
    }
    if (draft.gpa.trim() && (!Number.isFinite(gpa) || gpa < 0 || (scale > 0 && gpa > scale))) {
      errors.gpa = "Enter a GPA between 0 and the grading scale maximum.";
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
