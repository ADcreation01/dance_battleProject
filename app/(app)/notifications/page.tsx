import type { Metadata } from "next";
import { NotificationList } from "@/components/dancer/notification-list";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Notifications" };

export default function Page() {
  return (
    <div className="flex flex-col gap-3">
      <PageHeader title="Notifications" backHref="/dancer" />
      <NotificationList />
    </div>
  );
}
