use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum JobStatus {
    Pending,
    Printing,
    Completed,
    Failed,
    Cancelled,
}

impl std::fmt::Display for JobStatus {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            JobStatus::Pending => write!(f, "pending"),
            JobStatus::Printing => write!(f, "printing"),
            JobStatus::Completed => write!(f, "completed"),
            JobStatus::Failed => write!(f, "failed"),
            JobStatus::Cancelled => write!(f, "cancelled"),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PrintJob {
    pub id: String,
    pub filename: String,
    pub copies: u32,
    pub pages: String,
    pub printer: String,
    pub status: JobStatus,
    #[serde(rename = "submittedBy")]
    pub submitted_by: String,
    #[serde(rename = "submittedAt")]
    pub submitted_at: i64,
    #[serde(rename = "startedAt", skip_serializing_if = "Option::is_none")]
    pub started_at: Option<i64>,
    #[serde(rename = "completedAt", skip_serializing_if = "Option::is_none")]
    pub completed_at: Option<i64>,
    #[serde(rename = "errorMessage", skip_serializing_if = "Option::is_none")]
    pub error_message: Option<String>,
    #[serde(rename = "fileSize")]
    pub file_size: u64,
    #[serde(skip_serializing, skip_deserializing)]
    pub file_data: Vec<u8>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Device {
    pub id: String,
    pub name: String,
    #[serde(rename = "connectedAt")]
    pub connected_at: i64,
    #[serde(rename = "lastSeen")]
    pub last_seen: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PrinterInfo {
    pub name: String,
    pub status: PrinterStatus,
    #[serde(rename = "isDefault")]
    pub is_default: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum PrinterStatus {
    Online,
    Offline,
    Busy,
    PaperLow,
    Error,
}

// WebSocket protocol messages
#[derive(Debug, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum ClientMessage {
    Auth {
        #[serde(rename = "deviceId")]
        device_id: String,
        #[serde(rename = "deviceName")]
        device_name: String,
        token: Option<String>,
    },
    SubmitJob {
        job: JobRequest,
    },
    CancelJob {
        #[serde(rename = "jobId")]
        job_id: String,
    },
    GetQueue,
    GetPrinters,
}

#[derive(Debug, Deserialize)]
pub struct JobRequest {
    pub filename: String,
    pub copies: u32,
    pub pages: String,
    pub printer: String,
    #[serde(rename = "fileSize")]
    pub file_size: u64,
}

#[derive(Debug, Serialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum ServerMessage {
    AuthOk { token: String, #[serde(rename = "deviceId")] device_id: String },
    AuthRejected { reason: String },
    JobAccepted { #[serde(rename = "jobId")] job_id: String },
    JobUpdate { job: PrintJob },
    QueueState { jobs: Vec<PrintJob> },
    Printers { printers: Vec<PrinterInfo> },
    Error { message: String },
}
