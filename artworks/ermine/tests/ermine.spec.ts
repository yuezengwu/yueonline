import { expect, test, type Page } from "@playwright/test";

test.use({
  launchOptions: { args: ["--enable-gpu"] },
  baseURL: process.env.PREVIEW_URL ?? "http://127.0.0.1:3000",
  contextOptions: { reducedMotion: "reduce" },
});

async function capture(page: Page) {
  return page.locator("canvas").evaluate((scene) => {
    const sample = document.createElement("canvas");
    sample.width = 96;
    sample.height = 96;
    sample.getContext("2d")!.drawImage(scene, 0, 0, 96, 96);
    return sample.toDataURL();
  });
}

test("Ermine opens without controls, keeps the dragged view and supports keyboard playback", async ({
  page,
}) => {
  await page.goto("/");
  const visuals = page.getByRole("region", { name: "Visuals" });
  await visuals.getByRole("link", { name: "Ermine" }).click();
  await expect(page).toHaveURL(/\/visuals\/ermine$/);
  const scene = page.getByRole("main");
  await expect(scene).toHaveAttribute("data-frame", "0");
  await expect(page.locator("button, input")).toHaveCount(0);
  const back = page.getByRole("link", { name: "返回岳增五主页" });
  await back.click({ trial: true });
  const first = await capture(page);
  await page.mouse.move(450, 300);
  await page.mouse.down();
  await page.mouse.move(640, 160, { steps: 4 });
  await page.mouse.up();
  await expect.poll(() => capture(page)).not.toBe(first);
  await expect(scene).toHaveAttribute("data-frame", "0");
  const dragged = await capture(page);
  await page.keyboard.press("ArrowLeft");
  await expect(scene).toHaveAttribute("data-frame", "299");
  expect(await capture(page)).toBe(dragged);
  await page.keyboard.press("ArrowRight");
  await expect(scene).toHaveAttribute("data-frame", "0");
  await page.keyboard.press("Home");
  await expect.poll(() => capture(page)).toBe(first);
  await page.keyboard.press("Space");
  await expect(scene).not.toHaveAttribute("data-frame", "0");
  await page.keyboard.press("Tab");
  await expect(back).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(visuals).toBeVisible();
});

test("one finger changes the view without scrolling or starting playback", async ({ browser, baseURL }) => {
  const page = await browser.newPage({
    baseURL,
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  await page.goto("/visuals/ermine");
  const scene = page.getByRole("main");
  await expect(scene).toHaveAttribute("data-frame", "0");
  const first = await capture(page);
  const session = await page.context().newCDPSession(page);
  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 190, y: 415 }] });
  await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 334, y: 110 }] });
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect.poll(() => capture(page)).not.toBe(first);
  await expect(scene).toHaveAttribute("data-frame", "0");
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.touchscreen.tap(192, 420);
  await expect(scene).not.toHaveAttribute("data-frame", "0");
  await page.getByRole("link", { name: "返回岳增五主页" }).tap();
  await expect(page.getByRole("region", { name: "Visuals" })).toBeVisible();
  await page.close();
});
