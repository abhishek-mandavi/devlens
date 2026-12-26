import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { LandingPage } from "@/components/landing-page";

export default async function Page() {
  const { orgId } = await auth();
  if (orgId) redirect("/home");

  return <LandingPage />;
}
