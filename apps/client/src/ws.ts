import { useStore } from "./store/useStore";

let ws: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

export function connect() {
  const { masterUrl, deviceId, deviceName, token, setConnState, setPrinters, setJobs, updateJob } =
    useStore.getState();

  if (ws && ws.readyState === WebSocket.OPEN) return;

  setConnState("connecting");

  ws = new WebSocket(masterUrl);
  ws.binaryType = "arraybuffer";

  ws.onopen = () => {
    setConnState("connected");
    ws!.send(
      JSON.stringify({ type: "auth", deviceId, deviceName, token: token || undefined })
    );
  };

  ws.onmessage = (ev) => {
    if (typeof ev.data !== "string") return;
    const msg = JSON.parse(ev.data);

    switch (msg.type) {
      case "auth_ok":
        useStore.getState().setToken(msg.token, msg.deviceId);
        break;
      case "auth_rejected":
        setConnState("error", msg.reason);
        ws?.close();
        break;
      case "queue_state":
        setJobs(msg.jobs);
        break;
      case "printers":
        setPrinters(msg.printers);
        break;
      case "job_accepted":
        // server acknowledged the job id — we wait for job_update
        break;
      case "job_update":
        updateJob(msg.job.id, msg.job);
        break;
      case "error":
        console.error("Server error:", msg.message);
        break;
    }
  };

  ws.onerror = () => {
    setConnState("error", "Connection failed");
  };

  ws.onclose = () => {
    const state = useStore.getState().connState;
    if (state !== "error") setConnState("disconnected");
    ws = null;
    scheduleReconnect();
  };
}

function scheduleReconnect() {
  if (reconnectTimer) clearTimeout(reconnectTimer);
  reconnectTimer = setTimeout(() => {
    if (useStore.getState().connState !== "connected") {
      connect();
    }
  }, 3000);
}

export function disconnect() {
  if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
  ws?.close();
  ws = null;
  useStore.getState().setConnState("disconnected");
}

export async function submitJob(
  filename: string,
  copies: number,
  pages: string,
  printer: string,
  fileData: ArrayBuffer
) {
  if (!ws || ws.readyState !== WebSocket.OPEN) throw new Error("Not connected");

  const fileSize = fileData.byteLength;
  ws.send(
    JSON.stringify({ type: "submit_job", job: { filename, copies, pages, printer, fileSize } })
  );
  // Small delay so the server processes the JSON first
  await new Promise((r) => setTimeout(r, 50));
  ws.send(fileData);
}

export function cancelJob(jobId: string) {
  ws?.send(JSON.stringify({ type: "cancel_job", jobId }));
}

export function getSocket() {
  return ws;
}
