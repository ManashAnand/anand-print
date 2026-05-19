import { useEffect } from "react";
import { Printer } from "lucide-react";
import { listen } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { connect } from "./ws";
import { useStore } from "./store/useStore";
import { ConnectPanel } from "./components/ConnectPanel";
import { PrintForm } from "./components/PrintForm";
import { JobHistory } from "./components/JobHistory";

export default function App() {
  const setMasterUrl = useStore((s) => s.setMasterUrl);

  useEffect(() => {
    // Start UDP discovery listener
    invoke("start_discovery").catch(console.error);

    // Auto-connect when Master broadcasts its address
    const unlisten = listen<string>("master_discovered", (e) => {
      const url = e.payload;
      setMasterUrl(url);
      // Only auto-connect if not already connected
      if (useStore.getState().connState !== "connected") {
        useStore.getState().setMasterUrl(url);
        connect();
      }
    });

    // Attempt reconnect on launch if we have a stored URL
    connect();

    return () => { unlisten.then((u) => u()); };
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-gray-800 px-6 py-3 flex items-center gap-3">
        <Printer size={20} className="text-purple-400" />
        <h1 className="text-lg font-semibold">Anand Print</h1>
        <span className="text-xs text-gray-600 ml-1">Client</span>
      </header>

      <div className="flex-1 flex gap-4 p-4 overflow-hidden">
        {/* Left panel */}
        <div className="w-72 flex flex-col gap-4 shrink-0">
          <ConnectPanel />
          <PrintForm />
        </div>

        {/* Right panel */}
        <div className="flex-1 overflow-hidden">
          <JobHistory />
        </div>
      </div>
    </div>
  );
}
