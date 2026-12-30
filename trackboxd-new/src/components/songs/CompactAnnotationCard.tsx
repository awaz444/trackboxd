import { Post, fromEntry } from "../social/Post";
import type { Annotation } from "@/app/tracks/types";
export default function CompactAnnotationCard({
  annotation,
}: {
  annotation: Annotation;
}) {
  return <Post post={fromEntry(annotation)} compact />;
}
