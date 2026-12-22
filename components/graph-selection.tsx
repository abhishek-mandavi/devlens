"use client";

import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";

type DetailTab = "structure" | "explanation";
export type FileCategory = ParsedFile["language"];
import type { ParsedFile } from "@/lib/parser/types.mts";

type GraphSelection = {
  selectedId: string | null;
  hoveredId: string | null;
  tab: DetailTab;
  categoryFilter: FileCategory | null;
  setSelectedId: (id: string | null) => void;
  setHoveredId: Dispatch<SetStateAction<string | null>>;
  setTab: (tab: DetailTab) => void;
  setCategoryFilter: (category: FileCategory | null) => void;
};

const GraphSelectionContext = createContext<GraphSelection | null>(null);

export function GraphSelectionProvider({ children }: { children: ReactNode }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [tab, setTab] = useState<DetailTab>("structure");
  const [categoryFilter, setCategoryFilter] = useState<FileCategory | null>(null);

  return (
    <GraphSelectionContext.Provider value={{
      selectedId,
      hoveredId,
      tab,
      categoryFilter,
      setSelectedId,
      setHoveredId,
      setTab,
      setCategoryFilter,
    }}>
      {children}
    </GraphSelectionContext.Provider>
  );
}

export function useGraphSelection() {
  const selection = useContext(GraphSelectionContext);
  if (!selection) throw new Error("Graph selection requires GraphSelectionProvider");
  return selection;
}
