import { Suspense } from "react";
import Link from "next/link";
import { MessagesSquare } from "lucide-react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import {
  SidebarMe,
  SidebarMeSkeleton,
  SidebarUserList,
  SidebarUserListSkeleton,
} from "@/components/chat/sidebar";

export default function ChatLayout({ children }: LayoutProps<"/chat">) {
  return (
    <div className="flex min-h-svh">
      <aside className="flex w-72 shrink-0 flex-col border-r">
        <div className="space-y-3 border-b p-3">
          <Link href="/chat" className="flex items-center gap-2 px-1 font-medium">
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <MessagesSquare className="size-4" />
            </span>
            ChatSocketIO
          </Link>

          {/* Each async region streams on its own: the shell never waits. */}
          <Suspense fallback={<SidebarMeSkeleton />}>
            <SidebarMe />
          </Suspense>
        </div>

        <nav className="flex-1 overflow-y-auto p-2">
          <Suspense fallback={<SidebarUserListSkeleton />}>
            <SidebarUserList />
          </Suspense>
        </nav>

        <div className="border-t p-2">
          <SignOutButton className="w-full justify-start" />
        </div>
      </aside>

      <main className="flex-1">{children}</main>
    </div>
  );
}
