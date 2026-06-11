"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import type { DeploymentRow } from "@/lib/types";
import { Modal } from "./Modal";
import { StatusBadge } from "./StatusBadge";

interface Props {
  deploymentId: string | null;
  onClose: () => void;
}

const POLL_MS = 1500;

export function DeployLogModal({ deploymentId, onClose }: Props) {
  const [deployment, setDeployment] = useState<DeploymentRow | null>(null);
  const logRef = useRef<HTMLPreElement>(null);

  useEffect(() => {
    if (!deploymentId) {
      setDeployment(null);
      return;
    }
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const data = await api<DeploymentRow>(`/api/deployments/${deploymentId}`);
        if (stop) return;
        setDeployment(data);
        if (data.status === "pending" || data.status === "running") {
          timer = setTimeout(poll, POLL_MS);
        }
      } catch {
        if (!stop) timer = setTimeout(poll, POLL_MS * 2);
      }
    };
    poll();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [deploymentId]);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [deployment?.log]);

  return (
    <Modal
      open={deploymentId !== null}
      title={deployment ? `Launch — ${deployment.targetName}` : "Launch"}
      onClose={onClose}
      wide
    >
      {deployment ? (
        <>
          <div className="deploy-log-head">
            <StatusBadge value={deployment.status} />
            {deployment.message && (
              <span className="deploy-message">“{deployment.message}”</span>
            )}
          </div>
          <pre ref={logRef} className="deploy-log">
            {deployment.log || "Waiting for log output ..."}
          </pre>
        </>
      ) : (
        <p className="empty-state">Connecting to deployment ...</p>
      )}
    </Modal>
  );
}
