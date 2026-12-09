import type { Metadata } from "next";
import { MyProfile } from "@/components/dancer/my-profile";

export const metadata: Metadata = { title: "My profile" };

export default function Page() {
  return <MyProfile />;
}
