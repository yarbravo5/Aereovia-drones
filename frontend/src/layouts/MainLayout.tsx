import { Outlet } from "react-router-dom";
import { Topbar } from "../components/layout/Topbar";
import { BottomBar } from "../components/layout/BottomBar";

/** Application shell: top navigation + routed content + bottom status bar. */
export default function MainLayout() {
  return (
    <div className="app-canvas flex h-screen w-full flex-col overflow-hidden">
      <Topbar />
      <main className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto w-full max-w-[1400px]">
          <Outlet />
        </div>
      </main>
      <BottomBar />
    </div>
  );
}