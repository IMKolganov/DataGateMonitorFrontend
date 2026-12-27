import { useState } from "react";
import { loadCollapsedGroups, saveCollapsedGroups, type CollapsedGroupsMap } from "../utils/serverGroups";

export function useServerGroupCollapse(query: string, sections: readonly { key: string | number }[]) {
  const [saved, setSaved] = useState(loadCollapsedGroups);
  const [temporary, setTemporary] = useState<CollapsedGroupsMap>({});
  const [previous, setPrevious] = useState(query);
  if (previous !== query) {
    setPrevious(query);
    setTemporary({});
  }
  const searching = Boolean(query.trim());
  const collapsedMap = searching ? temporary : saved;
  const apply = (next: CollapsedGroupsMap) => {
    if (searching) return setTemporary(next);
    setSaved(next);
    saveCollapsedGroups(next);
  };
  return {
    collapsedMap,
    toggleCollapse: (key: string) => apply({ ...collapsedMap, [key]: !collapsedMap[key] }),
    expandAllGroups: () => apply({}),
    collapseAllGroups: () => apply(Object.fromEntries(sections.map(({ key }) => [key, true]))),
    expandGroup: (key: string) => apply({ ...collapsedMap, [key]: false }),
  };
}
