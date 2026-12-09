import type { Metadata } from "next";
import { StaffHub } from "@/components/staff-hub";

export const metadata: Metadata = { title: "Staff" };

export default function Page() {
  return <StaffHub />;
}
