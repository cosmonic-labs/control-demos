import { html, raw } from 'hono/html';
import logo from '../cosmonic-control.png';
import workSans from '../assets/work-sans-latin.woff2';
import styles from './styles.css';
import client from './client.js?raw';

const repo = 'https://github.com/cosmonic-labs/control-demos';
const quickstart = 'https://cosmonic.com/docs/install-cosmonic-control';
const password = "kubectl -n cosmonic-system get secret control-console-initial-admin-secret -o jsonpath='{.data.password}' | base64 -d; echo";
const portForward = 'kubectl -n cosmonic-system port-forward svc/control-console 8080:80';
// The HTTP trigger chart is versioned independently of Cosmonic Control.
const deploy = `helm install hello-world --version 0.2.0 \\
  oci://ghcr.io/cosmonic-labs/charts/http-trigger \\
  --namespace default \\
  -f https://raw.githubusercontent.com/cosmonic-labs/control-demos/refs/heads/main/hello-world/values.http-trigger.yaml`;
const route = `helm upgrade cosmonic-control oci://ghcr.io/cosmonic/cosmonic-control \\
  --version "$(helm get metadata cosmonic-control --namespace cosmonic-system | awk '/^VERSION:/ {print $2}')" \\
  --namespace cosmonic-system \\
  --reuse-values \\
  --set 'ingress.hosts[0].host=welcome-tour.localhost.cosmonic.sh' \\
  --set 'ingress.hosts[1].host=hello-world.localhost.cosmonic.sh'`;

const demos = [
  { name: 'Hello World', path: 'hello-world', type: 'Start here', purpose: 'Return a greeting from a small HTTP service.' },
  { name: 'HTTP server', path: 'http-server', type: 'Go', purpose: 'Explore a Go service with multiple HTTP endpoints.' },
  { name: 'Blobby', path: 'blobby', type: 'Storage', purpose: 'Upload, browse, and manage files in blob storage.' },
  { name: 'Blobstore with NATS', path: 'blobstore-nats', type: 'Storage', purpose: 'Run blob storage operations and inspect the results over HTTP.' },
  { name: 'Petstore MCP', path: 'petstore-mcp', type: 'Tools', purpose: 'Expose the Petstore API through a Model Context Protocol (MCP) server.' },
  { name: 'Hono + Swagger UI', path: 'hono-swagger-ui', type: 'TypeScript', purpose: 'Document and test an API with an interactive Swagger UI.' },
  { name: 'Argo CD integration', path: 'integrations/argo-cd', type: 'Delivery', purpose: 'Deploy Control and its workloads from Git with Argo CD.' },
  { name: 'Welcome tour', path: 'welcome-tour', type: 'You are here', purpose: 'See how this page is built and served as a workload.' },
];

function command(id: string, label: string, text: string) {
  return html`<div class="command">
    <div class="command-bar"><span>${label}</span><button type="button" class="copy" data-copy="${id}" aria-label="Copy ${label}" hidden>Copy <span aria-hidden="true">⧉</span></button></div>
    <pre tabindex="0" aria-label="${label}"><code id="${id}">${text}</code></pre>
  </div>`;
}

