'use client';

import { create } from 'zustand';

export type Selection =
  | { kind: 'entityType'; id: string }
  | { kind: 'relationType'; id: string }
  | { kind: 'ontology' }
  | null;

export type EditorView = 'schema' | 'data' | 'database';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

interface EditorState {
  selection: Selection;
  view: EditorView;
  /** Entity type whose instances are shown in the data view. */
  dataEntityTypeId: string | null;
  saveStatus: SaveStatus;
  select: (selection: Selection) => void;
  setView: (view: EditorView) => void;
  setDataEntityTypeId: (id: string | null) => void;
  setSaveStatus: (status: SaveStatus) => void;
}

export const useEditorStore = create<EditorState>((set) => ({
  selection: { kind: 'ontology' },
  view: 'schema',
  dataEntityTypeId: null,
  saveStatus: 'idle',
  select: (selection) => set({ selection }),
  setView: (view) => set({ view }),
  setDataEntityTypeId: (dataEntityTypeId) => set({ dataEntityTypeId }),
  setSaveStatus: (saveStatus) => set({ saveStatus }),
}));
