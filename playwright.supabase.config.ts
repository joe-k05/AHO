import {defineConfig,devices} from "@playwright/test";
export default defineConfig({
  testDir:"tests/integration",
  workers:1,
  timeout:45000,
  use:{baseURL:"http://localhost:3024",...devices["Desktop Chrome"]},
  webServer:{command:"npm run start -- --port 3024",url:"http://localhost:3024",reuseExistingServer:false,timeout:60000,
    env:{APP_URL:"http://localhost:3024",RAZORPAY_MODE:"test",RAZORPAY_KEY_ID:"rzp_test_local_e2e_only",RAZORPAY_KEY_SECRET:"local-e2e-only",RAZORPAY_WEBHOOK_SECRET:"local-e2e-only"}}
});
