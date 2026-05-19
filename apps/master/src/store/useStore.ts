import { create } from "zustand";
import { Device, PrintJob, PrinterInfo, LogEntry } from "../types";

interface ServerConfig {
  port: number;
  running: boolean;
  ip: string;
}

interface AppState {
  devices: Device[];
  jobs: PrintJob[];
  printers: PrinterInfo[];
  logs: LogEntry[];
  server: ServerConfig;

  addDevice: (device: Device) => void;
  removeDevice: (id: string) => void;
  updateDeviceLastSeen: (id: string) => void;

  addJob: (job: PrintJob) => void;
  updateJob: (id: string, patch: Partial<PrintJob>) => void;
  retryJob: (id: string) => void;

  setPrinters: (printers: PrinterInfo[]) => void;

  addLog: (level: LogEntry["level"], message: string) => void;

  setServer: (patch: Partial<ServerConfig>) => void;
}

let logCounter = 0;

export const useStore = create<AppState>((set) => ({
  devices: [],
  jobs: [],
  printers: [],
  logs: [],
  server: { port: 8765, running: false, ip: "" },

  addDevice: (device) =>
    set((s) => ({ devices: [...s.devices.filter((d) => d.id !== device.id), device] })),

  removeDevice: (id) =>
    set((s) => ({ devices: s.devices.filter((d) => d.id !== id) })),

  updateDeviceLastSeen: (id) =>
    set((s) => ({
      devices: s.devices.map((d) => (d.id === id ? { ...d, lastSeen: Date.now() } : d)),
    })),

  addJob: (job) => set((s) => ({ jobs: [job, ...s.jobs] })),

  updateJob: (id, patch) =>
    set((s) => ({
      jobs: s.jobs.map((j) => (j.id === id ? { ...j, ...patch } : j)),
    })),

  retryJob: (id) =>
    set((s) => ({
      jobs: s.jobs.map((j) =>
        j.id === id ? { ...j, status: "pending", errorMessage: undefined } : j
      ),
    })),

  setPrinters: (printers) => set({ printers }),

  addLog: (level, message) =>
    set((s) => ({
      logs: [
        { id: String(logCounter++), timestamp: Date.now(), level, message },
        ...s.logs.slice(0, 199),
      ],
    })),

  setServer: (patch) =>
    set((s) => ({ server: { ...s.server, ...patch } })),
}));
