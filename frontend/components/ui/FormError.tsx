import { AlertCircle } from "lucide-react";

export default function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="flex items-start gap-2.5 rounded-[10px] border border-[var(--danger)]/20 bg-[var(--danger-tint)] px-3.5 py-3 text-[14px] font-medium text-[var(--danger)]"
    >
      <AlertCircle size={17} className="mt-px shrink-0" aria-hidden="true" />
      {message}
    </p>
  );
}
