import type { geminiPhotoPolicy } from "./photo-policy";
import { pageData } from "./web/page-data";
import { pageHead } from "./web/head";
import { pageStyles } from "./web/styles";
import { pageBody } from "./web/markup";
import { clientScript } from "./web/client";

// The single-page playtest UI, assembled from web/: head, styles (cascade order), markup and the client script.
export function prototypePage(policy: ReturnType<typeof geminiPhotoPolicy> = "paused"): string {
  const data = pageData(policy === "review");
  return `${pageHead}
  <style>
${pageStyles}
  </style>
${pageBody(data, policy === "verified")}
  <script>
${clientScript(data)}
  </script>
</body>
</html>`;
}
