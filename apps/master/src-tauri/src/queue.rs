use std::collections::VecDeque;
use std::sync::{Arc, Mutex};
use crate::models::{JobStatus, PrintJob};

#[derive(Clone)]
pub struct PrintQueue {
    inner: Arc<Mutex<VecDeque<PrintJob>>>,
}

impl PrintQueue {
    pub fn new() -> Self {
        Self {
            inner: Arc::new(Mutex::new(VecDeque::new())),
        }
    }

    pub fn push(&self, job: PrintJob) {
        self.inner.lock().unwrap().push_back(job);
    }

    pub fn peek_pending(&self) -> Option<PrintJob> {
        let q = self.inner.lock().unwrap();
        q.iter().find(|j| j.status == JobStatus::Pending).cloned()
    }

    pub fn update_status(&self, id: &str, status: JobStatus, error: Option<String>) {
        let mut q = self.inner.lock().unwrap();
        if let Some(job) = q.iter_mut().find(|j| j.id == id) {
            job.status = status;
            job.error_message = error;
        }
    }

    pub fn cancel(&self, id: &str) -> bool {
        let mut q = self.inner.lock().unwrap();
        if let Some(job) = q.iter_mut().find(|j| j.id == id && j.status == JobStatus::Pending) {
            job.status = JobStatus::Cancelled;
            return true;
        }
        false
    }

    pub fn retry(&self, id: &str) -> bool {
        let mut q = self.inner.lock().unwrap();
        if let Some(job) = q.iter_mut().find(|j| j.id == id && j.status == JobStatus::Failed) {
            job.status = JobStatus::Pending;
            job.error_message = None;
            return true;
        }
        false
    }

    pub fn all(&self) -> Vec<PrintJob> {
        self.inner.lock().unwrap().iter().cloned().collect()
    }

    pub fn get(&self, id: &str) -> Option<PrintJob> {
        self.inner.lock().unwrap().iter().find(|j| j.id == id).cloned()
    }
}
