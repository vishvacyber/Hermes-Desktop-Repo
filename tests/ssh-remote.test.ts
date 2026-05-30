import { execFileSync } from "child_process";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/main/locale", () => ({
  getAppLocale: () => "en",
}));

import {
  buildRemoteHermesCmd,
  sshSetConfigValue,
  buildGatewayStartCommand,
  buildGatewayStopCommand,
  buildGatewayStatusCommand,
  buildInspectSshHermesTargetCommand,
  buildResolveHermesHomeCommand,
  buildRemoteHermesHomePath,
} from "../src/main/ssh-remote";
import type { SshConfig } from "../src/main/ssh-tunnel";

/** The `then` clause of the leading `if` — the systemd-managed branch. */
function systemdBranch(command: string): string {
  return command.slice(command.indexOf("then"), command.indexOf("else"));
}

function resolveExecutable(command: string): string | null {
  try {
    execFileSync(command, ["--version"], { stdio: "ignore" });
    return command;
  } catch {
    return null;
  }
}

const bashPath = resolveExecutable("bash");
const python3Path = resolveExecutable("python3");

const bashIt = bashPath ? it : it.skip;
const bashAndPythonIt = bashPath && python3Path ? it : it.skip;

const sshConfig: SshConfig = {
  host: "example.test",
  port: 22,
  username: "hermes",
  keyPath: "",
  remotePort: 8642,
  localPort: 18642,
};

function runWithHermesShim(command: string): Buffer {
  if (!bashPath) {
    throw new Error("bash is required for this test");
  }
  const home = mkdtempSync(join(tmpdir(), "hermes-ssh-cmd-home-"));
  const bin = join(home, "bin");
  mkdirSync(bin, { recursive: true });
  const hermes = join(bin, "hermes");
  writeFileSync(
    hermes,
    [
      "#!/usr/bin/env bash",
      'if [ "$1" = "doctor" ]; then',
      '  printf "doctor stderr preserved\\n" >&2',
      "  exit 0",
      "fi",
      'printf "%s\\0" "$@"',
      "",
    ].join("\n"),
  );
  chmodSync(hermes, 0o755);
  return execFileSync(bashPath, ["-lc", command], {
    env: {
      ...process.env,
      HOME: home,
      PATH: `${bin}:${process.env.PATH || ""}`,
    },
  });
}

function parseNulArgs(output: Buffer): string[] {
  const parts = output.toString("utf8").split("\0");
  if (parts.at(-1) === "") parts.pop();
  return parts;
}

describe("ssh remote config writes", () => {
  it.each([
    ["quote", 'bad"value'],
    ["backslash", "bad\\value"],
    ["newline", "bad\nvalue"],
    ["carriage return", "bad\rvalue"],
  ])(
    "rejects YAML-breaking %s values before remote writes",
    async (_name, value) => {
      await expect(
        sshSetConfigValue(sshConfig, "base_url", value),
      ).rejects.toThrow("Config value contains illegal characters");
    },
  );
});

describe("ssh Hermes command quoting", () => {
  it("shell-quotes the whole bash script without dropping per-argument quoting", () => {
    const command = buildRemoteHermesCmd([
      "kanban",
      "create",
      "My task title",
      "--triage",
      "--json",
    ]);

    expect(command).not.toContain(
      "bash -c '[ -x $HOME/hermes-agent/.venv/bin/hermes ] && exec $HOME/hermes-agent/.venv/bin/hermes 'kanban' 'create'",
    );
    expect(command).toContain(
      `bash -c '[ -x $HOME/hermes-agent/.venv/bin/hermes ] && exec $HOME/hermes-agent/.venv/bin/hermes '"'"'kanban'"'"'`,
    );
  });

  bashIt.each([
    [
      "multi-word title",
      ["kanban", "create", "My task title", "--triage", "--json"],
    ],
    [
      "multiline markdown body",
      [
        "kanban",
        "create",
        "My task title",
        "--body",
        "first line\n- bullet one\n- bullet two",
        "--triage",
        "--json",
      ],
    ],
    [
      "single quote in user input",
      ["kanban", "create", "User's task", "--json"],
    ],
  ])("preserves %s", (_name, expectedArgs) => {
    const command = buildRemoteHermesCmd(expectedArgs);
    expect(parseNulArgs(runWithHermesShim(command))).toEqual(expectedArgs);
  });

  bashIt("preserves existing extraShell redirects", () => {
    const output = runWithHermesShim(
      buildRemoteHermesCmd(["doctor"], " 2>&1"),
    ).toString("utf8");
    expect(output).toBe("doctor stderr preserved\n");
  });
});

