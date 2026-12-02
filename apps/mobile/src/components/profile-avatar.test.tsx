import { parseSeedAvatarKey } from "@seedbook/domain/seed-identity/seed-avatar";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProfileAvatarImage } from "./profile-avatar";

describe("ProfileAvatarImage", () => {
  it("draws a bronze coin for a saved avatar", () => {
    render(<ProfileAvatarImage seed={parseSeedAvatarKey("seed:sprout-2-green")} size={48} />);
    expect(screen.getByRole("img", { name: /동 동전/ })).toBeInTheDocument();
  });

  it("draws the default icon before the profile is set", () => {
    const { container } = render(<ProfileAvatarImage seed={null} size={48} />);
    expect(screen.queryByRole("img", { name: /동전/ })).toBeNull();
    expect(container.querySelector("svg")).not.toBeNull();
  });
});
