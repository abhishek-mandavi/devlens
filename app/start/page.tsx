import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { Activate } from "./activate";

export default async function StartPage({ searchParams }: PageProps<"/start">) {
  const query = await searchParams;
  const { orgId } = await auth();
  const repositoryUrl = typeof query.repositoryUrl === "string" ? query.repositoryUrl : null;
  if (orgId) {
    if (repositoryUrl) redirect(`/start/continue?repositoryUrl=${encodeURIComponent(repositoryUrl)}`);
    redirect("/home");
  }

  return (
    <div className="flex flex-1 items-center justify-center">
      <Activate repositoryUrl={repositoryUrl} />
    </div>
  );
}
