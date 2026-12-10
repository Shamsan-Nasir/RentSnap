"use client";
import { createContext, useContext } from 'react';
export const WorkspaceContext = createContext(null);
export function useWorkspace() {
    const context = useContext(WorkspaceContext);
    if (!context) throw Error('Workspace provider missing');
    return context;
}
