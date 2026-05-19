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
  startedAt?: number;
  completedAt?: number;
  errorMessage?: string;
  fileSize: number;
}

export interface Device {
  id: string;
  name: string;
  connectedAt: number;
  lastSeen: number;
}

export interface PrinterInfo {
  name: string;
  status: "online" | "offline" | "busy" | "paper_low" | "error";
  isDefault: boolean;
}

export interface LogEntry {
  id: string;
  timestamp: number;
  level: "info" | "warn" | "error";
  message: string;
}
