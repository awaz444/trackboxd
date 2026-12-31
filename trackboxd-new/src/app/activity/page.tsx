import { redirect } from "next/navigation";
export default function Activity() {
  redirect("/home?friends");
}
