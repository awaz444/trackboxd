import { Post, fromEntry } from "../social/Post";
import type { Review } from "@/app/tracks/types";
export default function ReviewCard({ review }: { review: Review }) {
  return <Post post={fromEntry(review)} />;
}
