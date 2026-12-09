import { InfoPage } from "@/components/info-page";
import { shareMeta } from "@/lib/site";

export const metadata = shareMeta("Terms", "The rules for using Battlekrew.");

export default function TermsPage() {
  return (
    <InfoPage title="Terms" draft>
      <h2>Paying for an event</h2>
      <p>
        You pay the event organizer directly by UPI or bank transfer. The organizer checks your
        payment and approves it. Your ticket is issued after approval.
      </p>
      <h2>Refunds and cancellations</h2>
      <p className="text-warning">To be written before launch.</p>
      <h2>Live screens and results</h2>
      <p>
        If you take part, your name and results appear on the venue screen, the live pages and your
        public profile.
      </p>
      <h2>Tickets</h2>
      <p>A ticket lets one entry check in once. Do not share its QR code.</p>
    </InfoPage>
  );
}
