export type JobStatus = "pending" | "printing" | "completed" | "failed" | "cancelled";

export interface PrintJob {
  id: string;
  filename: string;
  copies: number;
  pages: string; // e.g. "1-5" or "all"
  printer: string;
  status: JobStatus;
  submittedBy: string; // device id
  submittedAt: number; // unix timestamp ms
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
  token?: string;
}

export interface PrinterInfo {
  name: string;
  status: "online" | "offline" | "busy" | "paper_low" | "error";
  isDefault: boolean;
}

// WebSocket message types (client -> master)
export type ClientMessage =
  | { type: "auth"; deviceId: string; deviceName: string; token?: string }
  | { type: "submit_job"; job: Omit<PrintJob, "id" | "status" | "submittedAt"> }
  | { type: "cancel_job"; jobId: string }
  | { type: "get_queue" }
  | { type: "get_printers" };

// WebSocket message types (master -> client)
export type ServerMessage =
  | { type: "auth_ok"; token: string; deviceId: string }
  | { type: "auth_rejected"; reason: string }
  | { type: "job_accepted"; jobId: string }
  | { type: "job_update"; job: PrintJob }
  | { type: "queue_state"; jobs: PrintJob[] }
  | { type: "printers"; printers: PrinterInfo[] }
  | { type: "error"; message: string };
