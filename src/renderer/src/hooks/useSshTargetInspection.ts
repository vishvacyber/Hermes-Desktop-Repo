import { useCallback, useState } from "react";

export type SshTargetInspection = Awaited<
  ReturnType<Window["hermesAPI"]["inspectSshHermesTarget"]>
>;
export type SshDockerContainer =
  SshTargetInspection["dockerContainers"][number];

export interface SshTargetDraft {
  host: string;
  port: number;
  username: string;
  keyPath: string;
  remotePort: number;
  dockerContainerName?: string;
}

export function formatSshDockerContainer(
  container: SshDockerContainer,
): string {
  const home = container.dataHome || "no /opt/data mount";
  const port = container.matchesRemotePort ? ", matches port" : "";
  return `${container.name} (${home}${port})`;
}

export function sshTargetNeedsContainerSelection(
  inspection: SshTargetInspection | null,
  dockerContainerName: string,
): boolean {
  return (
    inspection !== null &&
    inspection.dockerContainers.length > 1 &&
    dockerContainerName.trim().length === 0
  );
}

export function sshTargetInspectionMatchesSelection(
  inspection: SshTargetInspection | null,
  dockerContainerName: string,
): boolean {
  return inspection?.selectedDockerContainerName === dockerContainerName.trim();
}

export function useSshTargetInspection(): {
  inspection: SshTargetInspection | null;
  inspecting: boolean;
  inspect: (draft: SshTargetDraft) => Promise<SshTargetInspection | null>;
  resetInspection: () => void;
} {
  const [inspection, setInspection] = useState<SshTargetInspection | null>(
    null,
  );
  const [inspecting, setInspecting] = useState(false);

  const inspect = useCallback(async (draft: SshTargetDraft) => {
    setInspecting(true);
    try {
      const result = await window.hermesAPI.inspectSshHermesTarget(
        draft.host,
        draft.port,
        draft.username,
        draft.keyPath,
        draft.remotePort,
        draft.dockerContainerName?.trim() || "",
      );
      setInspection(result);
      return result;
    } catch {
      const result: SshTargetInspection = {
        hostInstallFound: false,
        resolvedHermesHome: null,
        dockerContainers: [],
        selectedDockerContainerName: draft.dockerContainerName?.trim() || "",
        error: "Could not inspect the remote Hermes target.",
      };
      setInspection(result);
      return result;
    } finally {
      setInspecting(false);
    }
  }, []);

  const resetInspection = useCallback(() => {
    setInspection(null);
  }, []);

  return { inspection, inspecting, inspect, resetInspection };
}
