import { CircleAlert } from "lucide-react";
import type { EventDraft } from "@/lib/events/draft";
import { judgeShortfall, judgeShortfallText } from "@/lib/events/judge-profile";

/** EVT-4: tells the organizer when fewer judges are added than their categories ask for. It never blocks. */
export function JudgeCountNotice({ draft }: { draft: EventDraft }) {
  const text = judgeShortfallText(judgeShortfall(draft));
  if (!text) return null;
  return (
    <div role="status" className="border-warning rounded-control border p-3">
      <p className="text-warning flex items-start gap-2 text-[13px] font-semibold">
        <CircleAlert aria-hidden className="mt-0.5 size-4.5 shrink-0" />
        <span>{text}</span>
      </p>
      <p className="text-muted mt-1 text-xs">
        You can still publish. Judges can also join later with the event code.
      </p>
    </div>
  );
}
