import {test,expect} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("guests can browse the public site and see the closed reservation state",async({page})=>{
  await page.goto("/");
  await expect(page.getByRole("heading",{name:"A world away. A place within."})).toBeVisible();
  await page.getByRole("link",{name:"Explore our havens"}).click();
  await expect(page.getByRole("heading",{name:"Our Havens"})).toBeVisible();
  await expect(page.getByText("Accommodation listings will appear once they are published.")).toBeVisible();
  await page.getByRole("link",{name:"Find a stay"}).first().click();
  await expect(page.getByText("Online reservations are currently closed.")).toBeVisible();
});
test("public homepage passes automated accessibility checks",async({page})=>{
  await page.goto("/");
  const results=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21a","wcag21aa"]).analyze();
  expect(results.violations).toEqual([]);
});
test("private routes require sign-in; arbitrary booking references reveal no records",async({page})=>{
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login$/);
  const response=await page.goto("/booking/10000000-0000-4000-8000-000000000001");
  expect(response?.status()).toBe(404);
});