export function renderPage() {
  return html`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light dark">
    <meta name="description" content="Your first workload is running. Open the Cosmonic Control console, find this welcome tour, and deploy your next demo.">
    <title>Welcome to Cosmonic Control 1.0</title>
    <style>${raw(`@font-face { font-family: 'Work Sans'; font-style: normal; font-weight: 300 800; font-display: swap; src: url('${workSans}') format('woff2'); }`)}${raw(styles)}</style>
  </head>
  <body>
    <a class="skip-link" href="#get-started">Skip to get started</a>
    <header class="masthead">
      <div class="masthead-inner">
        <a href="#top" class="brand" aria-label="Cosmonic Control welcome tour"><img src="${logo}" width="268" height="48" alt="Cosmonic Control"></a>
        <nav aria-label="On this page"><a href="#get-started">Get started</a><a href="#next-steps">Next steps</a><a href="https://cosmonic.com/docs">Docs <span aria-hidden="true">↗</span></a></nav>
      </div>
    </header>
    <main id="top" class="page">
      <section class="hero" aria-labelledby="welcome-title">
        <div class="hero-copy">
          <p class="eyebrow"><span class="version">1.0</span> Welcome to Cosmonic Control</p>
          <h1 id="welcome-title">Your first workload<br>is already here.</h1>
          <p class="intro">This page is served by <strong>welcome-tour</strong>. It’s a workload: an application managed by Control in your cluster. Open the console to find it, then give it some company.</p>
          <a class="text-link" href="#get-started">Let’s get started <span aria-hidden="true">↓</span></a>
        </div>
        <div class="cluster-art" aria-hidden="true">
          <svg viewBox="0 0 360 290" fill="none">
            <circle cx="180" cy="145" r="124" class="orbit-outer"/>
            <circle cx="180" cy="145" r="91" class="orbit-inner"/>
            <path d="M24 145h312M180 9v272" class="orbit-axis"/>
            <path d="M56 145a124 124 0 0 1 124-124" class="orbit-arc"/>
            <circle cx="180" cy="21" r="6" class="orbit-dot"/>
            <circle cx="304" cy="145" r="4" class="orbit-small"/>
            <circle cx="100" cy="238" r="4" class="orbit-small"/>
          </svg>
          <span class="cluster-label">Your cluster</span>
          <div class="workload-label"><span class="workload-icon">◈</span><strong>welcome-tour</strong><span>This page, running on Control</span></div>
          <span class="here-label"><span></span> You are here</span>
        </div>
      </section>

      <section id="get-started" class="section" aria-labelledby="get-started-title">
        <div class="section-heading"><div><p class="eyebrow section-kicker">Make the connection</p><h2 id="get-started-title">Get started</h2></div><p>From this page to your next workload.</p></div>
        <ol class="steps" role="list">
          <li class="step">
            <span class="step-number" aria-hidden="true">1</span>
            <div class="step-content">
              <h3>Open the console and sign in</h3>
              <p>The Control console shows what is running in your cluster. Open it, sign in as <code>admin</code>, and use the password from this command in your terminal.</p>
              <a class="button primary" href="http://console.localhost.cosmonic.sh" target="_blank" rel="noopener noreferrer">Open Control console <span aria-hidden="true">↗</span><span class="sr-only"> (new tab)</span></a>
              ${command('admin-password', 'Get the admin password', password)}
              <details class="connection-help">
                <summary>Other cluster, or console not opening?</summary>
                <div class="details-content">
                  <p>The local URL requires <code>console.enabled=true</code>, <code>console.ingress.enabled=true</code>, and <code>ingress.enabled=true</code>, with port 80 mapped to the cluster. The console is off by default; follow the <a href="${quickstart}">Quickstart</a> to enable it.</p>
                  <p>For another cluster, or without console ingress, forward the console service with the default port. Leave this terminal running:</p>
                  ${command('console-port-forward', 'Forward the console port', portForward)}
                  <p>Then open <a href="http://localhost:8080" target="_blank" rel="noopener noreferrer">http://localhost:8080<span class="sr-only"> (new tab)</span></a> and use the same credentials. These commands assume the <code>cosmonic-system</code> installation namespace and generated admin credentials.</p>
                </div>
              </details>
              <p class="note"><span class="note-mark" aria-hidden="true">i</span> The console is read-only. In 1.0, every signed-in user can see the whole cluster.</p>
            </div>
          </li>
          <li class="step">
            <span class="step-number" aria-hidden="true">2</span>
            <div class="step-content">
              <h3>Find this welcome tour</h3>
              <p>A <strong>workload</strong> is an application managed by Control. A <strong>workspace</strong> is its Kubernetes namespace. A <strong>host</strong> runs workload instances.</p>
              <ul class="console-path">
                <li><span class="path-label">Workloads</span><span>Open <strong>Workloads</strong> and select the workspace where you installed the tour, usually <code>default</code>. If you used another namespace, select that one.</span></li>
                <li><span class="path-label">welcome-tour</span><span>Open <strong>welcome-tour</strong> to see its status and components. Its name matches the Helm release from the Quickstart.</span></li>
                <li><span class="path-label">Instances → Host</span><span>Select <strong>Instances</strong>, then follow the link in the <strong>Host</strong> column to the host running this page.</span></li>
              </ul>
              <p class="note">Want to see requests? Open <strong>Workload activity</strong> on the workload when Perses dashboards are enabled.</p>
            </div>
          </li>
          <li class="step">
            <span class="step-number" aria-hidden="true">3</span>
            <div class="step-content">
              <h3>Deploy your next demo</h3>
              <p>Start with <a href="${repo}/blob/main/hello-world/README.md">Hello World</a>, a small HTTP service that returns a greeting. With your terminal connected to the same cluster, deploy it into the <code>default</code> workspace:</p>
              ${command('deploy-hello-world', 'Deploy Hello World', deploy)}
              <p>Return to <strong>Workloads</strong>, select <code>default</code>, and open <strong>hello-world</strong> to check its status and host.</p>
              <p>On the Quickstart’s local cluster, add Hello World to the Control chart’s <code>ingress.hosts</code>. The chart manages the route through Traefik to Envoy, including TLS under the 1.0 defaults.</p>
              <p>Check existing hosts with <code>helm get values cosmonic-control --namespace cosmonic-system -o yaml</code>. Helm replaces the host list, so include every existing host. This command keeps the welcome-tour host and adds Hello World; include any other hosts you have too:</p>
              ${command('route-hello-world', 'Route Hello World', route)}
              <p><code>--version</code> reads your installed Control version, so only the hosts change. <code>--reuse-values</code> keeps your other settings, including the profile and console. The chart creates the Ingress in <code>cosmonic-system</code>, where Control’s Traefik watches for routes.</p>
              <p class="note">Can’t upgrade the <code>cosmonic-control</code> release, for example because you installed with <code>cosmo control install</code>? Apply a standalone Ingress instead, as shown in <a href="${repo}/blob/main/hello-world/README.md#if-you-cant-upgrade-the-control-release">If you can’t upgrade the Control release</a>. Its backend is <code>ingress-tls</code> on port 443, not <code>ingress</code> on port 80.</p>
              <p>Open <a href="http://hello-world.localhost.cosmonic.sh" target="_blank" rel="noopener noreferrer">http://hello-world.localhost.cosmonic.sh<span class="sr-only"> (new tab)</span></a> to see the greeting.</p>
              <p class="note">The hostname resolves to <code>127.0.0.1</code> and uses the Quickstart’s port 80 mapping to Traefik. For another cluster, follow the <a href="${repo}/blob/main/hello-world/README.md#route-and-open-hello-world">Hello World routing instructions</a> and the <a href="${quickstart}">Quickstart’s ingress setup</a>.</p>
            </div>
          </li>
        </ol>
      </section>

      <section id="next-steps" class="section next-steps" aria-labelledby="next-steps-title">
        <div class="section-heading"><div><p class="eyebrow section-kicker">Keep building</p><h2 id="next-steps-title">Next steps</h2></div><a class="text-link" href="${repo}">Explore control-demos <span aria-hidden="true">↗</span></a></div>
        <p class="section-intro">Choose a demo. Each README includes its setup and deployment instructions.</p>
        <div class="demo-grid">
          ${demos.map((demo) => html`<a class="demo-card" href="${repo}/blob/main/${demo.path}/README.md"><span class="demo-type">${demo.type}</span><h3>${demo.name}</h3><p>${demo.purpose}</p><span class="readme">Read the README <span aria-hidden="true">↗</span></span></a>`)}
        </div>
        <div class="resources">
          <a href="https://cosmonic.com/docs"><span class="resource-icon" aria-hidden="true">⌘</span><span><strong>Cosmonic documentation</strong><span>Understand Control and operate your cluster.</span></span><span aria-hidden="true">↗</span></a>
          <a href="${quickstart}"><span class="resource-icon" aria-hidden="true">→</span><span><strong>Quickstart</strong><span>Revisit installation, routing, and your first deployment.</span></span><span aria-hidden="true">↗</span></a>
        </div>
      </section>
    </main>
    <footer class="footer"><div><span>Cosmonic Control 1.0</span><span>Your cluster. Your workloads. Your control.</span><a href="${repo}/blob/main/welcome-tour/README.md">View tour source <span aria-hidden="true">↗</span></a></div></footer>
    <p id="copy-status" class="sr-only" role="status" aria-live="polite"></p>
    <script>${raw(client)}</script>
  </body>
</html>`;
}
