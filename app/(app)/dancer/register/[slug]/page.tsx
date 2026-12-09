import type { Metadata } from "next";
import { RegisterScreen } from "@/components/dancer/register-screen";

export const metadata: Metadata = { title: "Register" };

export default async function Page({ params, searchParams }: PageProps<"/dancer/register/[slug]">) {
  const { slug } = await params;
  const { category } = await searchParams;
  return (
    <RegisterScreen slug={slug} chosen={typeof category === "string" ? category : undefined} />
  );
}
