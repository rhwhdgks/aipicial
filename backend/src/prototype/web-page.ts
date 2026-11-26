import { pageData } from "./web/page-data";
import { pageHead } from "./web/head";
import { pageStyles } from "./web/styles";
import { pageBody } from "./web/markup";
import { clientScript } from "./web/client";

// The single-page playtest UI, assembled from web/: head, styles (cascade order), markup and the client script.
export function prototypePage(supportEmail?: string): string {
  const email = supportEmail === undefined || supportEmail === ""
    ? undefined
    : supportEmail.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  const data = { ...pageData(), supportEmail: email };
  return `${pageHead}
  <style>
${pageStyles}
  </style>
${pageBody(data)}
  <script>
${clientScript(data)}
  </script>
</body>
</html>`;
}
