import { test, expect } from "@playwright/test";
for (const width of [390, 768, 1440])
  test(`connected shell remains usable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Welcome to PixelID." }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Sign in", exact: true }),
    ).toBeEnabled();
    await page.getByRole("button", { name: "Toggle theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.getByRole("button", { name: "Create an account" }).click();
    await expect(
      page.getByRole("heading", { name: "Make it yours." }),
    ).toBeVisible();
    expect(
      await page
        .getByLabel("Password", { exact: true })
        .getAttribute("minlength"),
    ).toBe("7");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByRole("button", { name: "Forgot password?" }).click();
    await expect(
      page.getByRole("heading", { name: "Let’s get you back in." }),
    ).toBeVisible();
  });
test("invalid public profile never shows private data", async ({ page }) => {
  await page.route("**/rest/v1/rpc/pixelid_public_profile",r=>r.fulfill({status:200,contentType:"application/json",body:"[]"}));
  await page.goto("/?u=someone");
  await expect(
    page.getByText("This profile is private or unavailable."),
  ).toBeVisible();
});
