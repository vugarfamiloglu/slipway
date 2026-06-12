"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import type { DeploymentRow } from "@/lib/types";
import { Modal } from "./Modal";
import { StatusBadge } from "./StatusBadge";
import { toast } from "./Toaster";

interface Props {
  deploymentId: string | null;
  onClose: () => void;
  onRollback?: (newDeploymentId: string) => void;
}

const POLL_MS = 1500;

export function DeployLogModal({ deploymentId, onClose, onRollback }: Props) {
  const [deployment, setDeployment] = useState<DeploymentRow | null>(null);
  const [aiText, setAiText] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const logRef = useRef<HTMLPreElement>(null);

  useEffect(() => {
    setAiText("");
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

  const explainFailure = async () => {
    if (!deploymentId) return;
    setAiBusy(true);
    try {
      const result = await api<{ text: string }>("/api/ai", {
        method: "POST",
        body: JSON.stringify({ action: "explain-failure", deploymentId }),
      });
      setAiText(result.text);
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "AI request failed");
    } finally {
      setAiBusy(false);
    }
  };

  const rollback = async () => {
    if (!deploymentId) return;
    try {
      const result = await api<{ deploymentId: string }>(
        `/api/deployments/${deploymentId}/rollback`,
        { method: "POST" }
      );
      toast("info", "Rollback launched");
      onRollback?.(result.deploymentId);
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Rollback failed");
    }
  };

  const canRollback =
    deployment?.kind === "ssh" && deployment.status === "success" && onRollback;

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
            <span className="deploy-head-actions">
              {deployment.status === "failed" && (
                <button className="btn btn-small" disabled={aiBusy} onClick={explainFailure}>
                  {aiBusy ? "Analyzing ..." : "✦ Explain failure"}
                </button>
              )}
              {canRollback && (
                <button className="btn btn-small btn-danger" onClick={rollback}>
                  ↩ Rollback
                </button>
              )}
            </span>
          </div>
          {aiText && <div className="ai-panel">{aiText}</div>}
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
