import { RequireAccess } from "@/components/auth/require-access";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <RequireAccess access="admin">{children}</RequireAccess>;
}
