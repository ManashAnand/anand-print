use std::collections::HashMap;
use std::net::SocketAddr;
use std::sync::Arc;
use tokio::sync::{broadcast, Mutex};
use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        State,
    },
    response::IntoResponse,
    routing::get,
    Router,
};
use futures_util::{SinkExt, StreamExt};
use uuid::Uuid;

use crate::models::{ClientMessage, Device, JobRequest, JobStatus, PrintJob, ServerMessage};
use crate::queue::PrintQueue;
use crate::printer;

pub type EventSender = broadcast::Sender<AppEvent>;

#[derive(Debug, Clone)]
pub enum AppEvent {
    DeviceConnected(Device),
    DeviceDisconnected(String),
    JobAdded(PrintJob),
    JobStatus { id: String, status: JobStatus, error: Option<String> },
    Log(String),
}

#[derive(Clone)]
pub struct AppState {
    pub queue: PrintQueue,
    pub events: EventSender,
    pub sessions: Arc<Mutex<HashMap<String, String>>>, // device_id -> token
}

pub async fn run_server(port: u16, state: AppState) {
    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    let app = Router::new()
        .route("/ws", get(ws_handler))
        .with_state(state.clone());

    // Spawn background print worker
    let worker_state = state.clone();
    tokio::spawn(print_worker(worker_state));

    let listener = tokio::net::TcpListener::bind(addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}

async fn ws_handler(ws: WebSocketUpgrade, State(state): State<AppState>) -> impl IntoResponse {
    ws.on_upgrade(|socket| handle_socket(socket, state))
}

async fn handle_socket(socket: WebSocket, state: AppState) {
    let (mut sender, mut receiver) = socket.split();
    let mut device_id: Option<String> = None;
    let mut file_buffer: Vec<u8> = Vec::new();
    let mut pending_job: Option<JobRequest> = None;

    while let Some(Ok(msg)) = receiver.next().await {
        match msg {
            Message::Text(text) => {
                let Ok(client_msg) = serde_json::from_str::<ClientMessage>(&text) else {
                    let _ = sender.send(Message::Text(
                        serde_json::to_string(&ServerMessage::Error {
                            message: "Invalid message format".into(),
                        }).unwrap().into(),
                    )).await;
                    continue;
                };

                match client_msg {
                    ClientMessage::Auth { device_id: id, device_name, token: _ } => {
                        let token = Uuid::new_v4().to_string();
                        let now = chrono::Utc::now().timestamp_millis();
                        let device = Device {
                            id: id.clone(),
                            name: device_name.clone(),
                            connected_at: now,
                            last_seen: now,
                        };
                        state.sessions.lock().await.insert(id.clone(), token.clone());
                        device_id = Some(id.clone());

                        let _ = state.events.send(AppEvent::DeviceConnected(device));
                        let _ = state.events.send(AppEvent::Log(
                            format!("{device_name} ({id}) authenticated"),
                        ));

                        let response = serde_json::to_string(&ServerMessage::AuthOk {
                            token,
                            device_id: id,
                        }).unwrap();
                        let _ = sender.send(Message::Text(response.into())).await;

                        // Send current queue state
                        let jobs = state.queue.all();
                        let queue_msg = serde_json::to_string(&ServerMessage::QueueState { jobs }).unwrap();
                        let _ = sender.send(Message::Text(queue_msg.into())).await;

                        // Send printers
                        let printers = printer::list_printers();
                        let printers_msg = serde_json::to_string(&ServerMessage::Printers { printers }).unwrap();
                        let _ = sender.send(Message::Text(printers_msg.into())).await;
                    }

                    ClientMessage::SubmitJob { job } => {
                        if device_id.is_none() {
                            let _ = sender.send(Message::Text(
                                serde_json::to_string(&ServerMessage::Error {
                                    message: "Not authenticated".into(),
                                }).unwrap().into(),
                            )).await;
                            continue;
                        }
                        let job_id = Uuid::new_v4().to_string();
                        pending_job = Some(job);
                        file_buffer.clear();
                        let _ = sender.send(Message::Text(
                            serde_json::to_string(&ServerMessage::JobAccepted { job_id }).unwrap().into(),
                        )).await;
                    }

                    ClientMessage::CancelJob { job_id } => {
                        state.queue.cancel(&job_id);
                        let _ = state.events.send(AppEvent::JobStatus {
                            id: job_id,
                            status: JobStatus::Cancelled,
                            error: None,
                        });
                    }

                    ClientMessage::GetQueue => {
                        let jobs = state.queue.all();
                        let _ = sender.send(Message::Text(
                            serde_json::to_string(&ServerMessage::QueueState { jobs }).unwrap().into(),
                        )).await;
                    }

                    ClientMessage::GetPrinters => {
                        let printers = printer::list_printers();
                        let _ = sender.send(Message::Text(
                            serde_json::to_string(&ServerMessage::Printers { printers }).unwrap().into(),
                        )).await;
                    }
                }
            }

            // Binary frame carries the PDF file data
            Message::Binary(data) => {
                file_buffer.extend_from_slice(&data);

                if let Some(req) = pending_job.take() {
                    if file_buffer.len() as u64 >= req.file_size {
                        let dev_id = device_id.clone().unwrap_or_default();
                        let job = PrintJob {
                            id: Uuid::new_v4().to_string(),
                            filename: req.filename,
                            copies: req.copies,
                            pages: req.pages,
                            printer: req.printer,
                            status: JobStatus::Pending,
                            submitted_by: dev_id,
                            submitted_at: chrono::Utc::now().timestamp_millis(),
                            started_at: None,
                            completed_at: None,
                            error_message: None,
                            file_size: req.file_size,
                            file_data: file_buffer.clone(),
                        };
                        file_buffer.clear();
                        let _ = state.events.send(AppEvent::JobAdded(job.clone()));
                        state.queue.push(job);
                    }
                }
            }

            Message::Close(_) => break,
            _ => {}
        }
    }

    if let Some(id) = device_id {
        state.sessions.lock().await.remove(&id);
        let _ = state.events.send(AppEvent::DeviceDisconnected(id));
    }
}

async fn print_worker(state: AppState) {
    loop {
        tokio::time::sleep(tokio::time::Duration::from_millis(500)).await;

        let Some(job) = state.queue.peek_pending() else { continue };

        state.queue.update_status(&job.id, JobStatus::Printing, None);
        let _ = state.events.send(AppEvent::JobStatus {
            id: job.id.clone(),
            status: JobStatus::Printing,
            error: None,
        });

        // Validate a printer exists before writing temp file
        let available = printer::list_printers();
        if available.is_empty() {
            let err = "No printers found on Master PC. Add a printer in System Settings → Printers & Scanners.".to_string();
            state.queue.update_status(&job.id, JobStatus::Failed, Some(err.clone()));
            let _ = state.events.send(AppEvent::JobStatus { id: job.id, status: JobStatus::Failed, error: Some(err) });
            continue;
        }

        // Write file to temp dir and print
        let tmp_path = std::env::temp_dir().join(format!("anand_print_{}.pdf", &job.id));
        let result = tokio::fs::write(&tmp_path, &job.file_data).await
            .map_err(|e| e.to_string())
            .and_then(|_| printer::print_file(&tmp_path, &job.printer, job.copies, &job.pages));

        let _ = tokio::fs::remove_file(&tmp_path).await;

        let (new_status, error) = match result {
            Ok(()) => (JobStatus::Completed, None),
            Err(e) => (JobStatus::Failed, Some(e)),
        };

        state.queue.update_status(&job.id, new_status.clone(), error.clone());
        let _ = state.events.send(AppEvent::JobStatus {
            id: job.id,
            status: new_status,
            error,
        });
    }
}