describe("ssh gateway commands (issue #285)", () => {
  it("detects a systemd hermes.service unit before acting", () => {
    for (const cmd of [
      buildGatewayStartCommand(),
      buildGatewayStopCommand(),
      buildGatewayStatusCommand(),
    ]) {
      expect(cmd).toContain("systemctl list-unit-files hermes.service");
      expect(cmd.indexOf("if ")).toBeLessThan(cmd.indexOf("else"));
    }
  });

  it("start prefers systemd, falling back to the Docker-aware Hermes command", () => {
    const cmd = buildGatewayStartCommand("/data/hermes");
    expect(cmd).toContain("systemctl start hermes.service");
    expect(cmd).toContain("sudo -n systemctl start hermes.service");
    // The nohup fallback must live in the else branch — never alongside
    // systemd, where it would strand the unit in a restart crash-loop.
    expect(cmd).toContain("nohup bash -c");
    expect(cmd).toContain("docker exec -u hermes");
    expect(cmd).toContain("/data/hermes/gateway.log");
    expect(systemdBranch(cmd)).not.toContain("nohup");
  });

  it("stop routes through systemd, else the Docker-aware Hermes command", () => {
    const cmd = buildGatewayStopCommand("/data/hermes");
    expect(cmd).toContain("systemctl stop hermes.service");
    expect(cmd).toContain("docker exec -u hermes");
    expect(cmd).toContain("/data/hermes/gateway.pid");
    expect(systemdBranch(cmd)).not.toContain("docker exec");
    expect(systemdBranch(cmd)).not.toContain("kill");
  });

  it("status reports the systemd unit state when managed", () => {
    const cmd = buildGatewayStatusCommand("/data/hermes");
    expect(cmd).toContain("systemctl is-active hermes.service");
    expect(cmd).toContain("docker exec -u hermes");
    expect(cmd).toContain("Gateway is running");
    expect(cmd).toContain("gateway.pid");
    expect(systemdBranch(cmd)).not.toContain("gateway.pid");
  });

  it("routes unmanaged gateway commands through the selected Docker container", () => {
    const cmd = buildGatewayStartCommand("/data/hermes", "hermes-prod");
    expect(cmd).toContain("hermes-prod");
    expect(cmd).toContain("docker exec -u hermes");
    expect(cmd).toContain("/data/hermes/gateway.log");
    expect(cmd).not.toContain("$HOME/hermes-agent/.venv/bin/hermes");
  });

  it("keeps fallback $HOME gateway paths expandable", () => {
    expect(buildGatewayStartCommand()).toContain(
      `> "$HOME"/'.hermes/gateway.log'`,
    );
    expect(buildGatewayStopCommand()).toContain(
      `"$HOME"/'.hermes/gateway.pid'`,
    );
    expect(buildGatewayStatusCommand()).toContain(
      `"$HOME"/'.hermes/gateway.pid'`,
    );
  });
});

describe("buildRemoteHermesCmd venv probe (issue #284)", () => {
  const cmd = buildRemoteHermesCmd(["--version"]);

  it("probes both .venv and venv for every install base", () => {
    for (const base of [
      "$HOME/hermes-agent",
      "$HOME/.hermes/hermes-agent",
      "/opt/hermes/hermes-agent",
    ]) {
      expect(cmd).toContain(`${base}/.venv/bin/hermes`);
      expect(cmd).toContain(`${base}/venv/bin/hermes`);
    }
  });

  it("probes ~/.local/bin where pip --user installs a wrapper", () => {
    expect(cmd).toContain("$HOME/.local/bin/hermes");
  });

  it("does not probe the /usr/local/bin sudo-wrapper it deliberately bypasses", () => {
    expect(cmd).not.toContain("/usr/local/bin/hermes");
  });

  it("still falls back to bare hermes on PATH", () => {
    expect(cmd).toContain("command -v hermes");
  });

  it("keeps apostrophe-bearing arguments shell-quoted in the remote script", () => {
    const command = buildRemoteHermesCmd(["skills", "browse", "owner's"]);
    expect(command).toContain("owner");
    expect(command).toContain("'\"'\"'");
  });

  bashIt(
    "executes apostrophe-bearing arguments safely when bash is available",
    () => {
      const home = mkdtempSync(join(tmpdir(), "hermes-ssh-"));
      const binDir = join(home, "hermes-agent", ".venv", "bin");
      const hermesBin = join(binDir, "hermes");
      mkdirSync(binDir, { recursive: true });
      writeFileSync(hermesBin, "#!/bin/sh\nprintf '%s\\n' \"$@\"\n");
      chmodSync(hermesBin, 0o755);
      const command = buildRemoteHermesCmd(["skills", "browse", "owner's"]);
      try {
        if (!bashPath) {
          throw new Error("bash is required for this test");
        }
        const output = execFileSync(bashPath, ["-c", command], {
          env: { HOME: home, PATH: "/usr/bin:/bin" },
          encoding: "utf-8",
        });
        expect(output.trim().split("\n")).toEqual([
          "skills",
          "browse",
          "owner's",
        ]);
      } finally {
        rmSync(home, { recursive: true, force: true });
      }
    },
  );

  it("falls back to the official Hermes Docker image", () => {
    expect(cmd).toContain("docker ps");
    expect(cmd).toContain("nousresearch/hermes-agent");
    expect(cmd).toContain("docker exec -u hermes");
    expect(cmd).toContain("HOME=/opt/data");
    expect(cmd).toContain("/opt/hermes/.venv/bin/hermes");
    expect(cmd).toContain("multiple Hermes Docker containers found");
    expect(cmd).not.toContain("then;");
  });

  it("uses the selected Docker container without probing host installs", () => {
    const selected = buildRemoteHermesCmd(["--version"], "", "hermes-prod");
    expect(selected).toContain("hermes-prod");
    expect(selected).toContain('grep -Fxq "$c"');
    expect(selected).toContain("docker exec -u hermes");
    expect(selected).not.toContain("$HOME/hermes-agent/.venv/bin/hermes");
    expect(selected).not.toContain("command -v hermes");
  });
});

