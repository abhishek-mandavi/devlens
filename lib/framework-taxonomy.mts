export interface FrameworkCategory {
  role: string;
  label: string;
}

const frameworkCategories: Readonly<Record<string, readonly FrameworkCategory[]>> = {
  nextjs: [
    { role: "Page routes", label: "Page routes" },
    { role: "API endpoints", label: "API endpoints" },
    { role: "Server actions", label: "Server actions" },
  ],
  nestjs: [
    { role: "Controllers", label: "Controllers" },
    { role: "Services", label: "Services" },
    { role: "Modules", label: "Modules" },
    { role: "Entities", label: "Entities" },
  ],
  express: [
    { role: "Routes", label: "Routes" },
    { role: "Controllers", label: "Controllers" },
    { role: "Services", label: "Services" },
    { role: "Models", label: "Models" },
    { role: "Middleware", label: "Middleware" },
  ],
  react: [
    { role: "Components", label: "Components" },
    { role: "Hooks", label: "Hooks" },
    { role: "Contexts", label: "Contexts" },
  ],
};

export function categoriesForFramework(framework: string, genericCounts: { typescript: number; javascript: number }, roleCounts: ReadonlyMap<string, number>) {
  const categories = frameworkCategories[framework];
  if (!categories) {
    return [
      { role: "typescript", label: "TypeScript", count: genericCounts.typescript },
      { role: "javascript", label: "JavaScript", count: genericCounts.javascript },
    ];
  }
  return categories.map((category) => ({ ...category, count: roleCounts.get(category.role) ?? 0 }));
}
