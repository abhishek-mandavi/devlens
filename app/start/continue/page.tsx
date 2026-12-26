import { ContinueAnalysis } from "./continue-analysis";

export default async function ContinuePage({ searchParams }: PageProps<"/start/continue">) {
  const query = await searchParams;
  const repositoryUrl = typeof query.repositoryUrl === "string" ? query.repositoryUrl : "";
  return <ContinueAnalysis repositoryUrl={repositoryUrl} />;
}
