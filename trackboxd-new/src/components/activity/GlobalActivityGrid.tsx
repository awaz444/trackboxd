import {Post} from "../social/Post";
import type { GlobalActivityItem } from "@/lib/global-activity";
interface Props {
  items: GlobalActivityItem[];
  maxItems?: number;
  hiddenBreakpointIndex?: number;
}

export default function GlobalActivityGrid({
  items,
  maxItems,
  hiddenBreakpointIndex = 6,
}: Props) {
  const visible = typeof maxItems === "number" ? items.slice(0, maxItems) : items;
  if (visible.length === 0) return null;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {visible.map((item, i) => (
        <div key={`${item.kind}-${item.id}`} className={i >= hiddenBreakpointIndex ? "hidden sm:block h-full" : "h-full"}>
          <Post post={item} compact/>
        </div>
      ))}
    </div>
  );
}
