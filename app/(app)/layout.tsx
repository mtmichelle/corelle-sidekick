import { Suspense } from "react";
import { BottomNav, BottomNavBar } from "@/components/bottom-nav";
import { QuickAdd } from "@/components/quick-add";

// Layout for every signed-in screen: content, quick add, bottom bar.
// The bar and quick add read the current address, so they load behind
// Suspense; a plain bar shows meanwhile.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <div className="flex flex-1 flex-col pb-24">{children}</div>
      <Suspense fallback={null}>
        <QuickAdd />
      </Suspense>
      <Suspense fallback={<BottomNavBar pathname="" />}>
        <BottomNav />
      </Suspense>
    </>
  );
}
