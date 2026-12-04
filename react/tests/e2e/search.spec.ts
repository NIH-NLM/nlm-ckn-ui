import { expect, test } from "@playwright/test";
import {
  filterErrorsContaining,
  getCollectedErrors,
  installErrorInstrumentation,
} from "./utils/errorInstrumentation";
import { doc } from "./utils/testSeeds";

// Behavior: typing "lung" navigates to the matching document page.
// Mock: /arango_api/search/ returns TEST_DOCUMENT_COLLECTION/0001 labeled "lung".
// Assert: hash route ends with #/collections/TEST_DOCUMENT_COLLECTION/0001.

const LUNG_ID = "TEST_DOCUMENT_COLLECTION/0001";

// Hash-only route helper
function expectedHashForDocument(id: string) {
  return `#/collections/${id}`;
}

test('searching "lung" navigates to lung page', async ({ page }) => {
  await installErrorInstrumentation(page);

  // Mock search
  await page.route("**/arango_api/search/", async (route) => {
    const request = route.request();
    if (request.method() === "POST") {
      // biome-ignore lint/suspicious/noExplicitAny: mocking request body
      const body = request.postDataJSON?.() as any;
      const term = body?.search_term?.toString()?.toLowerCase?.() ?? "";
      if (term.includes("lung")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify([
            doc("0001", "lung"),
            // decoys optional
          ]),
        });
      }
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
  });

  // Navigate
  await page.goto("/");

  // Input
  const input = page.getByPlaceholder("Search NLM-CKN...");
  await expect(input).toBeVisible();

  // Type
  await input.fill("lung");

  // Results
  const firstResult = page.locator(".unified-search-results-list .result-item-row-link").first();
  await expect(firstResult).toBeVisible();
  await expect(firstResult).toContainText("lung");
  await expect(firstResult.locator("mark")).toHaveText("lung");

  // Verify no "split of undefined" errors occurred
  expect(filterErrorsContaining(await getCollectedErrors(page), "split").length).toBe(0);

  // Click result
  await firstResult.click();

  // Assert navigation
  await expect(page).toHaveURL(new RegExp(`${expectedHashForDocument(LUNG_ID)}$`));
});

// Exact matches should always appear first, even if other results have higher scores
test("exact match appears first when backend returns correctly sorted results", async ({
  page,
}) => {
  await installErrorInstrumentation(page);

  // Mock search to return results in correct order
  await page.route("**/arango_api/search/", async (route) => {
    const request = route.request();
    if (request.method() === "POST") {
      // biome-ignore lint/suspicious/noExplicitAny: mocking request body
      const body = request.postDataJSON?.() as any;
      const term = body?.search_term?.toString()?.toLowerCase?.() ?? "";
      if (term === "lung") {
        // Backend returns exact match first
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify([
            doc("0001", "lung"), // Exact match - boosted to top by backend
            doc("0002", "lung lung"), // Higher term frequency but lower boost
            doc("0003", "lung cancer"), // Partial match
            doc("0004", "pulmonary lung disease"), // Partial match
          ]),
        });
      }
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
  });

  await page.goto("/");

  const input = page.getByPlaceholder("Search NLM-CKN...");
  await expect(input).toBeVisible();
  await input.fill("lung");

  // Wait for results to appear
  const resultItems = page.locator(".unified-search-results-list .result-item-row-link");
  await expect(resultItems.first()).toBeVisible();

  // The first result should be the exact match "lung"
  const firstResultLabel = resultItems.first().locator(".item-label-area");
  await expect(firstResultLabel).toHaveText("lung");

  // Verify no errors occurred
  expect(filterErrorsContaining(await getCollectedErrors(page), "split").length).toBe(0);
});

// The list renders 20 rows and adds more as it is scrolled to its end.
test("scrolling the dropdown reaches every result", async ({ page }) => {
  const results = Array.from({ length: 50 }, (_, i) => doc(`${i}`, `lung ${i}`));
  await page.route("**/arango_api/search/", (route) => route.fulfill({ json: results }));

  await page.goto("/");
  await page.getByPlaceholder("Search NLM-CKN...").fill("lung");

  const rows = page.locator(".unified-search-results-list .result-item-row-link");
  await expect(rows).toHaveCount(20);
  await rows.first().hover();
  for (const count of [40, 50]) {
    await page.mouse.wheel(0, 5000);
    await expect(rows).toHaveCount(count);
  }
  await page.mouse.wheel(0, 5000);
  await expect(rows.last()).toBeInViewport();
});

