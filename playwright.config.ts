import {defineConfig,devices} from "@playwright/test";
export default defineConfig({
  testDir:"tests/browser",
  use:{baseURL:"http://localhost:3023"},
  projects:[{name:"desktop",use:{...devices["Desktop Chrome"]}},{name:"mobile",use:{...devices["Pixel 7"]}}],
  webServer:{command:"npm run start -- --port 3023",url:"http://localhost:3023",reuseExistingServer:false,timeout:60000,
    env:{APP_URL:"http://localhost:3023",SUPABASE_URL:"",SUPABASE_PUBLISHABLE_KEY:"",SUPABASE_SERVICE_ROLE_KEY:"",RAZORPAY_MODE:"disabled"}}
});
