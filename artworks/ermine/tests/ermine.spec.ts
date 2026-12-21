import { expect, test } from "@playwright/test";

test.use({
  baseURL: process.env.PREVIEW_URL ?? "http://127.0.0.1:3000",
  contextOptions: { reducedMotion: "reduce" },
});

test("open Ermine from Visuals, step through the loop and return", async ({ page }) => {
  await page.goto("/");
  const visuals = page.getByRole("region", { name: "Visuals" });
  await visuals.getByRole("link", { name: "Ermine" }).click();
  await expect(page).toHaveURL(/\/visuals\/ermine$/);
  const scene = page.getByRole("main");
  await expect(scene).toHaveAttribute("data-frame", "0");

  const capture = () =>
    scene
      .locator("canvas")
      .evaluateAll((layers) => layers.map((layer) => (layer as HTMLCanvasElement).toDataURL()));
  const first = await capture();
  expect(first).toHaveLength(2);
  await page.keyboard.press("ArrowLeft");
  await expect(scene).toHaveAttribute("data-frame", "299");
  expect(await capture()).toEqual(first);
  await page.keyboard.press("ArrowRight");
  await expect(scene).toHaveAttribute("data-frame", "0");
  await page.keyboard.press("Space");
  await expect(scene).not.toHaveAttribute("data-frame", "0");
  await page.getByRole("link", { name: "返回岳增五主页" }).click();
  await expect(visuals).toBeVisible();
});
