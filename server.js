const http = require('http');
const puppeteer = require('puppeteer');

const PORT = process.env.PORT || 3033;

async function htmlToImage(html) {
  const browser = await puppeteer.launch({
    headless: 'new',
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 400, height: 800, deviceScaleFactor: 2 });
    await page.setContent(html, { waitUntil: 'networkidle0' });

    // Ukur tinggi konten yang sebenarnya
    const bodyHeight = await page.evaluate(() => document.body.scrollHeight);
    await page.setViewport({ width: 400, height: bodyHeight, deviceScaleFactor: 2 });

    const buffer = await page.screenshot({
      type: 'png',
      fullPage: true,
      clip: { x: 0, y: 0, width: 400, height: bodyHeight },
    });

    return buffer;
  } finally {
    await browser.close();
  }
}

const server = http.createServer(async (req, res) => {
  if (req.method !== 'POST' || req.url !== '/screenshot') {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  let body = '';
  req.on('data', chunk => (body += chunk));
  req.on('end', async () => {
    try {
      const { html } = JSON.parse(body);
      if (!html) throw new Error('Field "html" wajib diisi');

      const imgBuffer = await htmlToImage(html);

      res.writeHead(200, {
        'Content-Type': 'image/png',
        'Content-Length': imgBuffer.length,
      });
      res.end(imgBuffer);
    } catch (err) {
      console.error('Error:', err.message);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Screenshot server berjalan di port ${PORT}`);
  console.log('Endpoint: POST /screenshot  — body: { "html": "..." }');
});
