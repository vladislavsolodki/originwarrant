import type { Page } from "playwright";

/** Exercise Chromium's safe HTML API with inert structural markup. */
export function sanitizeStructure(page: Page, retainStrong: boolean) {
  return page.evaluate((retainStrong) => {
    const box = document.createElement("div");
    const setHtml: unknown = Reflect.get(box, "setHTML");
    const sanitizer: unknown = Reflect.get(globalThis, "Sanitizer");
    if (typeof setHtml !== "function" || typeof sanitizer !== "function") {
      return { supported: false, strong: null, excludedElement: false, extraAttribute: false };
    }
    const policy = Reflect.construct(sanitizer, [
      {
        elements: retainStrong ? ["strong"] : [],
        attributes: [],
      },
    ]);
    Reflect.apply(setHtml, box, [
      '<strong title="extra">approved marker</strong><em>omitted marker</em>',
      { sanitizer: policy },
    ]);
    const strong = box.querySelector("strong");
    return {
      supported: true,
      strong: strong?.textContent ?? null,
      excludedElement: box.querySelector("em") !== null,
      extraAttribute: strong?.hasAttribute("title") ?? false,
    };
  }, retainStrong);
}
