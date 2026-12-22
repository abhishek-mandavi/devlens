"use client";

import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";

type DetailTab = "structure" | "explanation";

type GraphSelection = {
  selectedId: string | null;
  hoveredId: string | null;
  tab: DetailTab;
  setSelectedId: (id: string | null) => void;
  setHoveredId: Dispatch<SetStateAction<string | null>>;
  setTab: (tab: DetailTab) => void;
};

const GraphSelectionContext = createContext<GraphSelection | null>(null);

export function GraphSelectionProvider({ children }: { children: ReactNode }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [tab, setTab] = useState<DetailTab>("structure");

  return (
    <GraphSelectionContext.Provider value={{ selectedId, hoveredId, tab, setSelectedId, setHoveredId, setTab }}>
      {children}
    </GraphSelectionContext.Provider>
  );
}

export function useGraphSelection() {
  const selection = useContext(GraphSelectionContext);
  if (!selection) throw new Error("Graph selection requires GraphSelectionProvider");
  return selection;
}
