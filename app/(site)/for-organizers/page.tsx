import {
  CalendarDays,
  ClipboardCheck,
  CreditCard,
  Download,
  EyeOff,
  Gauge,
  Layers,
  Monitor,
  Play,
  QrCode,
  Radio,
  ScanLine,
  Trophy,
  UserRound,
  Users,
  Zap,
} from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { Container, Section } from "@/components/ui/section";
import { shareMeta } from "@/lib/site";
import { LeadForm } from "./lead-form";
import { WhatsAppButton } from "./whatsapp-button";

export const metadata = shareMeta(
  "For organizers",
  "Registration, UPI approval, QR entry, judging and projector screens for dance events.",
);

// PUB-3: every tool in one short line, no screenshots and no long text.
const groups = [
  {
    title: "Registration and payments",
    tools: [
      [CalendarDays, "Event page with categories, prices, judges and schedule"],
      [CreditCard, "UPI payments straight to you, no gateway fees"],
      [ClipboardCheck, "One approval queue that flags repeated UTR numbers"],
      [Users, "Crew entries with a roster"],
    ],
  },
  {
    title: "Entry",
    tools: [
      [QrCode, "QR ticket as soon as you approve"],
      [ScanLine, "Gate scanner on any phone, works offline"],
      [Gauge, "Live check-in count"],
    ],
  },
  {
    title: "Judging",
    tools: [
      [Zap, "One-tap judge app that works offline"],
      [Layers, "Brackets, timed battles, auditions and solo scoring"],
      [EyeOff, "Votes stay hidden until every judge is in"],
    ],
  },
  {
    title: "Live show",
    tools: [
      [Play, "Run of show controls for timers and turns"],
      [Monitor, "Projector battle screen from a link"],
      [Radio, "Live page for the audience"],
    ],
  },
  {
    title: "After the event",
    tools: [
      [Trophy, "Results and leaderboards you publish"],
      [UserRound, "Results added to dancer profiles"],
      [Download, "Results as PDF and CSV"],
    ],
  },
] as const;

const questions = [
  ["How much does it cost?", "Talk to us. Early organizers get onboarding help from our team."],
  [
    "Do I need a payment gateway?",
    "No. Dancers pay you by UPI or bank transfer and you approve each payment in the app.",
  ],
  [
    "What do judges need?",
    "Only a phone with a browser. The judge app works offline and syncs later.",
  ],
  [
    "Can I run auditions or timed battles?",
    "Yes. Pick the format for each category: bracket, timed turns, solo scoring or audition queue.",
  ],
] as const;

export default function ForOrganizersPage() {
  return (
    <>
      <div className="stage-wash">
        <div aria-hidden className="stage-grid absolute inset-0 -z-10 opacity-50" />
        <Container className="pt-8 pb-10 lg:py-20">
          <p className="bg-surface/70 text-accent mb-4 inline-flex min-h-9 items-center rounded-full border px-4 text-xs font-semibold backdrop-blur">
            For organizers
          </p>
          <h1 className="display-title slide-up max-w-3xl text-[3.25rem] leading-[0.92] lg:text-8xl">
            Run your whole battle <span className="text-gradient">from one app.</span>
          </h1>
          <div className="rise-in mt-6 flex flex-wrap gap-2.5 [animation-delay:200ms]">
            <a href="#contact" className={`${buttonClass()} h-14 rounded-full px-7 text-base`}>
              Talk to us
            </a>
            <WhatsAppButton />
          </div>
        </Container>
      </div>

      <Container className="pb-4">
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((group) => (
            <section
              key={group.title}
              className="rounded-card bg-surface card-lift reveal-on-scroll border p-4"
            >
              <h2 className="display-name mb-3 text-lg">{group.title}</h2>
              <ul className="flex flex-col gap-2.5">
                {group.tools.map(([Icon, line]) => (
                  <li key={line} className="flex gap-2.5">
                    <span className="bg-primary/15 text-accent flex size-8 shrink-0 items-center justify-center rounded-xl">
                      <Icon aria-hidden className="size-4" />
                    </span>
                    <span className="self-center">{line}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <Section title="Questions">
          <div className="flex max-w-3xl flex-col gap-2">
            {questions.map(([question, answer]) => (
              <details key={question} className="rounded-card bg-surface border px-4">
                <summary className="flex min-h-13 cursor-pointer items-center font-semibold">
                  {question}
                </summary>
                <p className="text-muted pb-3.5">{answer}</p>
              </details>
            ))}
          </div>
        </Section>

        <Section title="Talk to us">
          <div id="contact" className="rounded-card bg-surface max-w-3xl scroll-mt-32 border p-5">
            <p className="text-muted mb-4">Tell us about your event and we will get back to you.</p>
            <LeadForm />
          </div>
        </Section>
      </Container>
    </>
  );
}
