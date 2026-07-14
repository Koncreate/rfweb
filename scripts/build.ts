import { writeFileSync, mkdirSync } from "fs";
import { landingPage } from "../src/pages/landing";
import { pricingPage } from "../src/pages/pricing";
import { accountPage } from "../src/pages/account";
import { contentScript } from "../src/pages/content";
import { brandCSS } from "../src/styles/brand";
import { landingScript } from "../src/scripts/landing";
import { pricingScript } from "../src/scripts/pricing";
import { accountScript } from "../src/scripts/account";
import { sharedScript } from "../src/scripts/shared";

mkdirSync("public", { recursive: true });

// Pages (served as static .html — Pages auto-resolves /pricing → /pricing.html)
writeFileSync("public/index.html", landingPage);
writeFileSync("public/pricing.html", pricingPage);
writeFileSync("public/account.html", accountPage);

// CSS
writeFileSync("public/brand.css", brandCSS);

// Client-side JS
writeFileSync("public/landing.js", landingScript);
writeFileSync("public/pricing.js", pricingScript);
writeFileSync("public/account.js", accountScript);
writeFileSync("public/shared.js", sharedScript);
writeFileSync("public/content.js", contentScript);

console.log("Build complete — public/ populated");
