import Link from "next/link";
import { InfoPage } from "@/components/info-page";
import { buttonClass } from "@/components/ui/button";
import { shareMeta } from "@/lib/site";
import { cn } from "@/lib/utils";

export const metadata = shareMeta("About and contact", "What Battlekrew does and how to reach us.");

export default function AboutPage() {
  return (
    <InfoPage title="About and contact">
      <p>
        Battlekrew runs dance battles, stage competitions and workshops: registration, tickets,
        judging, live screens and results.
      </p>
      <h2>Contact</h2>
      <p className="text-warning">Contact details will be added before launch.</p>
      <p>Running an event?</p>
      <Link
        href="/for-organizers#contact"
        className={cn(buttonClass(), "h-14 self-start rounded-full px-7 text-base")}
      >
        Talk to us
      </Link>
    </InfoPage>
  );
}
