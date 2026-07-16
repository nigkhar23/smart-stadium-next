import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import Home from "@/app/page";

// Recharts' ResponsiveContainer needs a non-zero size in jsdom; stub it so the
// ops chart renders in tests without a real layout engine.
vi.mock("recharts", async (orig) => {
  const actual = (await orig()) as Record<string, unknown>;
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div style={{ width: 400, height: 220 }}>{children}</div>
    ),
  };
});

beforeEach(() => {
  vi.restoreAllMocks();
});

describe("Home page (render smoke)", () => {
  it("renders the branded heading and the empty state on first load", () => {
    render(<Home />);
    expect(screen.getByRole("heading", { level: 1, name: /smart stadium/i })).toBeInTheDocument();
    expect(screen.getByText(/load the live status/i)).toBeInTheDocument();
  });

  it("loads a snapshot and shows the fan starter chips", () => {
    render(<Home />);
    // Two "Refresh Live Data" buttons exist (toolbar + empty state); click the first.
    fireEvent.click(screen.getAllByRole("button", { name: /refresh live data/i })[0]);
    expect(screen.getByText(/which gate is least crowded/i)).toBeInTheDocument();
  });

  it("switches to the ops view and shows the evaluate control", () => {
    render(<Home />);
    fireEvent.click(screen.getAllByRole("button", { name: /refresh live data/i })[0]);
    fireEvent.click(screen.getByRole("tab", { name: /ops command center/i }));
    expect(screen.getByRole("button", { name: /evaluate stadium conditions/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /gate density/i })).toBeInTheDocument();
  });

  it("has an accessible skip link is not present here but the main landmark is", () => {
    render(<Home />);
    expect(document.querySelector("main#main")).toBeTruthy();
  });
});
