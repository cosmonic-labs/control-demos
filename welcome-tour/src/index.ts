import { Hono } from 'hono';
import { renderPage } from './page';
import { serve, type WasiEnv } from './wasmcloud/hono-adapter';
import { wasiLog } from './wasmcloud/hono-middleware-wasi-logging';

const app = new Hono<WasiEnv>();
app.use(wasiLog());
app.get('/', (c) => c.html(renderPage()));
app.notFound((c) => c.json({ error: '404 Not Found' }, 404));

serve(app);
