import { DancerNav } from "@/components/layout/dancer-nav";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { LiveBackdrop } from "@/components/stage/live-backdrop";

/** Public website: no login needed. Pages set their own width, so banners can run full width. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <LiveBackdrop />
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
      <div className="contents md:hidden">
        <DancerNav signedInOnly />
      </div>
    </div>
  );
}
