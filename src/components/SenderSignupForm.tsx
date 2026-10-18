// CONington's existing Sender.net account + form (already live on the old
// GoDaddy site, "Stay in the Loop with CONington").
//
// This renders inside its own isolated <iframe> rather than injecting the
// script into the main page -- matching how the original GoDaddy site
// embedded it. Sender's script only auto-scans the page for
// `.sender-form-field` once per JS context; injected into the main page,
// that meant the widget could go blank after a client-side (no full
// reload) navigation between pages that both use this component. An
// iframe gets a brand-new, isolated JS context every time it mounts, so
// the widget reliably renders on every visit, regardless of how a visitor
// navigated in.
const SENDER_ACCOUNT_ID = "dcd389f7683127";
const SENDER_FORM_ID = "bDkvjB";

const SRC_DOC = `<!DOCTYPE html>
<html>
<head>
<style>
  html, body { margin: 0; padding: 0; background: transparent; }
</style>
</head>
<body>
<script>
  (function (s, e, n, d, er) {
    s['Sender'] = er;
    s[er] = s[er] || function () {
      (s[er].q = s[er].q || []).push(arguments)
    }, s[er].l = 1 * new Date();
    s[er].on = function(event, callback) {
      s[er].listeners = s[er].listeners || {};
      (s[er].listeners[event] = s[er].listeners[event] || []).push(callback);
    };
    var a = e.createElement(n),
        m = e.getElementsByTagName(n)[0];
    a.async = 1;
    a.src = d;
    m.parentNode.insertBefore(a, m)
  })(window, document, 'script', 'https://cdn.sender.net/accounts_resources/universal.js', 'sender');
  sender('${SENDER_ACCOUNT_ID}');
</script>
<div style="text-align:center" class="sender-form-field" data-sender-form-id="${SENDER_FORM_ID}"></div>
</body>
</html>`;

export function SenderSignupForm({ height = 600 }: { height?: number }) {
  return (
    <iframe
      title="Sign up for The CONington Post"
      srcDoc={SRC_DOC}
      style={{
        width: "100%",
        height: `var(--sender-form-height, ${height}px)`,
        border: 0,
        display: "block",
      }}
      className="mx-auto max-w-md"
    />
  );
}
