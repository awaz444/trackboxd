"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Search, Plus, User } from "lucide-react";
export default function BottomTabBar({
  profileHref,
  onLog,
}: {
  profileHref: string;
  avatarUrl?: string | null;
  onLog: () => void;
}) {
  const path = usePathname();
  const tabs = [
    { label: "Home", href: "/home", Icon: Home, active: path === "/home" },
    {
      label: "Explore",
      href: "/explore",
      Icon: Search,
      active: /^\/(explore|search|tracks|albums|songs|playlists)/.test(path),
    },
    { label: "Log", Icon: Plus },
    {
      label: "Profile",
      href: profileHref,
      Icon: User,
      active: path === profileHref || path.startsWith("/my-"),
    },
  ];
  return (
    <nav
      aria-label="Primary"
      className="fixed md:hidden inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-[#5C5537]/15 bg-[#F6F0DA] text-[#635d40] pb-[env(safe-area-inset-bottom)]"
    >
      {tabs.map(({ label, href, Icon, active }) => {
        const content = (
          <>
            <Icon aria-hidden size={20} strokeWidth={active ? 2.2 : 1.6} />
            {label}
          </>
        );
        const style =
          "flex flex-col items-center justify-center h-14 text-xs gap-1 " +
          (active ? "font-bold text-[#423e27]" : "");
        return href ? (
          <Link
            href={href}
            key={label}
            className={style}
            aria-current={active ? "page" : undefined}
          >
            {content}
          </Link>
        ) : (
          <button key={label} onClick={onLog} className={style}>
            {content}
          </button>
        );
      })}
    </nav>
  );
}