describe("remote Hermes home resolution for Docker deployments", () => {
  it("maps profile paths under the resolved Hermes home", () => {
    expect(buildRemoteHermesHomePath(undefined, "/data/hermes")).toBe(
      "/data/hermes",
    );
    expect(buildRemoteHermesHomePath("default", "/data/hermes")).toBe(
      "/data/hermes",
    );
    expect(buildRemoteHermesHomePath("work", "/data/hermes")).toBe(
      "/data/hermes/profiles/work",
    );
  });

  it("discovers the Docker mount backing /opt/data", () => {
    const cmd = buildResolveHermesHomeCommand();
    expect(cmd).toContain("$HOME/.hermes/config.yaml");
    expect(cmd).toContain("$HOME/hermes-agent/.venv/bin/hermes");
    expect(cmd).toContain("docker inspect");
    expect(cmd).toContain("nousresearch/hermes-agent");
    expect(cmd).toContain("/opt/data");
    expect(cmd).toContain(".Source");
    expect(cmd).toContain("multiple Hermes Docker containers found");
  });

  it("uses the selected Docker container when resolving Hermes home", () => {
    const cmd = buildResolveHermesHomeCommand("hermes-prod");
    expect(cmd).toContain("hermes-prod");
    expect(cmd).toContain("/opt/data");
    expect(cmd).not.toContain("$HOME/hermes-agent/.venv/bin/hermes");
  });

  it("builds a remote target inspection command for the settings UI", () => {
    const cmd = buildInspectSshHermesTargetCommand(8642, "hermes-prod");
    expect(cmd).toContain("docker");
    expect(cmd).toContain('selected_name = "hermes-prod"');
    expect(cmd).toContain("remote_port = 8642");
    expect(cmd).toContain("matchesRemotePort");
  });

  bashAndPythonIt(
    "matches only Docker containers published on the configured remote host port",
    () => {
      const root = mkdtempSync(join(tmpdir(), "hermes-ssh-docker-"));
      const binDir = join(root, "bin");
      const dockerBin = join(binDir, "docker");
      mkdirSync(binDir, { recursive: true });
      writeFileSync(
        dockerBin,
        `#!/bin/sh
args="$*"
if [ "$1" = "ps" ] && printf '%s' "$args" | grep -q -- '--filter ancestor=nousresearch/hermes-agent'; then
  printf '%s\\n' 'hermes-prod' 'hermes-alt'
  exit 0
fi
if [ "$1" = "ps" ]; then
  printf 'abc\\thermes-prod\\tnousresearch/hermes-agent:latest\\t0.0.0.0:8642->8642/tcp\\n'
  printf 'def\\thermes-alt\\tnousresearch/hermes-agent:latest\\t0.0.0.0:9999->8642/tcp\\n'
  exit 0
fi
if [ "$1" = "inspect" ]; then
  case "$2" in
    hermes-prod) printf '/data/prod' ;;
    hermes-alt) printf '/data/alt' ;;
  esac
fi
`,
      );
      chmodSync(dockerBin, 0o755);
      try {
        if (!bashPath) {
          throw new Error("bash is required for this test");
        }
        const output = execFileSync(
          bashPath,
          ["-c", buildInspectSshHermesTargetCommand(8642)],
          {
            env: {
              ...process.env,
              PATH: `${binDir}:${process.env["PATH"] ?? ""}`,
            },
            encoding: "utf-8",
          },
        );
        const parsed = JSON.parse(output) as {
          dockerContainers: Array<{
            name: string;
            matchesRemotePort: boolean;
          }>;
        };
        expect(parsed.dockerContainers).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              name: "hermes-prod",
              matchesRemotePort: true,
            }),
            expect.objectContaining({
              name: "hermes-alt",
              matchesRemotePort: false,
            }),
          ]),
        );
      } finally {
        rmSync(root, { recursive: true, force: true });
      }
    },
  );
});
