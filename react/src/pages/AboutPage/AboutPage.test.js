import { render, screen } from "@testing-library/react";
import AboutPage from "./AboutPage";

describe("AboutPage", () => {
  it("links to the manuscript preprint on bioRxiv", () => {
    render(<AboutPage />);
    const link = screen.getByRole("link", { name: /trustworthy semantic knowledge network/i });
    expect(link).toHaveAttribute(
      "href",
      "https://www.biorxiv.org/content/10.64898/2026.10.30.763199v1",
    );
    expect(link).toHaveAttribute("target", "_blank");
  });
});
