import { Post, fromEntry } from "../social/Post";
import type { Annotation } from "@/app/tracks/types";
export default function AnnotationCard({
  annotation,
}: {
  annotation: Annotation;
}) {
  return <Post post={fromEntry(annotation)} />;
}