test("a new search shows its results from the top", async ({ page }) => {
  await page.route("**/arango_api/search/", (route) => {
    const term = route.request().postDataJSON().search_term;
    return route.fulfill({
      json: Array.from({ length: 50 }, (_, i) => doc(`${term}${i}`, `${term} ${i}`)),
    });
  });

  await page.goto("/");
  const input = page.getByPlaceholder("Search NLM-CKN...");
  await input.fill("lung");
  const rows = page.locator(".unified-search-results-list .result-item-row-link");
  await rows.first().hover();
  await page.mouse.wheel(0, 5000);
  await expect(rows).toHaveCount(40);

  await input.fill("kidney");
  await expect(rows.first()).toContainText("kidney 0");
  await expect(rows.first()).toBeInViewport();
  await expect(rows).toHaveCount(20);
});

test("arrow keys and Enter open a result from the search box", async ({ page }) => {
  await page.route("**/arango_api/search/", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([doc("0002", "lung cancer"), doc("0001", "lung")]),
    }),
  );

  await page.goto("/");
  const input = page.getByPlaceholder("Search NLM-CKN...");
  await input.fill("lung");
  await expect(page.locator(".result-item-row-link")).toHaveCount(2);
  await input.press("Escape");
  await expect(page.locator(".result-item-row-link").first()).toBeHidden();

  await input.fill("lung ");
  await expect(page.locator(".result-item-row-link").first()).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "2 results" })).toHaveCount(1);
  await input.press("ArrowDown");
  await input.press("ArrowDown");
  await expect(page.locator(".result-item-row-link.highlighted")).toContainText("lung");
  await input.press("Enter");
  await expect(page).toHaveURL(new RegExp(`${expectedHashForDocument(LUNG_ID)}$`));
});

test("Shift+Enter adds the highlighted result to the graph", async ({ page }) => {
  await page.route("**/arango_api/search/", (route) =>
    route.fulfill({ json: [doc("0002", "lung cancer"), doc("0001", "lung")] }),
  );

  await page.goto("/");
  const input = page.getByRole("combobox");
  await input.fill("lung");
  await expect(page.getByRole("option")).toHaveCount(2);
  await input.press("ArrowDown");
  await input.press("Shift+Enter");
  await expect(page.getByText("Added as origin.")).toBeVisible();
  await expect(page.locator(".highlighted .add-to-graph-button")).toHaveClass(/added/);
  await expect(page).not.toHaveURL(/collections/);
});

test("each result says why it matched", async ({ page }) => {
  const match = (tier: string, field: string, value: string) => ({ tier, field, value });
  await page.route("**/arango_api/search/", (route) =>
    route.fulfill({
      json: [
        {
          _id: "CL/0000084",
          label: "T cell",
          _match: match("identifier", "_search", "CL:0000084"),
        },
        {
          _id: "CL/0000625",
          label: "CD8-positive, alpha-beta T cell",
          _match: match("synonym", "hasExactSynonym", "CD8+ T cell"),
        },
      ],
    }),
  );

  await page.goto("/");
  await page.getByRole("combobox").fill("CL:0000084");
  await expect(
    page.getByRole("option", { name: "T cell", exact: true }),
  ).toHaveAccessibleDescription("CL:0000084");
  await expect(page.getByText("Synonym: CD8+ T cell")).toBeVisible();
});

test("a failing search shows the failure message", async ({ page }) => {
  await page.route("**/arango_api/search/", (route) =>
    route.fulfill({ status: 503, contentType: "application/json", body: "{}" }),
  );

  await page.goto("/");
  await page.getByPlaceholder("Search NLM-CKN...").fill("lung");

  await expect(
    page.locator(".no-results-message", { hasText: "Search failed. Try again." }),
  ).toBeVisible();
  // The same text is announced to screen readers.
  await expect(
    page.getByRole("status").filter({ hasText: "Search failed. Try again." }),
  ).toHaveCount(1);
});
