import { Crown, Music2, Swords, Ticket, Trophy } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { MotionToggle } from "@/components/layout/motion-toggle";

const posters = [
  {
    icon: Swords,
    label: "1v1 Battle",
    note: "Live votes",
    tone: "from-primary to-primary-deep",
    tilt: "-6deg",
    delay: "0s",
  },
  {
    icon: Music2,
    label: "Solo Stage",
    note: "Scored live",
    tone: "from-secondary to-secondary-deep",
    tilt: "3deg",
    delay: "-2.3s",
  },
  {
    icon: Crown,
    label: "Crew Battle",
    note: "Brackets",
    tone: "from-accent to-primary-deep",
    tilt: "-3deg",
    delay: "-4.6s",
  },
] as const;

const perks = [
  { icon: Trophy, label: "Live battles and ranks" },
  { icon: Ticket, label: "QR tickets, no queues" },
] as const;

/** The top of the login screen: brand, the headline and a few poster cards. Decoration plus one h1. */
export function LoginHero() {
  return (
    <section className="stage-wash px-5 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-12 lg:flex lg:min-h-dvh lg:flex-col lg:justify-between lg:px-14 lg:py-10">
      <div aria-hidden className="stage-grid absolute inset-0 -z-10 opacity-60" />
      <div className="mx-auto flex w-full max-w-md items-center justify-between lg:mx-0 lg:max-w-none">
        <Brand />
        <MotionToggle />
      </div>

      <div className="mx-auto mt-5 w-full max-w-md lg:mx-0 lg:mt-0 lg:max-w-xl">
        <h1 className="display-title slide-up text-[2.75rem] leading-[0.95] lg:text-8xl">
          Step into
          <br />
          <span className="text-gradient">the cypher.</span>
        </h1>
        <p className="text-muted rise-in mt-3 max-w-sm text-[15px] leading-snug lg:mt-5 lg:max-w-md lg:text-lg">
          Dance battles, stage competitions and workshops. Find an event, get your ticket, cheer
          them on.
        </p>

        <ul className="mt-4 hidden flex-wrap gap-2 lg:flex">
          {perks.map(({ icon: Icon, label }) => (
            <li
              key={label}
              className="bg-surface/70 flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium backdrop-blur"
            >
              <Icon aria-hidden className="text-accent size-4.5" />
              {label}
            </li>
          ))}
        </ul>
      </div>

      {/* Cards like event posters. Only for looks, so they are hidden from screen readers and,
          on a short phone screen, left out so the form stays in view. */}
      <div
        aria-hidden
        className="mx-auto mt-6 hidden w-full max-w-md gap-3 [@media(min-height:720px)]:flex lg:mx-0 lg:mt-0 lg:max-w-xl lg:gap-4"
      >
        {posters.map(({ icon: Icon, label, note, tone, tilt, delay }) => (
          <div
            key={label}
            style={
              {
                "--tilt": tilt,
                animationDelay: delay,
                transform: `rotate(${tilt})`,
              } as React.CSSProperties
            }
            className={`login-poster rounded-card flex aspect-[3/4] min-w-0 flex-1 flex-col justify-between border bg-gradient-to-br p-3 shadow-lg lg:p-4 ${tone}`}
          >
            <Icon className="text-foreground size-6 lg:size-8" />
            <div>
              <p className="display-name text-lg leading-none lg:text-2xl">{label}</p>
              <p className="text-foreground/80 mt-1 text-[11px] lg:text-sm">{note}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
