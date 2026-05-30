import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../components/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}));

import { ChatInput } from "./ChatInput";
import { MessageRow } from "./MessageRow";

describe("chat bidirectional text rendering", () => {
  it("lets the prompt textarea pick direction from user text", () => {
    render(
      <ChatInput
        isLoading={false}
        hasSession={true}
        onSubmit={() => {}}
        onQuickAsk={() => {}}
        onAbort={() => {}}
      />,
    );

    expect(screen.getByRole("textbox")).toHaveAttribute("dir", "auto");
  });

  it("lets chat bubbles pick direction from message text", () => {
    render(
      <MessageRow
        msg={{
          id: "rtl-message",
          kind: "user",
          role: "user",
          content: "مرحبا Hermes (123)",
        }}
        isLast={false}
        isLoading={false}
        onApprove={() => {}}
        onDeny={() => {}}
      />,
    );

    expect(
      screen.getByText("مرحبا Hermes (123)").closest(".chat-bubble"),
    ).toHaveAttribute("dir", "auto");
  });
});
