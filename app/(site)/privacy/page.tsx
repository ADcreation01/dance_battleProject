import { InfoPage } from "@/components/info-page";
import { shareMeta } from "@/lib/site";

export const metadata = shareMeta("Privacy", "What Battlekrew keeps and who can see it.");

export default function PrivacyPage() {
  return (
    <InfoPage title="Privacy" draft>
      <h2>What we keep</h2>
      <p>
        Your name, email, phone number and city, your entries and results, and the payment
        screenshot and reference number you upload.
      </p>
      <h2>Who can see it</h2>
      <p>Your phone number and email are never shown publicly.</p>
      <p>
        A payment screenshot can be seen by you, the people who approve payments for that event and
        the Battlekrew team.
      </p>
      <h2>How long we keep it</h2>
      <p>Payment screenshots are deleted 90 days after the event ends.</p>
      <h2>Deleting your account</h2>
      <p>
        You can delete your account. Your results stay in the event records under the name Deleted
        user.
      </p>
    </InfoPage>
  );
}
