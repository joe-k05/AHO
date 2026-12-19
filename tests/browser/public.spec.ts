import {test,expect} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("guests can browse public houses and see the closed reservation state",async({page})=>{
  await page.goto("/");
  await expect(page.getByRole("heading",{name:"A world away. A place within."})).toBeVisible();
  await expect(page.getByRole("region",{name:"Plan your stay"}).getByText("Online reservations are currently closed.")).toBeVisible();
  await page.getByRole("link",{name:"Explore our havens",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Our Havens"})).toBeVisible();
  await expect(page.getByText("Accommodation listings will appear once they are published.")).toBeVisible();
  await page.getByRole("link",{name:"Explore AHO 5",exact:true}).click();
  await expect(page.getByRole("heading",{name:"AHO 5",exact:true})).toBeVisible();
  await expect(page.locator(".gallery-thumb")).toHaveCount(8);
  expect(await page.locator(".gallery-thumb img").evaluateAll(images=>images.every(image=>image.getAttribute("src")?.includes("/houses/aho-5/")))).toBeTruthy();
  await page.goto("/book");
  await expect(page.getByText("Online reservations are currently closed.")).toBeVisible();
});

test("gallery filters, image dimensions, dialog navigation and keyboard focus work",async({page})=>{
  await page.goto("/gallery");
  await expect(page.locator(".gallery-thumb")).toHaveCount(28);
  await page.getByRole("navigation",{name:"Filter photographs"}).getByRole("link",{name:"AHO 7",exact:true}).click();
  await expect(page.locator(".gallery-thumb")).toHaveCount(11);
  const first=page.locator(".gallery-thumb").first();
  await first.click();
  const dialog=page.getByRole("dialog",{name:"Photograph viewer"});
  await expect(dialog).toBeVisible();
  const photo=dialog.locator("img");
  const width=Number(await photo.getAttribute("width"));
  expect(width).toBeGreaterThan(0);
  await expect.poll(()=>photo.evaluate((image:HTMLImageElement)=>image.naturalWidth)).toBe(width);
  await dialog.getByRole("button",{name:"Next photograph"}).click();
  await expect(dialog.getByText("2 / 11")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(first).toBeFocused();
});

test("homepage and gallery pass automated accessibility checks",async({page})=>{
  for (const path of ["/","/gallery"]) {
    await page.goto(path);
    const results=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]).analyze();
    expect(results.violations).toEqual([]);
  }
});

test("layouts fit from compact phones through large desktop screens",async({page},testInfo)=>{
  test.skip(testInfo.project.name!=="desktop","Width sweep uses a desktop browser context.");
  for (const width of [320,375,390,768,1024,1440,1920]) {
    await page.setViewportSize({width,height:950});
    for (const path of ["/","/gallery","/dining","/havens"]) {
      await page.goto(path);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth),path+" at "+width).toBeLessThanOrEqual(width);
    }
  }
});

test("navigation shows the current page and works through the mobile menu",async({page},testInfo)=>{
  await page.goto("/dining");
  if (testInfo.project.name==="mobile") await page.getByLabel("Open navigation").click();
  const navigation=page.getByRole("navigation",{name:testInfo.project.name==="mobile"?"Mobile navigation":"Main navigation",exact:true});
  await expect(navigation.getByRole("link",{name:"Dining",exact:true})).toHaveAttribute("aria-current","page");
  await navigation.getByRole("link",{name:"Gallery",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Around the havens"})).toBeVisible();
  if (testInfo.project.name==="mobile") await expect(navigation).not.toBeVisible();
});

test("private routes require sign-in; arbitrary booking references reveal no records",async({page})=>{
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/admin/content-preview/home?property=10000000-0000-4000-8000-000000000001");
  await expect(page).toHaveURL(/\/login$/);
  const response=await page.goto("/booking/10000000-0000-4000-8000-000000000001");
  expect(response?.status()).toBe(404);
});

test("the profile drawer, saved havens and reduced-motion hero work without a database",async({page})=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/");
  await expect(page.locator(".signature-o image")).toHaveAttribute("href",/courtyard-tree/);
  await expect(page.locator(".signature-a canvas")).toBeHidden();
  const trigger=page.getByRole("button",{name:"Open guest profile"});
  await trigger.click();
  const drawer=page.getByRole("dialog",{name:"Guest profile"});
  await expect(drawer.getByRole("link",{name:"Admin Profile"})).toHaveAttribute("href","/admin");
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await page.goto("/havens/preview/aho-5");
  await page.getByRole("button",{name:"Save haven"}).click();
  await page.goto("/account/saved");
  await expect(page.getByRole("main").getByRole("link",{name:"AHO 5",exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button",{name:"Saved",exact:true})).toHaveAttribute("aria-pressed","true");
  await page.getByRole("button",{name:"Saved",exact:true}).click();
  await expect(page.getByText("Your saved havens will appear here.")).toBeVisible();
});
