import { create } from "zustand";
import { persist } from "zustand/middleware";

export type JobStatus = "pending" | "printing" | "completed" | "failed" | "cancelled";

export interface PrintJob {
  id: string;
  filename: string;
  copies: number;
  pages: string;
  printer: string;
  status: JobStatus;
  submittedBy: string;
  submittedAt: number;
  fileSize: number;
  errorMessage?: string;
}

export interface PrinterInfo {
  name: string;
  status: "online" | "offline" | "busy" | "paper_low" | "error";
  isDefault: boolean;
}

type ConnState = "disconnected" | "connecting" | "connected" | "error";

interface ClientState {
  masterUrl: string;
  deviceId: string;
  deviceName: string;
  token: string;
  connState: ConnState;
  connError: string;
  jobs: PrintJob[];
  printers: PrinterInfo[];

  setMasterUrl: (url: string) => void;
  setDeviceName: (name: string) => void;
  setConnState: (s: ConnState, err?: string) => void;
  setToken: (token: string, deviceId: string) => void;
  addJob: (job: PrintJob) => void;
  updateJob: (id: string, patch: Partial<PrintJob>) => void;
  setPrinters: (p: PrinterInfo[]) => void;
  setJobs: (jobs: PrintJob[]) => void;
}

export const useStore = create<ClientState>()(
  persist(
    (set) => ({
      masterUrl: "ws://192.168.1.1:8765/ws",
      deviceId: crypto.randomUUID(),
      deviceName: "My PC",
      token: "",
      connState: "disconnected",
      connError: "",
      jobs: [],
      printers: [],

      setMasterUrl: (url) => set({ masterUrl: url }),
      setDeviceName: (name) => set({ deviceName: name }),
      setConnState: (connState, connError = "") => set({ connState, connError }),
      setToken: (token, deviceId) => set({ token, deviceId }),
      addJob: (job) => set((s) => ({ jobs: [job, ...s.jobs] })),
      updateJob: (id, patch) =>
        set((s) => ({ jobs: s.jobs.map((j) => (j.id === id ? { ...j, ...patch } : j)) })),
      setPrinters: (printers) => set({ printers }),
      setJobs: (jobs) => set({ jobs }),
    }),
    {
      name: "anand-print-client",
      partialize: (s) => ({ masterUrl: s.masterUrl, deviceId: s.deviceId, deviceName: s.deviceName, token: s.token }),
    }
  )
);
