import { GraduationCap, MapPin, Compass } from "lucide-react";
import { fields, type Draft, type Errors, type Field } from "@/lib/student-profile";

export const sections = {
  academic: {
    title: "Academic background", icon: GraduationCap,
    keys: ["university", "programme", "level", "qualifications", "gpa", "grading_scale"],
  },
  location: {
    title: "Nationality and residence", icon: MapPin,
    keys: ["nationality", "country_of_residence"],
  },
  preferences: {
    title: "Scholarship preferences", icon: Compass,
    keys: ["interests", "preferred_destinations", "funding_preferences"],
  },
} as const;

const examples: Partial<Draft> = {
  programme: "Computer Science", qualifications: "BSc, WASSCE",
  gpa: "3.6", grading_scale: "4", nationality: "Ghanaian",
  country_of_residence: "Ghana", interests: "Public health, Engineering",
  preferred_destinations: "Ghana, Canada", funding_preferences: "Full tuition, Stipend",
};

export type Section = keyof typeof sections;

export default function ProfileSection({ section, draft, errors, onChange }: {
  section: Section;
  draft: Draft;
  errors: Errors;
  onChange: (key: Field, value: string) => void;
}) {
  const { title, icon: Icon, keys } = sections[section];
  return (
    <section aria-labelledby={section} className="card p-5 sm:p-7">
      <h2 id={section} className="flex items-center gap-3 text-xl">
        <Icon className="shrink-0 text-[var(--cobalt)]" aria-hidden="true" size={22} />
        {title}
      </h2>
      {section === "preferences" && (
        <p className="mt-2 text-sm text-[var(--ink-soft)]">Separate multiple answers with commas.</p>
      )}
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        {keys.map(key => {
          const props = {
            id: key, name: key, value: draft[key], className: "field scroll-mt-28",
            "aria-invalid": !!errors[key],
            "aria-describedby": errors[key] ? `${key}-error` : undefined,
            onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => onChange(key, e.target.value),
          };
          return (
            <div key={key} className={key === "interests" ? "sm:col-span-2" : ""}>
              <label htmlFor={key} className="label">{fields[key]}</label>
              {key === "level" ? (
                <select {...props}>
                  <option value="">Select level</option>
                  {["100", "200", "300", "400"].map(level =>
                    <option key={level} value={level}>Level {level}</option>)}
                </select>
              ) : (
                <input {...props} placeholder={examples[key] && `e.g. ${examples[key]}`}
                  maxLength={key === "university" ? 160 : undefined}
                  inputMode={key === "gpa" || key === "grading_scale" ? "decimal" : "text"} />
              )}
              {errors[key] && <p id={`${key}-error`} className="mt-1 text-sm text-[var(--danger)]">{errors[key]}</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
